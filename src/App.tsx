import { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { AdminDashboard } from './components/AdminDashboard';
import { EditorialSections } from './components/EditorialSections';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { FloatingWhatsApp, LegalModal } from './components/LegalModals';
import { OpportunitySection } from './components/OpportunitySection';
import { ProductShowcase } from './components/ProductShowcase';
import {
  DEFAULT_GALLERY,
  DEFAULT_PRODUCTS,
  DEFAULT_SITE_SETTINGS,
  LEGACY_STARTER_IDS,
  resolveProductImageUrl,
} from './data/defaults';
import {
  isSupabaseConfigured,
  mapGalleryRow,
  mapProductRow,
  mapSiteSettingsRow,
  supabase,
} from './lib/supabase';
import type { GalleryItem, ProductItem, SiteSettings } from './types';

const ADMIN_OAUTH_PENDING_KEY = 'sak_admin_oauth_pending';

function checkIsAdminUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  const hash = window.location.hash || '';
  const hasOAuthHash =
    hash.includes('access_token=') ||
    hash.includes('refresh_token=') ||
    hash.includes('error_description=') ||
    hash.includes('error=');

  let hasPendingOAuth = false;
  try {
    hasPendingOAuth =
      window.sessionStorage.getItem(ADMIN_OAUTH_PENDING_KEY) === '1';
  } catch {
    hasPendingOAuth = false;
  }

  return (
    hash === '#admin' ||
    hash.startsWith('#admin') ||
    params.get('view') === 'admin' ||
    hasOAuthHash ||
    (params.has('code') && hasPendingOAuth) ||
    hasPendingOAuth
  );
}

