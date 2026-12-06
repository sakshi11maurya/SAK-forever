import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Database,
  Image as ImageIcon,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  AUTHORIZED_ADMIN_EMAIL,
  DEFAULT_GALLERY,
  DEFAULT_PRODUCTS,
  DEFAULT_SITE_SETTINGS,
} from '../data/defaults';
import {
  formatSupabaseError,
  isSupabaseConfigured,
  mapLeadRow,
  supabase,
} from '../lib/supabase';
import { buildWhatsAppUrl } from '../lib/utils';
import type {
  GalleryItem,
  LeadRecord,
  ProductItem,
  SiteSettings,
} from '../types';
import {
  AdminLeadsTab,
  formatLeadDateShort,
  LEAD_STATUSES,
  LeadStatusBadge,
} from './AdminLeadsTab';
import { AdminMediaTab } from './AdminMediaTab';
import { AdminProductsTab } from './AdminProductsTab';

interface AdminDashboardProps {
  products: ProductItem[];
  galleryItems: GalleryItem[];
  siteSettings: SiteSettings;
  hasSupabaseProducts: boolean;
  hasSupabaseGallery: boolean;
  hasSupabaseSettings: boolean;
  onDataChanged: () => Promise<void> | void;
  onExitAdmin: () => void;
}

type AdminSection = 'overview' | 'leads' | 'products' | 'media';

