import { useEffect, useState } from 'react';
import { Camera, Leaf } from 'lucide-react';
import { resolveProductImageUrl } from '../data/defaults';

interface ResilientImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  fit?: 'cover' | 'contain';
  emptyLabel?: string;
  isProductSlot?: boolean;
}

export function ResilientImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackTitle,
  fit = 'cover',
  emptyLabel,
  isProductSlot = false,
}: ResilientImageProps) {
  const [hasError, setHasError] = useState(false);

  const resolvedSrc = isProductSlot ? resolveProductImageUrl(src) : src || '';

  useEffect(() => {
    setHasError(false);
  }, [resolvedSrc]);

  if (!resolvedSrc || hasError) {
    return (
      <div
        className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#FAF7F2] via-[#F3ECE1] to-[#EAE0D0] text-[#5C4738] p-5 text-center border border-dashed border-[#C9A45C]/45 rounded-lg"
        role="img"
        aria-label={alt}
      >
        <div className="w-11 h-11 rounded-full border border-[#C9A45C]/45 bg-[#FAF7F2] flex items-center justify-center mb-3 shadow-2xs">
          {isProductSlot ? (
            <Camera className="w-4 h-4 text-[#96722E]" strokeWidth={1.6} />
          ) : (
            <Leaf className="w-4 h-4 text-[#96722E]" strokeWidth={1.6} />
          )}
        </div>
        <p className="font-editorial text-lg font-semibold text-[#2C1E16] line-clamp-2">
          {fallbackTitle || alt}
        </p>
        <p className="text-[11px] font-medium text-[#96722E] mt-1">
          {emptyLabel ||
            (isProductSlot
              ? 'Dedicated Original Product Photo Slot'
              : 'SAK Glow & Wellness')}
        </p>
      </div>
    );
  }

  if (fit === 'contain') {
    return (
      <img
        src={resolvedSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setHasError(true)}
        className={`max-w-full max-h-full w-auto h-auto object-contain mx-auto ${className}`}
      />
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
