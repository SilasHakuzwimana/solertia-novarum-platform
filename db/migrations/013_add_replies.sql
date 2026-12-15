-- Emails staff send from the dashboard inbox. record_id is empty for a new email to someone who never wrote in.
CREATE TABLE IF NOT EXISTS replies (
    id SERIAL PRIMARY KEY,
    resource VARCHAR(20) CHECK (resource IN ('partnerships', 'applications', 'leads')),
    record_id INTEGER,
    to_email VARCHAR(255) NOT NULL,
    subject VARCHAR(255) NOT NULL,
    body TEXT NOT NULL,
    sent_by VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_replies_record ON replies (resource, record_id);
