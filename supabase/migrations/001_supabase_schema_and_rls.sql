-- =============================================================================
-- SAK Glow & Wellness — Complete Supabase PostgreSQL Schema & RLS Policies
-- =============================================================================
-- Run this script once in the Supabase Dashboard -> SQL Editor.
-- Safe to re-run (uses IF NOT EXISTS / CREATE OR REPLACE / DROP POLICY IF EXISTS).
-- =============================================================================

-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Admin Allowlist Table (Strictly keyed by auth.users UUID, NEVER email/metadata)
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  role TEXT NOT NULL DEFAULT 'admin' CHECK (role = 'admin'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.admin_users IS
  'Trusted administrator UUID allowlist. Only service_role or SQL Editor can modify rows.';

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

-- Users can only read their own row to check whether they are an authorized admin.
-- Zero public or authenticated write policies exist on admin_users.
DROP POLICY IF EXISTS "admin_users_select_own" ON public.admin_users;
CREATE POLICY "admin_users_select_own"
  ON public.admin_users
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- 3. Authoritative Server-Side Admin Check Function (SECURITY DEFINER)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.admin_users au
      JOIN auth.users u ON u.id = au.user_id
      WHERE au.user_id = auth.uid()
        AND au.role = 'admin'
        AND u.email_confirmed_at IS NOT NULL
        AND lower(coalesce(u.email, '')) = 'mouryaji9893@gmail.com'
    );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

-- 4. Shared updated_at Trigger Function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 5. Leads Table
CREATE TABLE IF NOT EXISTS public.leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NULL,
  city TEXT NULL,
  state TEXT NULL,
  interest TEXT NOT NULL,
  message TEXT NULL,
  status TEXT NOT NULL DEFAULT 'New',
  age_confirmed BOOLEAN NOT NULL DEFAULT false,
  consent BOOLEAN NOT NULL DEFAULT true,
  source_external_id TEXT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT leads_name_length_chk CHECK (char_length(btrim(name)) BETWEEN 2 AND 100),
  CONSTRAINT leads_phone_indian_chk CHECK (phone ~ '^[6-9][0-9]{9}$'),
  CONSTRAINT leads_email_chk CHECK (
    email IS NULL OR (char_length(email) <= 150 AND email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$')
  ),
  CONSTRAINT leads_city_length_chk CHECK (city IS NULL OR char_length(btrim(city)) BETWEEN 1 AND 80),
  CONSTRAINT leads_state_length_chk CHECK (state IS NULL OR char_length(btrim(state)) <= 80),
  CONSTRAINT leads_message_length_chk CHECK (message IS NULL OR char_length(message) <= 1000),
  CONSTRAINT leads_interest_chk CHECK (
    interest IN (
      'Work From Home Business Opportunity',
      'Work From Home Opportunity',
      'Product Information',
      'Both'
    )
  ),
  CONSTRAINT leads_status_chk CHECK (
    status IN (
      'New',
      'Contacted',
      'Interested',
      'Follow-up',
      'Converted',
      'Not Interested'
    )
  ),
  CONSTRAINT leads_consent_chk CHECK (consent = true),
  CONSTRAINT leads_adult_age_chk CHECK (
    interest NOT IN (
      'Work From Home Business Opportunity',
      'Work From Home Opportunity',
      'Both'
    )
    OR age_confirmed = true
  )
);

