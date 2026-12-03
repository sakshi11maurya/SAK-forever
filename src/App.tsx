import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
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
  db,
  handleFirestoreError,
  OperationType,
  testConnection,
} from './lib/firebase';
import type { GalleryItem, ProductItem, SiteSettings } from './types';

export default function App() {
  const [isAdminView, setIsAdminView] = useState<boolean>(() => {
    return window.location.hash === '#admin';
  });
  const [legalModal, setLegalModal] = useState<'privacy' | 'disclaimer' | null>(
    null,
  );

  const [products, setProducts] = useState<ProductItem[]>(DEFAULT_PRODUCTS);
  const [hasFirestoreProducts, setHasFirestoreProducts] = useState(false);
  const [productsLoading, setProductsLoading] = useState(true);

  const [galleryItems, setGalleryItems] =
    useState<GalleryItem[]>(DEFAULT_GALLERY);
  const [hasFirestoreGallery, setHasFirestoreGallery] = useState(false);

  const [siteSettings, setSiteSettings] = useState<SiteSettings>(
    DEFAULT_SITE_SETTINGS,
  );
  const [hasFirestoreSettings, setHasFirestoreSettings] = useState(false);

  useEffect(() => {
    void testConnection();
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      setIsAdminView(window.location.hash === '#admin');
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Live Firestore Products (with automatic display of the 6 verified Forever Living products if Firestore only has legacy empty placeholders)
  useEffect(() => {
    const q = query(
      collection(db, 'products'),
      orderBy('displayOrder', 'asc'),
    );
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const docs = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: data.name,
            category: data.category,
            shortDescription: data.shortDescription,
            fullDescription: data.fullDescription,
            features: data.features || [],
            ingredients: data.ingredients || '',
            usageNotes: data.usageNotes,
            imageUrl: data.imageUrl,
            imageStoragePath: data.imageStoragePath,
            galleryUrls: data.galleryUrls || [],
            galleryStoragePaths: data.galleryStoragePaths || [],
            displayOrder: data.displayOrder ?? 0,
            isActive: data.isActive ?? true,
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          } as ProductItem;
        });

        const onlyLegacyEmptyDocs =
          docs.length > 0 &&
          docs.every(
            (item) =>
              LEGACY_STARTER_IDS.has(item.id) &&
              !resolveProductImageUrl(item.imageUrl),
          );

        if (docs.length === 0 || onlyLegacyEmptyDocs) {
          setHasFirestoreProducts(false);
          setProducts(DEFAULT_PRODUCTS);
        } else {
          setHasFirestoreProducts(true);
          setProducts(docs);
        }
        setProductsLoading(false);
      },
      (error) => {
        setProductsLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'products');
      },
    );
    return () => unsub();
  }, []);

  // Live Firestore Gallery
  useEffect(() => {
    const q = query(collection(db, 'gallery'), orderBy('displayOrder', 'asc'));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty) {
          setHasFirestoreGallery(false);
          setGalleryItems(DEFAULT_GALLERY);
        } else {
          setHasFirestoreGallery(true);
          setGalleryItems(
            snapshot.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                title: data.title,
                caption: data.caption,
                category: data.category,
                imageUrl: data.imageUrl,
                storagePath: data.storagePath,
                displayOrder: data.displayOrder ?? 0,
                createdAt: data.createdAt ?? null,
                updatedAt: data.updatedAt ?? null,
              };
            }),
          );
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'gallery');
      },
    );
    return () => unsub();
  }, []);

  // Live Firestore Site Settings
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'siteSettings', 'main'),
      (snap) => {
        if (!snap.exists()) {
          setHasFirestoreSettings(false);
          setSiteSettings(DEFAULT_SITE_SETTINGS);
        } else {
          setHasFirestoreSettings(true);
          const data = snap.data();
          setSiteSettings({
            heroBannerUrl:
              data.heroBannerUrl || DEFAULT_SITE_SETTINGS.heroBannerUrl,
            heroBannerStoragePath: data.heroBannerStoragePath || '',
            opportunityImageUrl:
              data.opportunityImageUrl ||
              DEFAULT_SITE_SETTINGS.opportunityImageUrl,
            opportunityImageStoragePath: data.opportunityImageStoragePath || '',
            aboutImageUrl:
              data.aboutImageUrl || DEFAULT_SITE_SETTINGS.aboutImageUrl,
            aboutImageStoragePath: data.aboutImageStoragePath || '',
            whatsappNumber:
              data.whatsappNumber || DEFAULT_SITE_SETTINGS.whatsappNumber,
            updatedAt: data.updatedAt ?? null,
          });
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'siteSettings/main');
      },
    );
    return () => unsub();
  }, []);

  const scrollToElement = (id: string) => {
    if (isAdminView) {
      window.location.hash = '';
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
    window.location.hash = '';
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
              hasFirestoreProducts={hasFirestoreProducts}
              hasFirestoreGallery={hasFirestoreGallery}
              hasFirestoreSettings={hasFirestoreSettings}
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
