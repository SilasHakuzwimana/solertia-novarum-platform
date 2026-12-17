-- Mobile money payments collected through pawaPay. One order can need several tries: a customer
-- who misses the PIN prompt pays again with a new deposit, and every try is kept.

CREATE TABLE IF NOT EXISTS deposits (
    -- Chosen by us before asking pawaPay, so a lost answer can still be looked up
    id UUID PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    provider VARCHAR(30) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    amount INTEGER NOT NULL CHECK (amount > 0),
    -- pawaPay's word for it: ACCEPTED, PROCESSING, IN_RECONCILIATION, COMPLETED, FAILED, REJECTED,
    -- or UNKNOWN while its answer is lost (then the status check decides)
    status VARCHAR(20) NOT NULL,
    failure_code VARCHAR(40),
    provider_transaction_id VARCHAR(100),
    checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS deposits_order ON deposits (order_id, created_at DESC);
