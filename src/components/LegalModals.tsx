import { MessageCircle, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { DEFAULT_WHATSAPP_MESSAGE } from '../data/defaults';
import { buildWhatsAppUrl } from '../lib/utils';

export function FloatingWhatsApp({
  whatsappNumber,
}: {
  whatsappNumber: string;
}) {
  return (
    <a
      href={buildWhatsAppUrl(whatsappNumber, DEFAULT_WHATSAPP_MESSAGE)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Sakshi on WhatsApp"
      title="Chat on WhatsApp"
      className="fixed bottom-5 right-5 z-40 w-13 h-13 rounded-full bg-[#1B5E3A] text-[#FAF7F2] border border-[#C9A45C]/60 shadow-[0_12px_30px_-8px_rgba(27,94,58,0.55)] flex items-center justify-center hover:scale-105 active:scale-95 transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A45C]"
    >
      <MessageCircle className="w-6 h-6" />
    </a>
  );
}

interface LegalModalProps {
  mode: 'privacy' | 'disclaimer' | null;
  onClose: () => void;
}

export function LegalModal({ mode, onClose }: LegalModalProps) {
  return (
    <AnimatePresence>
      {mode && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-[#2C1E16]/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[85vh] overflow-y-auto bg-[#FAF7F2] border border-[#2C1E16]/15 rounded-2xl shadow-2xl"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#2C1E16]/10 sticky top-0 bg-[#FAF7F2]/95 backdrop-blur-sm">
              <h2 className="font-editorial text-2xl font-semibold text-[#2C1E16]">
                {mode === 'privacy'
                  ? 'Privacy Policy'
                  : 'Business & Product Disclaimer'}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="w-9 h-9 rounded-lg border border-[#2C1E16]/15 flex items-center justify-center text-[#2C1E16] hover:bg-[#F3ECE1] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {mode === 'privacy' ? (
              <div className="p-6 space-y-4 text-sm text-[#5C4738] leading-relaxed">
                <p>
                  <strong className="text-[#2C1E16]">
                    1. Information We Collect:
                  </strong>{' '}
                  When you submit an enquiry on SAK Glow &amp; Wellness, we
                  collect the details you voluntarily provide: Full Name,
                  WhatsApp Mobile Number, optional Email Address, City, State,
                  Interest Type, Adult (18+) confirmation, and any optional
                  message.
                </p>
                <p>
                  <strong className="text-[#2C1E16]">
                    2. How Your Data Is Used:
                  </strong>{' '}
                  Your contact details are stored securely in our protected
                  Supabase PostgreSQL database and accessed solely by
                  authorized SAK Glow &amp; Wellness administrators to respond to
                  your enquiry via WhatsApp, phone call, or email.
                </p>
                <p>
                  <strong className="text-[#2C1E16]">
                    3. Data Confidentiality &amp; Consent:
                  </strong>{' '}
                  We never sell, rent, or trade your personal information to
                  third parties. Your personal details are never exposed in
                  public URLs or public pages.
                </p>
                <p>
                  <strong className="text-[#2C1E16]">
                    4. Retention &amp; Deletion Requests:
                  </strong>{' '}
                  You may request updates or removal of your enquiry record at
                  any time by messaging us on WhatsApp.
                </p>
              </div>
            ) : (
              <div className="p-6 space-y-4 text-sm text-[#5C4738] leading-relaxed">
                <p>
                  <strong className="text-[#2C1E16]">
                    1. Independent Business Presence:
                  </strong>{' '}
                  SAK Glow &amp; Wellness is an independent informational and
                  direct-selling business website. It is NOT the official
                  Forever Living Products corporate website.
                </p>
                <p>
                  <strong className="text-[#2C1E16]">
                    2. Direct-Selling Opportunity &amp; Earnings Disclosure:
                  </strong>{' '}
                  The work-from-home opportunity presented on this site is a
                  product-based direct-selling business opportunity, not fixed
                  or salaried employment. Income is never guaranteed and depends
                  entirely on actual product sales, individual effort, customer
                  relationships, time invested, and applicable business
                  expenses.
                </p>
                <p>
                  <strong className="text-[#2C1E16]">
                    3. Adults-Only Eligibility (18+):
                  </strong>{' '}
                  Only individuals aged 18 years or older are permitted to
                  submit business opportunity enquiries or register as
                  independent distributors.
                </p>
                <p>
                  <strong className="text-[#2C1E16]">
                    4. Product Information Disclaimer:
                  </strong>{' '}
                  Wellness, skincare, aloe vera, and personal care descriptions
                  are provided purely for general informational purposes.
                  Products are not intended to diagnose, treat, cure, or prevent
                  any medical condition or disease.
                </p>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
