-- 회원 기본 (19_MEMBERS.md의 일부, 2026-11-26 결정): 선수(11)가 회원을 참조하므로 기본 항목만 먼저 만든다.
-- 동의(개인정보・마케팅)・가족・학교 등은 회원 기능(19)을 만들 때 이 테이블에 더한다.
CREATE TABLE ankle_breaker.members (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id   BIGINT       NOT NULL REFERENCES admin.branches (id),
    name        VARCHAR(50)  NOT NULL,
    birth_date  DATE,
    gender      VARCHAR(10)  NOT NULL CHECK (gender IN ('male', 'female')),
    phone       VARCHAR(20),
    memo        TEXT,
    is_active   BOOLEAN      NOT NULL DEFAULT true,
    created_by  BIGINT       REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX members_branch_idx ON ankle_breaker.members (branch_id);
CREATE INDEX members_name_idx ON ankle_breaker.members (name);
CREATE TRIGGER members_updated_at BEFORE UPDATE ON ankle_breaker.members
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

CREATE TABLE ankle_breaker.member_guardians (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    member_id   BIGINT       NOT NULL REFERENCES ankle_breaker.members (id) ON DELETE CASCADE,
    name        VARCHAR(50),
    phone       VARCHAR(20)  NOT NULL,
    relation    VARCHAR(20),
    is_primary  BOOLEAN      NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX member_guardians_primary_uq ON ankle_breaker.member_guardians (member_id) WHERE is_primary;

-- 로스터 (11_ROSTERS.md). 학원 공통.
CREATE TABLE ankle_breaker.rosters (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name         VARCHAR(50)  NOT NULL UNIQUE,
    age_min      SMALLINT     CHECK (age_min BETWEEN 0 AND 100),
    age_max      SMALLINT     CHECK (age_max BETWEEN 0 AND 100),
    gender       VARCHAR(10)  NOT NULL DEFAULT 'any' CHECK (gender IN ('male', 'female', 'any')),
    age_basis    VARCHAR(20)  NOT NULL DEFAULT 'korean_year_age' CHECK (age_basis IN ('korean_year_age', 'international_age')),
    description  VARCHAR(255),
    is_active    BOOLEAN      NOT NULL DEFAULT true,
    sort_order   INTEGER      NOT NULL DEFAULT 0,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CHECK (age_min IS NULL OR age_max IS NULL OR age_min <= age_max)
);
CREATE TRIGGER rosters_updated_at BEFORE UPDATE ON ankle_breaker.rosters
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

CREATE TABLE ankle_breaker.roster_players (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    roster_id    BIGINT       NOT NULL REFERENCES ankle_breaker.rosters (id) ON DELETE CASCADE,
    member_id    BIGINT       NOT NULL REFERENCES ankle_breaker.members (id),
    back_number  SMALLINT     CHECK (back_number BETWEEN 0 AND 999),
    position     VARCHAR(2)   CHECK (position IN ('PG', 'SG', 'SF', 'PF', 'C')),
    is_active    BOOLEAN      NOT NULL DEFAULT true,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (roster_id, member_id),
    UNIQUE (roster_id, back_number)
);

-- 대회・시합 (12_COMPETITION_MATCHES.md). 학원 공통이지만 담당 지점(branch_id)의 수입・일정・셔틀로 잇는다(2026-11-26 결정).
-- 저장 상태: preparing / finished / cancelled. 진행중은 날짜로 계산한다.
CREATE TABLE ankle_breaker.competitions (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id        BIGINT        NOT NULL REFERENCES admin.branches (id),
    type             VARCHAR(12)   NOT NULL CHECK (type IN ('tournament', 'match')),
    name             VARCHAR(100)  NOT NULL,
    start_date       DATE          NOT NULL,
    end_date         DATE          NOT NULL,
    venue            VARCHAR(200),
    opponent         VARCHAR(100),
    rules            TEXT,
    live_url         VARCHAR(500),
    bracket_file_id  BIGINT        REFERENCES ankle_breaker.files (id),
    supplies         TEXT,
    notice           TEXT,
    fee              INTEGER       NOT NULL DEFAULT 0 CHECK (fee >= 0),
    companion_fee    INTEGER       NOT NULL DEFAULT 0 CHECK (companion_fee >= 0),
    bank_account     VARCHAR(200),
    result_rank      VARCHAR(50),
    status           VARCHAR(10)   NOT NULL DEFAULT 'preparing' CHECK (status IN ('preparing', 'finished', 'cancelled')),
    created_by       BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CHECK (end_date >= start_date)
);
CREATE INDEX competitions_dates_idx ON ankle_breaker.competitions (start_date);
CREATE TRIGGER competitions_updated_at BEFORE UPDATE ON ankle_breaker.competitions
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

CREATE TABLE ankle_breaker.competition_staff (
    competition_id  BIGINT NOT NULL REFERENCES ankle_breaker.competitions (id) ON DELETE CASCADE,
    staff_id        BIGINT NOT NULL REFERENCES ankle_breaker.staff (id) ON DELETE CASCADE,
    PRIMARY KEY (competition_id, staff_id)
);

-- 매니저 체크리스트. code가 있는 기본 항목은 해당 메시지를 보내면 자동으로 체크된다.
CREATE TABLE ankle_breaker.competition_manager_checks (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    competition_id  BIGINT       NOT NULL REFERENCES ankle_breaker.competitions (id) ON DELETE CASCADE,
    code            VARCHAR(30),
    title           VARCHAR(100) NOT NULL,
    description     VARCHAR(255),
    sort_order      INTEGER      NOT NULL,
    checked_by      BIGINT       REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    checked_at      TIMESTAMPTZ
);

-- 인솔자 체크리스트 (출발 / 경기 전 / 경기 후)
CREATE TABLE ankle_breaker.competition_checklists (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    competition_id  BIGINT       NOT NULL REFERENCES ankle_breaker.competitions (id) ON DELETE CASCADE,
    phase           VARCHAR(12)  NOT NULL CHECK (phase IN ('departure', 'before_game', 'after_game')),
    title           VARCHAR(100) NOT NULL,
    note            VARCHAR(255),
    sort_order      INTEGER      NOT NULL,
    checked_by      BIGINT       REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    checked_at      TIMESTAMPTZ
);

CREATE TABLE ankle_breaker.competition_timeline (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    competition_id  BIGINT       NOT NULL REFERENCES ankle_breaker.competitions (id) ON DELETE CASCADE,
    event_date      DATE         NOT NULL,
    event_time      TIME,
    kind            VARCHAR(10)  NOT NULL CHECK (kind IN ('gather', 'warmup', 'game', 'rest', 'etc')),
    title           VARCHAR(100) NOT NULL,
    description     VARCHAR(255),
    opponent        VARCHAR(100),
    court_name      VARCHAR(50),
    round           VARCHAR(20)
);
CREATE INDEX competition_timeline_idx ON ankle_breaker.competition_timeline (competition_id, event_date, event_time);

-- 참가 선수 (로스터에서 불러온 뒤 빼거나 바꿀 수 있다). 참가비는 납부 확인할 때 금액을 남긴다.
CREATE TABLE ankle_breaker.competition_players (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    competition_id   BIGINT       NOT NULL REFERENCES ankle_breaker.competitions (id) ON DELETE CASCADE,
    member_id        BIGINT       NOT NULL REFERENCES ankle_breaker.members (id),
    roster_id        BIGINT       REFERENCES ankle_breaker.rosters (id) ON DELETE SET NULL,
    back_number      SMALLINT,
    position         VARCHAR(2)   CHECK (position IN ('PG', 'SG', 'SF', 'PF', 'C')),
    fee_status       VARCHAR(10)  NOT NULL DEFAULT 'waiting' CHECK (fee_status IN ('waiting', 'completed', 'exempt')),
    fee_amount       INTEGER,
    fee_paid_on      DATE,
    fee_paid_method  VARCHAR(10)  CHECK (fee_paid_method IN ('toss', 'transfer', 'card', 'cash')),
    payment_id       BIGINT,
    uses_shuttle     BOOLEAN      NOT NULL DEFAULT false,
    UNIQUE (competition_id, member_id)
);

CREATE TABLE ankle_breaker.competition_companions (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    competition_id   BIGINT       NOT NULL REFERENCES ankle_breaker.competitions (id) ON DELETE CASCADE,
    player_id        BIGINT       NOT NULL REFERENCES ankle_breaker.competition_players (id) ON DELETE CASCADE,
    name             VARCHAR(50)  NOT NULL,
    phone            VARCHAR(20),
    fee_status       VARCHAR(10)  NOT NULL DEFAULT 'waiting' CHECK (fee_status IN ('waiting', 'completed', 'exempt')),
    fee_amount       INTEGER,
    fee_paid_on      DATE,
    fee_paid_method  VARCHAR(10)  CHECK (fee_paid_method IN ('toss', 'transfer', 'card', 'cash')),
    uses_shuttle     BOOLEAN      NOT NULL DEFAULT false
);

-- 기록지: 팀 스코어(쿼터 1~4, OT1.. ) + 선수 쿼터 기록. 득점은 계산한다(3점×3 + 2점×2 + 자유투).
CREATE TABLE ankle_breaker.game_team_scores (
    timeline_id  BIGINT      NOT NULL REFERENCES ankle_breaker.competition_timeline (id) ON DELETE CASCADE,
    is_our_team  BOOLEAN     NOT NULL,
    period       VARCHAR(4)  NOT NULL,
    points       SMALLINT    NOT NULL CHECK (points >= 0),
    PRIMARY KEY (timeline_id, is_our_team, period)
);

CREATE TABLE ankle_breaker.game_player_stats (
    timeline_id  BIGINT      NOT NULL REFERENCES ankle_breaker.competition_timeline (id) ON DELETE CASCADE,
    player_id    BIGINT      NOT NULL REFERENCES ankle_breaker.competition_players (id) ON DELETE CASCADE,
    period       VARCHAR(4)  NOT NULL,
    oreb SMALLINT NOT NULL DEFAULT 0, dreb SMALLINT NOT NULL DEFAULT 0, blk SMALLINT NOT NULL DEFAULT 0,
    stl  SMALLINT NOT NULL DEFAULT 0, tov  SMALLINT NOT NULL DEFAULT 0, pf  SMALLINT NOT NULL DEFAULT 0,
    fg3a SMALLINT NOT NULL DEFAULT 0, fg3m SMALLINT NOT NULL DEFAULT 0,
    fg2a SMALLINT NOT NULL DEFAULT 0, fg2m SMALLINT NOT NULL DEFAULT 0,
    fta  SMALLINT NOT NULL DEFAULT 0, ftm  SMALLINT NOT NULL DEFAULT 0,
    ast  SMALLINT NOT NULL DEFAULT 0,
    points SMALLINT GENERATED ALWAYS AS (fg3m * 3 + fg2m * 2 + ftm) STORED,
    PRIMARY KEY (timeline_id, player_id, period),
    CHECK (fg3m <= fg3a AND fg2m <= fg2a AND ftm <= fta),
    CHECK (LEAST(oreb, dreb, blk, stl, tov, pf, fg3a, fg3m, fg2a, fg2m, fta, ftm, ast) >= 0)
);

-- 수입・지출: 대회 참가비는 기본 카테고리(competition_fee). 메시지: 토스 전 계좌 안내 (27)
INSERT INTO ankle_breaker.message_templates (trigger_code, title, channel, feature, description, variables, sort_order) VALUES
    ('MATCH_FEE_GUIDE', '대회 참가비 계좌 입금 안내', 'ata', '12 대회', '수동(대회비 공지)', '{대회명,이름,참가비,동반자참가비,입금계좌}', 19)
ON CONFLICT (trigger_code) DO NOTHING;
UPDATE ankle_breaker.message_templates SET variables = '{대회명,이름,금액}' WHERE trigger_code = 'MATCH_FEE_PAID';
UPDATE ankle_breaker.message_templates SET variables = '{대회명,일시,장소,집결시간,준비물,공지사항}' WHERE trigger_code = 'MATCH_NOTICE';
