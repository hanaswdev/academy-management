-- 수업관리: 커리큘럼 (13_CLASS_CURRICULUM.md, 학원 공통), 할인 (14_CLASS_DISCOUNTS.md, 지점별), 가격 (15_CLASS_PRICING.md, 지점별)

-- ── 커리큘럼 (학원 공통) ──
CREATE TABLE ankle_breaker.curriculum_subjects (
    id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name              VARCHAR(50)   NOT NULL UNIQUE,
    description       VARCHAR(500),
    levels            TEXT[]        NOT NULL DEFAULT '{}'
        CHECK (levels <@ ARRAY['beginner', 'intermediate', 'advanced']::TEXT[]),
    is_team_training  BOOLEAN       NOT NULL DEFAULT false,   -- advanced(team) 수업에서만 고를 수 있는 과목
    image_file_id     BIGINT        REFERENCES ankle_breaker.files (id) ON DELETE SET NULL,
    sort_order        INTEGER       NOT NULL DEFAULT 0,
    is_active         BOOLEAN       NOT NULL DEFAULT true,
    created_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE TRIGGER curriculum_subjects_updated_at BEFORE UPDATE ON ankle_breaker.curriculum_subjects
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- step 한 행에 커리큘럼(content)과 체크리스트(prerequisite, 이 step을 시작하기 위한 조건)를 함께 둔다. 줄마다 한 항목.
-- name이 NULL이면 화면에 기본 이름 Step{seq}를 쓴다(순서를 바꾸면 따라 바뀐다).
CREATE TABLE ankle_breaker.curriculum_steps (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    subject_id    BIGINT        NOT NULL REFERENCES ankle_breaker.curriculum_subjects (id) ON DELETE CASCADE,
    seq           INTEGER       NOT NULL CHECK (seq > 0),
    name          VARCHAR(50),
    content       TEXT          NOT NULL DEFAULT '',
    prerequisite  TEXT,
    is_active     BOOLEAN       NOT NULL DEFAULT true,
    created_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT curriculum_steps_seq_uq UNIQUE (subject_id, seq) DEFERRABLE INITIALLY DEFERRED
);
CREATE TRIGGER curriculum_steps_updated_at BEFORE UPDATE ON ankle_breaker.curriculum_steps
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- 클래스 체크리스트: 코치가 모든 수업 전에 숙지할 지침(/coach/students 상단 공지)
CREATE TABLE ankle_breaker.class_guidelines (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    content     VARCHAR(500)  NOT NULL,
    sort_order  INTEGER       NOT NULL DEFAULT 0,
    is_active   BOOLEAN       NOT NULL DEFAULT true,
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE TRIGGER class_guidelines_updated_at BEFORE UPDATE ON ankle_breaker.class_guidelines
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- ── 할인 (지점별) ──
CREATE TABLE ankle_breaker.discount_settings (
    branch_id          BIGINT        PRIMARY KEY REFERENCES admin.branches (id),
    max_discount_rate  NUMERIC(5,2)  NOT NULL DEFAULT 30 CHECK (max_discount_rate BETWEEN 0 AND 100),
    updated_at         TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE TRIGGER discount_settings_updated_at BEFORE UPDATE ON ankle_breaker.discount_settings
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- 세션 할인 구간. group: 월 세션 수 기준(prepay_rate = 3개월 선등록 시 할인율), private: 코치별 1회 등록 세션 수 기준.
-- 구간표는 통째로 저장(겹침은 서비스에서 검사). 등록된 수강은 할인 내역을 따로 저장하므로 구간을 바꿔도 금액이 바뀌지 않는다.
CREATE TABLE ankle_breaker.session_discount_tiers (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id     BIGINT        NOT NULL REFERENCES admin.branches (id),
    class_kind    VARCHAR(10)   NOT NULL CHECK (class_kind IN ('group', 'private')),
    coach_id      BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE CASCADE,
    min_sessions  INTEGER       NOT NULL CHECK (min_sessions > 0),
    max_sessions  INTEGER       CHECK (max_sessions IS NULL OR max_sessions >= min_sessions),   -- NULL = ∞
    rate          NUMERIC(5,2)  NOT NULL CHECK (rate BETWEEN 0 AND 100),
    prepay_rate   NUMERIC(5,2)  CHECK (prepay_rate BETWEEN 0 AND 100),
    CHECK ((class_kind = 'group' AND coach_id IS NULL) OR (class_kind = 'private' AND coach_id IS NOT NULL AND prepay_rate IS NULL))
);
CREATE INDEX session_discount_tiers_branch_idx ON ankle_breaker.session_discount_tiers (branch_id, class_kind, coach_id, min_sessions);

-- 가족(family)・추가(manual) 할인. 가족은 할인율 또는 할인 금액 중 하나, 추가 할인은 수강 등록 때 직접 입력.
CREATE TABLE ankle_breaker.discount_policies (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id       BIGINT        NOT NULL REFERENCES admin.branches (id),
    title           VARCHAR(50)   NOT NULL,
    discount_type   VARCHAR(10)   NOT NULL CHECK (discount_type IN ('family', 'manual')),
    condition_text  VARCHAR(255),
    rate            NUMERIC(5,2)  CHECK (rate BETWEEN 0 AND 100),
    amount          INTEGER       CHECK (amount >= 0),
    sort_order      INTEGER       NOT NULL DEFAULT 0,
    is_active       BOOLEAN       NOT NULL DEFAULT true,
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CHECK (rate IS NULL OR amount IS NULL),
    CHECK (discount_type = 'manual' OR rate IS NOT NULL OR amount IS NOT NULL)
);
CREATE INDEX discount_policies_branch_idx ON ankle_breaker.discount_policies (branch_id, sort_order);
CREATE TRIGGER discount_policies_updated_at BEFORE UPDATE ON ankle_breaker.discount_policies
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- ── 가격 (지점별, 1세션 정가) ──
-- 그룹 가격표: 그룹 수업(16)이 가격표를 고른다. 가격은 적용 시작일별 이력(group_price_plan_prices)으로 둬서
-- 가격을 바꿔도 가격표(수업이 가리키는 것)는 그대로이고 이미 등록한 수강 금액은 바뀌지 않는다.
CREATE TABLE ankle_breaker.group_price_plans (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id   BIGINT        NOT NULL REFERENCES admin.branches (id),
    name        VARCHAR(50)   NOT NULL,
    class_type  VARCHAR(10)   NOT NULL CHECK (class_type IN ('hobby', 'advanced')),
    sort_order  INTEGER       NOT NULL DEFAULT 0,
    is_active   BOOLEAN       NOT NULL DEFAULT true,
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
    UNIQUE (branch_id, name)
);
CREATE TRIGGER group_price_plans_updated_at BEFORE UPDATE ON ankle_breaker.group_price_plans
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

CREATE TABLE ankle_breaker.group_price_plan_prices (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    plan_id            BIGINT        NOT NULL REFERENCES ankle_breaker.group_price_plans (id) ON DELETE CASCADE,
    price_per_session  INTEGER       NOT NULL CHECK (price_per_session >= 0),
    effective_from     DATE          NOT NULL,
    created_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),
    UNIQUE (plan_id, effective_from)
);

-- 개인 수업 가격: 코치 × 수업 인원(학생 수 : 코치 1명)별 1인당 1세션 가격. 적용 시작일별 이력.
-- price_per_session이 NULL인 행은 "그 날부터 이 인원 구성은 받지 않음"이다.
CREATE TABLE ankle_breaker.private_prices (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id           BIGINT        NOT NULL REFERENCES admin.branches (id),
    coach_id            BIGINT        NOT NULL REFERENCES ankle_breaker.staff (id) ON DELETE CASCADE,
    students_per_coach  SMALLINT      NOT NULL CHECK (students_per_coach IN (1, 2, 3, 5, 10)),
    price_per_session   INTEGER       CHECK (price_per_session >= 0),
    effective_from      DATE          NOT NULL,
    created_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
    UNIQUE (branch_id, coach_id, students_per_coach, effective_from)
);
CREATE INDEX private_prices_coach_idx ON ankle_breaker.private_prices (branch_id, coach_id);

-- ── 지점별 기본값: 지금 있는 모든 지점에 넣는다(2026-11-26 결정). 새 지점은 빈 상태로 시작해 화면에서 등록한다. ──
INSERT INTO ankle_breaker.discount_settings (branch_id)
SELECT id FROM admin.branches ON CONFLICT DO NOTHING;

INSERT INTO ankle_breaker.session_discount_tiers (branch_id, class_kind, min_sessions, max_sessions, rate, prepay_rate)
SELECT b.id, 'group', t.mn, t.mx, t.rate, t.prepay
  FROM admin.branches b
 CROSS JOIN (VALUES (1, 3, 0, 0), (4, 7, 10, 30), (8, 11, 20, 30), (12, NULL, 30, 30)) AS t(mn, mx, rate, prepay)
 WHERE NOT EXISTS (SELECT 1 FROM ankle_breaker.session_discount_tiers x WHERE x.branch_id = b.id AND x.class_kind = 'group');

INSERT INTO ankle_breaker.discount_policies (branch_id, title, discount_type, condition_text, rate, sort_order)
SELECT b.id, p.title, p.kind, p.cond, p.rate, p.n
  FROM admin.branches b
 CROSS JOIN (VALUES ('가족 할인', 'family', '같은 가족 2명 이상 수강 · 두 번째 사람부터 1인당', 10::numeric, 1),
                    ('추가 할인', 'manual', '수강 등록 때 금액 또는 비율 직접 입력 · 사유 필수', NULL, 2)) AS p(title, kind, cond, rate, n)
 WHERE NOT EXISTS (SELECT 1 FROM ankle_breaker.discount_policies x WHERE x.branch_id = b.id);

INSERT INTO ankle_breaker.group_price_plans (branch_id, name, class_type, sort_order)
SELECT b.id, p.name, p.type, p.n
  FROM admin.branches b
 CROSS JOIN (VALUES ('hobby', 'hobby', 1), ('elementary team', 'advanced', 2),
                    ('middle school team', 'advanced', 3), ('high school team', 'advanced', 4)) AS p(name, type, n)
ON CONFLICT (branch_id, name) DO NOTHING;

INSERT INTO ankle_breaker.group_price_plan_prices (plan_id, price_per_session, effective_from)
SELECT p.id, v.price, DATE '2026-01-01'
  FROM ankle_breaker.group_price_plans p
  JOIN (VALUES ('hobby', 40000), ('elementary team', 60000), ('middle school team', 60000), ('high school team', 50000)) AS v(name, price)
    ON v.name = p.name
ON CONFLICT (plan_id, effective_from) DO NOTHING;

-- 커리큘럼 실제 데이터 (13_CLASS_CURRICULUM.md 표에서 생성)
INSERT INTO ankle_breaker.curriculum_subjects (name, levels, is_team_training, sort_order) VALUES
    ('패스', ARRAY['beginner', 'intermediate'], false, 1),
    ('제자리 드리블', ARRAY['beginner', 'intermediate', 'advanced'], false, 2),
    ('걸어가면서 드리블', ARRAY['beginner', 'intermediate', 'advanced'], false, 3),
    ('피벗', ARRAY['intermediate', 'advanced'], false, 4),
    ('레이업', ARRAY['beginner', 'intermediate'], false, 5),
    ('사다리', ARRAY['advanced'], false, 6),
    ('지그재그 드리블', ARRAY['intermediate', 'advanced'], false, 7),
    ('지그재그 1:1', ARRAY['intermediate', 'advanced'], false, 8),
    ('1:1 속공', ARRAY['intermediate', 'advanced'], false, 9),
    ('헤지테이션 돌파', ARRAY['advanced'], false, 10),
    ('슈팅', ARRAY['beginner', 'intermediate', 'advanced'], false, 11),
    ('위브', ARRAY['advanced'], true, 12),
    ('2:1', ARRAY['advanced'], true, 13),
    ('5:0', ARRAY['advanced'], true, 14),
    ('수비약속', ARRAY['advanced'], true, 15),
    ('공격 스페이싱', ARRAY['advanced'], true, 16),
    ('팀 슈팅', ARRAY['advanced'], true, 17),
    ('패스-슈팅', ARRAY['beginner', 'intermediate', 'advanced'], false, 18)
ON CONFLICT (name) DO NOTHING;

INSERT INTO ankle_breaker.curriculum_steps (subject_id, seq, content, prerequisite)
SELECT s.id, v.seq, v.content, v.pre FROM (VALUES
    ('패스', 1, '두 명이 짝 지어서 체스트패스, 체스트 바운드 패스(가슴에서 빡! 던지는 것 포인트 잡기)', NULL),
    ('패스', 2, '한 발 옆으로 스탭 밟고 한 손 패스, 한 손 바운드 패스
Step 1과 Step 2 모두 진행', NULL),
    ('패스', 3, '오버헤드 패스', NULL),
    ('패스', 4, '사각 패스
사각형 모양으로 4명이 자리를 잡고, 앞으로 달려나가면서 패스 받고 앞사람에게 패스주는 것
움직이면서 패스하는 것을 연습하는 것', NULL),
    ('제자리 드리블', 1, '(자세) 배가 앞으로 나오는 자세 X, 스쿼트 자세
오른손, 왼손 기본 드리블
크로스오버
투 드리블, 네모 모양 또는 짧은 사계절', NULL),
    ('제자리 드리블', 2, '기본드리블X3 크로스오버 콤보
인앤아웃 양손 (왼쪽이동 3번, 오른쪽이동 3번) 또는 제자리
인앤아웃 크로스오버 콤보
벽 옆에서 런지자세로 레그스루 각도 맞추기(공 들어가는것만 집중)', '기본 드리블 자세가 완벽한 상태'),
    ('제자리 드리블', 3, 'Step1, Step2 대략적으로 하고
런지자세로 레그스루 한손으로 받고 배앞에서 두손으로 잡기
런지자세로 레그스루 -> 크로스오버', '인앤아웃, 크로스오버가 가능한 상태'),
    ('제자리 드리블', 4, '일자 드리블 자세 Step3와 동일하게
다리 어깨 넓이, 배앞에서 잡고, 의자처럼 앉으면서 비하인드 드리블을 하고 다시 배앞에서 두손 (양쪽 다)
레그스루 비하인드 콤보
인앤아웃 레그스루 비하인드 일반드리블', '다리를 앞뒤로 한 상태에서 레그스루가 가능한 상태'),
    ('제자리 드리블', 5, '인애아웃 레그스루 비하인드 (일반 드리블 생략)
100% 바닥 안보고 속도 빠르게 연습', '느리더라도 다리가 일자인 상태로 모든 드리블이 가능한 상태'),
    ('걸어가면서 드리블', 1, '캐링더볼 하면서 드리블 반댓발 타이밍 맞추기
(레그스루 가능하면) 사이드에서 사이드로 걸으면서 레그스루
뒤로 레그스루도 동일하게
바깥에서 안으로 레그스루도 동일하게
합쳐서 5분. 공 놓치면 처음부터. 끝까지 가면 이기는거. 빨리 끝나면 물마시는 시간', '기본드리블이 가능하면 타이밍 맞추는 것만 하기
레그스루 가능하면 레그스루 포함'),
    ('걸어가면서 드리블', 2, '걸어가다가 갑자기 레그스루 크로스
걸어가다가 갑자기 레그스루 비하인드백
걸어가다가 갑자기 인앤아웃 크로스
걸어가다가 갑자기 인앤아웃 레그스루 비하인드백', '레그스루로 볼 컨트롤이 자유로운 상태
크로스오버, 인앤아웃, 비하인드, 레그스루가 가능한 상태'),
    ('걸어가면서 드리블', 3, '속도조절 집중 최대한 천천히 힘빼다가 갑자기 낮춰서 빠바바박', 'Step2가 완벽할 때'),
    ('피벗', 1, '수비없이 피벗만
수비없이 피벗 + 돌파(양쪽)', NULL),
    ('피벗', 2, '수비 가볍게 피벗만
수비 가볍게 피벗 + 돌파(양쪽)', NULL),
    ('피벗', 3, '수비 빡세게 피벗 + 수비 흐름을 읽어서 떨어지면 슛, 가까우면 돌파', NULL),
    ('레이업', 1, '오른손 레이업', NULL),
    ('레이업', 2, '왼손 레이업', NULL),
    ('사다리', 1, '사다리 인앤아웃 후, 길게 말고 콘 바로 앞에서 인앤아웃 왼손 레이업', '오른손, 왼손 레이업이 자유로운 상태
인앤아웃 드리블이 되는 상태'),
    ('사다리', 2, '콘 앞에서 길게 변경', 'Step1이 완벽히 될 정도인 상태'),
    ('사다리', 3, '콘앞에서 길게 하면서 리버스 레이업으로 변경', NULL),
    ('지그재그 드리블', 1, '크로스오버, 스핀
마지막에 오른손으로 피니쉬', '제자리에서 기본 드리블, 크로스오버가 가능한 상태
오른손 레이업이 가능한 상태'),
    ('지그재그 드리블', 2, '레그스루, 비하인드, 크로스오버, 스핀', '제자리에서 레그스루, 비하인드, 크로스오버가 느리거나 실수가 있지만 가능한 상태
오른손 레이업이 가능한 상태'),
    ('지그재그 드리블', 3, '왼손 피니쉬로 네가지 드리블.
대결형태로 진행', '왼손 레이업이 가능한 상태'),
    ('지그재그 1:1', 1, '지그재그드리블에서 배운 기술이 자연스럽게 쓰이도록
수비는 공격자로부터 한팔거리, 사이드스텝', '최소한 크로스오버가 가능한 상태'),
    ('1:1 속공', 1, '한사람은 왼쪽 드리블 풀코트 레이업
상대는 수비역할
돌아올때 역할 바꿔서 똑같이', NULL),
    ('헤지테이션 돌파', 1, '레그스루, 비하인드, 인애아웃 크로스
인앤아웃, 더블레그스루, 레그스루 비하인드백', NULL),
    ('헤지테이션 돌파', 2, '헤지테이션 푸쉬, 헤지테이션 푸쉬 크로스, 헤지테이션 푸쉬 인앤아웃', NULL),
    ('헤지테이션 돌파', 3, '레이업, 플로터, 스핀, 인앤아웃크로스, 풀업', NULL),
    ('슈팅', 1, '사각형라인에서 손목 스냅 연습하기(라인지키면서)
두사람이 마주보고 똑같은 라인 지키면서 높게', NULL),
    ('슈팅', 2, '라인 상상하면서 높이 신경쓰지말고 림에다가. 들어가는거 상관x', '라인 지키는거 가능하고, 이쁘게 공이 돌아가는 상태'),
    ('슈팅', 3, '슛타이밍 익히기 (하체 힘 집중)
왼손을 추가', NULL),
    ('슈팅', 4, '런지자세에서 슛자세로 변경하면서 쏘기
한걸음 앞으로 나가면서 왼/오 슛', NULL),
    ('슈팅', 5, '슛페이크 원드리블 왼오 슛', NULL),
    ('위브', 1, '박스 사이즈에서 패스말고 핸드오프
조금 더 넓게 박스랑 삼점 사이에서 패스 또는 언더핸드
삼점라인만큼 넓게 패스', NULL),
    ('위브', 2, '위브하다가 어시스트한 사람 1명하고, 나머지 2명해서 1:2', 'Step1이 익숙하고, 2:1/3:2 할 시간이 없으면 진행'),
    ('2:1', 1, '2:1, 3:2 진행', NULL),
    ('5:0', 1, '5:0 진행', NULL),
    ('수비약속', 1, '볼사이드(스트롱사이드, 위크사이드)', NULL),
    ('수비약속', 2, '볼 사이드처럼 서서 한명씩 천천히 돌파
헬프사이드 연습', NULL),
    ('공격 스페이싱', 1, '3명 서서 왼쪽 패스, 오른쪽 스크린 가기 무한 반복', NULL),
    ('공격 스페이싱', 2, '5명이서 같이 움직이는거', NULL),
    ('공격 스페이싱', 3, '5명 컷팅', NULL),
    ('공격 스페이싱', 4, '풀코트로 자연스럽게 스페이싱 연습', '1. 첫번째 빅맨 골밑찬스
2. 윙맨은 무조건 코너
3. 포인트가드가 탑
4. 마지막 빅맨 트레일러 합류'),
    ('팀 슈팅', 1, '양쪽 45도 디펜더
볼러가 드리블 치는 순간 반대편 사람이 코너로 출발
코너에서 볼 받자마자 슛행', NULL),
    ('팀 슈팅', 2, 'Step1의 반대편 side', NULL),
    ('팀 슈팅', 3, '포지션 변경', NULL),
    ('패스-슈팅', 1, '패스 느낌으로 라인맞추기(미들라인)', NULL),
    ('패스-슈팅', 2, '직진느낌으로 슛 릴리즈 쏘기(앞으로 쏘는거 익숙해지게. L자 지키기, 어깨라인) //여기까지 패스고 높이가 점점 높아지다가 림으로 이동해서 5군데', NULL),
    ('패스-슈팅', 3, '오른발 뒤로 런지자세 스텝 밟으면서 슛 릴리즈', NULL),
    ('패스-슈팅', 4, '제자리에서 드리블 한번 치고 원투(오른-왼)스텝 밟으면서 릴리즈', NULL),
    ('패스-슈팅', 5, '슛페이크 원투스텝 밟이면서 릴리즈', NULL)
) AS v(name, seq, content, pre)
JOIN ankle_breaker.curriculum_subjects s ON s.name = v.name
WHERE NOT EXISTS (SELECT 1 FROM ankle_breaker.curriculum_steps x WHERE x.subject_id = s.id AND x.seq = v.seq);

INSERT INTO ankle_breaker.class_guidelines (content, sort_order)
SELECT v.content, v.n FROM (VALUES
    ('말로만 설명하기보다는 몸으로 시범을 보여준 후, 말로 설명하기', 1),
    ('잘못된 건 확실히 지적하기, 모든 사람이 똑같은 실수를 하면 멈춰서 다시 시범보여주기', 2),
    ('한 클래스에서 실력 차이가 많이 날 때 분반 수업', 3),
    ('사다리 훈련할 때 약간의 정체가 있으면 드리블 양쪽 방향으로 열기', 4)
) AS v(content, n)
WHERE NOT EXISTS (SELECT 1 FROM ankle_breaker.class_guidelines);
