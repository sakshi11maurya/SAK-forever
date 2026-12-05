import React, { useMemo, useState } from 'react';
import {
  Camera,
  Eraser,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  isLegacyProductPlaceholder,
  resolveProductImageUrl,
} from '../data/defaults';
import {
  deleteMediaFile,
  formatSupabaseError,
  getSupabaseClient,
  uploadMediaFile,
} from '../lib/supabase';
import type { ProductCategory, ProductItem } from '../types';
import { ResilientImage } from './ResilientImage';

interface AdminProductsTabProps {
  products: ProductItem[];
  onNotify: (msg: string, type?: 'success' | 'error') => void;
  onDataChanged: () => Promise<void> | void;
}

const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Skincare',
  'Wellness',
  'Oral Care',
  'Other',
];

interface ProductFormState {
  id?: string;
  name: string;
  category: ProductCategory;
  shortDescription: string;
  fullDescription: string;
  featuresText: string;
  ingredients: string;
  usageNotes: string;
  imageUrl: string;
  imageStoragePath: string;
  galleryUrls: string[];
  galleryStoragePaths: string[];
  displayOrder: number;
  isActive: boolean;
  createdAt?: ProductItem['createdAt'];
}

export function AdminProductsTab({
  products,
  onNotify,
  onDataChanged,
}: AdminProductsTabProps) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [formState, setFormState] = useState<ProductFormState | null>(null);
  const [pendingMainFile, setPendingMainFile] = useState<File | null>(null);
  const [pendingMainPreview, setPendingMainPreview] = useState<string>('');
  const [pendingGalleryFiles, setPendingGalleryFiles] = useState<
    { file: File; previewUrl: string }[]
  >([]);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [quickUploadingId, setQuickUploadingId] = useState<string | null>(null);
  const [clearingLegacy, setClearingLegacy] = useState(false);
  const [confirmDeleteProduct, setConfirmDeleteProduct] =
    useState<ProductItem | null>(null);

  const hasLegacyPlaceholders = useMemo(
    () =>
      products.some(
        (p) =>
          isLegacyProductPlaceholder(p.imageUrl) ||
          (p.galleryUrls || []).some(isLegacyProductPlaceholder),
      ),
    [products],
  );

  const openCreateModal = () => {
    setFormState({
      name: '',
      category: 'Skincare',
      shortDescription: '',
      fullDescription: '',
      featuresText: '',
      ingredients: '',
      usageNotes: '',
      imageUrl: '',
      imageStoragePath: '',
      galleryUrls: [],
      galleryStoragePaths: [],
      displayOrder: products.length + 1,
      isActive: true,
    });
    setPendingMainFile(null);
    setPendingMainPreview('');
    setPendingGalleryFiles([]);
    setEditorOpen(true);
  };

  const openEditModal = (product: ProductItem) => {
    setFormState({
      id: product.id,
      name: product.name,
      category: product.category,
      shortDescription: product.shortDescription,
      fullDescription: product.fullDescription,
      featuresText: (product.features || []).join('\n'),
      ingredients: product.ingredients || '',
      usageNotes: product.usageNotes || '',
      imageUrl: resolveProductImageUrl(product.imageUrl),
      imageStoragePath: product.imageStoragePath || '',
      galleryUrls: (product.galleryUrls || [])
        .map(resolveProductImageUrl)
        .filter(Boolean),
      galleryStoragePaths: product.galleryStoragePaths || [],
      displayOrder: product.displayOrder ?? 1,
      isActive: product.isActive ?? true,
      createdAt: product.createdAt,
    });
    setPendingMainFile(null);
    setPendingMainPreview('');
    setPendingGalleryFiles([]);
    setEditorOpen(true);
  };

  const closeEditor = () => {
    if (pendingMainPreview) URL.revokeObjectURL(pendingMainPreview);
    pendingGalleryFiles.forEach((g) => URL.revokeObjectURL(g.previewUrl));
    setEditorOpen(false);
    setFormState(null);
    setPendingMainFile(null);
    setPendingMainPreview('');
    setPendingGalleryFiles([]);
    setUploadProgress(null);
  };

  const handleQuickCardImageUpload = async (
    product: ProductItem,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setQuickUploadingId(product.id);
    let uploadedUrl = '';
    let uploadedPath = '';
    try {
      const uploaded = await uploadMediaFile(file, 'products');
      uploadedUrl = uploaded.url;
      uploadedPath = uploaded.storagePath;
      if (product.imageStoragePath) {
        await deleteMediaFile(product.imageStoragePath);
      }
    } catch (err) {
      setQuickUploadingId(null);
      const msg = err instanceof Error ? err.message : String(err);
      onNotify(
        `Photo upload failed for "${product.name}": ${msg}. Please ensure the Supabase Storage bucket "sak-media" exists.`,
        'error',
      );
      return;
    }

    const cleanGallery = (product.galleryUrls || [])
      .map(resolveProductImageUrl)
      .filter(Boolean);

    try {
      const client = getSupabaseClient();
      const { error } = await client.from('products').upsert(
        {
          id: product.id,
          name: product.name,
          category: product.category,
          short_description: product.shortDescription,
          full_description: product.fullDescription,
          features: product.features || [],
          ingredients: product.ingredients || '',
          usage_notes: product.usageNotes || '',
          image_url: uploadedUrl,
          image_storage_path: uploadedPath,
          gallery_urls: cleanGallery,
          gallery_storage_paths: product.galleryStoragePaths || [],
          display_order: product.displayOrder,
          is_active: product.isActive,
        },
        { onConflict: 'id' },
      );

      if (error) throw error;
      await onDataChanged();
      onNotify(`Uploaded updated photograph for "${product.name}".`);
    } catch (error) {
      onNotify(
        `Failed to save product image: ${formatSupabaseError(error)}`,
        'error',
      );
    } finally {
      setQuickUploadingId(null);
    }
  };

  const handleClearAllLegacyPlaceholders = async () => {
    setClearingLegacy(true);
    try {
      const client = getSupabaseClient();
      for (const p of products) {
        if (
          p.createdAt &&
          (isLegacyProductPlaceholder(p.imageUrl) ||
            (p.galleryUrls || []).some(isLegacyProductPlaceholder))
        ) {
          const { error } = await client
            .from('products')
            .update({
              image_url: resolveProductImageUrl(p.imageUrl),
              gallery_urls: (p.galleryUrls || [])
                .map(resolveProductImageUrl)
                .filter(Boolean),
            })
            .eq('id', p.id);
          if (error) throw error;
        }
      }
      await onDataChanged();
      onNotify('Cleared all old placeholder image links from Supabase.');
    } catch (error) {
      onNotify(
        `Failed to clear placeholders: ${formatSupabaseError(error)}`,
        'error',
      );
    } finally {
      setClearingLegacy(false);
    }
  };

  const handleMainFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (pendingMainPreview) URL.revokeObjectURL(pendingMainPreview);
    setPendingMainFile(file);
    setPendingMainPreview(URL.createObjectURL(file));
  };

  const handleGalleryFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length || !formState) return;
    const remainingSlots = Math.max(
      0,
      8 - formState.galleryUrls.length - pendingGalleryFiles.length,
    );
    const chosen = files.slice(0, remainingSlots).map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setPendingGalleryFiles((prev) => [...prev, ...chosen]);
  };

  const handleRemoveMainImage = async () => {
    if (!formState) return;
    if (pendingMainPreview) {
      URL.revokeObjectURL(pendingMainPreview);
      setPendingMainFile(null);
      setPendingMainPreview('');
      return;
    }
    if (formState.imageStoragePath) {
      await deleteMediaFile(formState.imageStoragePath);
    }
    setFormState({
      ...formState,
      imageUrl: '',
      imageStoragePath: '',
    });
    onNotify(
      'Primary image removed. Remember to save changes or upload a new image.',
    );
  };

  const handleRemoveExistingGalleryImage = async (index: number) => {
    if (!formState) return;
    const pathToDelete = formState.galleryStoragePaths[index];
    if (pathToDelete) {
      await deleteMediaFile(pathToDelete);
    }
    setFormState({
      ...formState,
      galleryUrls: formState.galleryUrls.filter((_, idx) => idx !== index),
      galleryStoragePaths: formState.galleryStoragePaths.filter(
        (_, idx) => idx !== index,
      ),
    });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState) return;

    const trimmedName = formState.name.trim();
    const trimmedShort = formState.shortDescription.trim();
    const trimmedFull = formState.fullDescription.trim();
    const trimmedIngredients = formState.ingredients.trim();
    const trimmedUsage = formState.usageNotes.trim();
    const parsedFeatures = formState.featuresText
      .split('\n')
      .map((line) => line.trim().slice(0, 200))
      .filter(Boolean)
      .slice(0, 8);

    if (trimmedName.length < 2 || trimmedName.length > 120) {
      onNotify('Product name must be 2 to 120 characters.', 'error');
      return;
    }
    if (trimmedShort.length < 10 || trimmedShort.length > 260) {
      onNotify('Short description must be 10 to 260 characters.', 'error');
      return;
    }
    if (trimmedFull.length < 10 || trimmedFull.length > 2000) {
      onNotify('Full description must be 10 to 2000 characters.', 'error');
      return;
    }

    setSaving(true);
    let finalMainUrl = formState.imageUrl;
    let finalMainStoragePath = formState.imageStoragePath;
    const finalGalleryUrls = [...formState.galleryUrls];
    const finalGalleryStoragePaths = [...formState.galleryStoragePaths];

    try {
      if (pendingMainFile) {
        const oldStoragePath = formState.imageStoragePath;
        const uploaded = await uploadMediaFile(
          pendingMainFile,
          'products',
          (pct) => setUploadProgress(pct),
        );
        finalMainUrl = uploaded.url;
        finalMainStoragePath = uploaded.storagePath;
        if (oldStoragePath) {
          await deleteMediaFile(oldStoragePath);
        }
      }

      for (const item of pendingGalleryFiles) {
        const uploaded = await uploadMediaFile(item.file, 'products', (pct) =>
          setUploadProgress(pct),
        );
        finalGalleryUrls.push(uploaded.url);
        finalGalleryStoragePaths.push(uploaded.storagePath);
      }
    } catch (err) {
      setSaving(false);
      setUploadProgress(null);
      const msg = err instanceof Error ? err.message : String(err);
      onNotify(
        `Supabase Storage upload failed: ${msg}. Please ensure bucket "sak-media" is created and storage policies are applied.`,
        'error',
      );
      return;
    }

    const isUpdate = Boolean(formState.id);
    const productId =
      formState.id ||
      `prod_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    try {
      const client = getSupabaseClient();
      const { error } = await client.from('products').upsert(
        {
          id: productId,
          name: trimmedName,
          category: formState.category,
          short_description: trimmedShort,
          full_description: trimmedFull,
          features: parsedFeatures,
          ingredients: trimmedIngredients.slice(0, 500),
          usage_notes: trimmedUsage.slice(0, 500),
          image_url: finalMainUrl,
          image_storage_path: finalMainStoragePath,
          gallery_urls: finalGalleryUrls.slice(0, 8),
          gallery_storage_paths: finalGalleryStoragePaths.slice(0, 8),
          display_order: Math.max(
            0,
            Math.min(1000, Number(formState.displayOrder) || 0),
          ),
          is_active: Boolean(formState.isActive),
        },
        { onConflict: 'id' },
      );

      if (error) throw error;
      await onDataChanged();
      onNotify(
        isUpdate
          ? `Updated product "${trimmedName}".`
          : `Published new product "${trimmedName}".`,
      );
      closeEditor();
    } catch (error) {
      onNotify(
        `Failed to save product: ${formatSupabaseError(error)}`,
        'error',
      );
    } finally {
      setSaving(false);
      setUploadProgress(null);
    }
  };

  const handleDeleteProduct = async () => {
    if (!confirmDeleteProduct) return;
    const target = confirmDeleteProduct;
    setConfirmDeleteProduct(null);
    try {
      if (target.imageStoragePath) {
        await deleteMediaFile(target.imageStoragePath);
      }
      for (const path of target.galleryStoragePaths || []) {
        await deleteMediaFile(path);
      }
      const client = getSupabaseClient();
      const { error } = await client
        .from('products')
        .delete()
        .eq('id', target.id);
      if (error) throw error;
      await onDataChanged();
      onNotify(`Deleted product "${target.name}".`);
    } catch (error) {
      onNotify(
        `Failed to delete product: ${formatSupabaseError(error)}`,
        'error',
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl bg-[#FAF7F2] border border-[#2C1E16]/10 p-5">
        <div>
          <h2 className="font-editorial text-2xl font-semibold text-[#2C1E16]">
            Forever Living Product Catalog &amp; Photo Slots
          </h2>
          <p className="text-xs sm:text-sm text-[#5C4738] mt-0.5">
            Each product preserves its original photograph in full proportions.
            Replace photos or edit names, categories, ingredients, and usage
            notes anytime.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {hasLegacyPlaceholders && (
            <button
              type="button"
              disabled={clearingLegacy}
              onClick={handleClearAllLegacyPlaceholders}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#2C1E16]/20 bg-[#F3ECE1] text-[#2C1E16] text-xs font-semibold hover:bg-[#EAE0D0] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Eraser className="w-3.5 h-3.5 text-[#96722E]" />
              <span>
                {clearingLegacy ? 'Clearing...' : 'Clear Old Placeholders'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#2C1E16] text-[#FAF7F2] text-xs font-semibold hover:bg-[#3F2B20] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 text-[#C9A45C]" />
            <span>Add New Product</span>
          </button>
        </div>
      </div>

      {/* Products Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {products.map((product) => {
          const cleanImage = resolveProductImageUrl(product.imageUrl);
          const isUploadingThis = quickUploadingId === product.id;

          return (
            <div
              key={product.id}
              className="rounded-2xl bg-[#FAF7F2] border border-[#2C1E16]/10 overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] bg-white border-b border-[#2C1E16]/8 p-3 flex items-center justify-center relative">
                <ResilientImage
                  src={cleanImage}
                  alt={product.name}
                  fallbackTitle={product.name}
                  fit="contain"
                  isProductSlot
                  emptyLabel="Ready for Original Photo"
                />
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#5C4738] mb-1">
                    <span className="font-medium text-[#96722E] uppercase">
                      {product.category}
                    </span>
                    <span className="font-mono tabular-nums">
                      Slot #{product.displayOrder} ·{' '}
                      {product.isActive ? 'Visible' : 'Hidden'}
                    </span>
                  </div>
                  <h3 className="font-editorial text-xl font-semibold text-[#2C1E16] mb-1.5">
                    {product.name}
                  </h3>
                  <p className="text-xs text-[#5C4738] line-clamp-2 leading-relaxed mb-4">
                    {product.shortDescription}
                  </p>
                </div>

                <div className="space-y-2 pt-3 border-t border-[#2C1E16]/10">
                  <label className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-[#2C1E16] text-[#FAF7F2] text-xs font-semibold hover:bg-[#3F2B20] transition-colors cursor-pointer">
                    {isUploadingThis ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C9A45C]" />
                    ) : (
                      <Camera className="w-3.5 h-3.5 text-[#C9A45C]" />
                    )}
                    <span>
                      {isUploadingThis
                        ? 'Uploading Photo...'
                        : cleanImage
                          ? 'Replace Product Photo'
                          : 'Upload Original Photo'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={isUploadingThis}
                      onChange={(e) => handleQuickCardImageUpload(product, e)}
                      className="hidden"
                    />
                  </label>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(product)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#F3ECE1] border border-[#2C1E16]/12 text-xs font-semibold text-[#2C1E16] hover:bg-[#EAE0D0] transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5 text-[#96722E]" />
                      <span>Edit Details &amp; Gallery</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteProduct(product)}
                      aria-label={`Delete ${product.name}`}
                      className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#2C1E16]/12 text-[#991B1B] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Product Editor Modal */}
      {editorOpen && formState && (
        <div className="fixed inset-0 z-50 bg-[#2C1E16]/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[#FAF7F2] border border-[#2C1E16]/15 rounded-2xl shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#2C1E16]/10 sticky top-0 bg-[#FAF7F2]/95 backdrop-blur-sm z-10">
              <h3 className="font-editorial text-2xl font-semibold text-[#2C1E16]">
                {formState.id ? 'Edit Product & Images' : 'Add New Product'}
              </h3>
              <button
                type="button"
                onClick={closeEditor}
                className="w-9 h-9 rounded-lg border border-[#2C1E16]/15 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#2C1E16] mb-1">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={formState.name}
                    onChange={(e) =>
                      setFormState({ ...formState, name: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#2C1E16]/18 bg-white px-3 py-2 text-sm text-[#2C1E16]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#2C1E16] mb-1">
                    Category *
                  </label>
                  <select
                    value={formState.category}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        category: e.target.value as ProductCategory,
                      })
                    }
                    className="w-full rounded-lg border border-[#2C1E16]/18 bg-white px-3 py-2 text-sm text-[#2C1E16]"
                  >
                    {PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    {!PRODUCT_CATEGORIES.includes(formState.category) && (
                      <option value={formState.category}>
                        {formState.category}
                      </option>
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2C1E16] mb-1">
                  Short Card Description * (10–260 characters)
                </label>
                <textarea
                  rows={2}
                  required
                  maxLength={260}
                  value={formState.shortDescription}
                  onChange={(e) =>
                    setFormState({
                      ...formState,
                      shortDescription: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-[#2C1E16]/18 bg-white px-3 py-2 text-sm text-[#2C1E16]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2C1E16] mb-1">
                  Full Informational Description *
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={2000}
                  value={formState.fullDescription}
                  onChange={(e) =>
                    setFormState({
                      ...formState,
                      fullDescription: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-[#2C1E16]/18 bg-white px-3 py-2 text-sm text-[#2C1E16]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#2C1E16] mb-1">
                    Key Product Features (one per line, up to 8)
                  </label>
                  <textarea
                    rows={3}
                    value={formState.featuresText}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        featuresText: e.target.value,
                      })
                    }
                    placeholder="Sulphate-free and paraben-free&#10;Formulated with Aloe Vera"
                    className="w-full rounded-lg border border-[#2C1E16]/18 bg-white px-3 py-2 text-sm text-[#2C1E16]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2C1E16] mb-1">
                    Verified Ingredients (from product label)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={formState.ingredients}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        ingredients: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-[#2C1E16]/18 bg-white px-3 py-2 text-sm text-[#2C1E16]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#2C1E16] mb-1">
                    General Usage Instructions (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={500}
                    value={formState.usageNotes}
                    onChange={(e) =>
                      setFormState({ ...formState, usageNotes: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#2C1E16]/18 bg-white px-3 py-2 text-sm text-[#2C1E16]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2C1E16] mb-1">
                    Display Order
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={formState.displayOrder}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        displayOrder: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-lg border border-[#2C1E16]/18 bg-white px-3 py-2 text-sm font-mono tabular-nums text-[#2C1E16]"
                  />
                </div>
              </div>

              {/* Primary Product Image Upload & Preview */}
              <div className="rounded-xl bg-[#F3ECE1] border border-[#2C1E16]/10 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#2C1E16]">
                    Primary Product Image (Uncropped Preview)
                  </p>
                  {(pendingMainPreview || formState.imageUrl) && (
                    <button
                      type="button"
                      onClick={handleRemoveMainImage}
                      className="text-xs font-medium text-[#991B1B] hover:underline cursor-pointer"
                    >
                      Delete Current Image
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                  <div className="sm:col-span-5 aspect-[4/3] rounded-lg overflow-hidden border border-[#2C1E16]/12 bg-white p-2 flex items-center justify-center">
                    <ResilientImage
                      src={pendingMainPreview || formState.imageUrl}
                      alt={formState.name || 'Product Preview'}
                      fallbackTitle={formState.name || 'Original Product Photo'}
                      fit="contain"
                      isProductSlot
                      emptyLabel="No photo selected yet"
                    />
                  </div>
                  <div className="sm:col-span-7 space-y-2.5">
                    <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2C1E16] text-[#FAF7F2] text-xs font-semibold cursor-pointer hover:bg-[#3F2B20] transition-colors">
                      <Upload className="w-3.5 h-3.5 text-[#C9A45C]" />
                      <span>
                        {formState.imageUrl || pendingMainPreview
                          ? 'Replace Image from Device'
                          : 'Upload Image from Device'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleMainFileSelect}
                        className="hidden"
                      />
                    </label>
                    <p className="text-[11px] text-[#5C4738]">
                      Supports JPG, PNG, WebP up to 8 MB from mobile or laptop.
                      {pendingMainPreview &&
                        ' Preview active — click Save to publish.'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Additional Product Gallery Images */}
              <div className="rounded-xl bg-[#F3ECE1] border border-[#2C1E16]/10 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#2C1E16]">
                    Additional Product Gallery Photos (Max 8)
                  </p>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2C1E16]/20 bg-white text-xs font-medium text-[#2C1E16] cursor-pointer hover:bg-[#EAE0D0]">
                    <ImagePlus className="w-3.5 h-3.5 text-[#96722E]" />
                    <span>Add Photos</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleGalleryFileSelect}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {formState.galleryUrls.map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className="relative w-20 h-16 rounded-lg overflow-hidden border border-[#2C1E16]/15 bg-white p-1 flex items-center justify-center"
                    >
                      <ResilientImage
                        src={url}
                        alt={`Gallery ${idx + 1}`}
                        fit="contain"
                        isProductSlot
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveExistingGalleryImage(idx)}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#2C1E16]/85 text-white flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  {pendingGalleryFiles.map((item, idx) => (
                    <div
                      key={`${item.previewUrl}-${idx}`}
                      className="relative w-20 h-16 rounded-lg overflow-hidden border-2 border-[#C9A45C] bg-white p-1 flex items-center justify-center"
                    >
                      <img
                        src={item.previewUrl}
                        alt="Pending upload preview"
                        className="max-w-full max-h-full object-contain"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          URL.revokeObjectURL(item.previewUrl);
                          setPendingGalleryFiles((prev) =>
                            prev.filter((_, i) => i !== idx),
                          );
                        }}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#2C1E16]/85 text-white flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.isActive}
                  onChange={(e) =>
                    setFormState({ ...formState, isActive: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#2C1E16]"
                />
                <span className="text-xs font-medium text-[#2C1E16]">
                  Show this product publicly on the website
                </span>
              </label>

              {uploadProgress !== null && (
                <div className="text-xs text-[#96722E] font-mono tabular-nums">
                  Uploading media to Supabase Storage: {uploadProgress}%
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#2C1E16]/10">
                <button
                  type="button"
                  onClick={closeEditor}
                  className="px-4 py-2.5 rounded-lg border border-[#2C1E16]/15 text-xs font-medium text-[#2C1E16] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#2C1E16] text-[#FAF7F2] text-xs font-semibold hover:bg-[#3F2B20] disabled:opacity-60 cursor-pointer"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {formState.id
                      ? 'Save & Publish Changes'
                      : 'Publish Product'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Product Delete Dialog */}
      {confirmDeleteProduct && (
        <div className="fixed inset-0 z-50 bg-[#2C1E16]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-sm w-full bg-[#FAF7F2] border border-[#2C1E16]/15 rounded-2xl p-6 shadow-xl">
            <h3 className="font-editorial text-2xl font-semibold text-[#2C1E16] mb-2">
              Delete Product?
            </h3>
            <p className="text-sm text-[#5C4738] mb-5">
              Remove{' '}
              <strong className="text-[#2C1E16]">
                {confirmDeleteProduct.name}
              </strong>{' '}
              and its uploaded images?
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteProduct(null)}
                className="px-4 py-2 rounded-lg border border-[#2C1E16]/15 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteProduct}
                className="px-4 py-2 rounded-lg bg-[#991B1B] text-white text-xs font-semibold cursor-pointer"
              >
                Delete Product
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
