-- Product pictures and client photos uploaded in the dashboard, served from /api/site/images/<id>.
-- Pictures nothing refers to any more are deleted a day after they were uploaded.
CREATE TABLE IF NOT EXISTS site_images (
    id SERIAL PRIMARY KEY,
    mime VARCHAR(20) NOT NULL,
    data BYTEA NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
