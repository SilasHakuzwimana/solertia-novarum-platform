-- The same announcement in other languages, such as {"fr": "..."}. English stays in "text".
ALTER TABLE announcements ADD COLUMN IF NOT EXISTS translations JSONB NOT NULL DEFAULT '{}';
