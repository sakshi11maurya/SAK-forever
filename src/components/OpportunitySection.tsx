import {
  ArrowRight,
  Clock,
  Compass,
  GraduationCap,
  HeartHandshake,
  MessageCircle,
  ShieldAlert,
  TrendingUp,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  DEFAULT_WHATSAPP_MESSAGE,
  OPPORTUNITY_IMAGE_FALLBACK,
} from '../data/defaults';
import { buildWhatsAppUrl } from '../lib/firebase';
import { ResilientImage } from './ResilientImage';

interface OpportunitySectionProps {
  opportunityImageUrl: string;
  whatsappNumber: string;
  onScrollToForm: () => void;
}

const FEATURE_CARDS = [
  {
    number: '01.',
    icon: Clock,
    title: 'Work From Home Flexibility',
    description:
      'Organize learning sessions and customer conversations from home around your family or academic commitments.',
  },
  {
    number: '02.',
    icon: TrendingUp,
    title: 'Digital Marketing Learning',
    description:
      'Learn practical social media storytelling, WhatsApp communication etiquette, and ethical online outreach.',
  },
  {
    number: '03.',
    icon: Compass,
    title: 'Product Knowledge',
    description:
      'Understand aloe vera, skincare, personal care, and daily nutrition fundamentals so you share accurate information.',
  },
  {
    number: '04.',
    icon: Users,
    title: 'Customer Networking',
    description:
      'Develop long-term customer trust through attentive product recommendations and thoughtful follow-up.',
  },
  {
    number: '05.',
    icon: HeartHandshake,
    title: 'Personal Development',
    description:
      'Strengthen public speaking, confidence, goal setting, and consistent daily habits in a supportive setting.',
  },
  {
    number: '06.',
    icon: GraduationCap,
    title: 'Business Learning & Mentorship',
    description:
      'Receive structured onboarding guidance on direct-selling principles, compliance, and customer care.',
  },
];

const WORK_STEPS = [
  {
    step: 'Step 1',
    title: 'Understand the Business Model.',
    description:
      'Learn how direct selling works, how independent distributors operate, and the ethical standards expected.',
  },
  {
    step: 'Step 2',
    title: 'Learn About the Products.',
    description:
      'Explore Forever Living aloe vera, skincare, and personal care categories with clear, factual product guidance.',
  },
  {
    step: 'Step 3',
    title: 'Develop Digital Marketing Skills.',
    description:
      'Practice creating educational content, managing enquiries cleanly, and communicating with clarity online.',
  },
  {
    step: 'Step 4',
    title: 'Build Customer Relationships.',
    description:
      'Support genuine customer needs over time while growing your independent retail and team skills.',
  },
];

