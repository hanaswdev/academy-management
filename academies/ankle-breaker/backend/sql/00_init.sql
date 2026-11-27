-- ankle_breaker 학원 스키마 초기화: 스키마, 마이그레이션 이력, updated_at 트리거 함수
-- 적용: flask --app app init-db (적용한 파일은 ankle_breaker.schema_migrations에 기록된다)

CREATE SCHEMA IF NOT EXISTS ankle_breaker;

CREATE TABLE IF NOT EXISTS ankle_breaker.schema_migrations (
    filename    VARCHAR(255) PRIMARY KEY,
    applied_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION ankle_breaker.set_updated_at() RETURNS trigger AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
