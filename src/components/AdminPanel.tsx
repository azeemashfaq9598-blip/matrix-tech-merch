import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { type User } from 'firebase/auth';
import {
  ArrowLeft,
  Database,
  ExternalLink,
  Eye,
  ImagePlus,
  Loader2,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import {
  ADMIN_OWNER_EMAIL,
  getProductImages,
  hasProductVideo,
  MAX_PRODUCT_IMAGES,
  MAX_VIDEO_FILE_BYTES,
  ORDER_STATUS_OPTIONS,
  PRODUCT_CATEGORIES,
  resolveVideoSource,
  type OrderRecord,
  type OrderStatus,
  type Product,
  type ProductCategory,
  type StoreBrand,
} from '../types';
import { isVerifiedOwner, signInWithGoogle, signOutUser } from '../lib/firebase';
import { compressImageToDataUrl } from '../lib/imageUtils';
import {
  createProduct,
  deleteProductVideo,
  fetchAllOrders,
  fetchOrderProof,
  fetchProductVideo,
  removeProduct,
  saveProductVideoFile,
  saveStoreBrand,
  seedStarterProducts,
  updateOrderStatus,
  updateProduct,
} from '../lib/storeService';
import { BrandMark } from './BrandMark';

interface AdminPanelProps {
  user: User | null;
  authReady: boolean;
  products: Product[];
  isUsingStarterFallback: boolean;
  brand: StoreBrand;
  onProductsChanged: () => Promise<void>;
  onBrandChanged: (next: StoreBrand) => void;
  onBackToShop: () => void;
  onNotify: (msg: string) => void;
}

type AdminTab = 'products' | 'orders' | 'branding';

interface ProductFormState {
  title: string;
  category: ProductCategory;
  price: string;
  imageUrls: string[];
  videoUrl: string;
  uploadedVideoDataUrl: string;
  hasExistingUploadedVideo: boolean;
  darazUrl: string;
  description: string;
  featuredTag: string;
  inStock: boolean;
}

const EMPTY_FORM: ProductFormState = {
  title: '',
  category: 'Custom Printing',
  price: '',
  imageUrls: [],
  videoUrl: '',
  uploadedVideoDataUrl: '',
  hasExistingUploadedVideo: false,
  darazUrl: '',
  description: '',
  featuredTag: 'In Stock',
  inStock: true,
};

export function AdminPanel({
  user,
  authReady,
  products,
  isUsingStarterFallback,
  brand,
  onProductsChanged,
  onBrandChanged,
  onBackToShop,
  onNotify,
}: AdminPanelProps) {
  const [tab, setTab] = useState<AdminTab>('products');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  // Product editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [imgUploading, setImgUploading] = useState(false);
  const [imageUrlDraft, setImageUrlDraft] = useState('');
  const [pendingVideoFile, setPendingVideoFile] = useState<File | null>(null);
  const [videoUploadProgress, setVideoUploadProgress] = useState<number | null>(null);
  const [videoFileName, setVideoFileName] = useState('');
  const [videoRemoved, setVideoRemoved] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [productError, setProductError] = useState('');

  // Orders state
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [expandedProofs, setExpandedProofs] = useState<Record<string, string | 'loading' | 'none'>>({});

  // Branding state
  const [brandName, setBrandName] = useState(brand.storeName);
  const [brandTagline, setBrandTagline] = useState(brand.tagline);
  const [brandLogoUrl, setBrandLogoUrl] = useState(brand.logoUrl);
  const [brandWhatsapp, setBrandWhatsapp] = useState(brand.whatsappNumber);
  const [logoUploading, setLogoUploading] = useState(false);
  const [savingBrand, setSavingBrand] = useState(false);

  const authorized = isVerifiedOwner(user);

  useEffect(() => {
    setBrandName(brand.storeName);
    setBrandTagline(brand.tagline);
    setBrandLogoUrl(brand.logoUrl);
    setBrandWhatsapp(brand.whatsappNumber);
  }, [brand]);

  const loadOrders = async () => {
    if (!authorized) return;
    setOrdersLoading(true);
    try {
      const list = await fetchAllOrders();
      setOrders(list);
    } catch {
      onNotify('Could not load orders.');
    } finally {
      setOrdersLoading(false);
    }
  };

  useEffect(() => {
    if (authorized && tab === 'orders') {
      void loadOrders();
    }
  }, [authorized, tab]);

  const handleSignIn = async () => {
    setAuthError('');
    setAuthBusy(true);
    try {
      const signedIn = await signInWithGoogle();
      if (!isVerifiedOwner(signedIn)) {
        setAuthError(`Signed in as ${signedIn.email || 'unknown user'}. Only the store owner (${ADMIN_OWNER_EMAIL}) can access admin controls.`);
      }
    } catch {
      setAuthError('Sign-in was cancelled or blocked. Please try again.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleProductImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    setProductError('');

    const remaining = MAX_PRODUCT_IMAGES - form.imageUrls.length;
    if (remaining <= 0) {
      setProductError(`You can upload up to ${MAX_PRODUCT_IMAGES} photos per product.`);
      e.target.value = '';
      return;
    }

    const files = Array.from(fileList).slice(0, remaining);
    if (fileList.length > remaining) {
      setProductError(`Only ${remaining} more photo${remaining === 1 ? '' : 's'} allowed (max ${MAX_PRODUCT_IMAGES} per product).`);
    }

    setImgUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of files) {
        const dataUrl = await compressImageToDataUrl(file, {
          maxDimension: 640,
          quality: 0.74,
          maxDataUrlLength: 140_000,
        });
        uploaded.push(dataUrl);
      }
      setForm((prev) => ({
        ...prev,
        imageUrls: [...prev.imageUrls, ...uploaded].slice(0, MAX_PRODUCT_IMAGES),
      }));
    } catch (err) {
      setProductError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setImgUploading(false);
      e.target.value = '';
    }
  };

  const handleAddImageUrl = () => {
    const trimmed = imageUrlDraft.trim();
    if (!trimmed) return;
    setProductError('');
    if (form.imageUrls.length >= MAX_PRODUCT_IMAGES) {
      setProductError(`Maximum ${MAX_PRODUCT_IMAGES} photos allowed per product.`);
      return;
    }
    if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith('/')) {
      setProductError('Please enter a valid http(s) or relative image URL.');
      return;
    }
    setForm((prev) => ({
      ...prev,
      imageUrls: prev.imageUrls.includes(trimmed)
        ? prev.imageUrls
        : [...prev.imageUrls, trimmed].slice(0, MAX_PRODUCT_IMAGES),
    }));
    setImageUrlDraft('');
  };

  const handleRemoveImage = (index: number) => {
    setForm((prev) => ({
      ...prev,
      imageUrls: prev.imageUrls.filter((_, idx) => idx !== index),
    }));
  };

  const handleSetCoverImage = (index: number) => {
    if (index <= 0) return;
    setForm((prev) => {
      const next = [...prev.imageUrls];
      const [picked] = next.splice(index, 1);
      if (!picked) return prev;
      return { ...prev, imageUrls: [picked, ...next] };
    });
  };

  const revokeLocalPreview = (url: string) => {
    if (url.startsWith('blob:') && pendingVideoFile) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore revoke errors
      }
    }
  };

  const handleVideoFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProductError('');

    if (!file.type.startsWith('video/')) {
      setProductError('Please select a valid MP4, WebM, or MOV video file.');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_VIDEO_FILE_BYTES) {
      setProductError(
        `Video file is ${(file.size / (1024 * 1024)).toFixed(1)} MB. Direct uploads support videos up to 10 MB — for larger files, paste a video URL (MP4, YouTube, or Vimeo).`
      );
      e.target.value = '';
      return;
    }

    revokeLocalPreview(form.uploadedVideoDataUrl);
    const previewUrl = URL.createObjectURL(file);
    setPendingVideoFile(file);
    setForm((prev) => ({
      ...prev,
      uploadedVideoDataUrl: previewUrl,
      videoUrl: '',
    }));
    setVideoFileName(`${file.name} (${(file.size / (1024 * 1024)).toFixed(2)} MB)`);
    setVideoRemoved(false);
    e.target.value = '';
  };

  const handleClearVideo = () => {
    revokeLocalPreview(form.uploadedVideoDataUrl);
    setPendingVideoFile(null);
    setForm((prev) => ({
      ...prev,
      videoUrl: '',
      uploadedVideoDataUrl: '',
    }));
    setVideoFileName('');
    setVideoRemoved(true);
    setVideoUploadProgress(null);
  };

  const resetProductForm = () => {
    revokeLocalPreview(form.uploadedVideoDataUrl);
    setPendingVideoFile(null);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setImageUrlDraft('');
    setVideoFileName('');
    setVideoRemoved(false);
    setVideoUploadProgress(null);
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    setProductError('');

    const parsedPrice = Number(form.price);
    if (form.title.trim().length < 2) {
      setProductError('Please enter a product title.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setProductError('Please enter a valid price in Rs.');
      return;
    }
    if (form.imageUrls.length === 0) {
      setProductError('Please upload at least one product image or add an image URL.');
      return;
    }

    const trimmedVideoUrl = form.videoUrl.trim();
    const hasNewUploadedVideo = Boolean(pendingVideoFile);
    const keepExistingUploadedVideo =
      !trimmedVideoUrl && !hasNewUploadedVideo && form.hasExistingUploadedVideo && !videoRemoved;
    const finalHasUploadedVideo = hasNewUploadedVideo || keepExistingUploadedVideo;

    setSavingProduct(true);
    try {
      const payload = {
        title: form.title,
        category: form.category,
        price: parsedPrice,
        imageUrl: form.imageUrls[0],
        imageUrls: form.imageUrls.slice(0, MAX_PRODUCT_IMAGES),
        videoUrl: hasNewUploadedVideo ? '' : trimmedVideoUrl,
        hasUploadedVideo: finalHasUploadedVideo,
        darazUrl: form.darazUrl,
        description: form.description,
        featuredTag: form.featuredTag,
        inStock: form.inStock,
      };
      let targetId = editingId || '';
      if (editingId) {
        await updateProduct(editingId, payload);
      } else {
        targetId = await createProduct(payload);
      }

      if (pendingVideoFile && targetId) {
        setVideoUploadProgress(2);
        await saveProductVideoFile(targetId, pendingVideoFile, (pct) => {
          setVideoUploadProgress(pct);
        });
      } else if (editingId && form.hasExistingUploadedVideo && !finalHasUploadedVideo) {
        await deleteProductVideo(editingId);
      }

      onNotify(editingId ? 'Product updated.' : 'Product added to store.');
      resetProductForm();
      await onProductsChanged();
    } catch {
      setProductError('Failed to save product or upload video. Make sure you are signed in as the store owner.');
    } finally {
      setSavingProduct(false);
      setVideoUploadProgress(null);
    }
  };

  const handleDeleteProduct = async (item: Product) => {
    try {
      await removeProduct(item.id, item.hasUploadedVideo);
      if (editingId === item.id) {
        resetProductForm();
      }
      await onProductsChanged();
      onNotify(`Deleted "${item.title}".`);
    } catch {
      setProductError('Could not delete product.');
    }
  };

  const handleSeedStarter = async () => {
    setSeeding(true);
    setProductError('');
    try {
      await seedStarterProducts();
      await onProductsChanged();
      onNotify('Starter catalog saved to database.');
    } catch {
      setProductError('Could not seed starter products.');
    } finally {
      setSeeding(false);
    }
  };

  const handleViewProof = async (orderId: string) => {
    if (expandedProofs[orderId] && expandedProofs[orderId] !== 'none') {
      setExpandedProofs((prev) => {
        const next = { ...prev };
        delete next[orderId];
        return next;
      });
      return;
    }
    setExpandedProofs((prev) => ({ ...prev, [orderId]: 'loading' }));
    try {
      const img = await fetchOrderProof(orderId);
      setExpandedProofs((prev) => ({ ...prev, [orderId]: img || 'none' }));
    } catch {
      setExpandedProofs((prev) => ({ ...prev, [orderId]: 'none' }));
    }
  };

  const handleStatusChange = async (orderId: string, status: OrderStatus) => {
    try {
      await updateOrderStatus(orderId, status);
      setOrders((prev) => prev.map((o) => (o.orderId === orderId ? { ...o, status } : o)));
      onNotify(`Order ${orderId} marked as ${status}.`);
    } catch {
      onNotify('Could not update order status.');
    }
  };

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoUploading(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, {
        maxDimension: 360,
        quality: 0.85,
        preserveTransparency: true,
      });
      setBrandLogoUrl(dataUrl);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Logo upload failed.');
    } finally {
      setLogoUploading(false);
    }
  };

  const handleSaveBrand = async (e: FormEvent) => {
    e.preventDefault();
    setSavingBrand(true);
    try {
      const next: StoreBrand = {
        storeName: brandName.trim() || 'Matrix Tech & Merch',
        tagline: brandTagline.trim() || 'Crafted with Love, Printed with Perfection',
        logoUrl: brandLogoUrl,
        whatsappNumber: brandWhatsapp.replace(/\D/g, '') || '923131101635',
      };
      await saveStoreBrand(next);
      onBrandChanged(next);
      onNotify('Store branding and logo updated.');
    } catch {
      onNotify('Could not save store branding.');
    } finally {
      setSavingBrand(false);
    }
  };

  return (
    <main className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 min-h-[70vh]">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-neutral-200 mb-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToShop}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-neutral-300 bg-white hover:border-[#D4AF37] text-sm font-medium cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Storefront
          </button>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0D0D0D]">
              Admin Panel
            </h1>
            <p className="text-xs text-neutral-500">
              Manage catalog, orders, and store branding
            </p>
          </div>
        </div>

        {user && (
          <div className="flex items-center gap-3">
            <span className="text-xs text-neutral-600 hidden sm:inline">{user.email}</span>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md bg-[#0D0D0D] hover:bg-[#E91E63] text-[#FAF9F7] text-xs font-medium transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        )}
      </div>

      {!authReady ? (
        <div className="flex items-center justify-center py-20 text-neutral-500 gap-2 text-sm">
          <Loader2 className="w-4 h-4 animate-spin" />
          Checking admin access...
        </div>
      ) : !authorized ? (
        <div className="max-w-md mx-auto bg-white border border-[#D4AF37]/50 rounded-lg p-8 text-center space-y-4 my-8">
          <div className="h-12 w-12 rounded-full bg-[#0D0D0D] text-[#D4AF37] flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h2 className="font-display text-2xl font-bold text-[#0D0D0D]">Owner Sign-In Required</h2>
          <p className="text-sm text-neutral-600 leading-relaxed">
            Sign in with the store owner Google account (<span className="font-mono text-xs">{ADMIN_OWNER_EMAIL}</span>) to add, edit, or delete products, view customer orders, and upload your store logo.
          </p>
          {authError && (
            <p className="text-xs text-[#E91E63] bg-[#FCE7F3] border border-[#E91E63]/30 rounded-md px-3 py-2">
              {authError}
            </p>
          )}
          <button
            type="button"
            disabled={authBusy}
            onClick={handleSignIn}
            className="w-full h-11 rounded-md bg-[#D4AF37] hover:bg-[#E91E63] text-[#0D0D0D] hover:text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {authBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
            Sign in with Google
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Tabs */}
          <div className="inline-flex items-center gap-1 p-1 bg-neutral-200/80 rounded-lg">
            {([
              { id: 'products', label: 'Products' },
              { id: 'orders', label: 'Orders' },
              { id: 'branding', label: 'Store Logo & Brand' },
            ] as { id: AdminTab; label: string }[]).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === t.id
                    ? 'bg-[#0D0D0D] text-[#D4AF37]'
                    : 'text-neutral-700 hover:text-[#0D0D0D]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* PRODUCTS TAB */}
          {tab === 'products' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Add / Edit Form */}
              <form
                onSubmit={handleSaveProduct}
                className="lg:col-span-5 bg-white border border-neutral-200 rounded-lg p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-bold text-[#0D0D0D]">
                    {editingId ? 'Edit Product' : 'Add New Product'}
                  </h2>
                  {editingId && (
                    <button
                      type="button"
                      onClick={resetProductForm}
                      className="text-xs font-medium text-[#E91E63] hover:underline cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div>
                  <label htmlFor="prod-title" className="block text-xs font-medium text-neutral-700 mb-1">
                    Product Title *
                  </label>
                  <input
                    id="prod-title"
                    type="text"
                    required
                    maxLength={120}
                    value={form.title}
                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g. Custom Printed Ceramic Mug"
                    className="w-full h-10 px-3 rounded-md border border-neutral-300 text-sm focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="prod-category" className="block text-xs font-medium text-neutral-700 mb-1">
                      Category *
                    </label>
                    <select
                      id="prod-category"
                      value={form.category}
                      onChange={(e) => setForm((p) => ({ ...p, category: e.target.value as ProductCategory }))}
                      className="w-full h-10 px-2.5 rounded-md border border-neutral-300 bg-white text-sm focus:border-[#D4AF37] focus:outline-none"
                    >
                      {PRODUCT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="prod-price" className="block text-xs font-medium text-neutral-700 mb-1">
                      Price (Rs.) *
                    </label>
                    <input
                      id="prod-price"
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={form.price}
                      onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
                      placeholder="1200"
                      className="w-full h-10 px-3 rounded-md border border-neutral-300 text-sm font-mono focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-medium text-neutral-700">
                      Product Photos (up to {MAX_PRODUCT_IMAGES}) *
                    </span>
                    <span className="text-[11px] font-mono text-neutral-500 tabular-nums">
                      {form.imageUrls.length} / {MAX_PRODUCT_IMAGES}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    <label
                      className={`flex items-center justify-center gap-2 border border-dashed rounded-md px-3 py-3 text-xs font-medium transition-colors ${
                        form.imageUrls.length >= MAX_PRODUCT_IMAGES
                          ? 'border-neutral-300 bg-neutral-100 text-neutral-400 cursor-not-allowed'
                          : 'border-[#D4AF37] bg-[#FAF9F7] hover:bg-[#F5ECD0]/40 text-[#0D0D0D] cursor-pointer'
                      }`}
                    >
                      {imgUploading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Optimizing photos...
                        </>
                      ) : (
                        <>
                          <ImagePlus className={`w-4 h-4 ${form.imageUrls.length >= MAX_PRODUCT_IMAGES ? 'text-neutral-400' : 'text-[#9E7C14]'}`} />
                          {form.imageUrls.length >= MAX_PRODUCT_IMAGES
                            ? `Maximum ${MAX_PRODUCT_IMAGES} photos reached`
                            : 'Upload Photo File(s)'}
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        disabled={form.imageUrls.length >= MAX_PRODUCT_IMAGES || imgUploading}
                        onChange={handleProductImageUpload}
                        className="hidden"
                      />
                    </label>

                    {form.imageUrls.length < MAX_PRODUCT_IMAGES && (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={imageUrlDraft}
                          onChange={(e) => setImageUrlDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddImageUrl();
                            }
                          }}
                          placeholder="Or paste an image URL"
                          className="flex-1 h-9 px-3 rounded-md border border-neutral-300 text-xs focus:border-[#D4AF37] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleAddImageUrl}
                          disabled={!imageUrlDraft.trim()}
                          className="h-9 px-3 rounded-md bg-[#0D0D0D] hover:bg-[#E91E63] disabled:bg-neutral-200 disabled:text-neutral-400 text-[#FAF9F7] text-xs font-medium transition-colors cursor-pointer shrink-0"
                        >
                          Add URL
                        </button>
                      </div>
                    )}

                    {form.imageUrls.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                        {form.imageUrls.map((src, idx) => (
                          <div
                            key={`${idx}-${src.slice(-16)}`}
                            className={`relative rounded-md overflow-hidden border bg-neutral-100 ${
                              idx === 0 ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]/40' : 'border-neutral-200'
                            }`}
                          >
                            <div className="aspect-[4/3]">
                              <img
                                src={src}
                                alt={`Product photo ${idx + 1}`}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveImage(idx)}
                              aria-label={`Remove photo ${idx + 1}`}
                              className="absolute top-1 right-1 h-6 w-6 rounded-full bg-[#0D0D0D]/80 hover:bg-[#E91E63] text-white flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                            <div className="px-1.5 py-1 bg-white border-t border-neutral-200 text-center">
                              {idx === 0 ? (
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9E7C14]">
                                  Cover
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleSetCoverImage(idx)}
                                  className="text-[10px] font-medium text-neutral-600 hover:text-[#E91E63] transition-colors cursor-pointer"
                                >
                                  Set Cover
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Optional Product Video */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-medium text-neutral-700">
                      Product Video (Optional · 1 short clip)
                    </span>
                    {(form.uploadedVideoDataUrl || form.videoUrl.trim() || (form.hasExistingUploadedVideo && !videoRemoved)) && (
                      <button
                        type="button"
                        onClick={handleClearVideo}
                        className="text-[11px] font-medium text-[#E91E63] hover:underline cursor-pointer"
                      >
                        Remove Video
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    <label className="flex items-center justify-center gap-2 border border-dashed border-[#D4AF37] bg-[#FAF9F7] hover:bg-[#F5ECD0]/40 rounded-md px-3 py-2.5 text-xs font-medium text-[#0D0D0D] cursor-pointer transition-colors">
                      <Video className="w-4 h-4 text-[#9E7C14]" />
                      <span className="truncate">
                        {videoFileName ? `Replace video (${videoFileName})` : 'Upload MP4 / WebM Video (max 10 MB)'}
                      </span>
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime"
                        onChange={handleVideoFileUpload}
                        className="hidden"
                      />
                    </label>

                    {videoUploadProgress !== null && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-neutral-600 font-mono tabular-nums">
                          <span>Uploading video chunks...</span>
                          <span>{videoUploadProgress}%</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-neutral-200 overflow-hidden">
                          <div
                            className="h-full bg-[#D4AF37] transition-all duration-200"
                            style={{ width: `${videoUploadProgress}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <input
                      type="url"
                      maxLength={500}
                      value={form.videoUrl}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val.trim()) {
                          revokeLocalPreview(form.uploadedVideoDataUrl);
                          setPendingVideoFile(null);
                          setVideoFileName('');
                          setVideoRemoved(true);
                        }
                        setForm((p) => ({
                          ...p,
                          videoUrl: val,
                          uploadedVideoDataUrl: val.trim() ? '' : p.uploadedVideoDataUrl,
                        }));
                      }}
                      placeholder="Or paste MP4 / YouTube / Vimeo video URL"
                      className="w-full h-9 px-3 rounded-md border border-neutral-300 text-xs focus:border-[#D4AF37] focus:outline-none"
                    />

                    {(() => {
                      const previewSource = resolveVideoSource(form.uploadedVideoDataUrl || form.videoUrl);
                      if (previewSource?.kind === 'native') {
                        return (
                          <div className="relative rounded-md overflow-hidden border border-neutral-200 bg-[#0D0D0D]">
                            <video
                              src={previewSource.src}
                              controls
                              playsInline
                              muted
                              className="w-full max-h-44 object-contain bg-[#0D0D0D]"
                            />
                          </div>
                        );
                      }
                      if (previewSource?.kind === 'iframe') {
                        return (
                          <div className="aspect-video rounded-md overflow-hidden border border-neutral-200 bg-[#0D0D0D]">
                            <iframe
                              src={previewSource.src}
                              title="Product video preview"
                              allow="encrypted-media; picture-in-picture"
                              allowFullScreen
                              className="w-full h-full border-0"
                            />
                          </div>
                        );
                      }
                      if (form.hasExistingUploadedVideo && !videoRemoved) {
                        return (
                          <p className="text-[11px] text-neutral-500">
                            Existing uploaded video is attached. Upload a new file, paste a URL, or click Remove Video.
                          </p>
                        );
                      }
                      return null;
                    })()}
                  </div>
                </div>

                <div>
                  <label htmlFor="prod-daraz" className="block text-xs font-medium text-neutral-700 mb-1">
                    Daraz Link (Optional)
                  </label>
                  <input
                    id="prod-daraz"
                    type="url"
                    maxLength={500}
                    value={form.darazUrl}
                    onChange={(e) => setForm((p) => ({ ...p, darazUrl: e.target.value }))}
                    placeholder="https://www.daraz.pk/products/..."
                    className="w-full h-10 px-3 rounded-md border border-neutral-300 text-sm focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="prod-tag" className="block text-xs font-medium text-neutral-700 mb-1">
                      Label (Optional)
                    </label>
                    <input
                      id="prod-tag"
                      type="text"
                      maxLength={40}
                      value={form.featuredTag}
                      onChange={(e) => setForm((p) => ({ ...p, featuredTag: e.target.value }))}
                      placeholder="In Stock"
                      className="w-full h-10 px-3 rounded-md border border-neutral-300 text-sm focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div className="flex items-end pb-2">
                    <label className="inline-flex items-center gap-2 text-sm text-neutral-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.inStock}
                        onChange={(e) => setForm((p) => ({ ...p, inStock: e.target.checked }))}
                        className="accent-[#D4AF37] h-4 w-4"
                      />
                      In Stock
                    </label>
                  </div>
                </div>

                <div>
                  <label htmlFor="prod-desc" className="block text-xs font-medium text-neutral-700 mb-1">
                    Description
                  </label>
                  <textarea
                    id="prod-desc"
                    rows={3}
                    maxLength={600}
                    value={form.description}
                    onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                    placeholder="Short product description"
                    className="w-full px-3 py-2 rounded-md border border-neutral-300 text-sm focus:border-[#D4AF37] focus:outline-none resize-none"
                  />
                </div>

                {productError && (
                  <p className="text-xs text-[#E91E63] bg-[#FCE7F3] border border-[#E91E63]/30 rounded-md px-3 py-2">
                    {productError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={savingProduct}
                  className="w-full h-11 rounded-md bg-[#D4AF37] hover:bg-[#E91E63] text-[#0D0D0D] hover:text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {savingProduct ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Plus className="w-4 h-4" />
                  )}
                  {editingId ? 'Save Changes' : 'Add Product'}
                </button>
              </form>

              {/* Product List */}
              <div className="lg:col-span-7 space-y-4">
                {isUsingStarterFallback && (
                  <div className="bg-[#0D0D0D] text-[#FAF9F7] border border-[#D4AF37]/40 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#D4AF37]">Showing starter products</p>
                      <p className="text-xs text-neutral-300 mt-0.5">
                        Save the initial catalog to your database to edit or delete starter items.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={seeding}
                      onClick={handleSeedStarter}
                      className="inline-flex items-center gap-2 h-9 px-4 rounded-md bg-[#D4AF37] hover:bg-[#E91E63] text-[#0D0D0D] hover:text-white font-semibold text-xs transition-colors cursor-pointer shrink-0"
                    >
                      {seeding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Database className="w-3.5 h-3.5" />}
                      Save Starter Catalog
                    </button>
                  </div>
                )}

                <div className="bg-white border border-neutral-200 rounded-lg divide-y divide-neutral-200">
                  {products.map((item) => {
                    const itemImages = getProductImages(item);
                    const itemHasVideo = hasProductVideo(item);
                    return (
                    <div key={item.id} className="p-4 flex items-center gap-4">
                      <img
                        src={itemImages[0] || item.imageUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="h-16 w-20 rounded object-cover bg-neutral-100 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs uppercase tracking-wider text-neutral-500 truncate">
                          {item.category}
                          {itemImages.length > 1 ? ` · ${itemImages.length} photos` : ''}
                          {itemHasVideo ? ' · Video' : ''}
                        </p>
                        <p className="text-sm font-semibold text-[#0D0D0D] truncate">{item.title}</p>
                        <div className="flex items-center gap-3 mt-1 text-xs">
                          <span className="font-mono font-medium text-[#9E7C14] tabular-nums">
                            Rs. {item.price.toLocaleString('en-PK')}
                          </span>
                          {item.darazUrl && (
                            <a
                              href={item.darazUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-neutral-500 hover:text-[#E91E63]"
                            >
                              Daraz <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>

                      {!isUsingStarterFallback && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(item.id);
                              setForm({
                                title: item.title,
                                category: item.category,
                                price: String(item.price),
                                imageUrls: itemImages,
                                videoUrl: item.videoUrl || '',
                                uploadedVideoDataUrl: '',
                                hasExistingUploadedVideo: Boolean(item.hasUploadedVideo),
                                darazUrl: item.darazUrl || '',
                                description: item.description || '',
                                featuredTag: item.featuredTag || '',
                                inStock: item.inStock,
                              });
                              setImageUrlDraft('');
                              setVideoFileName('');
                              setVideoRemoved(false);
                              if (item.hasUploadedVideo && !item.videoUrl) {
                                void fetchProductVideo(item.id).then((dataUrl) => {
                                  if (dataUrl) {
                                    setForm((prev) =>
                                      prev.hasExistingUploadedVideo
                                        ? { ...prev, uploadedVideoDataUrl: dataUrl }
                                        : prev
                                    );
                                  }
                                });
                              }
                            }}
                            aria-label={`Edit ${item.title}`}
                            className="h-9 w-9 rounded-md border border-neutral-300 flex items-center justify-center hover:border-[#D4AF37] hover:text-[#9E7C14] cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteProduct(item)}
                            aria-label={`Delete ${item.title}`}
                            className="h-9 w-9 rounded-md border border-neutral-300 flex items-center justify-center hover:border-[#E91E63] hover:text-[#E91E63] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ORDERS TAB */}
          {tab === 'orders' && (
            <div className="space-y-4">
              {ordersLoading ? (
                <div className="flex items-center justify-center py-12 text-neutral-500 gap-2 text-sm">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Loading orders...
                </div>
              ) : orders.length === 0 ? (
                <div className="bg-white border border-neutral-200 rounded-lg p-10 text-center text-sm text-neutral-600">
                  No customer orders yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {orders.map((ord) => {
                    const proofState = expandedProofs[ord.orderId];
                    return (
                      <div key={ord.orderId} className="bg-white border border-neutral-200 rounded-lg p-5 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-neutral-200">
                          <div>
                            <p className="font-mono text-sm font-semibold text-[#0D0D0D]">{ord.orderId}</p>
                            <p className="text-xs text-neutral-500 mt-0.5">
                              {ord.customerName} · {ord.contact}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <select
                              aria-label={`Status for order ${ord.orderId}`}
                              value={ord.status}
                              onChange={(e) => void handleStatusChange(ord.orderId, e.target.value as OrderStatus)}
                              className="h-9 px-3 rounded-md border border-[#D4AF37] bg-[#0D0D0D] text-[#D4AF37] text-xs font-medium focus:outline-none cursor-pointer"
                            >
                              {ORDER_STATUS_OPTIONS.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-neutral-700">
                          <div className="space-y-1">
                            <p><span className="font-semibold text-[#0D0D0D]">Items:</span> {ord.itemsSummary}</p>
                            <p><span className="font-semibold text-[#0D0D0D]">Address:</span> {ord.streetAddress} ({ord.cityName})</p>
                            {ord.deliveryNotes && (
                              <p><span className="font-semibold text-[#0D0D0D]">Notes:</span> {ord.deliveryNotes}</p>
                            )}
                          </div>
                          <div className="space-y-1 md:text-right">
                            <p><span className="font-semibold text-[#0D0D0D]">Payment:</span> {ord.paymentMethod}</p>
                            {ord.transactionId && (
                              <p className="font-mono"><span className="font-sans font-semibold text-[#0D0D0D]">TID:</span> {ord.transactionId}</p>
                            )}
                            <p className="font-mono text-sm font-medium text-[#9E7C14] tabular-nums">
                              Rs. {ord.total.toLocaleString('en-PK')}
                            </p>
                          </div>
                        </div>

                        {ord.hasProof && (
                          <div className="pt-2">
                            <button
                              type="button"
                              onClick={() => void handleViewProof(ord.orderId)}
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E91E63] hover:underline cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              {proofState && proofState !== 'none' ? 'Hide Payment Screenshot' : 'View Payment Screenshot'}
                            </button>
                            {proofState === 'loading' && (
                              <p className="text-xs text-neutral-500 mt-2">Loading screenshot...</p>
                            )}
                            {proofState === 'none' && (
                              <p className="text-xs text-neutral-500 mt-2">No screenshot found.</p>
                            )}
                            {proofState && proofState !== 'loading' && proofState !== 'none' && (
                              <img
                                src={proofState}
                                alt={`Payment screenshot for ${ord.orderId}`}
                                className="mt-2 max-h-64 rounded border border-neutral-300 object-contain"
                              />
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* BRANDING & LOGO TAB */}
          {tab === 'branding' && (
            <form
              onSubmit={handleSaveBrand}
              className="max-w-xl bg-white border border-neutral-200 rounded-lg p-6 space-y-5"
            >
              <div>
                <h2 className="font-display text-xl font-bold text-[#0D0D0D]">Store Logo &amp; Branding</h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Upload your logo to display it in the obsidian black top header.
                </p>
              </div>

              {/* Live Header Preview */}
              <div className="bg-[#0D0D0D] border border-[#D4AF37]/40 rounded-lg px-5 py-4 flex items-center gap-3">
                <BrandMark logoUrl={brandLogoUrl} storeName={brandName || 'Matrix Tech & Merch'} size="lg" />
                <div className="min-w-0">
                  <p className="font-display text-lg font-bold text-[#D4AF37] truncate">
                    {brandName || 'Matrix Tech & Merch'}
                  </p>
                  <p className="text-[11px] text-neutral-400 truncate">
                    {brandTagline || 'Crafted with Love, Printed with Perfection'}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-medium text-neutral-700">Upload Store Logo</span>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-[#0D0D0D] hover:bg-[#E91E63] text-[#FAF9F7] text-xs font-medium cursor-pointer transition-colors">
                    {logoUploading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ImagePlus className="w-4 h-4 text-[#D4AF37]" />
                    )}
                    Choose Logo File
                    <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                  </label>
                  {brandLogoUrl && (
                    <button
                      type="button"
                      onClick={() => setBrandLogoUrl('')}
                      className="text-xs font-medium text-[#E91E63] hover:underline cursor-pointer"
                    >
                      Revert to default emblem
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="brand-name" className="block text-xs font-medium text-neutral-700 mb-1">
                  Store Name
                </label>
                <input
                  id="brand-name"
                  type="text"
                  maxLength={80}
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  className="w-full h-10 px-3 rounded-md border border-neutral-300 text-sm focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="brand-tagline" className="block text-xs font-medium text-neutral-700 mb-1">
                  Hero Banner Tagline
                </label>
                <input
                  id="brand-tagline"
                  type="text"
                  maxLength={160}
                  value={brandTagline}
                  onChange={(e) => setBrandTagline(e.target.value)}
                  className="w-full h-10 px-3 rounded-md border border-neutral-300 text-sm focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="brand-wa" className="block text-xs font-medium text-neutral-700 mb-1">
                  WhatsApp Number (digits with country code)
                </label>
                <input
                  id="brand-wa"
                  type="text"
                  maxLength={15}
                  value={brandWhatsapp}
                  onChange={(e) => setBrandWhatsapp(e.target.value)}
                  className="w-full h-10 px-3 rounded-md border border-neutral-300 text-sm font-mono focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={savingBrand}
                className="w-full h-11 rounded-md bg-[#D4AF37] hover:bg-[#E91E63] text-[#0D0D0D] hover:text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {savingBrand && <Loader2 className="w-4 h-4 animate-spin" />}
                Save Branding &amp; Logo
              </button>
            </form>
          )}
        </div>
      )}
    </main>
  );
}
