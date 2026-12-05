import React, { useState } from 'react';
import {
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ABOUT_IMAGE_FALLBACK,
  DEFAULT_WHATSAPP_NUMBER,
  HERO_IMAGE_FALLBACK,
  isLegacyProductPlaceholder,
  OPPORTUNITY_IMAGE_FALLBACK,
} from '../data/defaults';
import {
  deleteMediaFile,
  formatSupabaseError,
  getSupabaseClient,
  uploadMediaFile,
} from '../lib/supabase';
import type { GalleryCategory, GalleryItem, SiteSettings } from '../types';
import { ResilientImage } from './ResilientImage';

interface AdminMediaTabProps {
  siteSettings: SiteSettings;
  galleryItems: GalleryItem[];
  onNotify: (msg: string, type?: 'success' | 'error') => void;
  onDataChanged: () => Promise<void> | void;
}

const GALLERY_CATEGORIES: GalleryCategory[] = [
  'Wellness',
  'Business',
  'Skincare',
  'Lifestyle',
  'Oral Care',
];

export function AdminMediaTab({
  siteSettings,
  galleryItems,
  onNotify,
  onDataChanged,
}: AdminMediaTabProps) {
  const [whatsappInput, setWhatsappInput] = useState(
    siteSettings.whatsappNumber || DEFAULT_WHATSAPP_NUMBER,
  );
  const [heroPendingFile, setHeroPendingFile] = useState<File | null>(null);
  const [heroPreview, setHeroPreview] = useState('');
  const [oppPendingFile, setOppPendingFile] = useState<File | null>(null);
  const [oppPreview, setOppPreview] = useState('');
  const [aboutPendingFile, setAboutPendingFile] = useState<File | null>(null);
  const [aboutPreview, setAboutPreview] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  // New gallery item form
  const [galleryTitle, setGalleryTitle] = useState('');
  const [galleryCaption, setGalleryCaption] = useState('');
  const [galleryCategory, setGalleryCategory] =
    useState<GalleryCategory>('Wellness');
  const [galleryFile, setGalleryFile] = useState<File | null>(null);
  const [galleryPreview, setGalleryPreview] = useState('');
  const [savingGallery, setSavingGallery] = useState(false);

  const handleSaveSettings = async (
    overrides?: Partial<SiteSettings>,
  ) => {
    const cleanPhone = whatsappInput.replace(/\D/g, '');
    if (cleanPhone.length < 10 || cleanPhone.length > 20) {
      onNotify(
        'Please enter a valid WhatsApp number with country code (10–20 digits, e.g., 919876543210).',
        'error',
      );
      return;
    }

    setSavingSettings(true);
    let nextHeroUrl = overrides?.heroBannerUrl ?? siteSettings.heroBannerUrl;
    let nextHeroPath =
      overrides?.heroBannerStoragePath ??
      (siteSettings.heroBannerStoragePath || '');
    let nextOppUrl =
      overrides?.opportunityImageUrl ?? siteSettings.opportunityImageUrl;
    let nextOppPath =
      overrides?.opportunityImageStoragePath ??
      (siteSettings.opportunityImageStoragePath || '');
    let nextAboutUrl =
      overrides?.aboutImageUrl ??
      (siteSettings.aboutImageUrl || ABOUT_IMAGE_FALLBACK);
    let nextAboutPath =
      overrides?.aboutImageStoragePath ??
      (siteSettings.aboutImageStoragePath || '');

    try {
      if (heroPendingFile) {
        const old = nextHeroPath;
        const uploaded = await uploadMediaFile(heroPendingFile, 'banners');
        nextHeroUrl = uploaded.url;
        nextHeroPath = uploaded.storagePath;
        if (old) await deleteMediaFile(old);
        if (heroPreview) URL.revokeObjectURL(heroPreview);
        setHeroPendingFile(null);
        setHeroPreview('');
      }
      if (oppPendingFile) {
        const old = nextOppPath;
        const uploaded = await uploadMediaFile(oppPendingFile, 'banners');
        nextOppUrl = uploaded.url;
        nextOppPath = uploaded.storagePath;
        if (old) await deleteMediaFile(old);
        if (oppPreview) URL.revokeObjectURL(oppPreview);
        setOppPendingFile(null);
        setOppPreview('');
      }
      if (aboutPendingFile) {
        const old = nextAboutPath;
        const uploaded = await uploadMediaFile(aboutPendingFile, 'banners');
        nextAboutUrl = uploaded.url;
        nextAboutPath = uploaded.storagePath;
        if (old) await deleteMediaFile(old);
        if (aboutPreview) URL.revokeObjectURL(aboutPreview);
        setAboutPendingFile(null);
        setAboutPreview('');
      }
    } catch (err) {
      setSavingSettings(false);
      const msg = err instanceof Error ? err.message : String(err);
      onNotify(
        `Storage upload failed: ${msg}. Verify bucket "sak-media" exists in Supabase Storage.`,
        'error',
      );
      return;
    }

    try {
      const client = getSupabaseClient();
      const { error } = await client.from('site_settings').upsert(
        {
          id: 'main',
          hero_banner_url: nextHeroUrl,
          hero_banner_storage_path: nextHeroPath,
          opportunity_image_url: nextOppUrl,
          opportunity_image_storage_path: nextOppPath,
          about_image_url: nextAboutUrl,
          about_image_storage_path: nextAboutPath,
          whatsapp_number: cleanPhone,
        },
        { onConflict: 'id' },
      );

      if (error) throw error;
      await onDataChanged();
      onNotify('Saved brand banners and WhatsApp settings.');
    } catch (error) {
      onNotify(
        `Failed to save site settings: ${formatSupabaseError(error)}`,
        'error',
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const handleResetBanner = async (
    slot: 'hero' | 'opportunity' | 'about',
  ) => {
    if (slot === 'hero') {
      if (siteSettings.heroBannerStoragePath) {
        await deleteMediaFile(siteSettings.heroBannerStoragePath);
      }
      await handleSaveSettings({
        heroBannerUrl: HERO_IMAGE_FALLBACK,
        heroBannerStoragePath: '',
      });
    } else if (slot === 'opportunity') {
      if (siteSettings.opportunityImageStoragePath) {
        await deleteMediaFile(siteSettings.opportunityImageStoragePath);
      }
      await handleSaveSettings({
        opportunityImageUrl: OPPORTUNITY_IMAGE_FALLBACK,
        opportunityImageStoragePath: '',
      });
    } else {
      if (siteSettings.aboutImageStoragePath) {
        await deleteMediaFile(siteSettings.aboutImageStoragePath);
      }
      await handleSaveSettings({
        aboutImageUrl: ABOUT_IMAGE_FALLBACK,
        aboutImageStoragePath: '',
      });
    }
  };

  const handleAddGalleryItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = galleryTitle.trim();
    if (title.length < 2) {
      onNotify('Please enter a gallery title (2+ characters).', 'error');
      return;
    }
    if (!galleryFile) {
      onNotify('Please choose an image file to upload.', 'error');
      return;
    }

    setSavingGallery(true);
    let uploadedUrl = '';
    let uploadedPath = '';
    try {
      const res = await uploadMediaFile(galleryFile, 'gallery');
      uploadedUrl = res.url;
      uploadedPath = res.storagePath;
    } catch (err) {
      setSavingGallery(false);
      const msg = err instanceof Error ? err.message : String(err);
      onNotify(`Gallery upload failed: ${msg}`, 'error');
      return;
    }

    const itemId = `gal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      const client = getSupabaseClient();
      const { error } = await client.from('gallery').upsert(
        {
          id: itemId,
          title,
          caption: galleryCaption.trim(),
          category: galleryCategory,
          image_url: uploadedUrl,
          storage_path: uploadedPath,
          display_order: galleryItems.length + 1,
        },
        { onConflict: 'id' },
      );

      if (error) throw error;
      if (galleryPreview) URL.revokeObjectURL(galleryPreview);
      setGalleryTitle('');
      setGalleryCaption('');
      setGalleryFile(null);
      setGalleryPreview('');
      await onDataChanged();
      onNotify(`Added "${title}" to website gallery.`);
    } catch (error) {
      onNotify(
        `Failed to save gallery item: ${formatSupabaseError(error)}`,
        'error',
      );
    } finally {
      setSavingGallery(false);
    }
  };

  const handleDeleteGalleryItem = async (item: GalleryItem) => {
    try {
      if (item.storagePath) {
        await deleteMediaFile(item.storagePath);
      }
      const client = getSupabaseClient();
      const { error } = await client.from('gallery').delete().eq('id', item.id);
      if (error) throw error;
      await onDataChanged();
      onNotify(`Removed "${item.title}" from gallery.`);
    } catch (error) {
      onNotify(
        `Failed to delete gallery item: ${formatSupabaseError(error)}`,
        'error',
      );
    }
  };

  return (
    <div className="space-y-8">
      {/* WhatsApp & Section Banners */}
      <div className="rounded-2xl bg-[#FAF7F2] border border-[#2C1E16]/10 p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#2C1E16]/10">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#2C1E16]">
              WhatsApp Number &amp; Section Banners
            </h2>
            <p className="text-xs sm:text-sm text-[#5C4738]">
              Update your live WhatsApp number and replace homepage banner,
              opportunity, or about section images with instant preview.
            </p>
          </div>
          <button
            type="button"
            disabled={savingSettings}
            onClick={() => handleSaveSettings()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#2C1E16] text-[#FAF7F2] text-xs font-semibold hover:bg-[#3F2B20] disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
          >
            {savingSettings ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5 text-[#C9A45C]" />
            )}
            <span>Publish All Settings</span>
          </button>
        </div>

        {/* WhatsApp Number Input */}
        <div className="max-w-md">
          <label className="block text-xs font-semibold text-[#2C1E16] mb-1">
            Official WhatsApp Business Number (with country code, digits only)
          </label>
          <input
            type="text"
            value={whatsappInput}
            onChange={(e) => setWhatsappInput(e.target.value)}
            placeholder="e.g. 919876543210"
            className="w-full rounded-lg border border-[#2C1E16]/18 bg-white px-3 py-2 text-sm font-mono tabular-nums text-[#2C1E16]"
          />
          <p className="text-[11px] text-[#5C4738] mt-1">
            Used across every &ldquo;Chat on WhatsApp&rdquo; button and form
            confirmation link (<code>https://wa.me/{whatsappInput.replace(/\D/g, '') || '...'}</code>).
          </p>
        </div>

        {/* 3 Editable Banner Slots */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Hero Banner */}
          <div className="rounded-xl bg-[#F3ECE1] border border-[#2C1E16]/10 p-4 space-y-3">
            <p className="text-xs font-semibold text-[#2C1E16]">
              Homepage Hero Banner
            </p>
            <div className="aspect-[16/9] rounded-lg overflow-hidden border border-[#2C1E16]/10 bg-[#EAE0D0]">
              <ResilientImage
                src={heroPreview || siteSettings.heroBannerUrl}
                alt="Hero Banner Preview"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2C1E16] text-[#FAF7F2] text-xs font-medium cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#C9A45C]" />
                <span>Upload / Preview</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    if (heroPreview) URL.revokeObjectURL(heroPreview);
                    setHeroPendingFile(f);
                    setHeroPreview(URL.createObjectURL(f));
                  }}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => handleResetBanner('hero')}
                className="inline-flex items-center gap-1 text-xs text-[#5C4738] hover:text-[#2C1E16] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Default</span>
              </button>
            </div>
          </div>

          {/* Opportunity Banner */}
          <div className="rounded-xl bg-[#F3ECE1] border border-[#2C1E16]/10 p-4 space-y-3">
            <p className="text-xs font-semibold text-[#2C1E16]">
              Work From Home Section Image
            </p>
            <div className="aspect-[16/9] rounded-lg overflow-hidden border border-[#2C1E16]/10 bg-[#EAE0D0]">
              <ResilientImage
                src={oppPreview || siteSettings.opportunityImageUrl}
                alt="Opportunity Section Preview"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2C1E16] text-[#FAF7F2] text-xs font-medium cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#C9A45C]" />
                <span>Upload / Preview</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    if (oppPreview) URL.revokeObjectURL(oppPreview);
                    setOppPendingFile(f);
                    setOppPreview(URL.createObjectURL(f));
                  }}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => handleResetBanner('opportunity')}
                className="inline-flex items-center gap-1 text-xs text-[#5C4738] hover:text-[#2C1E16] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Default</span>
              </button>
            </div>
          </div>

          {/* About Section Banner */}
          <div className="rounded-xl bg-[#F3ECE1] border border-[#2C1E16]/10 p-4 space-y-3">
            <p className="text-xs font-semibold text-[#2C1E16]">
              About Section Image
            </p>
            <div className="aspect-[16/9] rounded-lg overflow-hidden border border-[#2C1E16]/10 bg-[#EAE0D0]">
              <ResilientImage
                src={
                  aboutPreview ||
                  (isLegacyProductPlaceholder(siteSettings.aboutImageUrl)
                    ? ABOUT_IMAGE_FALLBACK
                    : siteSettings.aboutImageUrl)
                }
                alt="About Section Preview"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2C1E16] text-[#FAF7F2] text-xs font-medium cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#C9A45C]" />
                <span>Upload / Preview</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    if (aboutPreview) URL.revokeObjectURL(aboutPreview);
                    setAboutPendingFile(f);
                    setAboutPreview(URL.createObjectURL(f));
                  }}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => handleResetBanner('about')}
                className="inline-flex items-center gap-1 text-xs text-[#5C4738] hover:text-[#2C1E16] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Default</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Website Gallery Manager */}
      <div className="rounded-2xl bg-[#FAF7F2] border border-[#2C1E16]/10 p-6 space-y-6">
        <div>
          <h2 className="font-editorial text-2xl font-semibold text-[#2C1E16]">
            Website Gallery Manager
          </h2>
          <p className="text-xs sm:text-sm text-[#5C4738]">
            Add new showcase photos or remove outdated gallery images.
          </p>
        </div>

        <form
          onSubmit={handleAddGalleryItem}
          className="rounded-xl bg-[#F3ECE1] border border-[#2C1E16]/10 p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
        >
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-[#2C1E16] mb-1">
              Photo Title *
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={galleryTitle}
              onChange={(e) => setGalleryTitle(e.target.value)}
              placeholder="e.g. Morning Aloe Ritual"
              className="w-full rounded-lg border border-[#2C1E16]/15 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[#2C1E16] mb-1">
              Category
            </label>
            <select
              value={galleryCategory}
              onChange={(e) =>
                setGalleryCategory(e.target.value as GalleryCategory)
              }
              className="w-full rounded-lg border border-[#2C1E16]/15 bg-white px-3 py-2 text-sm"
            >
              {GALLERY_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-[#2C1E16] mb-1">
              Caption (optional)
            </label>
            <input
              type="text"
              maxLength={300}
              value={galleryCaption}
              onChange={(e) => setGalleryCaption(e.target.value)}
              placeholder="Short description..."
              className="w-full rounded-lg border border-[#2C1E16]/15 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="md:col-span-3 flex items-center gap-2">
            <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#2C1E16]/20 bg-white text-xs font-medium text-[#2C1E16] cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-[#96722E]" />
              <span className="truncate">
                {galleryFile ? galleryFile.name : 'Choose Photo'}
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  if (galleryPreview) URL.revokeObjectURL(galleryPreview);
                  setGalleryFile(f);
                  setGalleryPreview(URL.createObjectURL(f));
                }}
                className="hidden"
              />
            </label>
            <button
              type="submit"
              disabled={savingGallery}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2C1E16] text-[#FAF7F2] text-xs font-semibold cursor-pointer shrink-0"
            >
              {savingGallery ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5 text-[#C9A45C]" />
              )}
              <span>Add</span>
            </button>
          </div>

          {galleryPreview && (
            <div className="md:col-span-12 flex items-center gap-3 pt-2">
              <img
                src={galleryPreview}
                alt="Gallery preview"
                className="w-24 h-16 rounded-lg object-cover border border-[#C9A45C]"
              />
              <span className="text-xs text-[#5C4738]">
                Preview ready — click Add to publish to gallery.
              </span>
            </div>
          )}
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {galleryItems.map((item) => {
            const isProductGallerySlot =
              item.category === 'Wellness' ||
              item.category === 'Skincare' ||
              item.category === 'Oral Care';
            return (
            <div
              key={item.id}
              className="rounded-xl bg-[#F3ECE1]/65 border border-[#2C1E16]/10 overflow-hidden"
            >
              <div
                className={`aspect-[4/3] ${
                  isProductGallerySlot
                    ? 'bg-[#F7F2E9] p-2 flex items-center justify-center'
                    : 'bg-[#EAE0D0]'
                }`}
              >
                <ResilientImage
                  src={item.imageUrl}
                  alt={item.title}
                  fallbackTitle={item.title}
                  fit={isProductGallerySlot ? 'contain' : 'cover'}
                  isProductSlot={isProductGallerySlot}
                  className={
                    isProductGallerySlot ? '' : 'w-full h-full object-cover'
                  }
                />
              </div>
              <div className="p-3.5 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-[#96722E] uppercase">
                    {item.category}
                  </p>
                  <p className="font-editorial text-lg font-semibold text-[#2C1E16] truncate">
                    {item.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteGalleryItem(item)}
                  aria-label={`Remove ${item.title}`}
                  className="w-8 h-8 rounded-lg border border-[#2C1E16]/12 text-[#991B1B] hover:bg-[#FEF2F2] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
