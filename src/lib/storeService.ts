import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  DEFAULT_BRAND,
  STARTER_PRODUCTS,
  VIDEO_CHUNK_CHARS,
  type CityType,
  type OrderRecord,
  type OrderStatus,
  type OrderTracking,
  type PaymentMethod,
  type Product,
  type ProductInput,
  type StoreBrand,
} from '../types';
import { sanitizeSlugId } from './imageUtils';

export async function fetchProducts(): Promise<Product[]> {
  const path = 'products';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Product, 'id'>),
    }));
  } catch (error) {
    // Fallback without orderBy in case index isn't warm or rules deny
    try {
      const snap = await getDocs(query(collection(db, path), limit(60)));
      return snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Product, 'id'>),
      }));
    } catch (innerError) {
      handleFirestoreError(innerError, OperationType.LIST, path);
    }
    throw error;
  }
}

export async function fetchStoreBrand(): Promise<StoreBrand> {
  const path = 'store_settings/brand';
  try {
    const snap = await getDoc(doc(db, 'store_settings', 'brand'));
    if (!snap.exists()) return DEFAULT_BRAND;
    return {
      ...DEFAULT_BRAND,
      ...(snap.data() as Partial<StoreBrand>),
    };
  } catch (error) {
    console.warn('Could not load custom store brand; using defaults.', error);
    return DEFAULT_BRAND;
  }
}