export function AdminDashboard({
  products,
  galleryItems,
  siteSettings,
  hasSupabaseProducts,
  hasSupabaseGallery,
  hasSupabaseSettings,
  onDataChanged,
  onExitAdmin,
}: AdminDashboardProps) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [iframeOAuthUrl, setIframeOAuthUrl] = useState<string | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);

  const isEmbeddedIframe = useMemo(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  }, []);

  const [activeSection, setActiveSection] = useState<AdminSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [selectedLeadFromOverview, setSelectedLeadFromOverview] = useState<
    string | null
  >(null);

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

  // Verify admin membership via BOTH verified authorized Gmail AND server-side public.is_admin()
  const verifySessionAdmin = useCallback(async (session: Session | null) => {
    const client = supabase;
    if (!session?.user || !client) {
      setUser(null);
      setIsAuthorizedAdmin(false);
      setAuthLoading(false);
      return;
    }

    setUser(session.user);
    setAuthLoading(true);

    const normalizedEmail = (session.user.email || '').trim().toLowerCase();
    const isVerifiedEmail = Boolean(
      session.user.email_confirmed_at || session.user.confirmed_at,
    );
    if (!isVerifiedEmail || normalizedEmail !== AUTHORIZED_ADMIN_EMAIL) {
      setIsAuthorizedAdmin(false);
      setAuthLoading(false);
      return;
    }

    try {
      const { data: rpcIsAdmin, error: rpcError } = await client.rpc('is_admin');
      if (!rpcError) {
        setIsAuthorizedAdmin(Boolean(rpcIsAdmin));
      } else {
        const { data, error } = await client
          .from('admin_users')
          .select('user_id, role')
          .eq('user_id', session.user.id)
          .maybeSingle();

        if (error) {
          console.warn('Admin role verification check failed:', error.message);
          setIsAuthorizedAdmin(false);
        } else {
          setIsAuthorizedAdmin(Boolean(data && data.role === 'admin'));
        }
      }
    } catch {
      setIsAuthorizedAdmin(false);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    const client = supabase;
    const searchParams = new URLSearchParams(window.location.search);
    const rawHash = window.location.hash.startsWith('#')
      ? window.location.hash.slice(1)
      : window.location.hash;
    const hashParams = new URLSearchParams(rawHash);

    const oauthErr =
      searchParams.get('error_description') ||
      hashParams.get('error_description') ||
      searchParams.get('error') ||
      hashParams.get('error') ||
      null;
    if (oauthErr) {
      setAuthError(oauthErr);
    }

    if (!isSupabaseConfigured || !client) {
      setAuthLoading(false);
      return;
    }

    const accessToken = hashParams.get('access_token');
    const refreshToken = hashParams.get('refresh_token');
    const hasHashTokens = Boolean(accessToken && refreshToken);
    const hasPkceCode = searchParams.has('code');

    let isMounted = true;
    let checkSeq = 0;

    const cleanOAuthUrl = () => {
      try {
        window.sessionStorage.removeItem('sak_admin_oauth_pending');
      } catch {
        // Ignore storage restrictions
      }
      if (
        window.location.hash.includes('access_token=') ||
        window.location.hash.includes('refresh_token=') ||
        searchParams.has('code')
      ) {
        try {
          window.history.replaceState({}, '', '/?view=admin#admin');
        } catch {
          window.location.hash = '#admin';
        }
      }
    };

    const runVerification = async (session: Session | null) => {
      const seq = ++checkSeq;
      if (!isMounted) return;
      if (session) {
        cleanOAuthUrl();
      }
      await verifySessionAdmin(session);
      if (seq !== checkSeq || !isMounted) return;
    };

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session) => {
      if (!isMounted) return;
      if (event === 'SIGNED_OUT') {
        void runVerification(null);
        return;
      }
      if (session) {
        void runVerification(session);
      } else if (event === 'INITIAL_SESSION' && !hasHashTokens && !hasPkceCode) {
        void runVerification(null);
      }
    });

    const initializeAuth = async () => {
      try {
        const { data, error } = await client.auth.getSession();
        if (!isMounted) return;

        if (error) {
          setAuthError(error.message);
          setAuthLoading(false);
          return;
        }

        if (data.session) {
          await runVerification(data.session);
          return;
        }

        // Fallback: if Supabase returned #access_token=... in URL hash but getSession()
        // did not consume it yet, hydrate the session explicitly.
        if (hasHashTokens && accessToken && refreshToken) {
          const { data: hydrated, error: hydrateError } =
            await client.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
          if (!isMounted) return;
          if (hydrateError) {
            setAuthError(hydrateError.message);
            setAuthLoading(false);
            return;
          }
          await runVerification(hydrated.session);
          return;
        }

        // If no OAuth callback parameters exist, stop loading immediately.
        if (!hasPkceCode) {
          await runVerification(null);
        }
      } catch (err) {
        if (!isMounted) return;
        setAuthError(formatSupabaseError(err));
        setAuthLoading(false);
      }
    };

    void initializeAuth();

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [verifySessionAdmin]);

  const fetchLeads = useCallback(async () => {
    if (!isAuthorizedAdmin || !supabase) {
      setLeads([]);
      setLeadsLoading(false);
      return;
    }

    setLeadsLoading(true);
    try {
      const { data, error } = await supabase
        .from('leads')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500);

      if (error) {
        notify(`Failed to load leads: ${error.message}`, 'error');
        setLeads([]);
      } else {
        setLeads(
          (data || []).map((row) => mapLeadRow(row as Record<string, unknown>)),
        );
      }
    } catch (err) {
      notify(`Failed to load leads: ${formatSupabaseError(err)}`, 'error');
    } finally {
      setLeadsLoading(false);
    }
  }, [isAuthorizedAdmin]);

  useEffect(() => {
    const client = supabase;
    if (!isAuthorizedAdmin || !client) {
      setLeads([]);
      setLeadsLoading(false);
      return;
    }

    void fetchLeads();

    const channel = client
      .channel('admin-leads-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'leads' },
        () => {
          void fetchLeads();
        },
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [isAuthorizedAdmin, fetchLeads]);

  const overviewStats = useMemo(() => {
    const total = leads.length;
    const newCount = leads.filter((l) => l.status === 'New').length;
    const contactedCount = leads.filter((l) => l.status === 'Contacted').length;
    const interestedCount = leads.filter(
      (l) => l.status === 'Interested',
    ).length;
    const convertedCount = leads.filter((l) => l.status === 'Converted').length;

    const statusBreakdown = LEAD_STATUSES.map((status) => {
      const count = leads.filter((l) => l.status === status).length;
      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
      return { status, count, pct };
    });

    const businessCount = leads.filter(
      (l) =>
        l.interest === 'Work From Home Business Opportunity' ||
        l.interest === 'Work From Home Opportunity',
    ).length;
    const productCount = leads.filter(
      (l) => l.interest === 'Product Information',
    ).length;
    const bothCount = leads.filter((l) => l.interest === 'Both').length;

    return {
      cards: [
        { label: 'Total Leads', value: total },
        { label: 'New Leads', value: newCount },
        { label: 'Contacted Leads', value: contactedCount },
        { label: 'Interested Leads', value: interestedCount },
        { label: 'Converted Leads', value: convertedCount },
      ],
      statusBreakdown,
      interestBreakdown: [
        { label: 'Work From Home Business Opportunity', count: businessCount },
        { label: 'Product Information', count: productCount },
        { label: 'Both (Opportunity & Products)', count: bothCount },
      ],
      recentLeads: leads.slice(0, 6),
    };
  }, [leads]);

  const handleSignIn = async () => {
    if (!supabase) return;
    setAuthError(null);
    setIframeOAuthUrl(null);
    setSigningIn(true);
    try {
      try {
        window.sessionStorage.setItem('sak_admin_oauth_pending', '1');
      } catch {
        // Ignore storage errors
      }
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/?view=admin`,
          skipBrowserRedirect: isEmbeddedIframe,
          queryParams: {
            prompt: 'select_account',
          },
        },
      });
      if (error) {
        setAuthError(error.message);
        setSigningIn(false);
        return;
      }
      if (isEmbeddedIframe && data?.url) {
        try {
          const parsedUrl = new URL(data.url);
          if (parsedUrl.protocol === 'https:') {
            setIframeOAuthUrl(parsedUrl.toString());
          } else {
            setAuthError('Unexpected OAuth redirect protocol.');
          }
        } catch {
          setAuthError('Invalid OAuth redirect URL.');
        }
        setSigningIn(false);
      }
    } catch (err) {
      setAuthError(formatSupabaseError(err));
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    try {
      try {
        window.sessionStorage.removeItem('sak_admin_oauth_pending');
      } catch {
        // Ignore storage errors
      }
      await supabase.auth.signOut();
      setUser(null);
      setIsAuthorizedAdmin(false);
      setLeads([]);
    } catch (err) {
      notify(`Sign-out note: ${formatSupabaseError(err)}`, 'error');
    }
  };

  const handleCopyUid = async () => {
    if (!user?.id) return;
    try {
      await navigator.clipboard.writeText(user.id);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 2500);
    } catch {
      // Clipboard API may be blocked in restricted contexts
    }
  };

  const handleSeedStarterContent = async () => {
    if (!supabase) return;
    setSeeding(true);
    try {
      if (!hasSupabaseSettings) {
        const { error: settingsErr } = await supabase
          .from('site_settings')
          .upsert(
            {
              id: 'main',
              hero_banner_url: DEFAULT_SITE_SETTINGS.heroBannerUrl,
              hero_banner_storage_path:
                DEFAULT_SITE_SETTINGS.heroBannerStoragePath || '',
              opportunity_image_url: DEFAULT_SITE_SETTINGS.opportunityImageUrl,
              opportunity_image_storage_path:
                DEFAULT_SITE_SETTINGS.opportunityImageStoragePath || '',
              about_image_url: DEFAULT_SITE_SETTINGS.aboutImageUrl || '',
              about_image_storage_path:
                DEFAULT_SITE_SETTINGS.aboutImageStoragePath || '',
              whatsapp_number: DEFAULT_SITE_SETTINGS.whatsappNumber,
            },
            { onConflict: 'id' },
          );
        if (settingsErr) throw settingsErr;
      }

      if (!hasSupabaseProducts) {
        const productRows = DEFAULT_PRODUCTS.map((p) => ({
          id: p.id,
          name: p.name,
          category: p.category,
          short_description: p.shortDescription,
          full_description: p.fullDescription,
          features: p.features || [],
          ingredients: p.ingredients || '',
          usage_notes: p.usageNotes || '',
          image_url: p.imageUrl,
          image_storage_path: p.imageStoragePath || '',
          gallery_urls: p.galleryUrls || [],
          gallery_storage_paths: p.galleryStoragePaths || [],
          display_order: p.displayOrder,
          is_active: p.isActive,
        }));
        const { error: prodErr } = await supabase
          .from('products')
          .upsert(productRows, { onConflict: 'id' });
        if (prodErr) throw prodErr;
      }

      if (!hasSupabaseGallery) {
        const galleryRows = DEFAULT_GALLERY.map((g) => ({
          id: g.id,
          title: g.title,
          caption: g.caption || '',
          category: g.category,
          image_url: g.imageUrl,
          storage_path: g.storagePath || '',
          display_order: g.displayOrder,
        }));
        const { error: galErr } = await supabase
          .from('gallery')
          .upsert(galleryRows, { onConflict: 'id' });
        if (galErr) throw galErr;
      }

      await onDataChanged();
      notify(
        'Starter products, gallery items, and site settings saved in Supabase.',
      );
    } catch (error) {
      notify(
        `Failed to save starter catalog: ${formatSupabaseError(error)}`,
        'error',
      );
    } finally {
      setSeeding(false);
    }
  };

  if (!isSupabaseConfigured || !supabase) {
    return (
      <div className="min-h-[80vh] bg-[#F3ECE1] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-[#FAF7F2] border border-[#C9A45C]/45 rounded-2xl p-8 text-center shadow-sm">
          <div className="w-12 h-12 rounded-full bg-[#EAE0D0] border border-[#C9A45C]/40 flex items-center justify-center mx-auto mb-5">
            <Database className="w-5 h-5 text-[#96722E]" />
          </div>
          <h1 className="font-editorial text-3xl font-semibold text-[#2C1E16] mb-2">
            Supabase Setup Required
          </h1>
          <p className="text-sm text-[#5C4738] leading-relaxed mb-5">
            Configure your Supabase project environment variables (
            <code className="font-mono text-xs bg-[#F3ECE1] px-1.5 py-0.5 rounded">
              VITE_SUPABASE_URL
            </code>{' '}
            and{' '}
            <code className="font-mono text-xs bg-[#F3ECE1] px-1.5 py-0.5 rounded">
              VITE_SUPABASE_ANON_KEY
            </code>{' '}
            or{' '}
            <code className="font-mono text-xs bg-[#F3ECE1] px-1.5 py-0.5 rounded">
              VITE_SUPABASE_PUBLISHABLE_KEY
            </code>
            ) and run the SQL schema migration to enable Google Sign-In and lead
            management.
          </p>
          <button
            type="button"
            onClick={onExitAdmin}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#2C1E16] text-[#FAF7F2] text-xs font-semibold hover:bg-[#3F2B20] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Public Website</span>
          </button>
        </div>
      </div>
    );
  }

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
            Sign in with your authorized Google account via Supabase Auth to
            access private lead management, export enquiries, and manage product
            or banner media.
          </p>
          {authError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-[#991B1B]/30 bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B] text-left"
            >
              {authError}
            </div>
          )}
          {iframeOAuthUrl ? (
            <div className="mb-4 space-y-3">
              <div className="rounded-xl border border-[#C9A45C]/50 bg-[#F3ECE1] px-3.5 py-2.5 text-xs text-[#5C4738] text-left leading-relaxed">
                Google Sign-In cannot run inside an embedded preview frame. Open
                sign-in in a new browser tab, or sign in directly on your live
                Vercel URL.
              </div>
              <a
                href={iframeOAuthUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center py-3 px-5 rounded-xl bg-[#2C1E16] text-[#FAF7F2] text-sm font-semibold hover:bg-[#3F2B20] transition-colors"
              >
                Continue Google Sign-In in New Tab
              </a>
            </div>
          ) : (
            <button
              type="button"
              disabled={signingIn}
              onClick={handleSignIn}
              className="w-full py-3 px-5 rounded-xl bg-[#2C1E16] text-[#FAF7F2] text-sm font-semibold hover:bg-[#3F2B20] disabled:opacity-65 transition-colors cursor-pointer mb-4"
            >
              {signingIn ? 'Preparing Google Sign-In...' : 'Sign in with Google'}
            </button>
          )}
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
        <div className="max-w-lg w-full bg-[#FAF7F2] border border-[#991B1B]/25 rounded-2xl p-8 text-center shadow-sm">
          <div className="w-12 h-12 rounded-full bg-[#FEF2F2] border border-[#991B1B]/25 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-5 h-5 text-[#991B1B]" />
          </div>
          <h1 className="font-editorial text-3xl font-semibold text-[#2C1E16] mb-2">
            Access Restricted
          </h1>
          <p className="text-sm text-[#5C4738] leading-relaxed mb-4">
            The signed-in account (<strong>{user.email}</strong>) is not in the
            trusted{' '}
            <code className="font-mono text-xs bg-[#F3ECE1] px-1.5 py-0.5 rounded">
              public.admin_users
            </code>{' '}
            allowlist. Only verified administrator UUIDs can view private leads
            or modify catalog media.
          </p>

          <div className="rounded-xl bg-[#F3ECE1] border border-[#2C1E16]/12 p-3.5 mb-5 text-left">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5C4738]">
                Your Authenticated User UID
              </span>
              <button
                type="button"
                onClick={handleCopyUid}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#96722E] hover:text-[#2C1E16] cursor-pointer"
              >
                {copiedUid ? (
                  <>
                    <Check className="w-3 h-3" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy UID</span>
                  </>
                )}
              </button>
            </div>
            <p className="font-mono text-xs text-[#2C1E16] break-all select-all">
              {user.id}
            </p>
            <p className="text-[11px] text-[#5C4738] mt-2 leading-relaxed">
              If you are the site owner, add this User UID to{' '}
              <code className="font-mono">public.admin_users</code> in your
              Supabase SQL Editor, then click Re-check Access below.
            </p>
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={async () => {
                if (!supabase) return;
                const { data } = await supabase.auth.getSession();
                await verifySessionAdmin(data.session);
              }}
              className="w-full py-2.5 px-4 rounded-xl border border-[#C9A45C]/60 bg-[#F8EFE0] text-[#2C1E16] text-xs font-semibold hover:bg-[#F3ECE1] cursor-pointer"
            >
              Re-check Admin Access
            </button>
            <button
              type="button"
              onClick={handleSignOut}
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
    !hasSupabaseProducts || !hasSupabaseGallery || !hasSupabaseSettings;

  const navItems: {
    id: AdminSection;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }[] = [
    { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
    {
      id: 'leads',
      label: 'Leads Management',
      icon: Users,
      count: leads.length,
    },
    {
      id: 'products',
      label: 'Products & Images',
      icon: Package,
      count: products.length,
    },
    { id: 'media', label: 'Banners & WhatsApp', icon: ImageIcon },
  ];

  const sectionTitleMap: Record<AdminSection, string> = {
    overview: 'Dashboard Overview',
    leads: 'Leads Management',
    products: 'Products & Images',
    media: 'Site Banners, Gallery & WhatsApp',
  };

  const switchSection = (section: AdminSection) => {
    setActiveSection(section);
    setMobileNavOpen(false);
    if (section !== 'leads') {
      setSelectedLeadFromOverview(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3ECE1] flex">
      {/* Desktop Sidebar (260px) */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-[#FAF7F2] border-r border-[#2C1E16]/10">
        <div className="p-5 border-b border-[#2C1E16]/10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#96722E]">
            SAK Glow &amp; Wellness
          </p>
          <p className="font-editorial text-2xl font-semibold text-[#2C1E16] mt-0.5">
            Admin Console
          </p>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchSection(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2C1E16] text-[#FAF7F2]'
                    : 'text-[#5C4738] hover:text-[#2C1E16] hover:bg-[#F3ECE1]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 truncate">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-[#C9A45C]' : 'text-[#96722E]'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.count === 'number' && (
                  <span
                    className={`font-mono text-[11px] tabular-nums px-2 py-0.5 rounded-md ${
                      active
                        ? 'bg-[#3F2B20] text-[#FAF7F2]'
                        : 'bg-[#EAE0D0] text-[#2C1E16]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#2C1E16]/10 space-y-2.5">
          <div className="px-2">
            <p className="text-[11px] text-[#5C4738]">Signed in as</p>
            <p className="text-xs font-semibold text-[#2C1E16] truncate">
              {user.email}
            </p>
          </div>
          <button
            type="button"
            onClick={onExitAdmin}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#2C1E16]/15 text-xs font-medium text-[#2C1E16] hover:bg-[#F3ECE1] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>View Live Website</span>
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#2C1E16] text-[#FAF7F2] text-xs font-semibold hover:bg-[#3F2B20] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 text-[#C9A45C]" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-[#2C1E16]/50 backdrop-blur-xs flex"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-72 max-w-[85vw] bg-[#FAF7F2] h-full flex flex-col border-r border-[#2C1E16]/15 shadow-2xl"
          >
            <div className="p-5 border-b border-[#2C1E16]/10 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#96722E]">
                  SAK Glow &amp; Wellness
                </p>
                <p className="font-editorial text-xl font-semibold text-[#2C1E16]">
                  Admin Console
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-lg border border-[#2C1E16]/15 text-[#2C1E16]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => switchSection(item.id)}
                    className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                      active
                        ? 'bg-[#2C1E16] text-[#FAF7F2]'
                        : 'text-[#5C4738] hover:bg-[#F3ECE1]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {typeof item.count === 'number' && (
                      <span className="font-mono text-[11px] tabular-nums">
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="p-4 border-t border-[#2C1E16]/10 space-y-2">
              <p className="text-xs font-medium text-[#5C4738] truncate">
                {user.email}
              </p>
              <button
                type="button"
                onClick={onExitAdmin}
                className="w-full py-2 rounded-lg border border-[#2C1E16]/15 text-xs font-medium text-[#2C1E16]"
              >
                View Live Website
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full py-2 rounded-lg bg-[#2C1E16] text-[#FAF7F2] text-xs font-semibold"
              >
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Workspace Header */}
        <header className="bg-[#FAF7F2] border-b border-[#2C1E16]/10 px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin sidebar"
              className="lg:hidden p-2 rounded-lg border border-[#2C1E16]/15 text-[#2C1E16] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#96722E] uppercase tracking-wider truncate">
                Admin Workspace · {sectionTitleMap[activeSection]}
              </p>
              <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#2C1E16] truncate">
                {sectionTitleMap[activeSection]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void fetchLeads()}
              title="Refresh leads"
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#2C1E16]/15 text-[#2C1E16] hover:bg-[#F3ECE1] cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${leadsLoading ? 'animate-spin' : ''}`}
              />
            </button>
            {activeSection !== 'leads' && (
              <button
                type="button"
                onClick={() => switchSection('leads')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2C1E16] text-[#FAF7F2] text-xs font-semibold hover:bg-[#3F2B20] cursor-pointer whitespace-nowrap"
              >
                <Users className="w-3.5 h-3.5 text-[#C9A45C]" />
                <span>Manage Leads ({leads.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={onExitAdmin}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#2C1E16]/15 text-xs font-medium text-[#2C1E16] hover:bg-[#F3ECE1] cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Public Site</span>
            </button>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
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

          {/* Starter Content Seeding Prompt (if Supabase tables are empty) */}
          {needsInitialSeed && (
            <div className="rounded-xl bg-[#FAF7F2] border border-[#C9A45C]/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Sparkles className="w-4 h-4 text-[#96722E] mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-[#2C1E16]">
                    Initialize Starter Catalog &amp; Banners in Supabase
                  </p>
                  <p className="text-xs text-[#5C4738] mt-0.5">
                    Save the starter products, gallery cards, and banner
                    defaults into your Supabase database so you can edit or
                    replace them directly.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={seeding}
                onClick={handleSeedStarterContent}
                className="px-4 py-2 rounded-lg bg-[#2C1E16] text-[#FAF7F2] text-xs font-semibold hover:bg-[#3F2B20] cursor-pointer whitespace-nowrap shrink-0"
              >
                {seeding ? 'Saving to Supabase...' : 'Save Starter Catalog'}
              </button>
            </div>
          )}

          {/* OVERVIEW SECTION */}
          {activeSection === 'overview' && (
            <div className="space-y-6">
              {/* 5 Summary KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-4">
                {overviewStats.cards.map((m) => (
                  <div
                    key={m.label}
                    className="rounded-xl bg-[#FAF7F2] border border-[#2C1E16]/12 p-4"
                  >
                    <p className="text-xs font-medium text-[#5C4738] truncate">
                      {m.label}
                    </p>
                    <p className="font-mono text-3xl font-semibold text-[#2C1E16] tabular-nums mt-1.5">
                      {leadsLoading ? '—' : m.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Pipeline Breakdown */}
                <div className="lg:col-span-5 rounded-xl bg-[#FAF7F2] border border-[#2C1E16]/12 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-editorial text-2xl font-semibold text-[#2C1E16]">
                      Lead Status Pipeline
                    </h2>
                    <button
                      type="button"
                      onClick={() => switchSection('leads')}
                      className="text-xs font-semibold text-[#96722E] hover:text-[#2C1E16] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Open CRM</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-3">
                    {overviewStats.statusBreakdown.map((item) => (
                      <div key={item.status} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <LeadStatusBadge status={item.status} />
                          <span className="font-mono tabular-nums text-[#2C1E16] font-semibold">
                            {item.count} ({item.pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#EAE0D0] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#96722E] transition-all duration-300"
                            style={{ width: `${item.pct}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="pt-4 border-t border-[#2C1E16]/10 space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5C4738]">
                      Enquiries by Interest
                    </p>
                    {overviewStats.interestBreakdown.map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="text-[#5C4738] truncate pr-2">
                          {row.label}
                        </span>
                        <span className="font-mono font-semibold text-[#2C1E16] tabular-nums">
                          {row.count}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Recent Enquiries Table */}
                <div className="lg:col-span-7 rounded-xl bg-[#FAF7F2] border border-[#2C1E16]/12 overflow-hidden flex flex-col">
                  <div className="px-5 py-4 border-b border-[#2C1E16]/10 flex items-center justify-between">
                    <h2 className="font-editorial text-2xl font-semibold text-[#2C1E16]">
                      Recent Enquiries
                    </h2>
                    <button
                      type="button"
                      onClick={() => switchSection('leads')}
                      className="text-xs font-semibold text-[#96722E] hover:text-[#2C1E16] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>View All ({leads.length})</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {leadsLoading ? (
                    <div className="p-5 space-y-3">
                      {[1, 2, 3].map((r) => (
                        <div
                          key={r}
                          className="h-10 rounded-lg bg-[#EAE0D0]/60 animate-pulse"
                        />
                      ))}
                    </div>
                  ) : overviewStats.recentLeads.length === 0 ? (
                    <div className="p-10 text-center text-sm text-[#5C4738]">
                      No enquiries recorded yet. Visitors submitting the
                      homepage form will appear here immediately.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#2C1E16]/8">
                      {overviewStats.recentLeads.map((lead) => (
                        <div
                          key={lead.id}
                          className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F3ECE1]/45 transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2.5 flex-wrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedLeadFromOverview(lead.id);
                                  setActiveSection('leads');
                                }}
                                className="font-semibold text-sm text-[#2C1E16] hover:text-[#96722E] cursor-pointer"
                              >
                                {lead.name}
                              </button>
                              <LeadStatusBadge status={lead.status} />
                            </div>
                            <p className="text-xs text-[#5C4738] mt-1 truncate">
                              <span className="font-mono tabular-nums">
                                +91 {lead.phone}
                              </span>
                              {' · '}
                              <span>{lead.interest}</span>
                              {lead.city ? ` · ${lead.city}` : ''}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono text-[11px] tabular-nums text-[#5C4738]">
                              {formatLeadDateShort(lead.createdAt)}
                            </span>
                            <a
                              href={buildWhatsAppUrl(
                                `91${lead.phone}`,
                                `Hello ${lead.name}! Thank you for your enquiry with SAK Glow & Wellness regarding ${lead.interest}.`,
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="WhatsApp Lead"
                              className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#2C1E16]/15 text-[#1B5E3A] hover:bg-[#EAE0D0]"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </a>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedLeadFromOverview(lead.id);
                                setActiveSection('leads');
                              }}
                              className="px-2.5 py-1.5 rounded-lg border border-[#2C1E16]/15 text-xs font-medium text-[#2C1E16] hover:bg-[#EAE0D0] cursor-pointer"
                            >
                              Details
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* LEADS MANAGEMENT SECTION */}
          {activeSection === 'leads' && (
            <AdminLeadsTab
              leads={leads}
              loading={leadsLoading}
              onNotify={notify}
              onLeadsChanged={fetchLeads}
              initialViewLeadId={selectedLeadFromOverview}
              onClearInitialViewLead={() => setSelectedLeadFromOverview(null)}
            />
          )}

          {/* PRODUCTS & IMAGES SECTION */}
          {activeSection === 'products' && (
            <AdminProductsTab
              products={products}
              onNotify={notify}
              onDataChanged={onDataChanged}
            />
          )}

          {/* BANNERS, GALLERY & WHATSAPP SECTION */}
          {activeSection === 'media' && (
            <AdminMediaTab
              siteSettings={siteSettings}
              galleryItems={galleryItems}
              onNotify={notify}
              onDataChanged={onDataChanged}
            />
          )}
        </div>
      </div>
    </div>
  );
}
