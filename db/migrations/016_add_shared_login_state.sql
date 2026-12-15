-- Login steps and attempt counts shared by every server instance, so the site can run on
-- hosts that start and stop instances on demand (Vercel, for example).
CREATE TABLE IF NOT EXISTS admin_tickets (
    token CHAR(64) PRIMARY KEY,
    purpose VARCHAR(20) NOT NULL,
    email VARCHAR(255) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_tickets_expires_at ON admin_tickets (expires_at);

CREATE TABLE IF NOT EXISTS rate_limits (
    key VARCHAR(150) PRIMARY KEY,
    hits INTEGER NOT NULL,
    resets_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_resets_at ON rate_limits (resets_at);
