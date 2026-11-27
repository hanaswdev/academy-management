CREATE TABLE access_logs (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    academy_id   BIGINT       NOT NULL REFERENCES academies (id),
    user_id      VARCHAR(100) NOT NULL,
    event_type   VARCHAR(10)  NOT NULL CHECK (event_type IN ('login', 'logout')),
    occurred_at  TIMESTAMPTZ  NOT NULL,
    ip           INET,
    user_agent   TEXT,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX access_logs_academy_occurred_idx ON access_logs (academy_id, occurred_at DESC);
CREATE INDEX access_logs_occurred_idx ON access_logs (occurred_at);
