import { useState } from 'react';
import { Menu, MessageCircle, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { buildWhatsAppUrl } from '../lib/firebase';
import { DEFAULT_WHATSAPP_MESSAGE } from '../data/defaults';

interface HeaderProps {
  whatsappNumber: string;
  isAdminView: boolean;
  onNavigateSection: (sectionId: string) => void;
  onOpenAdmin: () => void;
  onGoHome: () => void;
}

export function Header({
  whatsappNumber,
  isAdminView,
  onNavigateSection,
  onOpenAdmin,
  onGoHome,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { label: 'Opportunity', id: 'opportunity' },
    { label: 'Products', id: 'products' },
    { label: 'Gallery', id: 'gallery' },
    { label: 'FAQ', id: 'faq' },
  ];

  const handleLinkClick = (id: string) => {
    setMobileMenuOpen(false);
    onNavigateSection(id);
  };

  return (
    <header className="sticky top-0 z-40 h-16 bg-[#FAF7F2]/92 backdrop-blur-md border-b border-[#2C1E16]/10">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onGoHome();
          }}
          className="font-editorial text-xl sm:text-2xl font-semibold tracking-tight text-[#2C1E16] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#96722E]"
        >
          SAK Glow &amp; Wellness
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5C4738]"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleLinkClick(item.id)}
              className="relative py-1 hover:text-[#2C1E16] transition-colors whitespace-nowrap shrink-0 cursor-pointer after:content-[''] after:absolute after:left-0 after:bottom-0 after:w-full after:h-px after:bg-[#96722E] after:scale-x-0 hover:after:scale-x-100 after:transition-transform after:duration-200 after:origin-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#96722E]"
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenAdmin();
            }}
            className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#96722E] ${
              isAdminView
                ? 'text-[#96722E] font-semibold'
                : 'hover:text-[#2C1E16]'
            }`}
          >
            Admin
          </button>
        </nav>

        {/* Zone 3: Primary Action + Mobile Menu Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <a
            href={buildWhatsAppUrl(whatsappNumber, DEFAULT_WHATSAPP_MESSAGE)}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2C1E16] text-[#FAF7F2] text-xs font-medium hover:bg-[#3F2B20] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#96722E]"
          >
            <MessageCircle className="w-3.5 h-3.5 text-[#C9A45C]" />
            <span>Chat on WhatsApp</span>
          </a>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-[#2C1E16]/15 text-[#2C1E16] hover:bg-[#F3ECE1] transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Animated Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="md:hidden bg-[#FAF7F2] border-b border-[#2C1E16]/12 shadow-lg px-4 py-4 space-y-1"
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleLinkClick(item.id)}
                className="w-full text-left px-3 py-3 rounded-lg text-sm font-medium text-[#2C1E16] hover:bg-[#F3ECE1] transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAdmin();
              }}
              className="w-full text-left px-3 py-3 rounded-lg text-sm font-medium text-[#96722E] hover:bg-[#F3ECE1] transition-colors cursor-pointer"
            >
              Admin Dashboard
            </button>
            <div className="pt-2">
              <a
                href={buildWhatsAppUrl(whatsappNumber, DEFAULT_WHATSAPP_MESSAGE)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-[#2C1E16] text-[#FAF7F2] text-sm font-medium"
              >
                <MessageCircle className="w-4 h-4 text-[#C9A45C]" />
                <span>Chat on WhatsApp</span>
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
