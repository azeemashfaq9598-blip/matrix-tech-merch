import { useEffect, useRef, useState, type MouseEvent, type TouchEvent } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Heart, Play, ShoppingBag } from 'lucide-react';
import { formatPKR, getProductImages, hasProductVideo, type Product } from '../types';
import { VideoPlayerStage } from './VideoPlayerStage';

interface ProductCardProps {
  product: Product;
  isWishlisted: boolean;
  onToggleWishlist: (id: string) => void;
  onAddToCart: (product: Product) => void;
  onOpenDetail: (product: Product) => void;
}

export function ProductCard({
  product,
  isWishlisted,
  onToggleWishlist,
  onAddToCart,
  onOpenDetail,
}: ProductCardProps) {
  const images = getProductImages(product);
  const hasVideo = hasProductVideo(product);
  const totalSlides = images.length + (hasVideo ? 1 : 0);
  const hasMultiple = totalSlides > 1;
  const videoSlideIndex = hasVideo ? images.length : -1;
  const hasDarazLink = Boolean(product.darazUrl && product.darazUrl.trim().length > 0);

  const [activeIndex, setActiveIndex] = useState(0);
  const [brokenIndexes, setBrokenIndexes] = useState<Record<number, boolean>>({});
  const touchStartX = useRef<number | null>(null);
  const didSwipe = useRef(false);

  useEffect(() => {
    setActiveIndex(0);
    setBrokenIndexes({});
  }, [product.id, totalSlides]);

  const safeIndex = totalSlides > 0 ? Math.min(activeIndex, totalSlides - 1) : 0;
  const isVideoActive = hasVideo && safeIndex === videoSlideIndex;
  const currentSrc = !isVideoActive ? images[safeIndex] || '' : '';
  const isCurrentBroken = Boolean(brokenIndexes[safeIndex]);

  const goPrev = (e?: MouseEvent) => {
    e?.stopPropagation();
    setActiveIndex((prev) => (prev - 1 + totalSlides) % totalSlides);
  };

  const goNext = (e?: MouseEvent) => {
    e?.stopPropagation();
    setActiveIndex((prev) => (prev + 1) % totalSlides);
  };

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    if (!hasMultiple) return;
    touchStartX.current = e.touches[0]?.clientX ?? null;
    didSwipe.current = false;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (!hasMultiple || touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 36) {
      didSwipe.current = true;
      if (delta < 0) goNext();
      else goPrev();
    }
  };

  const handleOpenDetail = () => {
    if (didSwipe.current) {
      didSwipe.current = false;
      return;
    }
    onOpenDetail(product);
  };

  return (
    <article className="group bg-white border border-neutral-200 hover:border-[#D4AF37] rounded-lg overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg">
      {/* Product Media Stage (Photos + Optional Video) */}
      <div
        className="relative aspect-[4/3] bg-[#F3F1ED] overflow-hidden select-none"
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
            compact
          />
        ) : (
          <button
            type="button"
            onClick={handleOpenDetail}
            className="w-full h-full block text-left cursor-pointer"
            aria-label={`View details for ${product.title}`}
          >
            {!isCurrentBroken && currentSrc ? (
              <img
                src={currentSrc}
                alt={`${product.title}${images.length > 1 ? ` — photo ${safeIndex + 1} of ${images.length}` : ''}`}
                referrerPolicy="no-referrer"
                onError={() => setBrokenIndexes((prev) => ({ ...prev, [safeIndex]: true }))}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#191919] to-[#0D0D0D] text-[#D4AF37]">
                <ShoppingBag className="w-8 h-8 mb-2 opacity-75" />
                <span className="font-display text-sm font-semibold line-clamp-2">{product.title}</span>
              </div>
            )}
          </button>
        )}

        {/* Wishlist Heart Icon */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(product.id);
          }}
          aria-label={isWishlisted ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
          className={`absolute top-3 right-3 h-9 w-9 rounded-full flex items-center justify-center transition-colors cursor-pointer shadow-sm z-20 ${
            isWishlisted
              ? 'bg-[#E91E63] text-white'
              : 'bg-white/95 text-[#0D0D0D] hover:bg-[#E91E63] hover:text-white'
          }`}
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
        </button>

        {/* Multi-media Arrows & Dots */}
        {hasMultiple && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label={`Previous media of ${product.title}`}
              className="absolute left-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-[#0D0D0D]/75 hover:bg-[#D4AF37] text-white hover:text-[#0D0D0D] flex items-center justify-center transition-all opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer z-20"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label={`Next media of ${product.title}`}
              className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-[#0D0D0D]/75 hover:bg-[#D4AF37] text-white hover:text-[#0D0D0D] flex items-center justify-center transition-all opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer z-20"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="absolute bottom-2.5 inset-x-0 flex items-center justify-center gap-1.5 z-20 pointer-events-none">
              <div className="flex items-center gap-1.5 bg-[#0D0D0D]/65 px-2.5 py-1 rounded-full pointer-events-auto">
                {images.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveIndex(idx);
                    }}
                    aria-label={`Show photo ${idx + 1} of ${product.title}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === safeIndex
                        ? 'w-4 bg-[#D4AF37]'
                        : 'w-1.5 bg-white/70 hover:bg-[#E91E63]'
                    }`}
                  />
                ))}
                {hasVideo && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveIndex(videoSlideIndex);
                    }}
                    aria-label={`Play video of ${product.title}`}
                    className={`inline-flex items-center justify-center h-3.5 w-3.5 rounded-full transition-colors cursor-pointer ${
                      isVideoActive
                        ? 'bg-[#D4AF37] text-[#0D0D0D]'
                        : 'bg-white/80 text-[#0D0D0D] hover:bg-[#E91E63] hover:text-white'
                    }`}
                  >
                    <Play className="w-2 h-2 fill-current ml-0.5" />
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Product Copy & Actions */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 text-xs text-neutral-500 mb-1.5">
          <span className="uppercase tracking-wider truncate">{product.category}</span>
          {!product.inStock ? (
            <span className="text-[#E91E63] font-medium shrink-0">Out of stock</span>
          ) : product.featuredTag ? (
            <span className="text-[#9E7C14] font-medium shrink-0">{product.featuredTag}</span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => onOpenDetail(product)}
          className="text-left cursor-pointer group/title"
        >
          <h3 className="text-base font-semibold text-[#0D0D0D] group-hover/title:text-[#E91E63] transition-colors leading-snug line-clamp-2 min-h-[2.75rem]">
            {product.title}
          </h3>
        </button>

        <div className="mt-2 mb-4 flex items-baseline justify-between gap-2">
          <p className="font-mono text-[15px] font-medium text-[#0D0D0D] tabular-nums">
            {formatPKR(product.price)}
          </p>
          {(images.length > 1 || hasVideo) && (
            <span className="text-[11px] text-neutral-500 font-mono tabular-nums">
              {images.length} photo{images.length === 1 ? '' : 's'}
              {hasVideo ? ' · Video' : ''}
            </span>
          )}
        </div>

        <div className={`mt-auto grid gap-2.5 ${hasDarazLink ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <button
            type="button"
            disabled={!product.inStock}
            onClick={() => onAddToCart(product)}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-md bg-[#D4AF37] hover:bg-[#E91E63] disabled:bg-neutral-200 disabled:text-neutral-500 text-[#0D0D0D] hover:text-white font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            Add
          </button>

          {hasDarazLink && (
            <a
              href={product.darazUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-md bg-[#0D0D0D] hover:bg-[#1E1E1E] border border-[#D4AF37]/40 hover:border-[#E91E63] text-[#FAF9F7] font-medium text-xs sm:text-sm transition-colors whitespace-nowrap shrink-0"
            >
              Buy on Daraz
              <ExternalLink className="w-3.5 h-3.5 shrink-0 text-[#D4AF37]" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
