export type ProductCategory =
  | 'Fashion'
  | 'Custom Printing'
  | 'Gifts'
  | 'Handmade Creations'
  | 'Electronics & Tech'
  | 'Home & Kitchen'
  | 'Automobile & Bike Accessories';

export type CategoryFilter = 'All Categories' | ProductCategory;

export type PaymentMethod = 'COD' | 'Easypaisa' | 'JazzCash' | 'Bank Transfer';

export type CityType = 'Karachi' | 'Other City';

export type OrderStatus =
  | 'Pending Verification'
  | 'Confirmed'
  | 'Preparing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export interface Product {
  id: string;
  title: string;
  category: ProductCategory;
  price: number;
  imageUrl: string;
  imageUrls?: string[];
  videoUrl?: string;
  hasUploadedVideo?: boolean;
  darazUrl: string;
  description: string;
  featuredTag: string;
  inStock: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProductInput {
  title: string;
  category: ProductCategory;
  price: number;
  imageUrl: string;
  imageUrls?: string[];
  videoUrl?: string;
  hasUploadedVideo?: boolean;
  darazUrl: string;
  description: string;
  featuredTag: string;
  inStock: boolean;
}

export interface StoreBrand {
  storeName: string;
  tagline: string;
  logoUrl: string;
  whatsappNumber: string;
  updatedAt?: unknown;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface OrderRecord {
  orderId: string;
  customerName: string;
  contact: string;
  streetAddress: string;
  cityType: CityType;
  cityName: string;
  deliveryNotes: string;
  paymentMethod: PaymentMethod;
  transactionId: string;
  hasProof: boolean;
  itemsSummary: string;
  itemCount: number;
  subtotal: number;
  deliveryFee: number;
  total: number;
  status: OrderStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderTracking {
  orderId: string;
  status: OrderStatus;
  cityType: CityType;
  paymentMethod: PaymentMethod;
  itemsSummary: string;
  itemCount: number;
  subtotal: number;
  deliveryFee: number;
  total: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const ADMIN_OWNER_EMAIL = 'azeemashfaq9598@gmail.com';
export const WHATSAPP_NUMBER_DEFAULT = '923131101635';
export const OTHER_CITY_DELIVERY_FEE = 250;
export const MAX_PRODUCT_IMAGES = 4;
export const MAX_VIDEO_FILE_BYTES = 10 * 1024 * 1024;
export const VIDEO_CHUNK_CHARS = 500_000;

export function getProductImages(product: Pick<Product, 'imageUrl' | 'imageUrls'>): string[] {
  const fromArray = Array.isArray(product.imageUrls)
    ? product.imageUrls.map((u) => (typeof u === 'string' ? u.trim() : '')).filter(Boolean)
    : [];
  if (fromArray.length > 0) {
    return Array.from(new Set(fromArray)).slice(0, MAX_PRODUCT_IMAGES);
  }
  const cover = (product.imageUrl || '').trim();
  return cover ? [cover] : [];
}

export function hasProductVideo(product: Pick<Product, 'videoUrl' | 'hasUploadedVideo'>): boolean {
  return Boolean(product.hasUploadedVideo || (product.videoUrl && product.videoUrl.trim().length > 0));
}

export interface VideoEmbedInfo {
  kind: 'native' | 'iframe';
  src: string;
}

export function resolveVideoSource(rawUrl: string): VideoEmbedInfo | null {
  const url = rawUrl.trim();
  if (!url) return null;
  if (url.startsWith('data:video/') || url.startsWith('blob:')) {
    return { kind: 'native', src: url };
  }
  // YouTube
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,15})/
  );
  if (ytMatch?.[1]) {
    return {
      kind: 'iframe',
      src: `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?rel=0&modestbranding=1`,
    };
  }
  // Vimeo
  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch?.[1]) {
    return {
      kind: 'iframe',
      src: `https://player.vimeo.com/video/${vimeoMatch[1]}`,
    };
  }
  return { kind: 'native', src: url };
}

export const CATEGORIES: CategoryFilter[] = [
  'All Categories',
  'Fashion',
  'Custom Printing',
  'Gifts',
  'Handmade Creations',
  'Electronics & Tech',
  'Home & Kitchen',
  'Automobile & Bike Accessories',
];

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Fashion',
  'Custom Printing',
  'Gifts',
  'Handmade Creations',
  'Electronics & Tech',
  'Home & Kitchen',
  'Automobile & Bike Accessories',
];

export const ORDER_STATUS_OPTIONS: OrderStatus[] = [
  'Pending Verification',
  'Confirmed',
  'Preparing',
  'Shipped',
  'Delivered',
  'Cancelled',
];

export const DEFAULT_BRAND: StoreBrand = {
  storeName: 'Matrix Tech & Merch',
  tagline: 'Crafted with Love, Printed with Perfection',
  logoUrl: '',
  whatsappNumber: WHATSAPP_NUMBER_DEFAULT,
};

