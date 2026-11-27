-- 카테고리 아이콘 (02_MENUS.md). 왼쪽 메뉴는 카테고리 줄에 아이콘을 그리고 메뉴 줄은 글만 그리므로,
-- 아이콘은 메뉴가 아니라 카테고리에 둔다. branch_menus.category_icon은 같은 카테고리 안에서 같은 값이다(category_order처럼).
-- (07이 먼저 적용되었어도 마이그레이션은 파일 이름으로 관리하므로 괜찮다)

ALTER TABLE ankle_breaker.menus ADD COLUMN default_category_icon VARCHAR(50) NOT NULL DEFAULT 'folder';

UPDATE ankle_breaker.menus SET default_category_icon = CASE default_category
    WHEN '대시보드'   THEN 'layout-dashboard'
    WHEN '메시지'     THEN 'message-square'
    WHEN '코칭스태프' THEN 'users'
    WHEN '회원관리'   THEN 'user-round'
    WHEN '유니폼'     THEN 'shirt'
    WHEN '수업관리'   THEN 'book-open'
    WHEN '대회・시합' THEN 'trophy'
    WHEN '렌탈'       THEN 'calendar-check'
    WHEN '홍보'       THEN 'megaphone'
    WHEN '시설'       THEN 'building-2'
    WHEN '차량'       THEN 'car'
    WHEN '설정'       THEN 'settings'
    ELSE 'folder' END;

ALTER TABLE ankle_breaker.branch_menus ADD COLUMN category_icon VARCHAR(50);

-- 지점별 카테고리마다 첫 메뉴의 기본 카테고리 아이콘으로 채운다
UPDATE ankle_breaker.branch_menus bm
   SET category_icon = first_icon.icon
  FROM (
        SELECT DISTINCT ON (b.branch_id, b.category) b.branch_id, b.category, m.default_category_icon AS icon
          FROM ankle_breaker.branch_menus b
          JOIN ankle_breaker.menus m ON m.id = b.menu_id
         ORDER BY b.branch_id, b.category, b.sort_order, b.id
       ) first_icon
 WHERE bm.branch_id = first_icon.branch_id AND bm.category = first_icon.category;
