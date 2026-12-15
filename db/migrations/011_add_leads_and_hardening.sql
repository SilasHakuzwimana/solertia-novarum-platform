-- Contact messages and product interest (Umuhanda Prep, Educatum)
CREATE TABLE IF NOT EXISTS leads (
    id SERIAL PRIMARY KEY,
    kind VARCHAR(20) NOT NULL DEFAULT 'contact',
    product VARCHAR(50),
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(30),
    organization VARCHAR(255),
    role VARCHAR(100),
    subject VARCHAR(255),
    message TEXT,
    status VARCHAR(50) DEFAULT 'pending',
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_leads_status ON leads (status);
CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads (created_at);

ALTER TABLE partnerships ADD COLUMN IF NOT EXISTS phone VARCHAR(30);
ALTER TABLE partnerships ADD COLUMN IF NOT EXISTS timeline VARCHAR(100);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS phone VARCHAR(30);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS placement VARCHAR(100);

-- The OTP service has always written a type; the original table never had the column.
ALTER TABLE admin_otp ADD COLUMN IF NOT EXISTS type VARCHAR(30) DEFAULT 'login';
ALTER TABLE admin_otp ADD COLUMN IF NOT EXISTS attempts INTEGER NOT NULL DEFAULT 0;