export const PAYMENT_DETAILS = {
  easypaisa: {
    label: 'Easypaisa',
    title: 'Shahnela',
    number: '03413430639',
  },
  jazzcash: {
    label: 'JazzCash',
    title: 'Azeem Ashfaq',
    number: '03422567060',
  },
  banks: [
    {
      bankName: 'UBL Bank',
      title: 'Azeem Ashfaq Ur Rehman',
      iban: 'PK90UNIL0109000264023081',
    },
    {
      bankName: 'Faysal Bank',
      title: 'Shahnila Azeem / Azeem Ashfaq Ur Rehman',
      iban: 'PK72FAYS3222443000004884',
    },
    {
      bankName: 'JS Bank',
      title: 'Azeem Ashfaq Ur Rehman',
      iban: 'PK57JSBL9519000001768459',
    },
  ],
} as const;

export const STARTER_PRODUCTS: Product[] = [
  {
    id: 'manual-water-pump',
    title: 'Manual Water Pump',
    category: 'Home & Kitchen',
    price: 400,
    imageUrl: '/src/assets/images/prod_water_pump_1797662044001.jpg',
    darazUrl: 'https://www.daraz.pk/catalog/?q=manual+water+pump',
    description:
      'Durable food-grade manual water dispenser pump designed for standard 19L bottles. Effortless press-action dispensing with zero electricity required.',
    featuredTag: 'In Stock',
    inStock: true,
  },
  {
    id: 'cordless-pressure-car-washer',
    title: 'Cordless Pressure Car Washer',
    category: 'Automobile & Bike Accessories',
    price: 3000,
    imageUrl: '/src/assets/images/prod_car_washer_1797662045527.jpg',
    darazUrl: 'https://www.daraz.pk/catalog/?q=cordless+pressure+car+washer',
    description:
      'Portable high-pressure cordless wash gun with rechargeable battery, brass nozzle lance, and flexible suction hose for cars, bikes, and patio cleaning.',
    featuredTag: 'Best Seller',
    inStock: true,
  },
  {
    id: 'elegant-transparent-jewellery-box',
    title: 'Elegant Transparent Jewellery Box',
    category: 'Home & Kitchen',
    price: 900,
    imageUrl: '/src/assets/images/prod_jewellery_box_1797662045154.jpg',
    darazUrl: 'https://www.daraz.pk/catalog/?q=transparent+jewellery+box',
    description:
      'Crystal-clear acrylic 3-drawer organizer lined with soft rose velvet compartments and metallic gold knobs to keep rings, earrings, and bracelets dust-free.',
    featuredTag: 'Popular',
    inStock: true,
  },
  {
    id: 'custom-hoodie-mug-bundle',
    title: 'Custom Printed Hoodie & Mug Bundle',
    category: 'Custom Printing',
    price: 2850,
    imageUrl: '/src/assets/images/prod_custom_merch_1797662045700.jpg',
    darazUrl: 'https://www.daraz.pk/catalog/?q=custom+printed+hoodie+mug',
    description:
      'Heavyweight cotton matte black hoodie paired with a matching custom-printed ceramic mug in a gift-ready box. Add your own artwork, monogram, or name.',
    featuredTag: 'Custom Order',
    inStock: true,
  },
  {
    id: 'gold-leaf-rose-resin-set',
    title: 'Gold Leaf Rose Resin Coaster & Candle Set',
    category: 'Handmade Creations',
    price: 1650,
    imageUrl: '/src/assets/images/prod_handmade_gift_1797662046283.jpg',
    darazUrl: 'https://www.daraz.pk/catalog/?q=handmade+resin+coaster+set',
    description:
      'Hand-poured artisan resin coasters accented with shimmering gold flakes and dried blush petals, paired with a matte black soy wax candle.',
    featuredTag: 'Handmade',
    inStock: true,
  },
  {
    id: 'signature-black-gold-gift-box',
    title: 'Signature Black & Gold Gift Box Edition',
    category: 'Gifts',
    price: 2400,
    imageUrl: '/src/assets/images/hero_matrix_luxury_1797662044352.jpg',
    darazUrl: 'https://www.daraz.pk/catalog/?q=luxury+gift+box+black+gold',
    description:
      'Curated celebration box finished with gold embossed borders and a satin rose-pink ribbon—ideal for birthdays, anniversaries, and corporate gifting.',
    featuredTag: 'Limited Run',
    inStock: true,
  },
];

export const HERO_IMAGE_URL = '/src/assets/images/hero_matrix_luxury_1797662044352.jpg';

export function formatPKR(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString('en-PK')}`;
}

export function generateOrderId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  const randomBytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(randomBytes);
    for (let i = 0; i < 8; i++) {
      code += chars[randomBytes[i] % chars.length];
    }
  } else {
    for (let i = 0; i < 8; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
  }
  return `MTM-${code}`;
}

export function formatTimestamp(ts: unknown): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().toLocaleString('en-PK', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  if (typeof ts === 'string' || typeof ts === 'number') {
    const parsed = new Date(ts);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleString('en-PK', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
  }
  return 'Recent';
}
