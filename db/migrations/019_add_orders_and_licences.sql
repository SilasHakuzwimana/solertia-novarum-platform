-- Paid products: orders paid by mobile money or bank transfer and confirmed in the dashboard,
-- the licence keys they pay for, and the devices each key is activated on.

CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    -- What the customer quotes with their payment, such as SN-7K3Q9A
    reference VARCHAR(12) NOT NULL UNIQUE,
    -- What was bought, as it was when ordered: later price changes do not touch it
    product_slug VARCHAR(60) NOT NULL,
    product_name VARCHAR(80) NOT NULL,
    model VARCHAR(10) NOT NULL CHECK (model IN ('one-time', 'yearly')),
    quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 100),
    unit_price INTEGER NOT NULL CHECK (unit_price > 0),
    amount INTEGER NOT NULL CHECK (amount > 0),
    seats INTEGER NOT NULL CHECK (seats BETWEEN 1 AND 1000),
    method VARCHAR(20) NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(30),
    organization VARCHAR(255),
    locale VARCHAR(5) NOT NULL DEFAULT 'en',
    status VARCHAR(20) NOT NULL DEFAULT 'awaiting-payment' CHECK (status IN ('awaiting-payment', 'paid', 'cancelled')),
    -- The transaction ID from the MoMo message or bank statement, entered by whoever confirmed the payment
    payment_reference VARCHAR(100),
    confirmed_by VARCHAR(255),
    confirmed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS orders_status_created ON orders (status, created_at DESC);
CREATE INDEX IF NOT EXISTS orders_email ON orders (lower(email));

CREATE TABLE IF NOT EXISTS licences (
    id SERIAL PRIMARY KEY,
    -- Only a hash: a copy of the database cannot be used to activate anything
    key_hash CHAR(64) NOT NULL UNIQUE,
    -- The last characters, so staff and customers can tell keys apart
    key_hint VARCHAR(5) NOT NULL,
    order_id INTEGER REFERENCES orders (id) ON DELETE SET NULL,
    product_slug VARCHAR(60) NOT NULL,
    email VARCHAR(255) NOT NULL,
    seats INTEGER NOT NULL CHECK (seats BETWEEN 1 AND 1000),
    -- Null for a one-time purchase, which never expires
    expires_at TIMESTAMPTZ,
    status VARCHAR(10) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS licences_email ON licences (lower(email));
CREATE INDEX IF NOT EXISTS licences_product ON licences (product_slug);

-- A yearly order may renew a key the customer already has, instead of buying a new one
ALTER TABLE orders ADD COLUMN IF NOT EXISTS renews_licence_id INTEGER REFERENCES licences (id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS licence_devices (
    licence_id INTEGER NOT NULL REFERENCES licences (id) ON DELETE CASCADE,
    -- Chosen by the app, stable for one installation
    device_id VARCHAR(64) NOT NULL,
    name VARCHAR(100) NOT NULL DEFAULT '',
    activated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (licence_id, device_id)
);

-- How each product is sold: free, a one-time purchase or a yearly licence, per key, in RWF
ALTER TABLE products ADD COLUMN IF NOT EXISTS price_model VARCHAR(10) NOT NULL DEFAULT 'free'
    CHECK (price_model IN ('free', 'one-time', 'yearly'));
ALTER TABLE products ADD COLUMN IF NOT EXISTS price INTEGER NOT NULL DEFAULT 0 CHECK (price >= 0);
ALTER TABLE products ADD COLUMN IF NOT EXISTS seats INTEGER NOT NULL DEFAULT 1 CHECK (seats BETWEEN 1 AND 1000);
