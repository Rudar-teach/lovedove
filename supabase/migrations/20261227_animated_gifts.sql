-- Love Dove animated gifts: Miss Meter styles + Forever Bouquet birthday template.
-- Additive and idempotent. Existing rows keep their current behavior through defaults.

ALTER TABLE missed_you_entries
  ADD COLUMN IF NOT EXISTS animation_style TEXT NOT NULL DEFAULT 'digital-rose';

DO $$ BEGIN
  ALTER TABLE missed_you_entries
    ADD CONSTRAINT missed_you_entries_animation_style_check
    CHECK (animation_style IN ('digital-rose', 'heart-constellation', 'petal-shower'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE birthday_sites
  ADD COLUMN IF NOT EXISTS gift_animation TEXT,
  ADD COLUMN IF NOT EXISTS gift_palette TEXT;

DO $$ BEGIN
  ALTER TABLE birthday_sites
    ADD CONSTRAINT birthday_sites_gift_animation_check
    CHECK (gift_animation IS NULL OR gift_animation IN ('forever-bouquet'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE birthday_sites
    ADD CONSTRAINT birthday_sites_gift_palette_check
    CHECK (gift_palette IS NULL OR gift_palette IN ('rose', 'lavender', 'sunset', 'mint'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Realtime accelerates Miss Meter delivery; polling remains the fallback.
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE missed_you_entries;
EXCEPTION WHEN duplicate_object THEN NULL;
WHEN undefined_object THEN NULL; END $$;

COMMENT ON COLUMN missed_you_entries.animation_style IS
  'Reusable Love Dove gift animation style chosen by the sender.';
COMMENT ON COLUMN birthday_sites.gift_animation IS
  'Optional animated gift template, currently forever-bouquet.';
COMMENT ON COLUMN birthday_sites.gift_palette IS
  'Palette for the optional animated gift template.';
