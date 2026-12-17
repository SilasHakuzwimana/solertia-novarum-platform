-- One row per product, so each is saved on its own and the catalog can grow.
-- Products written in the code (Umuhanda Prep, Educatum) have a row once changed in the dashboard, with no details.
CREATE TABLE IF NOT EXISTS products (
    slug VARCHAR(60) PRIMARY KEY,
    position INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'development' CHECK (status IN ('development', 'available', 'hidden')),
    link VARCHAR(300) NOT NULL DEFAULT '',
    category VARCHAR(30) NOT NULL DEFAULT 'utilities',
    details JSONB,
    downloads JSONB NOT NULL DEFAULT '[]',
    notes TEXT NOT NULL DEFAULT '',
    -- Raised by every save, so two people editing the same product cannot overwrite each other unnoticed
    version INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS products_position ON products (position, slug);

-- Products saved by the earlier dashboard, as one document
INSERT INTO products (slug, position, status, link, category, details)
SELECT
    e->>'slug',
    (n - 1)::int,
    e->>'status',
    COALESCE(e->>'link', ''),
    CASE WHEN e->>'slug' IN ('umuhanda-prep', 'educatum') THEN 'education' ELSE 'utilities' END,
    CASE WHEN e->>'slug' IN ('umuhanda-prep', 'educatum') THEN NULL ELSE e->'details' END
FROM site_settings s, jsonb_array_elements(s.value) WITH ORDINALITY AS t(e, n)
WHERE s.key = 'products' AND jsonb_typeof(s.value) = 'array'
ON CONFLICT (slug) DO NOTHING;
DELETE FROM site_settings WHERE key = 'products';

-- Downloads per file per day: one row a day, however many people download
CREATE TABLE IF NOT EXISTS download_counts (
    product_slug VARCHAR(60) NOT NULL,
    file_id VARCHAR(24) NOT NULL,
    day DATE NOT NULL DEFAULT CURRENT_DATE,
    count INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (product_slug, file_id, day)
);
