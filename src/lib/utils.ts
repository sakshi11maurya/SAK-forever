export function normalizeIndianMobile(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export function getTodayDateKeyIST(): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(new Date());
  } catch {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}

export function buildWhatsAppUrl(
  whatsappNumber: string,
  customMessage?: string,
): string {
  const digits = (whatsappNumber || '919893000000').replace(/\D/g, '');
  const text =
    customMessage ||
    'Hello Sakshi! I visited SAK Glow & Wellness. I am interested in learning more about your business opportunity and wellness products. Please share more details.';
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
