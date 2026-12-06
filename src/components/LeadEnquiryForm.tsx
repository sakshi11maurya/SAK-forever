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
import { DEFAULT_WHATSAPP_MESSAGE, INDIAN_STATES } from '../data/defaults';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  buildWhatsAppUrl,
  getTodayDateKeyIST,
  normalizeIndianMobile,
} from '../lib/utils';
import type { InterestType } from '../types';

interface LeadEnquiryFormProps {
  whatsappNumber: string;
  onOpenPrivacyPolicy: () => void;
}

const INTEREST_OPTIONS: { value: InterestType; label: string }[] = [
  {
    value: 'Work From Home Business Opportunity',
    label: 'Work From Home Business Opportunity',
  },
  {
    value: 'Product Information',
    label: 'Product Information',
  },
  {
    value: 'Both',
    label: 'Both (Opportunity & Products)',
  },
];

function mapInterestToDbValue(rawInterest: string): InterestType {
  if (
    rawInterest === 'Both (Opportunity & Products)' ||
    rawInterest === 'Both'
  ) {
    return 'Both';
  }
  if (rawInterest === 'Product Information') {
    return 'Product Information';
  }
  if (rawInterest === 'Work From Home Opportunity') {
    return 'Work From Home Opportunity';
  }
  return 'Work From Home Business Opportunity';
}

function generateLeadUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function LeadEnquiryForm({
  whatsappNumber,
  onOpenPrivacyPolicy,
}: LeadEnquiryFormProps) {
  const [name, setName] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [interest, setInterest] = useState<InterestType>(
    'Work From Home Business Opportunity',
  );
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [submittedData, setSubmittedData] = useState<{
    leadId: string;
    name: string;
    interest: InterestType;
  } | null>(null);

  const requiresAdultAge =
    interest === 'Work From Home Business Opportunity' ||
    interest === 'Work From Home Opportunity' ||
    interest === 'Both';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorText(null);

    const trimmedName = name.trim();
    const cleanedPhone = normalizeIndianMobile(phoneInput);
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
        'Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.',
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

    if (trimmedCity.length === 1 || trimmedCity.length > 80) {
      setErrorText(
        'If entering a city, please provide at least 2 characters (max 80).',
      );
      return;
    }

    if (trimmedState.length > 80) {
      setErrorText('Please choose a valid state or leave it unselected.');
      return;
    }

    if (requiresAdultAge && !ageConfirmed) {
      setErrorText(
        'Only adults aged 18 years or above may register interest in the business opportunity.',
      );
      return;
    }

    if (!consent) {
      setErrorText(
        'Please confirm consent so SAK Glow & Wellness can contact you regarding your enquiry.',
      );
      return;
    }

    if (!isSupabaseConfigured || !supabase) {
      setErrorText(
        'Online enquiry saving is not connected yet (Supabase credentials are missing). Please click "Chat Directly With Me" on WhatsApp below.',
      );
      return;
    }

    const todayKey = getTodayDateKeyIST();
    const dedupId = `${cleanedPhone}_${todayKey}`;
    const localStorageKey = `sak_lead_submitted_${dedupId}`;

    try {
      if (window.localStorage.getItem(localStorageKey) === '1') {
        setErrorText(
          'An enquiry with this mobile number has already been submitted today. You can connect directly using Chat Directly With Me below.',
        );
        return;
      }
    } catch {
      // Ignore storage access restrictions
    }

    setIsSubmitting(true);
    const leadId = generateLeadUuid();
    const dbInterest = mapInterestToDbValue(interest);
    const explicitAgeConfirmed = Boolean(
      requiresAdultAge ? ageConfirmed === true : ageConfirmed,
    );
    const explicitConsent = Boolean(consent === true);

    try {
      // IMPORTANT: Do NOT chain .select() after .insert() because anonymous visitors
      // only have INSERT permission on public.leads and cannot read any rows.
      const { error } = await supabase.from('leads').insert({
        id: leadId,
        name: trimmedName,
        phone: cleanedPhone,
        email: trimmedEmail ? trimmedEmail.slice(0, 150) : null,
        city: trimmedCity ? trimmedCity.slice(0, 80) : null,
        state: trimmedState ? trimmedState.slice(0, 80) : null,
        interest: dbInterest,
        message: trimmedMessage ? trimmedMessage.slice(0, 1000) : null,
        status: 'New',
        age_confirmed: explicitAgeConfirmed,
        consent: explicitConsent,
      });

      if (error) {
        console.error('Supabase lead insert error:', {
          code: error.code,
          message: error.message,
          details: error.details,
          hint: error.hint,
        });

        const exactErrorText = [
          error.code ? `[${error.code}]` : '',
          error.message,
          error.details ? `(${error.details})` : '',
          error.hint ? `Hint: ${error.hint}` : '',
        ]
          .filter(Boolean)
          .join(' ');

        if (
          error.code === '23505' ||
          error.message.includes('DUPLICATE_DAILY_LEAD')
        ) {
          setErrorText(
            `An enquiry with this mobile number has already been submitted today. Please connect directly via WhatsApp below. (${exactErrorText})`,
          );
          return;
        }

        setErrorText(
          `Unable to submit your enquiry: ${exactErrorText}. Please check your details or message us directly on WhatsApp below.`,
        );
        return;
      }

      try {
        window.localStorage.setItem(localStorageKey, '1');
      } catch {
        // Ignore storage errors
      }

      setSubmittedData({
        leadId,
        name: trimmedName,
        interest: dbInterest,
      });
    } catch (error) {
      console.error('Unexpected lead insert error:', error);
      const msg = error instanceof Error ? error.message : String(error);
      if (
        msg.toLowerCase().includes('fetch') ||
        msg.toLowerCase().includes('network')
      ) {
        setErrorText(
          `Network connection issue while saving your enquiry (${msg}). Please check your internet and try again.`,
        );
      } else {
        setErrorText(
          `Error while submitting your enquiry: ${msg}. Please try again or connect via WhatsApp below.`,
        );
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
        <p className="text-sm text-[#5C4738] leading-relaxed mb-4">
          Your enquiry for{' '}
          <span className="font-semibold text-[#2C1E16]">
            {submittedData.interest}
          </span>{' '}
          has been saved securely. Sakshi will review your details and reach out
          shortly.
        </p>

        <div className="rounded-xl bg-[#FAF7F2]/90 border border-[#C9A45C]/40 px-4 py-3 mb-4 flex items-center justify-between gap-2 text-xs">
          <span className="text-[#5C4738] font-medium">Reference ID</span>
          <span className="font-mono text-[#2C1E16] font-semibold tabular-nums">
            {submittedData.leadId}
          </span>
        </div>

        <div className="bg-[#FAF7F2]/85 border border-[#C9A45C]/35 rounded-xl p-4 mb-6 text-xs text-[#5C4738] leading-relaxed">
          For immediate guidance on the work-from-home model or product details,
          continue directly to WhatsApp below. Your contact details remain
          private.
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
            setName('');
            setPhoneInput('');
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
              htmlFor="lead-name"
              className="block text-xs font-semibold text-[#2C1E16] mb-1"
            >
              Full Name <span className="text-[#96722E]">*</span>
            </label>
            <input
              id="lead-name"
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ananya Sharma"
              className="w-full rounded-xl border border-[#2C1E16]/18 bg-white/95 px-3.5 py-2.5 text-sm text-[#2C1E16] placeholder:text-[#5C4738]/45 transition-all duration-200 focus:outline-none focus:border-[#96722E] focus:ring-4 focus:ring-[#C9A45C]/25 focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="lead-phone"
              className="block text-xs font-semibold text-[#2C1E16] mb-1"
            >
              Mobile / WhatsApp Number <span className="text-[#96722E]">*</span>
            </label>
            <input
              id="lead-phone"
              type="tel"
              inputMode="numeric"
              required
              maxLength={14}
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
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
              City <span className="text-[#5C4738]/75">(optional)</span>
            </label>
            <input
              id="lead-city"
              type="text"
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
              State <span className="text-[#5C4738]/75">(optional)</span>
            </label>
            <select
              id="lead-state"
              value={stateName}
              onChange={(e) => setStateName(e.target.value)}
              className="w-full rounded-xl border border-[#2C1E16]/18 bg-white/95 px-3.5 py-2.5 text-sm text-[#2C1E16] transition-all duration-200 focus:outline-none focus:border-[#96722E] focus:ring-4 focus:ring-[#C9A45C]/25 focus:bg-white"
            >
              <option value="">Select State (optional)</option>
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
            Interest / Service <span className="text-[#96722E]">*</span>
          </span>
          <div className="grid grid-cols-1 gap-1.5 bg-[#FAF7F2]/80 p-1.5 rounded-xl border border-[#C9A45C]/35">
            {INTEREST_OPTIONS.map((option) => {
              const active = interest === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setInterest(option.value)}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold text-left transition-all cursor-pointer flex items-center justify-between ${
                    active
                      ? 'bg-[#2C1E16] text-[#FAF7F2] shadow-xs'
                      : 'text-[#5C4738] hover:text-[#2C1E16] hover:bg-white/70'
                  }`}
                >
                  <span>{option.label}</span>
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
            Message{' '}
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
              {requiresAdultAge ? (
                <span className="text-[#96722E] font-medium">
                  (required for business opportunity)
                </span>
              ) : (
                <span className="text-[#5C4738]/80">(recommended)</span>
              )}
              .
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
