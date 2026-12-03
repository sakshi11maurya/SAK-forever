import { useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  MapPin,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ABOUT_IMAGE_FALLBACK,
  DEFAULT_WHATSAPP_MESSAGE,
  isLegacyProductPlaceholder,
} from '../data/defaults';
import { buildWhatsAppUrl } from '../lib/firebase';
import type { GalleryItem } from '../types';
import { ResilientImage } from './ResilientImage';

interface EditorialSectionsProps {
  aboutImageUrl: string;
  galleryItems: GalleryItem[];
  whatsappNumber: string;
  onScrollToForm: () => void;
  onOpenPrivacyPolicy: () => void;
  onOpenDisclaimer: () => void;
  onOpenAdmin: () => void;
}

const WHY_EXPLORE_PILLARS = [
  {
    index: '01.',
    title: 'Practical Digital Communication',
    detail:
      'Gain real-world familiarity with digital branding, respectful WhatsApp customer service, and modern online networking.',
  },
  {
    index: '02.',
    title: 'Everyday Wellness Literacy',
    detail:
      'Learn about botanical ingredients, skincare basics, and personal care choices you can explain accurately to customers.',
  },
  {
    index: '03.',
    title: 'Transparent Expectations',
    detail:
      'We focus on honest education over hype—no inflated claims, no fake income charts, and clear adult-only eligibility.',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Is this a salaried job or a business opportunity?',
    a: 'This is an independent, product-based direct-selling business opportunity associated with Forever Living products. It is not a salaried job or fixed-pay employment.',
  },
  {
    q: 'Is income guaranteed?',
    a: 'No. Income is never guaranteed in direct selling. Any earnings depend strictly on your personal effort, retail customer sales, product demand, consistency, and business expenses.',
  },
  {
    q: 'Who can enquire or participate?',
    a: 'Only adults aged 18 years or above may register interest or participate. You will be asked to confirm your age on the enquiry form.',
  },
  {
    q: 'Are there joining costs or mandatory purchases?',
    a: 'Learning about the business model and requesting information through SAK Glow & Wellness is completely free. If you decide to register as an independent distributor later, any official registration steps, KYC rules, and optional starter product orders are explained transparently upfront.',
  },
  {
    q: 'Is SAK Glow & Wellness the official Forever Living corporate website?',
    a: 'No. SAK Glow & Wellness is an independent informational and business presence operated by Sakshi to share product knowledge and direct-selling mentorship, and is not the official Forever Living Products corporate website.',
  },
  {
    q: 'How will my contact details be used after submitting the form?',
    a: 'Your details are stored securely and used solely to respond to your enquiry via WhatsApp, phone, or email with your explicit consent. We never sell or rent your personal data.',
  },
];