-- Indexes for fast Admin Dashboard sorting, filtering & search
CREATE INDEX IF NOT EXISTS idx_leads_created_at ON public.leads (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_status ON public.leads (status);
CREATE INDEX IF NOT EXISTS idx_leads_interest ON public.leads (interest);
CREATE INDEX IF NOT EXISTS idx_leads_phone ON public.leads (phone);

DROP TRIGGER IF EXISTS trg_leads_updated_at ON public.leads;
CREATE TRIGGER trg_leads_updated_at
  BEFORE UPDATE ON public.leads
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 6. Server-Side Daily Duplicate Submission Guard (Protects leads from public reads)
CREATE TABLE IF NOT EXISTS public.lead_deduplication (
  phone TEXT NOT NULL,
  submission_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (phone, submission_date)
);

ALTER TABLE public.lead_deduplication ENABLE ROW LEVEL SECURITY;
-- Zero RLS policies on lead_deduplication: completely private to the trigger below.

CREATE OR REPLACE FUNCTION public.enforce_lead_daily_dedup()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today DATE;
BEGIN
  -- Historical imports with source_external_id skip the same-day spam guard.
  IF NEW.source_external_id IS NOT NULL THEN
    RETURN NEW;
  END IF;

  v_today := (now() AT TIME ZONE 'Asia/Kolkata')::date;

  INSERT INTO public.lead_deduplication (phone, submission_date)
  VALUES (NEW.phone, v_today);

  RETURN NEW;
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'DUPLICATE_DAILY_LEAD: An enquiry with this mobile number was already submitted today.'
      USING ERRCODE = '23505';
END;
$$;

DROP TRIGGER IF EXISTS trg_leads_daily_dedup ON public.leads;
CREATE TRIGGER trg_leads_daily_dedup
  BEFORE INSERT ON public.leads
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_lead_daily_dedup();

-- 7. Leads Row Level Security (RLS)
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

-- Public visitors (anon) and logged-in non-admins can ONLY INSERT valid new leads.
-- They can NEVER SELECT, UPDATE, or DELETE any lead row.
DROP POLICY IF EXISTS "leads_public_insert_only" ON public.leads;
CREATE POLICY "leads_public_insert_only"
  ON public.leads
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'New'
    AND consent = true
    AND source_external_id IS NULL
    AND char_length(btrim(name)) BETWEEN 2 AND 100
    AND phone ~ '^[6-9][0-9]{9}$'
    AND (email IS NULL OR char_length(email) <= 150)
    AND (city IS NULL OR char_length(btrim(city)) BETWEEN 1 AND 80)
    AND (state IS NULL OR char_length(btrim(state)) <= 80)
    AND (message IS NULL OR char_length(message) <= 1000)
    AND interest IN (
      'Work From Home Business Opportunity',
      'Work From Home Opportunity',
      'Product Information',
      'Both'
    )
    AND (
      interest NOT IN (
        'Work From Home Business Opportunity',
        'Work From Home Opportunity',
        'Both'
      )
      OR age_confirmed = true
    )
  );

