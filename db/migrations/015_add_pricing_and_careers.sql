-- Prices, job openings and the last known exchange rates, each saved as one document
CREATE TABLE IF NOT EXISTS site_settings (
    key VARCHAR(50) PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- CV, portfolio or profile of someone who applies for a job
ALTER TABLE leads ADD COLUMN IF NOT EXISTS link VARCHAR(500);
