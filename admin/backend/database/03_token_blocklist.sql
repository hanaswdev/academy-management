CREATE TABLE token_blocklist (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    jti            VARCHAR(64) NOT NULL,
    token_type     VARCHAR(10) NOT NULL CHECK (token_type IN ('access', 'refresh')),
    admin_user_id  BIGINT      REFERENCES admin_users (id) ON DELETE CASCADE,
    expires_at     TIMESTAMPTZ NOT NULL,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT token_blocklist_jti_uq UNIQUE (jti)
);

CREATE INDEX token_blocklist_expires_idx ON token_blocklist (expires_at);
