import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Image as ImageIcon,
  Lock,
  LogOut,
  Package,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import {
  AUTHORIZED_ADMIN_EMAIL,
  DEFAULT_GALLERY,
  DEFAULT_PRODUCTS,
  DEFAULT_SITE_SETTINGS,
} from '../data/defaults';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type { GalleryItem, LeadRecord, ProductItem, SiteSettings } from '../types';
import { AdminLeadsTab } from './AdminLeadsTab';
import { AdminMediaTab } from './AdminMediaTab';
import { AdminProductsTab } from './AdminProductsTab';

interface AdminDashboardProps {
  products: ProductItem[];
  galleryItems: GalleryItem[];
  siteSettings: SiteSettings;
  hasFirestoreProducts: boolean;
  hasFirestoreGallery: boolean;
  hasFirestoreSettings: boolean;
  onExitAdmin: () => void;
}

type AdminTab = 'leads' | 'products' | 'media';

export function AdminDashboard({
  products,
  galleryItems,
  siteSettings,
  hasFirestoreProducts,
  hasFirestoreGallery,
  hasFirestoreSettings,
  onExitAdmin,
}: AdminDashboardProps) {
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [authLoading, setAuthLoading] = useState(true);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('leads');

  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [leadsLoading, setLeadsLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    type: 'success' | 'error';
  } | null>(null);

  const notify = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 5000);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAuthorizedAdmin(false);
        setAuthLoading(false);
        return;
      }

      if (!nextUser.emailVerified) {
        setIsAuthorizedAdmin(false);
        setAuthLoading(false);
        return;
      }

      if (nextUser.email === AUTHORIZED_ADMIN_EMAIL) {
        setIsAuthorizedAdmin(true);
        setAuthLoading(false);
        return;
      }

      try {
        const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
        setIsAuthorizedAdmin(adminSnap.exists());
      } catch {
        setIsAuthorizedAdmin(false);
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsub();
  }, []);

  // Subscribe to leads only once auth is verified admin
  useEffect(() => {
    if (!isAuthorizedAdmin) {
      setLeads([]);
      setLeadsLoading(false);
      return;
    }

    setLeadsLoading(true);
    const leadsQuery = query(
      collection(db, 'leads'),
      orderBy('submittedAt', 'desc'),
    );

    const unsub = onSnapshot(
      leadsQuery,
      (snapshot) => {
        const rows: LeadRecord[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            fullName: data.fullName,
            whatsappNumber: data.whatsappNumber,
            email: data.email,
            city: data.city,
            state: data.state,
            ageConfirmed: data.ageConfirmed,
            interestType: data.interestType,
            message: data.message,
            consent: data.consent,
            leadStatus: data.leadStatus,
            submittedAt: data.submittedAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        setLeads(rows);
        setLeadsLoading(false);
      },
      (error) => {
        setLeadsLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'leads');
      },
    );

    return () => unsub();
  }, [isAuthorizedAdmin]);

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      notify(`Sign-in cancelled or failed: ${msg}`, 'error');
    }
  };

  const handleSeedStarterContent = async () => {
    setSeeding(true);
    try {
      const batch = writeBatch(db);
      if (!hasFirestoreSettings) {
        batch.set(doc(db, 'siteSettings', 'main'), {
          ...DEFAULT_SITE_SETTINGS,
          updatedAt: serverTimestamp(),
        });
      }
      if (!hasFirestoreProducts) {
        for (const p of DEFAULT_PRODUCTS) {
          batch.set(doc(db, 'products', p.id), {
            name: p.name,
            category: p.category,
            shortDescription: p.shortDescription,
            fullDescription: p.fullDescription,
            features: p.features || [],
            ingredients: p.ingredients || '',
            usageNotes: p.usageNotes || '',
            imageUrl: p.imageUrl,
            imageStoragePath: p.imageStoragePath || '',
            galleryUrls: p.galleryUrls || [],
            galleryStoragePaths: p.galleryStoragePaths || [],
            displayOrder: p.displayOrder,
            isActive: p.isActive,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      if (!hasFirestoreGallery) {
        for (const g of DEFAULT_GALLERY) {
          batch.set(doc(db, 'gallery', g.id), {
            title: g.title,
            caption: g.caption || '',
            category: g.category,
            imageUrl: g.imageUrl,
            storagePath: g.storagePath || '',
            displayOrder: g.displayOrder,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
      notify('Starter products, gallery items, and site settings initialized in Firestore.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'siteSettings/products/gallery');
    } finally {
      setSeeding(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center bg-[#FAF7F2]">
        <p className="text-sm text-[#5C4738]">Verifying admin session...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-[80vh] bg-[#F3ECE1] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#FAF7F2] border border-[#2C1E16]/12 rounded-2xl p-8 text-center shadow-sm">
          <div className="w-12 h-12 rounded-full bg-[#EAE0D0] border border-[#C9A45C]/40 flex items-center justify-center mx-auto mb-5">
            <Lock className="w-5 h-5 text-[#96722E]" />
          </div>
          <h1 className="font-editorial text-3xl font-semibold text-[#2C1E16] mb-2">
            SAK Glow &amp; Wellness Admin
          </h1>
          <p className="text-sm text-[#5C4738] leading-relaxed mb-6">
            Sign in with your authorized Google account to manage leads,
            export enquiries, and upload or replace product and website imagery.
          </p>
          <button
            type="button"
            onClick={handleSignIn}
            className="w-full py-3 px-5 rounded-xl bg-[#2C1E16] text-[#FAF7F2] text-sm font-semibold hover:bg-[#3F2B20] transition-colors cursor-pointer mb-4"
          >
            Sign in with Google
          </button>
          <button
            type="button"
            onClick={onExitAdmin}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C4738] hover:text-[#2C1E16] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Public Website</span>
          </button>
        </div>
      </div>
    );
  }

  if (!isAuthorizedAdmin) {
    return (
      <div className="min-h-[80vh] bg-[#F3ECE1] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#FAF7F2] border border-[#991B1B]/25 rounded-2xl p-8 text-center shadow-sm">
          <div className="w-12 h-12 rounded-full bg-[#FEF2F2] border border-[#991B1B]/25 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-5 h-5 text-[#991B1B]" />
          </div>
          <h1 className="font-editorial text-3xl font-semibold text-[#2C1E16] mb-2">
            Access Restricted
          </h1>
          <p className="text-sm text-[#5C4738] leading-relaxed mb-5">
            The signed-in account (<strong>{user.email}</strong>) is not
            authorized for admin access. Only verified administrator accounts can
            view private leads or modify catalog media.
          </p>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="w-full py-2.5 px-4 rounded-xl bg-[#2C1E16] text-[#FAF7F2] text-xs font-semibold cursor-pointer"
            >
              Sign Out &amp; Switch Account
            </button>
            <button
              type="button"
              onClick={onExitAdmin}
              className="w-full py-2.5 px-4 rounded-xl border border-[#2C1E16]/15 text-xs font-medium text-[#2C1E16] cursor-pointer"
            >
              Return to Homepage
            </button>
          </div>
        </div>
      </div>
    );
  }

  const needsInitialSeed =
    !hasFirestoreProducts || !hasFirestoreGallery || !hasFirestoreSettings;

  return (
    <div className="min-h-screen bg-[#F3ECE1] py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Top Admin Header Bar */}
        <div className="rounded-2xl bg-[#FAF7F2] border border-[#2C1E16]/10 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#96722E] uppercase tracking-wider">
              Admin Workspace · {user.email}
            </p>
            <h1 className="font-editorial text-3xl font-semibold text-[#2C1E16]">
              Lead &amp; Media Management Console
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#2C1E16]/15 text-xs font-medium text-[#2C1E16] hover:bg-[#F3ECE1] cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>View Live Website</span>
            </button>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2C1E16] text-[#FAF7F2] text-xs font-semibold hover:bg-[#3F2B20] cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5 text-[#C9A45C]" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Toast Notification */}
        {toast && (
          <div
            role="status"
            className={`rounded-xl px-4 py-3 text-xs font-medium border ${
              toast.type === 'error'
                ? 'bg-[#FEF2F2] border-[#991B1B]/25 text-[#991B1B]'
                : 'bg-[#FAF7F2] border-[#96722E]/40 text-[#2C1E16]'
            }`}
          >
            {toast.message}
          </div>
        )}

        {/* Starter Content Seeding Prompt (if Firestore collections are empty) */}
        {needsInitialSeed && (
          <div className="rounded-xl bg-[#FAF7F2] border border-[#C9A45C]/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Sparkles className="w-4 h-4 text-[#96722E] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-[#2C1E16]">
                  Initialize Starter Catalog &amp; Banners in Firestore
                </p>
                <p className="text-xs text-[#5C4738] mt-0.5">
                  Save the starter products, gallery cards, and banner defaults
                  into your live Firestore database so you can edit or replace
                  them directly.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedStarterContent}
              className="px-4 py-2 rounded-lg bg-[#2C1E16] text-[#FAF7F2] text-xs font-semibold hover:bg-[#3F2B20] cursor-pointer whitespace-nowrap shrink-0"
            >
              {seeding ? 'Saving to Firestore...' : 'Save Starter Catalog'}
            </button>
          </div>
        )}

        {/* Admin Section Tabs */}
        <div className="flex flex-wrap items-center gap-2 p-1.5 bg-[#FAF7F2] border border-[#2C1E16]/10 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('leads')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'leads'
                ? 'bg-[#2C1E16] text-[#FAF7F2]'
                : 'text-[#5C4738] hover:text-[#2C1E16]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Leads CRM ({leads.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'products'
                ? 'bg-[#2C1E16] text-[#FAF7F2]'
                : 'text-[#5C4738] hover:text-[#2C1E16]'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>Products &amp; Images ({products.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('media')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'media'
                ? 'bg-[#2C1E16] text-[#FAF7F2]'
                : 'text-[#5C4738] hover:text-[#2C1E16]'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Site Banners, Gallery &amp; WhatsApp</span>
          </button>
        </div>

        {/* Active Tab Viewport */}
        {activeTab === 'leads' && (
          <AdminLeadsTab
            leads={leads}
            loading={leadsLoading}
            onNotify={notify}
          />
        )}
        {activeTab === 'products' && (
          <AdminProductsTab products={products} onNotify={notify} />
        )}
        {activeTab === 'media' && (
          <AdminMediaTab
            siteSettings={siteSettings}
            galleryItems={galleryItems}
            onNotify={notify}
          />
        )}
      </div>
    </div>
  );
}