export async function saveStoreBrand(brand: Omit<StoreBrand, 'updatedAt'>): Promise<void> {
  const path = 'store_settings/brand';
  try {
    await setDoc(doc(db, 'store_settings', 'brand'), {
      storeName: brand.storeName.trim().slice(0, 80),
      tagline: brand.tagline.trim().slice(0, 160),
      logoUrl: brand.logoUrl.slice(0, 280000),
      whatsappNumber: brand.whatsappNumber.replace(/\D/g, '').slice(0, 15) || DEFAULT_BRAND.whatsappNumber,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function normalizeImageUrls(input: ProductInput): { imageUrl: string; imageUrls: string[] } {
  const rawList = Array.isArray(input.imageUrls) && input.imageUrls.length > 0
    ? input.imageUrls
    : [input.imageUrl];
  const cleaned = Array.from(
    new Set(
      rawList
        .map((u) => (typeof u === 'string' ? u.trim().slice(0, 280000) : ''))
        .filter(Boolean)
    )
  ).slice(0, 4);
  return {
    imageUrl: cleaned[0] || '',
    imageUrls: cleaned,
  };
}

const productVideoCache = new Map<string, string | null>();
const productVideoBlobUrls = new Map<string, string>();

interface VideoManifestDoc {
  productId: string;
  videoDataUrl?: string;
  mimeType?: string;
  chunkCount?: number;
  totalBytes?: number;
  version?: number;
}

function revokeCachedBlob(productId: string) {
  const prevBlob = productVideoBlobUrls.get(productId);
  if (prevBlob) {
    try {
      URL.revokeObjectURL(prevBlob);
    } catch {
      // Ignore revoke errors
    }
    productVideoBlobUrls.delete(productId);
  }
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType || 'video/mp4' });
}

function bytesToBase64(bytes: Uint8Array): string {
  // Process in 32KB slices to avoid call-stack limits on large videos
  const sliceSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += sliceSize) {
    const slice = bytes.subarray(i, i + sliceSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export async function fetchProductVideo(productId: string): Promise<string | null> {
  if (productVideoCache.has(productId)) {
    return productVideoCache.get(productId) ?? null;
  }
  try {
    const manifestSnap = await getDoc(doc(db, 'product_videos', productId));
    if (!manifestSnap.exists()) {
      productVideoCache.set(productId, null);
      return null;
    }

    const manifest = manifestSnap.data() as VideoManifestDoc;

    // Legacy single-document compatibility
    if (manifest.videoDataUrl && !manifest.chunkCount) {
      productVideoCache.set(productId, manifest.videoDataUrl);
      return manifest.videoDataUrl;
    }

    const chunkCount = manifest.chunkCount ?? 0;
    if (chunkCount <= 0) {
      productVideoCache.set(productId, null);
      return null;
    }

    // Fetch chunks in parallel batches of 6 for fast streaming reconstruction
    const parts: string[] = new Array<string>(chunkCount);
    const batchSize = 6;
    for (let start = 0; start < chunkCount; start += batchSize) {
      const end = Math.min(chunkCount, start + batchSize);
      const indexes: number[] = [];
      for (let i = start; i < end; i++) indexes.push(i);

      await Promise.all(
        indexes.map(async (idx) => {
          const chunkSnap = await getDoc(doc(db, 'product_videos', productId, 'chunks', String(idx)));
          if (!chunkSnap.exists()) {
            throw new Error(`Missing video chunk ${idx}`);
          }
          parts[idx] = (chunkSnap.data() as { data: string }).data;
        })
      );
    }

    const blob = base64ToBlob(parts.join(''), manifest.mimeType || 'video/mp4');
    revokeCachedBlob(productId);
    const objectUrl = URL.createObjectURL(blob);
    productVideoBlobUrls.set(productId, objectUrl);
    productVideoCache.set(productId, objectUrl);
    return objectUrl;
  } catch (error) {
    console.warn('Could not load product video.', error);
    return null;
  }
}

export async function saveProductVideoFile(
  productId: string,
  file: File,
  onProgress?: (percent: number) => void
): Promise<void> {
  const path = `product_videos/${productId}`;
  try {
    // Check if an older chunked video exists so we can clean up extra trailing chunks
    let previousChunkCount = 0;
    let nextVersion = 1;
    try {
      const prevSnap = await getDoc(doc(db, 'product_videos', productId));
      if (prevSnap.exists()) {
        const prev = prevSnap.data() as VideoManifestDoc;
        previousChunkCount = prev.chunkCount ?? 0;
        nextVersion = (prev.version ?? 0) + 1;
      }
    } catch {
      // Ignore if no prior manifest
    }

    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    const base64 = bytesToBase64(bytes);

    const chunks: string[] = [];
    for (let i = 0; i < base64.length; i += VIDEO_CHUNK_CHARS) {
      chunks.push(base64.slice(i, i + VIDEO_CHUNK_CHARS));
    }

    if (chunks.length > 30) {
      throw new Error('Video exceeds the maximum 30-chunk limit (10 MB). Please trim or compress the clip.');
    }

    // Upload chunks first (batches of 3) so shoppers never see an incomplete manifest
    const batchSize = 3;
    let completed = 0;
    for (let start = 0; start < chunks.length; start += batchSize) {
      const end = Math.min(chunks.length, start + batchSize);
      const indexes: number[] = [];
      for (let i = start; i < end; i++) indexes.push(i);

      await Promise.all(
        indexes.map(async (idx) => {
          await setDoc(doc(db, 'product_videos', productId, 'chunks', String(idx)), {
            index: idx,
            data: chunks[idx],
            updatedAt: serverTimestamp(),
          });
          completed += 1;
          onProgress?.(Math.min(95, Math.round((completed / chunks.length) * 95)));
        })
      );
    }

    // Write manifest last to commit atomically from the shopper's perspective
    await setDoc(doc(db, 'product_videos', productId), {
      productId,
      mimeType: (file.type || 'video/mp4').slice(0, 60),
      chunkCount: chunks.length,
      totalBytes: bytes.length,
      version: nextVersion,
      updatedAt: serverTimestamp(),
    });

    // Clean up any leftover chunks if the new video has fewer chunks than the previous one
    if (previousChunkCount > chunks.length) {
      for (let idx = chunks.length; idx < previousChunkCount; idx++) {
        try {
          await deleteDoc(doc(db, 'product_videos', productId, 'chunks', String(idx)));
        } catch {
          // Ignore cleanup errors
        }
      }
    }

    // Update local cache with a fresh Blob URL for immediate playback
    revokeCachedBlob(productId);
    const localBlobUrl = URL.createObjectURL(new Blob([bytes], { type: file.type || 'video/mp4' }));
    productVideoBlobUrls.set(productId, localBlobUrl);
    productVideoCache.set(productId, localBlobUrl);
    onProgress?.(100);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProductVideo(productId: string): Promise<void> {
  const path = `product_videos/${productId}`;
  try {
    const prevSnap = await getDoc(doc(db, 'product_videos', productId));
    const chunkCount = prevSnap.exists() ? ((prevSnap.data() as VideoManifestDoc).chunkCount ?? 0) : 0;

    if (chunkCount > 0) {
      const batchSize = 5;
      for (let start = 0; start < chunkCount; start += batchSize) {
        const end = Math.min(chunkCount, start + batchSize);
        const ops: Promise<void>[] = [];
        for (let idx = start; idx < end; idx++) {
          ops.push(deleteDoc(doc(db, 'product_videos', productId, 'chunks', String(idx))).catch(() => {}));
        }
        await Promise.all(ops);
      }
    }

    await deleteDoc(doc(db, 'product_videos', productId));
    revokeCachedBlob(productId);
    productVideoCache.set(productId, null);
  } catch (error) {
    console.warn('Video cleanup skipped:', path, error);
  }
}

export async function createProduct(input: ProductInput, customId?: string): Promise<string> {
  const id = customId || sanitizeSlugId(input.title);
  const path = `products/${id}`;
  const { imageUrl, imageUrls } = normalizeImageUrls(input);
  try {
    await setDoc(doc(db, 'products', id), {
      title: input.title.trim().slice(0, 120),
      category: input.category,
      price: Math.max(0, Math.min(10000000, Number(input.price) || 0)),
      imageUrl,
      imageUrls,
      videoUrl: (input.videoUrl || '').trim().slice(0, 500),
      hasUploadedVideo: Boolean(input.hasUploadedVideo),
      darazUrl: input.darazUrl.trim().slice(0, 500),
      description: input.description.trim().slice(0, 600),
      featuredTag: input.featuredTag.trim().slice(0, 40),
      inStock: Boolean(input.inStock),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProduct(id: string, input: ProductInput): Promise<void> {
  const path = `products/${id}`;
  const { imageUrl, imageUrls } = normalizeImageUrls(input);
  try {
    await updateDoc(doc(db, 'products', id), {
      title: input.title.trim().slice(0, 120),
      category: input.category,
      price: Math.max(0, Math.min(10000000, Number(input.price) || 0)),
      imageUrl,
      imageUrls,
      videoUrl: (input.videoUrl || '').trim().slice(0, 500),
      hasUploadedVideo: Boolean(input.hasUploadedVideo),
      darazUrl: input.darazUrl.trim().slice(0, 500),
      description: input.description.trim().slice(0, 600),
      featuredTag: input.featuredTag.trim().slice(0, 40),
      inStock: Boolean(input.inStock),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeProduct(id: string, hasUploadedVideo?: boolean): Promise<void> {
  const path = `products/${id}`;
  try {
    await deleteDoc(doc(db, 'products', id));
    if (hasUploadedVideo) {
      await deleteProductVideo(id);
    }
    productVideoCache.delete(id);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedStarterProducts(): Promise<void> {
  const path = 'products';
  try {
    const batch = writeBatch(db);
    for (const item of STARTER_PRODUCTS) {
      const { imageUrl, imageUrls } = normalizeImageUrls(item);
      batch.set(doc(db, 'products', item.id), {
        title: item.title,
        category: item.category,
        price: item.price,
        imageUrl,
        imageUrls,
        videoUrl: '',
        hasUploadedVideo: false,
        darazUrl: item.darazUrl,
        description: item.description,
        featuredTag: item.featuredTag,
        inStock: item.inStock,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface CreateOrderPayload {
  orderId: string;
  customerName: string;
  contact: string;
  streetAddress: string;
  cityType: CityType;
  cityName: string;
  deliveryNotes: string;
  paymentMethod: PaymentMethod;
  transactionId: string;
  paymentProofDataUrl: string;
  itemsSummary: string;
  itemCount: number;
  subtotal: number;
  deliveryFee: number;
}

export async function submitOrder(payload: CreateOrderPayload): Promise<void> {
  const { orderId } = payload;
  const deliveryFee = payload.cityType === 'Karachi' ? 0 : Math.max(0, Math.round(payload.deliveryFee));
  const subtotal = Math.max(1, Math.round(payload.subtotal));
  const total = subtotal + deliveryFee;
  const hasProof = Boolean(payload.paymentProofDataUrl && payload.paymentProofDataUrl.length >= 10);

  try {
    const batch = writeBatch(db);

    batch.set(doc(db, 'orders', orderId), {
      orderId,
      customerName: payload.customerName.trim().slice(0, 120),
      contact: payload.contact.trim().slice(0, 160),
      streetAddress: payload.streetAddress.trim().slice(0, 400),
      cityType: payload.cityType,
      cityName: (payload.cityType === 'Karachi' ? 'Karachi' : payload.cityName.trim() || 'Other City').slice(0, 80),
      deliveryNotes: payload.deliveryNotes.trim().slice(0, 500),
      paymentMethod: payload.paymentMethod,
      transactionId: payload.transactionId.trim().slice(0, 120),
      hasProof,
      itemsSummary: payload.itemsSummary.trim().slice(0, 1000),
      itemCount: Math.max(1, Math.min(500, Math.round(payload.itemCount))),
      subtotal,
      deliveryFee,
      total,
      status: 'Pending Verification',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'order_tracking', orderId), {
      orderId,
      status: 'Pending Verification',
      cityType: payload.cityType,
      paymentMethod: payload.paymentMethod,
      itemsSummary: payload.itemsSummary.trim().slice(0, 1000),
      itemCount: Math.max(1, Math.min(500, Math.round(payload.itemCount))),
      subtotal,
      deliveryFee,
      total,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (hasProof) {
      batch.set(doc(db, 'order_proofs', orderId), {
        orderId,
        imageDataUrl: payload.paymentProofDataUrl.slice(0, 280000),
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
  }
}

export async function lookupOrderTracking(orderId: string): Promise<OrderTracking | null> {
  const normalized = orderId.trim().toUpperCase();
  if (!/^MTM-[A-Z0-9]{6,12}$/.test(normalized)) {
    return null;
  }
  const path = `order_tracking/${normalized}`;
  try {
    const snap = await getDoc(doc(db, 'order_tracking', normalized));
    if (!snap.exists()) return null;
    return snap.data() as OrderTracking;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAllOrders(): Promise<OrderRecord[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as OrderRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchOrderProof(orderId: string): Promise<string | null> {
  const path = `order_proofs/${orderId}`;
  try {
    const snap = await getDoc(doc(db, 'order_proofs', orderId));
    if (!snap.exists()) return null;
    return (snap.data() as { imageDataUrl?: string }).imageDataUrl || null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'order_tracking', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
