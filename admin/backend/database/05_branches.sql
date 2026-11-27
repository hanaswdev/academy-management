CREATE TABLE branches (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academy_id      BIGINT       NOT NULL REFERENCES academies (id),
    name            VARCHAR(100) NOT NULL,
    address         VARCHAR(255) NOT NULL,
    phone           VARCHAR(20),
    manager         VARCHAR(50),
    business_hours  VARCHAR(255),
    status          VARCHAR(10)  NOT NULL DEFAULT 'active',
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT branches_academy_name_uq UNIQUE (academy_id, name),
    CONSTRAINT branches_status_ck CHECK (status IN ('active', 'inactive'))
);

CREATE TRIGGER branches_updated_at BEFORE UPDATE ON branches
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