export default function App() {
  const [isAdminView, setIsAdminView] = useState<boolean>(checkIsAdminUrl);
  const [legalModal, setLegalModal] = useState<'privacy' | 'disclaimer' | null>(
    null,
  );

  const [products, setProducts] = useState<ProductItem[]>(DEFAULT_PRODUCTS);
  const [hasSupabaseProducts, setHasSupabaseProducts] = useState(false);
  const [productsLoading, setProductsLoading] = useState(isSupabaseConfigured);

  const [galleryItems, setGalleryItems] =
    useState<GalleryItem[]>(DEFAULT_GALLERY);
  const [hasSupabaseGallery, setHasSupabaseGallery] = useState(false);

  const [siteSettings, setSiteSettings] = useState<SiteSettings>(
    DEFAULT_SITE_SETTINGS,
  );
  const [hasSupabaseSettings, setHasSupabaseSettings] = useState(false);

  const refreshStorefrontData = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setProducts(DEFAULT_PRODUCTS);
      setGalleryItems(DEFAULT_GALLERY);
      setSiteSettings(DEFAULT_SITE_SETTINGS);
      setHasSupabaseProducts(false);
      setHasSupabaseGallery(false);
      setHasSupabaseSettings(false);
      setProductsLoading(false);
      return;
    }

    try {
      const [productsRes, galleryRes, settingsRes] = await Promise.all([
        supabase
          .from('products')
          .select('*')
          .order('display_order', { ascending: true }),
        supabase
          .from('gallery')
          .select('*')
          .order('display_order', { ascending: true }),
        supabase
          .from('site_settings')
          .select('*')
          .eq('id', 'main')
          .maybeSingle(),
      ]);

      if (!productsRes.error && productsRes.data) {
        const mappedProducts = productsRes.data.map((row) =>
          mapProductRow(row as Record<string, unknown>),
        );
        const onlyLegacyEmptyDocs =
          mappedProducts.length > 0 &&
          mappedProducts.every(
            (item) =>
              LEGACY_STARTER_IDS.has(item.id) &&
              !resolveProductImageUrl(item.imageUrl),
          );

        if (mappedProducts.length === 0 || onlyLegacyEmptyDocs) {
          setHasSupabaseProducts(false);
          setProducts(DEFAULT_PRODUCTS);
        } else {
          setHasSupabaseProducts(true);
          setProducts(mappedProducts);
        }
      } else {
        setHasSupabaseProducts(false);
        setProducts(DEFAULT_PRODUCTS);
      }

      if (!galleryRes.error && galleryRes.data && galleryRes.data.length > 0) {
        setHasSupabaseGallery(true);
        setGalleryItems(
          galleryRes.data.map((row) =>
            mapGalleryRow(row as Record<string, unknown>),
          ),
        );
      } else {
        setHasSupabaseGallery(false);
        setGalleryItems(DEFAULT_GALLERY);
      }

      if (!settingsRes.error && settingsRes.data) {
        setHasSupabaseSettings(true);
        setSiteSettings(
          mapSiteSettingsRow(
            settingsRes.data as Record<string, unknown>,
            DEFAULT_SITE_SETTINGS,
          ),
        );
      } else {
        setHasSupabaseSettings(false);
        setSiteSettings(DEFAULT_SITE_SETTINGS);
      }
    } catch (error) {
      console.warn('Storefront Supabase sync fallback to defaults:', error);
    } finally {
      setProductsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshStorefrontData();
  }, [refreshStorefrontData]);

  useEffect(() => {
    const handleLocationChange = () => {
      setIsAdminView(checkIsAdminUrl());
    };
    window.addEventListener('hashchange', handleLocationChange);
    window.addEventListener('popstate', handleLocationChange);
    return () => {
      window.removeEventListener('hashchange', handleLocationChange);
      window.removeEventListener('popstate', handleLocationChange);
    };
  }, []);

  useEffect(() => {
    if (!supabase) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') {
        if (checkIsAdminUrl()) {
          setIsAdminView(true);
        }
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const clearAdminUrlParams = () => {
    try {
      window.sessionStorage.removeItem(ADMIN_OAUTH_PENDING_KEY);
    } catch {
      // Ignore storage access errors
    }
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('view');
      url.searchParams.delete('code');
      url.searchParams.delete('error');
      url.searchParams.delete('error_code');
      url.searchParams.delete('error_description');
      url.hash = '';
      window.history.replaceState({}, '', url.pathname + url.search);
    } catch {
      window.location.hash = '';
    }
  };

  const scrollToElement = (id: string) => {
    if (isAdminView) {
      clearAdminUrlParams();
      setIsAdminView(false);
      window.setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const openAdmin = () => {
    window.location.hash = '#admin';
    setIsAdminView(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goHome = () => {
    clearAdminUrlParams();
    setIsAdminView(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#2C1E16]">
        <Header
          whatsappNumber={siteSettings.whatsappNumber}
          isAdminView={isAdminView}
          onNavigateSection={scrollToElement}
          onOpenAdmin={openAdmin}
          onGoHome={goHome}
        />

        {isAdminView ? (
          <main className="flex-1">
            <AdminDashboard
              products={products}
              galleryItems={galleryItems}
              siteSettings={siteSettings}
              hasSupabaseProducts={hasSupabaseProducts}
              hasSupabaseGallery={hasSupabaseGallery}
              hasSupabaseSettings={hasSupabaseSettings}
              onDataChanged={refreshStorefrontData}
              onExitAdmin={goHome}
            />
          </main>
        ) : (
          <main className="flex-1">
            <HeroSection
              heroBannerUrl={siteSettings.heroBannerUrl}
              whatsappNumber={siteSettings.whatsappNumber}
              onExploreOpportunity={() => scrollToElement('opportunity')}
              onOpenPrivacyPolicy={() => setLegalModal('privacy')}
            />

            <OpportunitySection
              opportunityImageUrl={siteSettings.opportunityImageUrl}
              whatsappNumber={siteSettings.whatsappNumber}
              onScrollToForm={() => scrollToElement('hero-enquiry-form')}
            />

            <ProductShowcase
              products={products}
              loading={productsLoading}
              whatsappNumber={siteSettings.whatsappNumber}
            />

            <EditorialSections
              aboutImageUrl={
                siteSettings.aboutImageUrl ||
                DEFAULT_SITE_SETTINGS.aboutImageUrl ||
                ''
              }
              galleryItems={galleryItems}
              whatsappNumber={siteSettings.whatsappNumber}
              onScrollToForm={() => scrollToElement('hero-enquiry-form')}
              onOpenPrivacyPolicy={() => setLegalModal('privacy')}
              onOpenDisclaimer={() => setLegalModal('disclaimer')}
              onOpenAdmin={openAdmin}
            />
          </main>
        )}

        <FloatingWhatsApp whatsappNumber={siteSettings.whatsappNumber} />
        <LegalModal mode={legalModal} onClose={() => setLegalModal(null)} />
      </div>
    </MotionConfig>
  );
}
