-- 메뉴 (02_MENUS.md)
-- menus: 구현된 페이지 마스터(학원 공통, 개발자가 SQL로 등록). path는 프론트엔드 화면 경로와 같아야 한다.
-- branch_menus: 지점별 배치(카테고리・순서・아이콘・활성). 지점에 행이 없으면 menus의 기본값으로 채운다.
-- menu_permissions: 지점별 스태프 메뉴 권한. 원장(owner)은 대상이 아니다(늘 전 메뉴 접근).

CREATE TABLE ankle_breaker.menus (
    id                      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code                    VARCHAR(50)  NOT NULL UNIQUE,
    name                    VARCHAR(100) NOT NULL,
    path                    VARCHAR(255) NOT NULL UNIQUE,
    icon                    VARCHAR(50)  NOT NULL,
    description             TEXT,
    spec_file               VARCHAR(100),
    default_category        VARCHAR(50)  NOT NULL,
    default_category_order  INTEGER      NOT NULL,
    default_sort_order      INTEGER      NOT NULL,
    created_at              TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TRIGGER menus_updated_at BEFORE UPDATE ON ankle_breaker.menus
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

CREATE TABLE ankle_breaker.branch_menus (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id       BIGINT       NOT NULL REFERENCES admin.branches (id),
    menu_id         BIGINT       NOT NULL REFERENCES ankle_breaker.menus (id),
    category        VARCHAR(50)  NOT NULL,
    category_order  INTEGER      NOT NULL,
    sort_order      INTEGER      NOT NULL,
    name_override   VARCHAR(100),
    icon            VARCHAR(50),
    is_active       BOOLEAN      NOT NULL DEFAULT true,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (branch_id, menu_id)
);

CREATE TRIGGER branch_menus_updated_at BEFORE UPDATE ON ankle_breaker.branch_menus
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

CREATE TABLE ankle_breaker.menu_permissions (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id   BIGINT      NOT NULL REFERENCES admin.branches (id),
    staff_id    BIGINT      NOT NULL REFERENCES ankle_breaker.staff (id) ON DELETE CASCADE,
    menu_id     BIGINT      NOT NULL REFERENCES ankle_breaker.menus (id),
    created_by  BIGINT      REFERENCES ankle_breaker.staff (id),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (branch_id, staff_id, menu_id)
);

CREATE INDEX menu_permissions_staff_idx ON ankle_breaker.menu_permissions (staff_id, branch_id);

CREATE TABLE ankle_breaker.menu_permission_logs (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id   BIGINT      NOT NULL,
    staff_id    BIGINT      NOT NULL,
    menu_id     BIGINT      NOT NULL,
    action      VARCHAR(10) NOT NULL CHECK (action IN ('grant', 'revoke')),
    changed_by  BIGINT,
    changed_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX menu_permission_logs_branch_idx ON ankle_breaker.menu_permission_logs (branch_id, changed_at DESC);

INSERT INTO ankle_breaker.menus
    (code, name, path, icon, description, spec_file, default_category, default_category_order, default_sort_order)
VALUES
    ('dashboard_overview', '운영현황', '/dashboard/overview', 'layout-dashboard', '전반적인 운영 현황', '30_DASHBOARD', '대시보드', 1, 1),
    ('dashboard_schedule', '학원일정', '/dashboard/schedule', 'calendar-days', '캘린더 기반 학원 일정', '29_SCHEDULE', '대시보드', 1, 2),
    ('dashboard_finance', '수입・지출', '/dashboard/finance', 'wallet', '입・출금 현황', '28_FINANCE', '대시보드', 1, 3),
    ('message_templates', '메시지 관리', '/message/templates', 'message-square-text', '솔라피 API로 보낼 항목별 메시지 템플릿을 만들고 관리한다', '27_MESSAGE_TEMPLATES', '메시지', 2, 1),
    ('message_history', '발송현황', '/message/history', 'send', '솔라피 API로 발송한 메시지를 조회한다', '26_MESSAGE_HISTORY', '메시지', 2, 2),
    ('coach_emergency_contacts', '긴급연락처', '/coach/emergency-contacts', 'siren', '긴급 연락처 조회', '25_EMERGENCY', '코칭스태프', 3, 1),
    ('coach_students', '수강생', '/coach/students', 'user-check', '수강생 출석을 체크하고 레슨 정보를 작성한다', '24_COACH_STUDENTS', '코칭스태프', 3, 2),
    ('coach_schedule', '일정', '/coach/schedule', 'calendar-clock', '레슨・대회 일정 조회 및 코치 일정 등록', '23_COACH_SCHEDULE', '코칭스태프', 3, 3),
    ('coach_facility_inspection', '시설 점검', '/coach/facility-inspection', 'clipboard-check', '체육관 시설 점검', '22_FACILITY_INSPECTION', '코칭스태프', 3, 4),
    ('coach_shuttle', '셔틀', '/coach/shuttle', 'bus', '셔틀 일정・탑승 확인, 안전수칙, 차량 정비 체크・정비 일정, 정비 업체 조회', '21_SHUTTLE', '코칭스태프', 3, 5),
    ('member_counsel', '상담', '/member/counsel', 'messages-square', '상담 정보를 관리한다', '20_COUNSEL', '회원관리', 4, 1),
    ('member_members', '멤버・등록', '/member/members', 'users', '멤버 정보와 수강 등록을 관리한다', '19_MEMBERS', '회원관리', 4, 2),
    ('uniform', '유니폼・백넘버 관리', '/uniform', 'shirt', '유니폼・백넘버 판매를 관리한다', '18_UNIFORM', '유니폼', 5, 1),
    ('class_schedule', '수업시간표', '/class/schedule', 'calendar-range', '수업 시간표를 관리한다', '17_CLASS_SCHEDULE', '수업관리', 6, 1),
    ('class_group', '그룹 수업', '/class/group', 'users-round', '그룹 수업을 구성한다', '16_CLASS_GROUP', '수업관리', 6, 2),
    ('class_pricing', '가격', '/class/pricing', 'badge-dollar-sign', '수업 가격을 관리한다', '15_CLASS_PRICING', '수업관리', 6, 3),
    ('class_discounts', '할인', '/class/discounts', 'percent', '할인 정책을 관리한다', '14_CLASS_DISCOUNTS', '수업관리', 6, 4),
    ('class_curriculum', '커리큘럼', '/class/curriculum', 'book-open', '커리큘럼을 관리한다', '13_CLASS_CURRICULUM', '수업관리', 6, 5),
    ('competition_matches', '대회・시합', '/competition/matches', 'trophy', '대회 및 시합을 관리한다', '12_COMPETITION_MATCHES', '대회・시합', 7, 1),
    ('competition_rosters', '선수관리', '/competition/rosters', 'id-card', '선수 정보를 등록, 관리한다', '11_ROSTERS', '대회・시합', 7, 2),
    ('rental_reservations', '예약현황', '/rental/reservations', 'calendar-check', '코트 렌탈 예약 현황을 관리한다', '10_RENTAL_RESERVATIONS', '렌탈', 8, 1),
    ('rental_management', '가격표・이용수칙', '/rental/management', 'receipt-text', '코트 렌탈 가격표와 이용수칙을 관리한다', '09_RENTAL_MANAGEMENT', '렌탈', 8, 2),
    ('promotion_brochures', '전단지', '/promotion/brochures', 'newspaper', '전단지 제작・배포・비용을 관리한다', '08_BROCHURES', '홍보', 9, 1),
    ('promotion_banners', '현수막', '/promotion/banners', 'flag', '현수막 제작・설치・비용을 관리한다', '07_BANNERS', '홍보', 9, 2),
    ('facility_checklist', '시설관리', '/facility/checklist', 'list-checks', '시설 점검 목록을 관리한다', '06_FACILITY_CHECKLIST', '시설', 10, 1),
    ('facility_courts', '코트', '/facility/courts', 'land-plot', '코트를 구분하고 관리한다', '05_COURTS', '시설', 10, 2),
    ('vehicle_management', '차량관리', '/vehicle/management', 'car', '운행 안전 수칙, 학원 차량・보험, 정비 항목, 정비 업체를 관리한다', '04_VEHICLE', '차량', 11, 1),
    ('settings_staff', '스태프 관리', '/settings/staff', 'user-cog', '스태프를 관리한다', '03_STAFF', '설정', 12, 1),
    ('settings_menus', '메뉴 관리', '/settings/menus', 'menu', '메뉴를 구성하고 권한을 부여한다', '02_MENUS', '설정', 12, 2),
    ('settings_branches', '지점 관리', '/settings/branches', 'building-2', '지점을 관리한다', '01_BRANCH', '설정', 12, 3)
;
