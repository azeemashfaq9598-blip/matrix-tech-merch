import { useState } from 'react';
import { ArrowRight, PackageSearch } from 'lucide-react';
import { HERO_IMAGE_URL, type StoreBrand } from '../types';

interface HeroBannerProps {
  brand: StoreBrand;
  onExplore: () => void;
  onTrackOrder: () => void;
}

export function HeroBanner({ brand, onExplore, onTrackOrder }: HeroBannerProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <section className="relative bg-[#0D0D0D] text-[#FAF9F7] overflow-hidden border-b border-[#D4AF37]/30">
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Copy Column */}
          <div className="lg:col-span-6 flex flex-col justify-center space-y-5 z-10">
            <p className="text-xs font-medium tracking-[0.2em] uppercase text-[#E91E63]">
              {brand.storeName}
            </p>
            <h1 className="font-display text-3xl sm:text-5xl lg:text-[54px] font-bold leading-[1.1] tracking-tight text-gold-metallic">
              {brand.tagline}
            </h1>
            <p className="text-sm sm:text-base text-neutral-300 max-w-xl leading-relaxed">
              Curated fashion, bespoke custom printing, heartfelt gifts, handmade resin art, smart electronics, home essentials, and automobile care delivered across Pakistan.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onExplore}
                className="inline-flex items-center justify-center gap-2 bg-[#D4AF37] hover:bg-[#E91E63] text-[#0D0D0D] hover:text-white font-semibold px-6 py-3 rounded-md text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore Collection
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onTrackOrder}
                className="inline-flex items-center justify-center gap-2 border border-[#D4AF37]/50 hover:border-[#E91E63] text-[#D4AF37] hover:text-[#E91E63] font-medium px-5 py-3 rounded-md text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PackageSearch className="w-4 h-4" />
                Track Order
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-4 text-xs text-neutral-400 border-t border-white/10">
              <span>Free Delivery in Karachi</span>
              <span aria-hidden="true" className="text-[#D4AF37]">·</span>
              <span>Cash on Delivery</span>
              <span aria-hidden="true" className="text-[#D4AF37]">·</span>
              <span>Easypaisa &amp; JazzCash</span>
              <span aria-hidden="true" className="text-[#D4AF37]">·</span>
              <span>Bank Transfer</span>
            </div>
          </div>

          {/* Visual Column */}
          <div className="lg:col-span-6 relative min-h-[260px] sm:min-h-[340px] lg:min-h-[390px] rounded-lg overflow-hidden border border-[#D4AF37]/30 bg-[#171717]">
            {!imgFailed ? (
              <img
                src={HERO_IMAGE_URL}
                alt="Matrix Tech & Merch matte black gift box with metallic gold trim, rose pink ribbon, custom mug, and wireless tech"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover object-right"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#1A1A1A] via-[#0D0D0D] to-[#22181C]">
                <p className="font-display text-2xl font-bold text-[#D4AF37]">
                  {brand.storeName}
                </p>
                <p className="text-sm text-neutral-300 mt-2">{brand.tagline}</p>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-[#0D0D0D]/55 via-transparent to-transparent pointer-events-none" />
          </div>
        </div>
      </div>
    </section>
  );
}
