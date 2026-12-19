import { useEffect, useRef, useState, type TouchEvent } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Heart, Minus, Play, Plus, ShoppingBag, X } from 'lucide-react';
import { formatPKR, getProductImages, hasProductVideo, type Product } from '../types';
import { VideoPlayerStage } from './VideoPlayerStage';

interface ProductDetailModalProps {
  product: Product | null;
  isWishlisted: boolean;
  onClose: () => void;
  onToggleWishlist: (id: string) => void;
  onAddToCart: (product: Product, quantity: number) => void;
}

export function ProductDetailModal({
  product,
  isWishlisted,
  onClose,
  onToggleWishlist,
  onAddToCart,
}: ProductDetailModalProps) {
  const [qty, setQty] = useState(1);
  const [activeIndex, setActiveIndex] = useState(0);
  const [brokenIndexes, setBrokenIndexes] = useState<Record<number, boolean>>({});
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    setQty(1);
    setActiveIndex(0);
    setBrokenIndexes({});
  }, [product?.id]);

  if (!product) return null;

  const images = getProductImages(product);
  const hasVideo = hasProductVideo(product);
  const totalSlides = images.length + (hasVideo ? 1 : 0);
  const hasMultiple = totalSlides > 1;
  const videoSlideIndex = hasVideo ? images.length : -1;
  const hasDarazLink = Boolean(product.darazUrl && product.darazUrl.trim().length > 0);

  const safeIndex = totalSlides > 0 ? Math.min(activeIndex, totalSlides - 1) : 0;
  const isVideoActive = hasVideo && safeIndex === videoSlideIndex;
  const currentSrc = !isVideoActive ? images[safeIndex] || '' : '';
  const isCurrentBroken = Boolean(brokenIndexes[safeIndex]);

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + totalSlides) % totalSlides);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % totalSlides);

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    if (!hasMultiple) return;
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (!hasMultiple || touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 36) {
      if (delta < 0) goNext();
      else goPrev();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-detail-title"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#D4AF37]/40 rounded-lg max-w-3xl w-full overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-2 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Multi-Media Gallery Stage */}
        <div className="bg-[#F3F1ED] flex flex-col">
          <div
            className="relative aspect-[4/3] md:flex-1 md:min-h-[320px] select-none overflow-hidden"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            {isVideoActive ? (
              <VideoPlayerStage
                productId={product.id}
                videoUrl={product.videoUrl}
                hasUploadedVideo={product.hasUploadedVideo}
                poster={images[0]}
                title={product.title}
                compact={false}
              />
            ) : !isCurrentBroken && currentSrc ? (
              <img
                src={currentSrc}
                alt={`${product.title}${images.length > 1 ? ` — photo ${safeIndex + 1} of ${images.length}` : ''}`}
                referrerPolicy="no-referrer"
                onError={() => setBrokenIndexes((prev) => ({ ...prev, [safeIndex]: true }))}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-[#141414] text-[#D4AF37] p-8">
                <ShoppingBag className="w-10 h-10 mb-2" />
                <span className="font-display text-lg text-center">{product.title}</span>
              </div>
            )}

            {hasMultiple && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous product media"
                  className="absolute left-3 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-[#0D0D0D]/80 hover:bg-[#D4AF37] text-white hover:text-[#0D0D0D] flex items-center justify-center transition-colors cursor-pointer z-20"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next product media"
                  className="absolute right-3 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-[#0D0D0D]/80 hover:bg-[#D4AF37] text-white hover:text-[#0D0D0D] flex items-center justify-center transition-colors cursor-pointer z-20"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
                {!isVideoActive && (
                  <span className="absolute bottom-3 right-3 bg-[#0D0D0D]/75 text-[#FAF9F7] font-mono text-[11px] px-2.5 py-1 rounded tabular-nums">
                    {safeIndex + 1} / {images.length}
                  </span>
                )}
              </>
            )}
          </div>

          {/* Clickable Thumbnail Strip (Photos + Video Tile) */}
          {hasMultiple && (
            <div className="grid grid-cols-5 gap-2 p-3 bg-[#ECE9E3] border-t border-neutral-200">
              {images.map((src, idx) => (
                <button
                  key={`${product.id}-thumb-${idx}`}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`View photo ${idx + 1} of ${product.title}`}
                  className={`relative aspect-[4/3] rounded overflow-hidden border-2 transition-all cursor-pointer bg-white ${
                    idx === safeIndex
                      ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]/40'
                      : 'border-transparent opacity-75 hover:opacity-100 hover:border-[#E91E63]'
                  }`}
                >
                  <img
                    src={src}
                    alt={`${product.title} thumbnail ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
              {hasVideo && (
                <button
                  type="button"
                  onClick={() => setActiveIndex(videoSlideIndex)}
                  aria-label={`Play video of ${product.title}`}
                  className={`relative aspect-[4/3] rounded overflow-hidden border-2 transition-all cursor-pointer bg-[#0D0D0D] flex flex-col items-center justify-center gap-0.5 text-[#FAF9F7] ${
                    isVideoActive
                      ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]/40'
                      : 'border-transparent opacity-85 hover:opacity-100 hover:border-[#E91E63]'
                  }`}
                >
                  <Play className="w-4 h-4 fill-[#D4AF37] text-[#D4AF37]" />
                  <span className="text-[9px] font-medium tracking-wide uppercase">Video</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Details & Purchase Module */}
        <div className="p-6 sm:p-8 flex flex-col">
          <div className="flex items-start justify-between gap-4 mb-2">
            <span className="text-xs uppercase tracking-wider text-neutral-500">
              {product.category}
              {product.featuredTag ? ` · ${product.featuredTag}` : ''}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close product details"
              className="h-8 w-8 rounded-md flex items-center justify-center text-neutral-500 hover:bg-neutral-100 hover:text-[#0D0D0D] cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <h2 id="product-detail-title" className="font-display text-2xl font-bold text-[#0D0D0D] leading-snug">
            {product.title}
          </h2>

          <p className="font-mono text-xl font-medium text-[#9E7C14] tabular-nums mt-3">
            {formatPKR(product.price)}
          </p>

          <p className="text-sm text-neutral-600 leading-relaxed mt-4">
            {product.description || 'Quality product available with Cash on Delivery, Easypaisa, JazzCash, and Bank Transfer across Pakistan.'}
          </p>

          <p className="text-xs text-neutral-500 mt-4 pt-4 border-t border-neutral-200">
            Free delivery in Karachi · Nationwide shipping available
          </p>

          <div className="mt-auto pt-6 space-y-3">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center border border-neutral-300 rounded-md">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="h-10 w-10 flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-10 text-center font-mono text-sm tabular-nums">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(50, q + 1))}
                  aria-label="Increase quantity"
                  className="h-10 w-10 flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                className={`h-10 px-4 rounded-md border inline-flex items-center gap-2 text-sm font-medium transition-colors cursor-pointer ${
                  isWishlisted
                    ? 'border-[#E91E63] bg-[#E91E63] text-white'
                    : 'border-neutral-300 text-neutral-700 hover:border-[#E91E63] hover:text-[#E91E63]'
                }`}
              >
                <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
                {isWishlisted ? 'Saved' : 'Save'}
              </button>
            </div>

            <div className={`grid gap-2.5 ${hasDarazLink ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
              <button
                type="button"
                disabled={!product.inStock}
                onClick={() => {
                  onAddToCart(product, qty);
                  onClose();
                }}
                className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-md bg-[#D4AF37] hover:bg-[#E91E63] disabled:bg-neutral-200 disabled:text-neutral-500 text-[#0D0D0D] hover:text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                Add to Cart
              </button>

              {hasDarazLink && (
                <a
                  href={product.darazUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-md bg-[#0D0D0D] hover:bg-[#1E1E1E] border border-[#D4AF37]/40 text-[#FAF9F7] font-medium text-sm transition-colors"
                >
                  Buy on Daraz
                  <ExternalLink className="w-4 h-4 text-[#D4AF37]" />
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
