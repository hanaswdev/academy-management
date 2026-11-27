CREATE TABLE menu_logs (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academy_id    BIGINT       NOT NULL REFERENCES academies (id),
    user_id       VARCHAR(100) NOT NULL,
    menu_path     VARCHAR(255) NOT NULL,
    accessed_at   TIMESTAMPTZ  NOT NULL,
    duration_sec  INTEGER      CHECK (duration_sec IS NULL OR duration_sec >= 0),
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX menu_logs_academy_accessed_idx ON menu_logs (academy_id, accessed_at DESC);
CREATE INDEX menu_logs_accessed_idx ON menu_logs (accessed_at);