export function EditorialSections({
  aboutImageUrl,
  galleryItems,
  whatsappNumber,
  onScrollToForm,
  onOpenPrivacyPolicy,
  onOpenDisclaimer,
  onOpenAdmin,
}: EditorialSectionsProps) {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);

  const safeAboutImage = isLegacyProductPlaceholder(aboutImageUrl)
    ? ABOUT_IMAGE_FALLBACK
    : aboutImageUrl || ABOUT_IMAGE_FALLBACK;

  return (
    <>
      {/* ABOUT + WHY EXPLORE */}
      <section
        id="about"
        className="py-16 sm:py-24 bg-[#F3ECE1] border-b border-[#2C1E16]/10"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center mb-16">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-5"
            >
              <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-[#2C1E16]/12 shadow-[0_20px_50px_-24px_rgba(44,30,22,0.18)]">
                <ResilientImage
                  src={safeAboutImage}
                  alt="SAK Glow & Wellness Studio"
                  className="w-full h-full object-cover"
                />
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{
                duration: 0.5,
                delay: 0.08,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="lg:col-span-7"
            >
              <p className="text-xs font-semibold tracking-[0.18em] text-[#96722E] uppercase mb-3">
                About SAK Glow &amp; Wellness
              </p>
              <h2 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#2C1E16] leading-[1.12] text-balance mb-5">
                Wellness Knowledge Paired With Ethical Digital Mentorship
              </h2>
              <p className="text-base text-[#5C4738] leading-relaxed mb-4">
                SAK Glow &amp; Wellness was created to offer adults across India
                a calm, honest space to learn about aloe-based wellness and
                skincare products while exploring how modern digital direct
                selling works in practice.
              </p>
              <p className="text-sm text-[#5C4738] leading-relaxed mb-6">
                Please note:{' '}
                <strong className="text-[#2C1E16]">
                  SAK Glow &amp; Wellness
                </strong>{' '}
                is an independent informational and business presence. It is not
                the official Forever Living corporate website.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-[#2C1E16]/10">
                {WHY_EXPLORE_PILLARS.map((pillar) => (
                  <div key={pillar.title}>
                    <p className="font-mono text-xs text-[#96722E] mb-1">
                      {pillar.index}
                    </p>
                    <h3 className="font-editorial text-xl font-semibold text-[#2C1E16] mb-1.5">
                      {pillar.title}
                    </h3>
                    <p className="text-xs text-[#5C4738] leading-relaxed">
                      {pillar.detail}
                    </p>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* PRODUCT & LIFESTYLE GALLERY */}
      <section
        id="gallery"
        className="py-16 sm:py-24 bg-[#FAF7F2] border-b border-[#2C1E16]/10"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold tracking-[0.18em] text-[#96722E] uppercase mb-2">
                Visual Showcase
              </p>
              <h2 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#2C1E16]">
                Wellness &amp; Business Gallery
              </h2>
            </div>
            <p className="text-sm text-[#5C4738] max-w-md">
              A glimpse into daily botanical rituals, digital workspace habits,
              and original product photography managed directly in the Admin
              Dashboard.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {galleryItems.map((item, idx) => {
              const isProductGallerySlot =
                item.category === 'Wellness' ||
                item.category === 'Skincare' ||
                item.category === 'Oral Care';
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  onClick={() => setLightboxItem(item)}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-40px' }}
                  transition={{
                    duration: 0.4,
                    delay: idx * 0.05,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="group text-left rounded-2xl bg-[#F3ECE1] border border-[#2C1E16]/10 overflow-hidden cursor-pointer transition-all duration-200 hover:-translate-y-1 flex flex-col"
                >
                  <div
                    className={`aspect-[4/3] overflow-hidden ${
                      isProductGallerySlot
                        ? 'bg-[#F7F2E9] p-3 flex items-center justify-center'
                        : 'bg-[#EAE0D0]'
                    }`}
                  >
                    <ResilientImage
                      src={item.imageUrl}
                      alt={item.title}
                      fallbackTitle={item.title}
                      fit={isProductGallerySlot ? 'contain' : 'cover'}
                      isProductSlot={isProductGallerySlot}
                      emptyLabel={`${item.category} · Original Photo Slot`}
                      className={
                        isProductGallerySlot
                          ? 'transition-transform duration-500 group-hover:scale-[1.03]'
                          : 'w-full h-full object-cover transition-transform duration-500 group-hover:scale-105'
                      }
                    />
                  </div>
                  <div className="p-4">
                    <p className="text-[11px] font-medium tracking-wide text-[#96722E] uppercase mb-1">
                      {item.category}
                    </p>
                    <h3 className="font-editorial text-xl font-semibold text-[#2C1E16] line-clamp-1">
                      {item.title}
                    </h3>
                    {item.caption && (
                      <p className="text-xs text-[#5C4738] mt-1 line-clamp-2 leading-relaxed">
                        {item.caption}
                      </p>
                    )}
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>
      </section>

      {/* FAQ SECTION */}
      <section
        id="faq"
        className="py-16 sm:py-24 bg-[#F3ECE1] border-b border-[#2C1E16]/10"
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <p className="text-xs font-semibold tracking-[0.18em] text-[#96722E] uppercase mb-2">
              Questions &amp; Clarity
            </p>
            <h2 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#2C1E16]">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-2xl bg-[#FAF7F2] border border-[#2C1E16]/10 overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 px-6 py-5 text-left cursor-pointer hover:bg-[#FAF7F2]/70 transition-colors"
                  >
                    <span className="font-editorial text-xl sm:text-2xl font-semibold text-[#2C1E16]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-[#96722E] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="px-6 pb-5 pt-1 text-sm text-[#5C4738] leading-relaxed border-t border-[#2C1E16]/8">
                          {item.a}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CONTACT SECTION */}
      <section
        id="contact"
        className="py-16 sm:py-24 bg-[#2C1E16] text-[#FAF7F2]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold tracking-[0.18em] text-[#C9A45C] uppercase mb-3">
                Direct Connection
              </p>
              <h2 className="font-editorial text-3xl sm:text-5xl font-semibold leading-[1.12] text-balance mb-4">
                Have Questions About Starting From Home or Exploring Products?
              </h2>
              <p className="text-base text-[#EAE0D0]/85 leading-relaxed max-w-2xl mb-7">
                Connect directly with Sakshi on WhatsApp or complete the quick
                enquiry registration at the top of the page. Every enquiry is
                reviewed personally.
              </p>
              <div className="flex flex-wrap items-center gap-3.5">
                <a
                  href={buildWhatsAppUrl(
                    whatsappNumber,
                    DEFAULT_WHATSAPP_MESSAGE,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl gold-gradient text-[#FAF7F2] text-sm font-semibold hover:opacity-95 transition-opacity whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Chat on WhatsApp</span>
                </a>
                <button
                  type="button"
                  onClick={onScrollToForm}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-[#FAF7F2]/25 text-[#FAF7F2] text-sm font-semibold hover:bg-[#FAF7F2]/10 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Go to Enquiry Form</span>
                  <ArrowUpRight className="w-4 h-4 text-[#C9A45C]" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl bg-[#3A281E] border border-[#FAF7F2]/12 p-6 sm:p-8 space-y-5">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#C9A45C] shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-editorial text-xl font-semibold text-[#FAF7F2]">
                    Remote Pan-India Guidance
                  </h3>
                  <p className="text-sm text-[#EAE0D0]/80 mt-1">
                    Online mentorship &amp; product information available for
                    adults (18+) across India.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 pt-4 border-t border-[#FAF7F2]/10">
                <ShieldCheck className="w-5 h-5 text-[#C9A45C] shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-editorial text-xl font-semibold text-[#FAF7F2]">
                    Independent Presence Notice
                  </h3>
                  <p className="text-xs text-[#EAE0D0]/75 mt-1 leading-relaxed">
                    SAK Glow &amp; Wellness is an independent informational and
                    business presence and is not the official Forever Living
                    corporate website.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* QUIET FOOTER */}
      <footer className="bg-[#231711] text-[#EAE0D0]/80 py-10 border-t border-[#FAF7F2]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <p className="font-editorial text-xl font-semibold text-[#FAF7F2]">
              SAK Glow &amp; Wellness
            </p>
            <p className="text-xs text-[#EAE0D0]/65 mt-1 max-w-xl">
              Independent business &amp; wellness information presence · Adults
              18+ only · Direct-selling income is not guaranteed and depends on
              individual sales and effort.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs font-medium">
            <button
              type="button"
              onClick={onOpenPrivacyPolicy}
              className="hover:text-[#C9A45C] transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={onOpenDisclaimer}
              className="hover:text-[#C9A45C] transition-colors cursor-pointer"
            >
              Business Disclaimer
            </button>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="hover:text-[#C9A45C] transition-colors cursor-pointer"
            >
              Admin Login
            </button>
            <span className="text-[#EAE0D0]/50">
              &copy; {new Date().getFullYear()} SAK Glow &amp; Wellness
            </span>
          </div>
        </div>
      </footer>

      {/* Gallery Lightbox */}
      <AnimatePresence>
        {lightboxItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxItem(null)}
            className="fixed inset-0 z-50 bg-[#2C1E16]/75 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="max-w-3xl w-full bg-[#FAF7F2] rounded-2xl overflow-hidden border border-[#2C1E16]/15 shadow-2xl"
            >
              <div className="aspect-[16/10] bg-[#F7F2E9] p-3 flex items-center justify-center">
                <ResilientImage
                  src={lightboxItem.imageUrl}
                  alt={lightboxItem.title}
                  fallbackTitle={lightboxItem.title}
                  fit="contain"
                  isProductSlot={
                    lightboxItem.category === 'Wellness' ||
                    lightboxItem.category === 'Skincare' ||
                    lightboxItem.category === 'Oral Care'
                  }
                />
              </div>
              <div className="p-6 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[#96722E] uppercase">
                    {lightboxItem.category}
                  </p>
                  <h3 className="font-editorial text-2xl font-semibold text-[#2C1E16]">
                    {lightboxItem.title}
                  </h3>
                  {lightboxItem.caption && (
                    <p className="text-sm text-[#5C4738] mt-1">
                      {lightboxItem.caption}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxItem(null)}
                  className="px-4 py-2 rounded-lg bg-[#2C1E16] text-[#FAF7F2] text-xs font-medium cursor-pointer shrink-0"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
