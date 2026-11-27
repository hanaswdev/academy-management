CREATE TABLE settings (
    key         VARCHAR(50) PRIMARY KEY,
    value       JSONB       NOT NULL,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by  BIGINT      REFERENCES admin_users (id) ON DELETE SET NULL
);

CREATE TRIGGER settings_updated_at BEFORE UPDATE ON settings
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

INSERT INTO settings (key, value) VALUES
    ('maintenance', '{"enabled": false, "message": "", "starts_at": null, "ends_at": null}'),
    ('academy_defaults', '{"status": "active", "sport": ""}');
