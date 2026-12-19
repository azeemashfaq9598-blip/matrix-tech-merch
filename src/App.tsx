import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Heart, Loader2, MessageCircle } from 'lucide-react';
import {
  CATEGORIES,
  DEFAULT_BRAND,
  STARTER_PRODUCTS,
  type CartItem,
  type CategoryFilter,
  type Product,
  type StoreBrand,
} from './types';
import { auth } from './lib/firebase';
import { fetchProducts, fetchStoreBrand } from './lib/storeService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { HeroBanner } from './components/HeroBanner';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CheckoutDrawer } from './components/CheckoutDrawer';
import { TrackOrderModal } from './components/TrackOrderModal';
import { AdminPanel } from './components/AdminPanel';
import { BrandMark } from './components/BrandMark';

type SortOption = 'featured' | 'price-asc' | 'price-desc';

const STORAGE_CART_KEY = 'matrix_cart_v1';
const STORAGE_WISHLIST_KEY = 'matrix_wishlist_v1';
const STORAGE_RECENT_ORDERS_KEY = 'matrix_recent_orders_v1';

function readStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [brand, setBrand] = useState<StoreBrand>(DEFAULT_BRAND);
  const [products, setProducts] = useState<Product[]>(STARTER_PRODUCTS);
  const [isUsingStarterFallback, setIsUsingStarterFallback] = useState(true);
  const [catalogLoading, setCatalogLoading] = useState(true);

  const [activeView, setActiveView] = useState<'shop' | 'admin'>('shop');
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('All Categories');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [wishlistOnly, setWishlistOnly] = useState(false);

  const [cart, setCart] = useState<CartItem[]>(() => readStoredJson<CartItem[]>(STORAGE_CART_KEY, []));
  const [wishlist, setWishlist] = useState<string[]>(() => readStoredJson<string[]>(STORAGE_WISHLIST_KEY, []));
  const [recentOrderIds, setRecentOrderIds] = useState<string[]>(() =>
    readStoredJson<string[]>(STORAGE_RECENT_ORDERS_KEY, [])
  );

  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [trackOpen, setTrackOpen] = useState(false);
  const [trackInitialId, setTrackInitialId] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const [dbProducts, dbBrand] = await Promise.all([
        fetchProducts(),
        fetchStoreBrand(),
      ]);
      setBrand(dbBrand);
      if (dbProducts.length > 0) {
        setProducts(dbProducts);
        setIsUsingStarterFallback(false);
      } else {
        setProducts(STARTER_PRODUCTS);
        setIsUsingStarterFallback(true);
      }
    } catch {
      setProducts(STARTER_PRODUCTS);
      setIsUsingStarterFallback(true);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CART_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_WISHLIST_KEY, JSON.stringify(wishlist));
    } catch {
      // Ignore storage quota errors
    }
  }, [wishlist]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_RECENT_ORDERS_KEY, JSON.stringify(recentOrderIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [recentOrderIds]);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { 'All Categories': products.length };
    for (const p of products) {
      counts[p.category] = (counts[p.category] || 0) + 1;
    }
    return counts;
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = products.filter((p) => {
      if (selectedCategory !== 'All Categories' && p.category !== selectedCategory) return false;
      if (wishlistOnly && !wishlist.includes(p.id)) return false;
      if (q) {
        const hay = `${p.title} ${p.category} ${p.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (sortBy === 'price-asc') {
      return [...filtered].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'price-desc') {
      return [...filtered].sort((a, b) => b.price - a.price);
    }
    return filtered;
  }, [products, selectedCategory, searchQuery, sortBy, wishlistOnly, wishlist]);

  const handleAddToCart = (product: Product, quantity = 1) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product.id === product.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: Math.min(50, next[idx].quantity + quantity) };
        return next;
      }
      return [...prev, { product, quantity }];
    });
    showToast(`Added ${product.title} to cart`);
  };

  const handleUpdateCartQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: Math.max(0, Math.min(50, item.quantity + delta)) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const handleToggleWishlist = (productId: string) => {
    setWishlist((prev) => {
      const exists = prev.includes(productId);
      showToast(exists ? 'Removed from wishlist' : 'Saved to wishlist');
      return exists ? prev.filter((id) => id !== productId) : [...prev, productId];
    });
  };

  const handleOrderConfirmed = (orderId: string) => {
    setRecentOrderIds((prev) => [orderId, ...prev.filter((id) => id !== orderId)].slice(0, 8));
    showToast(`Order ${orderId} confirmed!`);
  };

  const handleScrollToSection = (id: string) => {
    setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const openTrackWithId = (id = '') => {
    setTrackInitialId(id);
    setTrackOpen(true);
  };

  const waSupportUrl = `https://wa.me/${(brand.whatsappNumber || '923131101635').replace(/\D/g, '')}`;

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#FAF9F7] text-[#141414]">
        <Header
          brand={brand}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          cartCount={cartCount}
          onOpenCart={() => setCartOpen(true)}
          onOpenTrack={() => openTrackWithId('')}
          onOpenAdmin={() => setActiveView('admin')}
          onScrollToSection={handleScrollToSection}
          activeView={activeView}
          onGoHome={() => setActiveView('shop')}
        />

        {activeView === 'admin' ? (
          <AdminPanel
            user={user}
            authReady={authReady}
            products={products}
            isUsingStarterFallback={isUsingStarterFallback}
            brand={brand}
            onProductsChanged={loadCatalog}
            onBrandChanged={setBrand}
            onBackToShop={() => setActiveView('shop')}
            onNotify={showToast}
          />
        ) : (
          <main className="flex-1">
            <HeroBanner
              brand={brand}
              onExplore={() => handleScrollToSection('shop-catalog')}
              onTrackOrder={() => openTrackWithId('')}
            />

            {/* Main Storefront Catalog with Left Category Sidebar */}
            <section
              id="shop-catalog"
              className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Left Sidebar Categories */}
                <aside
                  id="categories-rail"
                  className="lg:col-span-3 lg:sticky lg:top-[120px] scroll-mt-28"
                  aria-label="Product categories"
                >
                  <div className="bg-white border border-neutral-200 rounded-lg p-4 sm:p-5">
                    <h2 className="font-display text-lg font-bold text-[#0D0D0D] pb-3 mb-3 border-b border-neutral-200">
                      Categories
                    </h2>

                    <div className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
                      {CATEGORIES.map((category) => {
                        const active = selectedCategory === category && !wishlistOnly;
                        const count = categoryCounts[category] || 0;
                        return (
                          <button
                            key={category}
                            type="button"
                            onClick={() => {
                              setSelectedCategory(category);
                              setWishlistOnly(false);
                            }}
                            className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-md text-left text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              active
                                ? 'bg-[#0D0D0D] text-[#D4AF37] font-semibold'
                                : 'text-neutral-700 hover:bg-[#FAF9F7] hover:text-[#E91E63]'
                            }`}
                          >
                            <span className="truncate">{category}</span>
                            <span
                              className={`text-xs font-mono tabular-nums ${
                                active ? 'text-[#E91E63]' : 'text-neutral-400'
                              }`}
                            >
                              {count}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-4 pt-3 border-t border-neutral-200">
                      <button
                        type="button"
                        onClick={() => setWishlistOnly((prev) => !prev)}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                          wishlistOnly
                            ? 'bg-[#E91E63] text-white'
                            : 'text-neutral-700 hover:bg-[#FAF9F7] hover:text-[#E91E63]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2">
                          <Heart className={`w-4 h-4 ${wishlistOnly ? 'fill-current' : ''}`} />
                          Saved Wishlist
                        </span>
                        <span className="font-mono text-xs tabular-nums">{wishlist.length}</span>
                      </button>
                    </div>
                  </div>
                </aside>

                {/* Right Catalog Grid */}
                <div className="lg:col-span-9 space-y-6">
                  {/* Toolbar */}
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-neutral-200">
                    <div>
                      <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0D0D0D]">
                        {wishlistOnly ? 'Saved Wishlist' : selectedCategory}
                      </h2>
                      <p className="text-xs text-neutral-500 mt-1 tabular-nums">
                        {filteredProducts.length} product{filteredProducts.length === 1 ? '' : 's'}
                        {searchQuery.trim() ? ` matching "${searchQuery.trim()}"` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <label htmlFor="sort-select" className="text-xs text-neutral-500 whitespace-nowrap">
                        Sort by
                      </label>
                      <select
                        id="sort-select"
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as SortOption)}
                        className="h-9 px-3 rounded-md border border-neutral-300 bg-white text-sm text-[#0D0D0D] focus:border-[#D4AF37] focus:outline-none cursor-pointer"
                      >
                        <option value="featured">Featured</option>
                        <option value="price-asc">Price: Low to High</option>
                        <option value="price-desc">Price: High to Low</option>
                      </select>
                    </div>
                  </div>

                  {/* Product Grid */}
                  {catalogLoading ? (
                    <div className="py-20 flex items-center justify-center gap-2 text-sm text-neutral-500">
                      <Loader2 className="w-4 h-4 animate-spin text-[#D4AF37]" />
                      Loading collection...
                    </div>
                  ) : filteredProducts.length === 0 ? (
                    <div className="bg-white border border-neutral-200 rounded-lg p-12 text-center space-y-3">
                      <p className="font-display text-xl font-bold text-[#0D0D0D]">
                        No products found
                      </p>
                      <p className="text-sm text-neutral-600 max-w-md mx-auto">
                        {wishlistOnly
                          ? 'Tap the heart icon on any item to save it to your wishlist.'
                          : 'Try another category or clear your search filter to explore all products.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategory('All Categories');
                          setSearchQuery('');
                          setWishlistOnly(false);
                        }}
                        className="mt-2 h-10 px-5 rounded-md bg-[#D4AF37] hover:bg-[#E91E63] text-[#0D0D0D] hover:text-white font-semibold text-sm transition-colors cursor-pointer"
                      >
                        View All Products
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                      {filteredProducts.map((product) => (
                        <ProductCard
                          key={product.id}
                          product={product}
                          isWishlisted={wishlist.includes(product.id)}
                          onToggleWishlist={handleToggleWishlist}
                          onAddToCart={(p) => handleAddToCart(p, 1)}
                          onOpenDetail={setDetailProduct}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Trust & Payment Summary Section */}
            <section className="bg-[#0D0D0D] text-[#FAF9F7] border-t border-[#D4AF37]/30">
              <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-3 gap-8">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#D4AF37] mb-2">
                    Free Karachi Delivery
                  </h3>
                  <p className="text-sm text-neutral-300 leading-relaxed">
                    Zero delivery charges anywhere in Karachi. Fast nationwide dispatch to Lahore, Islamabad, and all major cities.
                  </p>
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-[#D4AF37] mb-2">
                    Flexible Local Payments
                  </h3>
                  <p className="text-sm text-neutral-300 leading-relaxed">
                    Pay with Cash on Delivery, Easypaisa, JazzCash, or direct bank transfer to UBL, Faysal Bank, or JS Bank.
                  </p>
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-[#D4AF37] mb-2">
                    Custom Printing &amp; Gifts
                  </h3>
                  <p className="text-sm text-neutral-300 leading-relaxed">
                    Need personalized mugs, apparel, or gift boxes? Add a note at checkout or message us directly on WhatsApp.
                  </p>
                </div>
              </div>
            </section>
          </main>
        )}

        {/* Footer */}
        <footer className="bg-[#0D0D0D] border-t border-white/10 text-neutral-400">
          <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-2.5">
              <BrandMark logoUrl={brand.logoUrl} storeName={brand.storeName} size="sm" />
              <div>
                <p className="text-[#D4AF37] font-semibold">{brand.storeName}</p>
                <p className="text-[11px] text-neutral-500">{brand.tagline}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => openTrackWithId('')}
                className="hover:text-[#D4AF37] transition-colors cursor-pointer"
              >
                Track Order
              </button>
              <button
                type="button"
                onClick={() => setActiveView('admin')}
                className="hover:text-[#E91E63] transition-colors cursor-pointer"
              >
                Admin Panel
              </button>
              <a
                href={waSupportUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[#4ADE80] hover:text-white transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                WhatsApp Support
              </a>
            </div>

            <p>© {new Date().getFullYear()} {brand.storeName}. All rights reserved.</p>
          </div>
        </footer>

        {/* Modals & Drawers */}
        <ProductDetailModal
          product={detailProduct}
          isWishlisted={detailProduct ? wishlist.includes(detailProduct.id) : false}
          onClose={() => setDetailProduct(null)}
          onToggleWishlist={handleToggleWishlist}
          onAddToCart={handleAddToCart}
        />

        <CheckoutDrawer
          isOpen={cartOpen}
          onClose={() => setCartOpen(false)}
          brand={brand}
          cart={cart}
          onUpdateQty={handleUpdateCartQty}
          onRemoveItem={handleRemoveCartItem}
          onClearCart={() => setCart([])}
          onOrderConfirmed={handleOrderConfirmed}
          onOpenTrackOrder={openTrackWithId}
        />

        <TrackOrderModal
          isOpen={trackOpen}
          initialOrderId={trackInitialId}
          recentOrderIds={recentOrderIds}
          onClose={() => setTrackOpen(false)}
        />

        {/* Toast Feedback */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-50 bg-[#0D0D0D] text-[#FAF9F7] border border-[#D4AF37] rounded-md px-4 py-2.5 text-sm shadow-xl"
          >
            {toast}
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
