import { useState } from 'react';
import {
  Menu,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import type { StoreBrand } from '../types';

interface HeaderProps {
  brand: StoreBrand;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  cartCount: number;
  onOpenCart: () => void;
  onOpenTrack: () => void;
  onOpenAdmin: () => void;
  onScrollToSection: (id: string) => void;
  activeView: 'shop' | 'admin';
  onGoHome: () => void;
}

export function Header({
  brand,
  searchQuery,
  onSearchChange,
  cartCount,
  onOpenCart,
  onOpenTrack,
  onOpenAdmin,
  onScrollToSection,
  activeView,
  onGoHome,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (action: () => void) => {
    setMobileMenuOpen(false);
    action();
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0D0D0D] text-[#FAF9F7]">
      {/* Announcement Bar */}
      <div className="bg-[#0D0D0D] border-b border-[#D4AF37]/25 px-4 py-1.5 text-center">
        <p className="text-[11px] sm:text-xs text-[#E8D596] tracking-wide truncate">
          Cash on Delivery (COD) • Easypaisa • JazzCash • Bank Transfer • Free delivery in Karachi
        </p>
      </div>

      {/* Main Navigation Bar */}
      <div className="border-b border-[#D4AF37]/30">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Brand Zone */}
          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-2.5 text-left shrink-0 cursor-pointer group"
          >
            <BrandMark logoUrl={brand.logoUrl} storeName={brand.storeName} size="md" />
            <span className="font-display text-base sm:text-lg font-bold tracking-wide text-[#D4AF37] group-hover:text-[#F0D678] transition-colors whitespace-nowrap">
              {brand.storeName}
            </span>
          </button>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-neutral-200 shrink-0" aria-label="Primary">
            <button
              type="button"
              onClick={() => {
                onGoHome();
                onScrollToSection('shop-catalog');
              }}
              className={`hover:text-[#E91E63] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'shop' ? 'text-[#D4AF37]' : ''
              }`}
            >
              Shop
            </button>
            <button
              type="button"
              onClick={() => {
                onGoHome();
                onScrollToSection('categories-rail');
              }}
              className="hover:text-[#E91E63] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Categories
            </button>
            <button
              type="button"
              onClick={onOpenTrack}
              className="hover:text-[#E91E63] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={onOpenAdmin}
              className={`hover:text-[#E91E63] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'admin' ? 'text-[#E91E63]' : ''
              }`}
            >
              Admin
            </button>
          </nav>

          {/* Search + Cart Zone */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 flex-1 md:flex-initial justify-end">
            <div className="hidden sm:flex items-center relative w-44 lg:w-64">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  if (activeView !== 'shop') onGoHome();
                }}
                placeholder="Search products..."
                aria-label="Search products"
                className="w-full h-9 pl-9 pr-3 rounded-md bg-[#1A1A1A] border border-[#D4AF37]/30 text-sm text-[#FAF9F7] placeholder:text-neutral-400 focus:border-[#D4AF37] focus:outline-none transition-colors"
              />
            </div>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Shopping cart with ${cartCount} items`}
              className="relative inline-flex items-center justify-center gap-2 h-9 px-3 sm:px-3.5 rounded-md bg-[#D4AF37] hover:bg-[#E91E63] text-[#0D0D0D] hover:text-white font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">Cart</span>
              <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-[#E91E63] text-white text-[11px] font-bold tabular-nums leading-none">
                {cartCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="md:hidden inline-flex items-center justify-center h-9 w-9 rounded-md border border-[#D4AF37]/40 text-[#D4AF37] hover:text-[#E91E63] hover:border-[#E91E63] transition-colors shrink-0 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#D4AF37]/20 bg-[#141414] px-4 py-4 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  if (activeView !== 'shop') onGoHome();
                }}
                placeholder="Search products..."
                aria-label="Search products"
                className="w-full h-10 pl-9 pr-3 rounded-md bg-[#0D0D0D] border border-[#D4AF37]/30 text-sm text-[#FAF9F7] placeholder:text-neutral-400 focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2 text-sm font-medium">
              <button
                type="button"
                onClick={() => handleNavClick(() => { onGoHome(); onScrollToSection('shop-catalog'); })}
                className="py-2.5 px-3 text-left rounded-md bg-[#1F1F1F] text-[#D4AF37] hover:bg-[#262626] cursor-pointer"
              >
                Shop
              </button>
              <button
                type="button"
                onClick={() => handleNavClick(() => { onGoHome(); onScrollToSection('categories-rail'); })}
                className="py-2.5 px-3 text-left rounded-md bg-[#1F1F1F] text-neutral-200 hover:bg-[#262626] cursor-pointer"
              >
                Categories
              </button>
              <button
                type="button"
                onClick={() => handleNavClick(onOpenTrack)}
                className="py-2.5 px-3 text-left rounded-md bg-[#1F1F1F] text-neutral-200 hover:bg-[#262626] cursor-pointer"
              >
                Track Order
              </button>
              <button
                type="button"
                onClick={() => handleNavClick(onOpenAdmin)}
                className="py-2.5 px-3 text-left rounded-md bg-[#1F1F1F] text-[#E91E63] hover:bg-[#262626] cursor-pointer"
              >
                Admin Panel
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
