import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  GalleryCategory,
  GalleryItem,
  InterestType,
  LeadRecord,
  LeadStatus,
  ProductCategory,
  ProductItem,
  SiteSettings,
} from '../types';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

export const SUPABASE_MEDIA_BUCKET = 'sak-media';

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export function getSupabaseClient(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured yet. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (or VITE_SUPABASE_PUBLISHABLE_KEY).',
    );
  }
  return supabase;
}

export interface UploadedMediaResult {
  url: string;
  storagePath: string;
}

export async function uploadMediaFile(
  file: File,
  folder: 'products' | 'banners' | 'gallery',
  onProgress?: (progress: number) => void,
): Promise<UploadedMediaResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('Image size must be under 8 MB.');
  }

  const client = getSupabaseClient();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${folder}/${Date.now()}_${safeName}`;

  onProgress?.(25);
  const { error } = await client.storage
    .from(SUPABASE_MEDIA_BUCKET)
    .upload(storagePath, file, {
      contentType: file.type,
      upsert: false,
    });

  if (error) {
    throw new Error(error.message);
  }

  onProgress?.(90);
  const { data } = client.storage
    .from(SUPABASE_MEDIA_BUCKET)
    .getPublicUrl(storagePath);

  onProgress?.(100);
  return {
    url: data.publicUrl,
    storagePath,
  };
}

export async function deleteMediaFile(storagePath?: string): Promise<void> {
  if (!storagePath || !supabase) {
    return;
  }
  // Ignore legacy Firebase paths cleanly
  if (storagePath.startsWith('sak-media/')) {
    return;
  }
  try {
    const { error } = await supabase.storage
      .from(SUPABASE_MEDIA_BUCKET)
      .remove([storagePath]);
    if (error) {
      console.warn('Supabase storage cleanup note:', error.message);
    }
  } catch (error) {
    console.warn('Supabase storage cleanup note:', error);
  }
}

export function normalizeLeadStatus(raw: unknown): LeadStatus {
  if (
    raw === 'New' ||
    raw === 'Contacted' ||
    raw === 'Interested' ||
    raw === 'Follow-up' ||
    raw === 'Converted' ||
    raw === 'Not Interested'
  ) {
    return raw;
  }
  if (raw === 'Closed') {
    return 'Converted';
  }
  return 'New';
}

export function normalizeInterest(raw: unknown): InterestType {
  if (
    raw === 'Work From Home Business Opportunity' ||
    raw === 'Work From Home Opportunity' ||
    raw === 'Product Information' ||
    raw === 'Both'
  ) {
    return raw;
  }
  return 'Work From Home Business Opportunity';
}

export function mapLeadRow(row: Record<string, unknown>): LeadRecord {
  return {
    id: String(row.id ?? ''),
    name: String(row.name ?? ''),
    phone: String(row.phone ?? ''),
    email: row.email ? String(row.email) : undefined,
    city: row.city ? String(row.city) : undefined,
    state: row.state ? String(row.state) : undefined,
    interest: normalizeInterest(row.interest),
    message: row.message ? String(row.message) : undefined,
    status: normalizeLeadStatus(row.status),
    ageConfirmed: Boolean(row.age_confirmed),
    consent: Boolean(row.consent ?? true),
    sourceExternalId: row.source_external_id
      ? String(row.source_external_id)
      : undefined,
    createdAt: row.created_at ? String(row.created_at) : null,
    updatedAt: row.updated_at ? String(row.updated_at) : null,
  };
}

export function mapProductRow(row: Record<string, unknown>): ProductItem {
  return {
    id: String(row.id ?? ''),
    name: String(row.name ?? ''),
    category: (row.category as ProductCategory) || 'Other',
    shortDescription: String(row.short_description ?? ''),
    fullDescription: String(row.full_description ?? ''),
    features: Array.isArray(row.features) ? row.features.map(String) : [],
    ingredients: row.ingredients ? String(row.ingredients) : '',
    usageNotes: row.usage_notes ? String(row.usage_notes) : '',
    imageUrl: String(row.image_url ?? ''),
    imageStoragePath: row.image_storage_path
      ? String(row.image_storage_path)
      : '',
    galleryUrls: Array.isArray(row.gallery_urls)
      ? row.gallery_urls.map(String)
      : [],
    galleryStoragePaths: Array.isArray(row.gallery_storage_paths)
      ? row.gallery_storage_paths.map(String)
      : [],
    displayOrder: Number(row.display_order ?? 0),
    isActive: Boolean(row.is_active ?? true),
    createdAt: row.created_at ? String(row.created_at) : null,
    updatedAt: row.updated_at ? String(row.updated_at) : null,
  };
}

export function mapGalleryRow(row: Record<string, unknown>): GalleryItem {
  return {
    id: String(row.id ?? ''),
    title: String(row.title ?? ''),
    caption: row.caption ? String(row.caption) : '',
    category: (row.category as GalleryCategory) || 'Wellness',
    imageUrl: String(row.image_url ?? ''),
    storagePath: row.storage_path ? String(row.storage_path) : '',
    displayOrder: Number(row.display_order ?? 0),
    createdAt: row.created_at ? String(row.created_at) : null,
    updatedAt: row.updated_at ? String(row.updated_at) : null,
  };
}

export function mapSiteSettingsRow(
  row: Record<string, unknown>,
  fallback: SiteSettings,
): SiteSettings {
  return {
    heroBannerUrl: String(row.hero_banner_url || fallback.heroBannerUrl),
    heroBannerStoragePath: String(row.hero_banner_storage_path || ''),
    opportunityImageUrl: String(
      row.opportunity_image_url || fallback.opportunityImageUrl,
    ),
    opportunityImageStoragePath: String(
      row.opportunity_image_storage_path || '',
    ),
    aboutImageUrl: String(row.about_image_url || fallback.aboutImageUrl || ''),
    aboutImageStoragePath: String(row.about_image_storage_path || ''),
    whatsappNumber: String(row.whatsapp_number || fallback.whatsappNumber),
    updatedAt: row.updated_at ? String(row.updated_at) : null,
  };
}

export function formatSupabaseError(error: unknown): string {
  if (!error) return 'An unexpected database error occurred.';
  if (typeof error === 'object' && error !== null) {
    const errObj = error as { message?: string; code?: string; details?: string };
    if (errObj.message) return errObj.message;
  }
  return error instanceof Error ? error.message : String(error);
}
