CREATE TABLE academies (
    id                     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    business_no            CHAR(10)     NOT NULL,
    name                   VARCHAR(100) NOT NULL,
    slug                   VARCHAR(63)  NOT NULL,
    sport                  VARCHAR(50),
    emblem_path            VARCHAR(255),
    photo_path             VARCHAR(255),
    representative         VARCHAR(50)  NOT NULL,
    phone                  VARCHAR(20),
    mobile                 VARCHAR(20),
    email                  VARCHAR(255) NOT NULL,
    address                VARCHAR(255),
    homepage               VARCHAR(255),
    status                 VARCHAR(10)  NOT NULL DEFAULT 'active',
    solapi_api_key_enc     TEXT,
    solapi_api_secret_enc  TEXT,
    pg_info                JSONB,
    note                   TEXT,
    api_key_prefix         VARCHAR(16),
    api_key_hash           CHAR(64),
    api_key_issued_at      TIMESTAMPTZ,
    created_at             TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at             TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT academies_slug_uq UNIQUE (slug),
    CONSTRAINT academies_business_no_uq UNIQUE (business_no),
    CONSTRAINT academies_status_ck CHECK (status IN ('active', 'inactive')),
    CONSTRAINT academies_slug_ck CHECK (slug ~ '^[a-z][a-z-]{0,61}[a-z]$' AND slug NOT LIKE '%--%'),
    CONSTRAINT academies_business_no_ck CHECK (business_no ~ '^[0-9]{10}$')
);

CREATE INDEX academies_status_idx ON academies (status);
CREATE INDEX academies_created_at_idx ON academies (created_at DESC);

CREATE TRIGGER academies_updated_at BEFORE UPDATE ON academies
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
