import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  MessageCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { DEFAULT_WHATSAPP_MESSAGE, INDIAN_STATES } from '../data/defaults';
import {
  buildWhatsAppUrl,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type { InterestType } from '../types';

interface LeadEnquiryFormProps {
  whatsappNumber: string;
  onOpenPrivacyPolicy: () => void;
}

const INTEREST_OPTIONS: { value: InterestType; label: string }[] = [
  {
    value: 'Work From Home Business Opportunity',
    label: 'Work From Home Opportunity',
  },
  {
    value: 'Product Information',
    label: 'Product Information',
  },
  {
    value: 'Both',
    label: 'Both',
  },
];

function normalizeIndianMobile(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function LeadEnquiryForm({
  whatsappNumber,
  onOpenPrivacyPolicy,
}: LeadEnquiryFormProps) {
  const [fullName, setFullName] = useState('');
  const [whatsappInput, setWhatsappInput] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [interestType, setInterestType] = useState<InterestType>(
    'Work From Home Business Opportunity',
  );
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [submittedData, setSubmittedData] = useState<{
    name: string;
    interest: InterestType;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText(null);

    const trimmedName = fullName.trim();
    const cleanedPhone = normalizeIndianMobile(whatsappInput);
    const trimmedEmail = email.trim();
    const trimmedCity = city.trim();
    const trimmedState = stateName.trim();
    const trimmedMessage = message.trim();

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setErrorText('Please enter your full name (2 to 100 characters).');
      return;
    }

    if (!/^[6-9][0-9]{9}$/.test(cleanedPhone)) {
      setErrorText(
        'Please enter a valid 10-digit Indian WhatsApp mobile number starting with 6, 7, 8, or 9.',
      );
      return;
    }

    if (
      trimmedEmail.length > 0 &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)
    ) {
      setErrorText('Please enter a valid email address or leave it blank.');
      return;
    }

    if (trimmedCity.length < 2 || trimmedCity.length > 80) {
      setErrorText('Please enter your city.');
      return;
    }

    if (trimmedState.length < 2 || trimmedState.length > 80) {
      setErrorText('Please select your state.');
      return;
    }

    if (!ageConfirmed) {
      setErrorText(
        'Only adults aged 18 years or above may register interest in this opportunity.',
      );
      return;
    }

    if (!consent) {
      setErrorText(
        'Please confirm consent so SAK Glow & Wellness can contact you about your enquiry.',
      );
      return;
    }

    const todayKey = getTodayDateKey();
    const dedupId = `${cleanedPhone}_${todayKey}`;
    const localStorageKey = `sak_lead_submitted_${dedupId}`;

    try {
      if (window.localStorage.getItem(localStorageKey) === '1') {
        setErrorText(
          'An enquiry with this WhatsApp number has already been submitted today. You can connect directly using Chat Directly With Me below.',
        );
        return;
      }
    } catch {
      // Ignore storage access errors
    }

    setIsSubmitting(true);

    const leadId = `lead_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const payload: Record<string, unknown> = {
      fullName: trimmedName,
      whatsappNumber: cleanedPhone,
      city: trimmedCity,
      state: trimmedState,
      ageConfirmed: true,
      interestType,
      consent: true,
      leadStatus: 'New',
      submittedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (trimmedEmail) {
      payload.email = trimmedEmail;
    }
    if (trimmedMessage) {
      payload.message = trimmedMessage.slice(0, 1000);
    }

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'leads', leadId), payload);
      batch.set(doc(db, 'leadDeduplication', dedupId), {
        createdAt: serverTimestamp(),
      });
      await batch.commit();

      try {
        window.localStorage.setItem(localStorageKey, '1');
      } catch {
        // Ignore storage errors
      }

      setSubmittedData({
        name: trimmedName,
        interest: interestType,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('permission-denied') || msg.includes('PERMISSION_DENIED')) {
        setErrorText(
          'We could not complete your submission right now—this number may have already been registered today. Please connect via WhatsApp directly below.',
        );
      } else {
        handleFirestoreError(error, OperationType.CREATE, `leads/${leadId}`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submittedData) {
    const personalizedWhatsAppMessage = `Hello Sakshi! My name is ${submittedData.name}. I visited SAK Glow & Wellness and submitted an enquiry regarding ${submittedData.interest}. Please share more details.`;

    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="h-full flex flex-col justify-center bg-gradient-to-br from-[#FAF7F2] via-[#F6EEE1] to-[#EADBC4] border-2 border-[#C9A45C]/80 rounded-2xl p-6 sm:p-8 shadow-[0_24px_70px_-15px_rgba(201,164,92,0.4)]"
      >
        <div className="w-12 h-12 rounded-full bg-[#FAF7F2] border border-[#C9A45C]/60 flex items-center justify-center mb-5 shadow-xs">
          <CheckCircle2 className="w-6 h-6 text-[#96722E]" />
        </div>
        <h2 className="font-editorial text-3xl font-semibold text-[#2C1E16] mb-2">
          Thank you, {submittedData.name}
        </h2>
        <p className="text-sm text-[#5C4738] leading-relaxed mb-5">
          Your enquiry for{' '}
          <span className="font-semibold text-[#2C1E16]">
            {submittedData.interest}
          </span>{' '}
          has been saved securely. Sakshi will review your details and reach out
          shortly.
        </p>

        <div className="bg-[#FAF7F2]/85 border border-[#C9A45C]/35 rounded-xl p-4 mb-6 text-xs text-[#5C4738] leading-relaxed">
          For immediate guidance on the work-from-home model or product details,
          continue directly to WhatsApp below. No private form fields are placed
          in public links.
        </div>

        <a
          href={buildWhatsAppUrl(whatsappNumber, personalizedWhatsAppMessage)}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3.5 rounded-xl gold-gradient text-[#FAF7F2] text-sm font-semibold shadow-md hover:opacity-95 transition-opacity"
        >
          <MessageCircle className="w-4 h-4" />
          <span>Continue on WhatsApp</span>
        </a>

        <button
          type="button"
          onClick={() => {
            setSubmittedData(null);
            setFullName('');
            setWhatsappInput('');
            setEmail('');
            setCity('');
            setStateName('');
            setMessage('');
            setAgeConfirmed(false);
            setConsent(false);
          }}
          className="mt-4 text-xs font-medium text-[#5C4738] hover:text-[#2C1E16] underline underline-offset-4 cursor-pointer self-center"
        >
          Submit another enquiry
        </button>
      </motion.div>
    );
  }

  return (
    <motion.div
      id="hero-enquiry-form"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
      className="relative rounded-2xl bg-gradient-to-br from-[#FAF7F2] via-[#F6EEE1] to-[#EADBC4] border-2 border-[#C9A45C]/80 p-6 sm:p-8 shadow-[0_24px_70px_-15px_rgba(201,164,92,0.42)]"
    >
      {/* Subtle Golden Ambient Glow Border Accent */}
      <div className="mb-5 pb-4 border-b border-[#C9A45C]/35">
        <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#96722E] uppercase mb-1.5">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Priority Registration</span>
        </div>
        <h2 className="font-editorial text-2xl sm:text-[2rem] font-semibold text-[#2C1E16] leading-tight">
          Ready to Explore a Business Opportunity?
        </h2>
        <p className="text-xs sm:text-sm text-[#5C4738] mt-1.5 leading-relaxed">
          Share your details to learn more about our products and business
          model.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {errorText && (
          <div
            role="alert"
            className="rounded-lg border border-[#B91C1C]/30 bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B] leading-relaxed"
          >
            {errorText}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label
              htmlFor="lead-fullName"
              className="block text-xs font-semibold text-[#2C1E16] mb-1"
            >
              Full Name <span className="text-[#96722E]">*</span>
            </label>
            <input
              id="lead-fullName"
              type="text"
              required
              maxLength={100}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Ananya Sharma"
              className="w-full rounded-xl border border-[#2C1E16]/18 bg-white/95 px-3.5 py-2.5 text-sm text-[#2C1E16] placeholder:text-[#5C4738]/45 transition-all duration-200 focus:outline-none focus:border-[#96722E] focus:ring-4 focus:ring-[#C9A45C]/25 focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="lead-whatsapp"
              className="block text-xs font-semibold text-[#2C1E16] mb-1"
            >
              WhatsApp Number <span className="text-[#96722E]">*</span>
            </label>
            <input
              id="lead-whatsapp"
              type="tel"
              inputMode="numeric"
              required
              maxLength={14}
              value={whatsappInput}
              onChange={(e) => setWhatsappInput(e.target.value)}
              placeholder="10-digit Indian mobile"
              className="w-full rounded-xl border border-[#2C1E16]/18 bg-white/95 px-3.5 py-2.5 text-sm text-[#2C1E16] placeholder:text-[#5C4738]/45 tabular-nums transition-all duration-200 focus:outline-none focus:border-[#96722E] focus:ring-4 focus:ring-[#C9A45C]/25 focus:bg-white"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="lead-email"
            className="block text-xs font-semibold text-[#2C1E16] mb-1"
          >
            Email Address <span className="text-[#5C4738]/75">(optional)</span>
          </label>
          <input
            id="lead-email"
            type="email"
            maxLength={150}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            className="w-full rounded-xl border border-[#2C1E16]/18 bg-white/95 px-3.5 py-2.5 text-sm text-[#2C1E16] placeholder:text-[#5C4738]/45 transition-all duration-200 focus:outline-none focus:border-[#96722E] focus:ring-4 focus:ring-[#C9A45C]/25 focus:bg-white"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label
              htmlFor="lead-city"
              className="block text-xs font-semibold text-[#2C1E16] mb-1"
            >
              City <span className="text-[#96722E]">*</span>
            </label>
            <input
              id="lead-city"
              type="text"
              required
              maxLength={80}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Indore"
              className="w-full rounded-xl border border-[#2C1E16]/18 bg-white/95 px-3.5 py-2.5 text-sm text-[#2C1E16] placeholder:text-[#5C4738]/45 transition-all duration-200 focus:outline-none focus:border-[#96722E] focus:ring-4 focus:ring-[#C9A45C]/25 focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="lead-state"
              className="block text-xs font-semibold text-[#2C1E16] mb-1"
            >
              State <span className="text-[#96722E]">*</span>
            </label>
            <select
              id="lead-state"
              required
              value={stateName}
              onChange={(e) => setStateName(e.target.value)}
              className="w-full rounded-xl border border-[#2C1E16]/18 bg-white/95 px-3.5 py-2.5 text-sm text-[#2C1E16] transition-all duration-200 focus:outline-none focus:border-[#96722E] focus:ring-4 focus:ring-[#C9A45C]/25 focus:bg-white"
            >
              <option value="">Select State</option>
              {INDIAN_STATES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold text-[#2C1E16] mb-1.5">
            Interest Type <span className="text-[#96722E]">*</span>
          </span>
          <div className="grid grid-cols-1 gap-1.5 bg-[#FAF7F2]/80 p-1.5 rounded-xl border border-[#C9A45C]/35">
            {INTEREST_OPTIONS.map((option) => {
              const active = interestType === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setInterestType(option.value)}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold text-left transition-all cursor-pointer flex items-center justify-between ${
                    active
                      ? 'bg-[#2C1E16] text-[#FAF7F2] shadow-xs'
                      : 'text-[#5C4738] hover:text-[#2C1E16] hover:bg-white/70'
                  }`}
                >
                  <span>{option.value}</span>
                  {active && (
                    <span className="w-2 h-2 rounded-full bg-[#C9A45C] shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label
            htmlFor="lead-message"
            className="block text-xs font-semibold text-[#2C1E16] mb-1"
          >
            Additional Message{' '}
            <span className="text-[#5C4738]/75">(optional)</span>
          </label>
          <textarea
            id="lead-message"
            rows={2}
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Share your background or specific questions..."
            className="w-full rounded-xl border border-[#2C1E16]/18 bg-white/95 px-3.5 py-2.5 text-sm text-[#2C1E16] placeholder:text-[#5C4738]/45 resize-none transition-all duration-200 focus:outline-none focus:border-[#96722E] focus:ring-4 focus:ring-[#C9A45C]/25 focus:bg-white"
          />
        </div>

        <div className="space-y-2.5 pt-1">
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={ageConfirmed}
              onChange={(e) => setAgeConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[#2C1E16]/30 accent-[#2C1E16] cursor-pointer"
            />
            <span className="text-xs text-[#2C1E16] leading-snug">
              I confirm that I am <strong>18 years of age or above</strong>{' '}
              (required for business opportunity enquiries).
            </span>
          </label>

          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[#2C1E16]/30 accent-[#2C1E16] cursor-pointer"
            />
            <span className="text-xs text-[#5C4738] leading-snug">
              I consent to SAK Glow &amp; Wellness storing my enquiry details to
              contact me via WhatsApp, call, or email. Your data is never sold.{' '}
              <button
                type="button"
                onClick={onOpenPrivacyPolicy}
                className="text-[#96722E] font-medium underline underline-offset-2 hover:text-[#2C1E16] cursor-pointer"
              >
                Privacy Policy
              </button>
            </span>
          </label>
        </div>

        <motion.button
          type="submit"
          disabled={isSubmitting}
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.99 }}
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl gold-gradient text-[#FAF7F2] text-sm font-semibold shadow-[0_12px_28px_-8px_rgba(158,119,48,0.55)] hover:opacity-95 disabled:opacity-65 transition-all cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Submitting Your Interest...</span>
            </>
          ) : (
            <>
              <span>Get Started – Submit Your Interest</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </motion.button>

        {/* Direct WhatsApp Alternative Below Form */}
        <div className="pt-3 border-t border-[#C9A45C]/35 text-center space-y-2">
          <a
            href={buildWhatsAppUrl(whatsappNumber, DEFAULT_WHATSAPP_MESSAGE)}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FAF7F2]/90 border border-[#2C1E16]/20 text-[#2C1E16] text-xs font-semibold hover:bg-white transition-colors"
          >
            <MessageCircle className="w-4 h-4 text-[#1B5E3A]" />
            <span>Prefer WhatsApp? Chat Directly With Me</span>
          </a>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#5C4738]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#96722E] shrink-0" />
            <span>Direct-selling opportunity · No guaranteed income claims</span>
          </div>
        </div>
      </form>
    </motion.div>
  );
}
