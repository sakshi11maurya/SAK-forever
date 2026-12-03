import {
  ArrowDownRight,
  BookOpen,
  Briefcase,
  Laptop,
  MessageCircle,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  DEFAULT_WHATSAPP_MESSAGE,
  HERO_IMAGE_FALLBACK,
} from '../data/defaults';
import { buildWhatsAppUrl } from '../lib/firebase';
import { LeadEnquiryForm } from './LeadEnquiryForm';
import { ResilientImage } from './ResilientImage';

interface HeroSectionProps {
  heroBannerUrl: string;
  whatsappNumber: string;
  onExploreOpportunity: () => void;
  onOpenPrivacyPolicy: () => void;
}

export function HeroSection({
  heroBannerUrl,
  whatsappNumber,
  onExploreOpportunity,
  onOpenPrivacyPolicy,
}: HeroSectionProps) {
  const bannerSrc = heroBannerUrl || HERO_IMAGE_FALLBACK;

  const highlights = [
    {
      icon: Briefcase,
      title: 'Work From Home Business Opportunity',
      detail: 'Flexible product-based direct-selling model you can run from home.',
    },
    {
      icon: Laptop,
      title: 'Digital Marketing Learning',
      detail: 'Step-by-step online communication and ethical social branding skills.',
    },
    {
      icon: BookOpen,
      title: 'Product Knowledge',
      detail: 'Understand aloe vera, skincare, oral care & daily wellness essentials.',
    },
    {
      icon: Users,
      title: 'Customer Networking',
      detail: 'Build lasting relationships through genuine guidance and care.',
    },
  ];

  return (
    <section
      id="hero"
      className="relative overflow-hidden border-b border-[#2C1E16]/10 bg-[#FAF7F2]"
    >
      {/* Dynamic Atmospheric Banner Backdrop with Contrast Scrim */}
      <div className="absolute inset-0 pointer-events-none">
        <ResilientImage
          src={bannerSrc}
          alt="SAK Glow & Wellness Home Workspace"
          className="w-full h-full object-cover opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#FAF7F2]/96 via-[#FAF7F2]/88 to-[#EAE0D0]/84" />
      </div>

      {/* Subtle Floating Decorative Champagne-Gold Accents */}
      <motion.div
        aria-hidden="true"
        animate={{ y: [-8, 8, -8] }}
        transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
        className="hidden lg:block absolute -top-12 right-[44%] w-72 h-72 rounded-full bg-[#C9A45C]/12 blur-3xl pointer-events-none"
      />
      <motion.div
        aria-hidden="true"
        animate={{ y: [6, -6, 6] }}
        transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
        className="hidden lg:block absolute bottom-8 left-[6%] w-56 h-56 rounded-full bg-[#C9A45C]/10 blur-3xl pointer-events-none"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* LEFT COLUMN: Work From Home Opportunity Primary Messaging */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex flex-col justify-between gap-6"
          >
            <div>
              <p className="text-xs sm:text-sm font-semibold tracking-[0.18em] text-[#96722E] uppercase mb-3">
                SAK Glow &amp; Wellness
              </p>

              <h1
                className="font-editorial font-semibold text-[#2C1E16] tracking-tight leading-[1.06] text-balance mb-5"
                style={{ fontSize: 'clamp(2.25rem, 3.8vw, 3.65rem)' }}
              >
                Your Journey. Your Growth. Your Business Opportunity.
              </h1>

              <p className="text-base sm:text-lg text-[#5C4738] leading-relaxed max-w-xl mb-7">
                Explore wellness products, discover a flexible business model
                and develop your digital marketing and communication skills with
                SAK Glow &amp; Wellness.
              </p>

              {/* Two Prominent CTA Buttons */}
              <div className="flex flex-wrap items-center gap-3.5 mb-8">
                <button
                  type="button"
                  onClick={onExploreOpportunity}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#2C1E16] text-[#FAF7F2] text-sm font-semibold hover:bg-[#3F2B20] transition-all hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
                >
                  <span>Explore Business Opportunity</span>
                  <ArrowDownRight className="w-4 h-4 text-[#C9A45C]" />
                </button>

                <a
                  href={buildWhatsAppUrl(
                    whatsappNumber,
                    DEFAULT_WHATSAPP_MESSAGE,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-[#2C1E16]/25 bg-[#FAF7F2]/90 text-[#2C1E16] text-sm font-semibold hover:bg-[#F3ECE1] transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-4 h-4 text-[#1B5E3A]" />
                  <span>Chat on WhatsApp</span>
                </a>
              </div>
            </div>

            {/* Four Attractive Feature Highlights */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {highlights.map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <motion.div
                      key={item.title}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.45,
                        delay: 0.1 + idx * 0.05,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      className="rounded-xl bg-[#FAF7F2]/90 backdrop-blur-sm border border-[#2C1E16]/12 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C9A45C]/65"
                    >
                      <Icon
                        className="w-4 h-4 text-[#96722E] mb-2"
                        strokeWidth={1.75}
                      />
                      <h2 className="font-sans text-sm font-semibold text-[#2C1E16] leading-snug mb-1">
                        {item.title}
                      </h2>
                      <p className="text-xs text-[#5C4738] leading-relaxed">
                        {item.detail}
                      </p>
                    </motion.div>
                  );
                })}
              </div>

              {/* Transparent Business Model & Joining Requirements Strip */}
              <div className="rounded-xl bg-[#F3ECE1]/92 border border-[#C9A45C]/40 p-4 space-y-1.5">
                <p className="text-xs font-semibold text-[#2C1E16]">
                  Transparent Direct-Selling Model · Adults 18+ Only
                </p>
                <p className="text-xs text-[#5C4738] leading-relaxed">
                  SAK Glow &amp; Wellness introduces Forever Living products and
                  an independent direct-selling opportunity—not fixed-salary
                  employment. Learning more is free; any optional distributor
                  registration, KYC steps, and starter product requirements are
                  explained openly before you decide. Income is never guaranteed
                  and depends on actual sales and effort.
                </p>
              </div>
            </div>
          </motion.div>

          {/* RIGHT COLUMN: Prominent Champagne-Gold Enquiry Registration Card */}
          <div className="lg:col-span-6">
            <LeadEnquiryForm
              whatsappNumber={whatsappNumber}
              onOpenPrivacyPolicy={onOpenPrivacyPolicy}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