-- Only verified admins in public.admin_users can read, edit, or delete leads.
DROP POLICY IF EXISTS "leads_admin_select" ON public.leads;
CREATE POLICY "leads_admin_select"
  ON public.leads
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "leads_admin_update" ON public.leads;
CREATE POLICY "leads_admin_update"
  ON public.leads
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "leads_admin_delete" ON public.leads;
CREATE POLICY "leads_admin_delete"
  ON public.leads
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- 8. Storefront Catalog, Gallery & Site Settings Tables
CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 120),
  category TEXT NOT NULL CHECK (
    category IN (
      'Skincare',
      'Wellness',
      'Oral Care',
      'Other',
      'Personal Care',
      'Aloe Vera Products'
    )
  ),
  short_description TEXT NOT NULL CHECK (char_length(short_description) BETWEEN 10 AND 260),
  full_description TEXT NOT NULL CHECK (char_length(full_description) BETWEEN 10 AND 2000),
  features TEXT[] NOT NULL DEFAULT '{}',
  ingredients TEXT NOT NULL DEFAULT '',
  usage_notes TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  image_storage_path TEXT NOT NULL DEFAULT '',
  gallery_urls TEXT[] NOT NULL DEFAULT '{}',
  gallery_storage_paths TEXT[] NOT NULL DEFAULT '{}',
  display_order INTEGER NOT NULL DEFAULT 0 CHECK (display_order BETWEEN 0 AND 1000),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_products_display_order ON public.products (display_order ASC);

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "products_public_read" ON public.products;
CREATE POLICY "products_public_read"
  ON public.products
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "products_admin_write" ON public.products;
CREATE POLICY "products_admin_write"
  ON public.products
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE TABLE IF NOT EXISTS public.gallery (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 2 AND 100),
  caption TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL CHECK (
    category IN ('Wellness', 'Business', 'Skincare', 'Lifestyle', 'Oral Care')
  ),
  image_url TEXT NOT NULL DEFAULT '',
  storage_path TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0 CHECK (display_order BETWEEN 0 AND 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_gallery_display_order ON public.gallery (display_order ASC);

DROP TRIGGER IF EXISTS trg_gallery_updated_at ON public.gallery;
CREATE TRIGGER trg_gallery_updated_at
  BEFORE UPDATE ON public.gallery
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.gallery ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "gallery_public_read" ON public.gallery;
CREATE POLICY "gallery_public_read"
  ON public.gallery
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "gallery_admin_write" ON public.gallery;
CREATE POLICY "gallery_admin_write"
  ON public.gallery
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE TABLE IF NOT EXISTS public.site_settings (
  id TEXT PRIMARY KEY DEFAULT 'main' CHECK (id = 'main'),
  hero_banner_url TEXT NOT NULL DEFAULT '',
  hero_banner_storage_path TEXT NOT NULL DEFAULT '',
  opportunity_image_url TEXT NOT NULL DEFAULT '',
  opportunity_image_storage_path TEXT NOT NULL DEFAULT '',
  about_image_url TEXT NOT NULL DEFAULT '',
  about_image_storage_path TEXT NOT NULL DEFAULT '',
  whatsapp_number TEXT NOT NULL DEFAULT '919893000000' CHECK (whatsapp_number ~ '^[0-9]{10,20}$'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_site_settings_updated_at ON public.site_settings;
CREATE TRIGGER trg_site_settings_updated_at
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "site_settings_public_read" ON public.site_settings;
CREATE POLICY "site_settings_public_read"
  ON public.site_settings
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "site_settings_admin_write" ON public.site_settings;
CREATE POLICY "site_settings_admin_write"
  ON public.site_settings
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Explicit table privileges matching the RLS policies above
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT INSERT ON TABLE public.leads TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON TABLE public.leads TO authenticated;
GRANT SELECT ON TABLE public.admin_users TO authenticated;
GRANT SELECT ON TABLE public.products, public.gallery, public.site_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.products, public.gallery, public.site_settings TO authenticated;

-- 9. Supabase Storage Bucket & Policies (sak-media)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'sak-media',
  'sak-media',
  true,
  8388608,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 8388608,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

DROP POLICY IF EXISTS "sak_media_public_read" ON storage.objects;
CREATE POLICY "sak_media_public_read"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'sak-media');

DROP POLICY IF EXISTS "sak_media_admin_insert" ON storage.objects;
CREATE POLICY "sak_media_admin_insert"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'sak-media' AND public.is_admin());

DROP POLICY IF EXISTS "sak_media_admin_update" ON storage.objects;
CREATE POLICY "sak_media_admin_update"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'sak-media' AND public.is_admin())
  WITH CHECK (bucket_id = 'sak-media' AND public.is_admin());

DROP POLICY IF EXISTS "sak_media_admin_delete" ON storage.objects;
CREATE POLICY "sak_media_admin_delete"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'sak-media' AND public.is_admin());

-- =============================================================================
-- 10. AUTHORIZE YOUR ADMIN ACCOUNT (RUN AFTER YOUR FIRST GOOGLE SIGN-IN)
-- =============================================================================
-- Step A: Open your site -> click Admin -> sign in once with Google.
-- Step B: Find your User UID in Supabase Dashboard -> Authentication -> Users
--         (or copy the User UID shown on the "Access Restricted" screen).
-- Step C: Uncomment and run ONE of the statements below in SQL Editor:
--
-- Option 1 (by User UID — recommended):
-- INSERT INTO public.admin_users (user_id, email, role)
-- VALUES ('00000000-0000-0000-0000-000000000000', 'mouryaji9893@gmail.com', 'admin')
-- ON CONFLICT (user_id) DO NOTHING;
--
-- Option 2 (look up an existing verified Google user from auth.users):
-- INSERT INTO public.admin_users (user_id, email, role)
-- SELECT id, email, 'admin'
-- FROM auth.users
-- WHERE lower(email) = lower('mouryaji9893@gmail.com')
-- ON CONFLICT (user_id) DO NOTHING;
