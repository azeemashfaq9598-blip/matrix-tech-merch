import { useState } from 'react';

interface BrandMarkProps {
  logoUrl?: string;
  storeName: string;
  size?: 'sm' | 'md' | 'lg';
}

export function BrandMark({ logoUrl, storeName, size = 'md' }: BrandMarkProps) {
  const [imgError, setImgError] = useState(false);

  const dims =
    size === 'lg'
      ? 'h-12 w-12'
      : size === 'sm'
        ? 'h-8 w-8'
        : 'h-9 w-9';

  if (logoUrl && !imgError) {
    return (
      <img
        src={logoUrl}
        alt={`${storeName} logo`}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${dims} rounded object-contain bg-[#0D0D0D] shrink-0`}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 40 40"
      className={`${dims} shrink-0`}
      aria-hidden="true"
      fill="none"
    >
      <rect x="2" y="2" width="36" height="36" rx="4" stroke="#D4AF37" strokeWidth="1.5" />
      <path d="M10 28V12L20 22L30 12V28" stroke="#D4AF37" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="20" cy="11" r="2.2" fill="#E91E63" />
    </svg>
  );
}