export function OpportunitySection({
  opportunityImageUrl,
  whatsappNumber,
  onScrollToForm,
}: OpportunitySectionProps) {
  const imageSrc = opportunityImageUrl || OPPORTUNITY_IMAGE_FALLBACK;

  return (
    <section
      id="opportunity"
      className="py-16 sm:py-24 bg-[#F3ECE1] border-b border-[#2C1E16]/10"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Intro Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center mb-14">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6"
          >
            <p className="text-xs font-semibold tracking-[0.18em] text-[#96722E] uppercase mb-3">
              Work From Home Opportunity
            </p>
            <h2 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#2C1E16] leading-[1.12] text-balance mb-5">
              Explore a New Work From Home Business Opportunity
            </h2>
            <p className="text-base sm:text-lg text-[#5C4738] leading-relaxed mb-6">
              Interested in wellness, personal care and online business? Discover
              how a product-based direct-selling business can help you develop
              digital marketing, communication and customer relationship skills.
            </p>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#5C4738]">
              <span>Direct-Selling Model</span>
              <span aria-hidden="true">·</span>
              <span>Adults 18+ Only</span>
              <span aria-hidden="true">·</span>
              <span>Skill-First Mentorship</span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.5, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6"
          >
            <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-[#2C1E16]/12 shadow-[0_20px_50px_-24px_rgba(44,30,22,0.2)]">
              <ResilientImage
                src={imageSrc}
                alt="Guided digital mentorship from home"
                className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.03]"
              />
            </div>
          </motion.div>
        </div>

        {/* Six Animated Feature Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mb-18">
          {FEATURE_CARDS.map((card, index) => {
            const Icon = card.icon;
            return (
              <motion.div
                key={card.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{
                  duration: 0.45,
                  delay: index * 0.05,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="group rounded-2xl bg-[#FAF7F2] border border-[#2C1E16]/10 p-6 transition-all duration-200 hover:-translate-y-1 hover:border-[#C9A45C]/60"
              >
                <div className="flex items-center justify-between mb-4">
                  <span className="font-mono text-xs font-medium text-[#96722E] tabular-nums">
                    {card.number}
                  </span>
                  <div className="w-9 h-9 rounded-lg bg-[#F3ECE1] border border-[#2C1E16]/8 flex items-center justify-center group-hover:bg-[#EAE0D0] transition-colors">
                    <Icon className="w-4 h-4 text-[#96722E]" strokeWidth={1.75} />
                  </div>
                </div>
                <h3 className="font-editorial text-2xl font-semibold text-[#2C1E16] mb-2">
                  {card.title}
                </h3>
                <p className="text-sm text-[#5C4738] leading-relaxed">
                  {card.description}
                </p>
              </motion.div>
            );
          })}
        </div>

        {/* How Does It Work? */}
        <div
          id="how-it-works"
          className="rounded-2xl bg-[#FAF7F2] border border-[#2C1E16]/12 p-6 sm:p-10 mb-10"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 mb-8 border-b border-[#2C1E16]/10">
            <div>
              <p className="text-xs font-semibold tracking-[0.18em] text-[#96722E] uppercase mb-2">
                Clear Onboarding Process
              </p>
              <h3 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#2C1E16]">
                How Does It Work?
              </h3>
            </div>
            <p className="text-sm text-[#5C4738] max-w-md">
              A transparent, step-by-step introduction before you ever decide
              whether direct selling aligns with your goals.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-9">
            {WORK_STEPS.map((item, idx) => (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{
                  duration: 0.4,
                  delay: idx * 0.06,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="flex flex-col justify-between rounded-xl bg-[#F3ECE1]/65 border border-[#2C1E16]/8 p-5"
              >
                <div>
                  <p className="font-mono text-xs font-medium text-[#96722E] mb-2">
                    {item.step}
                  </p>
                  <h4 className="font-editorial text-xl font-semibold text-[#2C1E16] mb-2">
                    {item.title}
                  </h4>
                  <p className="text-sm text-[#5C4738] leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-6 border-t border-[#2C1E16]/10">
            <div>
              <p className="font-editorial text-2xl font-semibold text-[#2C1E16]">
                Interested in Learning More? Contact Me
              </p>
              <p className="text-xs sm:text-sm text-[#5C4738] mt-1">
                Ask questions freely with zero pressure or obligation.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onScrollToForm}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#2C1E16] text-[#FAF7F2] text-sm font-semibold hover:bg-[#3F2B20] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Register Enquiry</span>
                <ArrowRight className="w-4 h-4 text-[#C9A45C]" />
              </button>
              <a
                href={buildWhatsAppUrl(whatsappNumber, DEFAULT_WHATSAPP_MESSAGE)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#2C1E16]/25 bg-white/80 text-[#2C1E16] text-sm font-semibold hover:bg-[#EAE0D0] transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 text-[#96722E]" />
                <span>WhatsApp Sakshi</span>
              </a>
            </div>
          </div>
        </div>

        {/* Important Business Transparency */}
        <div className="rounded-2xl bg-[#FAF7F2] border border-[#96722E]/30 p-6 sm:p-8">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#F3ECE1] border border-[#96722E]/25 flex items-center justify-center shrink-0 mt-0.5">
              <ShieldAlert className="w-5 h-5 text-[#96722E]" />
            </div>
            <div>
              <h3 className="font-editorial text-2xl font-semibold text-[#2C1E16] mb-2">
                Important Business &amp; Income Transparency
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-[#5C4738] leading-relaxed">
                <p>
                  <strong className="text-[#2C1E16]">
                    Direct-Selling Opportunity:
                  </strong>{' '}
                  This is an independent, product-based direct-selling business
                  opportunity sharing Forever Living wellness and personal care
                  products—it is not salaried employment.
                </p>
                <p>
                  <strong className="text-[#2C1E16]">
                    No Guaranteed Income:
                  </strong>{' '}
                  Earnings are never guaranteed and depend strictly on actual
                  product sales, personal consistency, customer retention,
                  skills, and business expenses.
                </p>
                <p>
                  <strong className="text-[#2C1E16]">
                    Transparent Requirements &amp; Costs:
                  </strong>{' '}
                  Learning about the opportunity is completely free. Should you
                  choose to register as an independent distributor, official
                  KYC verification and applicable starter or product order
                  policies are explained clearly upfront before any commitment.
                </p>
                <p>
                  <strong className="text-[#2C1E16]">
                    Adults Only (18+):
                  </strong>{' '}
                  Participation and enquiry registration are strictly restricted
                  to adults aged 18 years or above.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
