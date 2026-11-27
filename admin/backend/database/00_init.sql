-- 실행 전 `flask init-db`가 관리자 스키마를 만들고 search_path를 해당 스키마로 지정한다.
-- 따라서 이 디렉터리의 SQL 파일은 스키마 이름을 직접 쓰지 않는다.

CREATE TABLE IF NOT EXISTS schema_migrations (
    filename    VARCHAR(255) PRIMARY KEY,
    applied_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
