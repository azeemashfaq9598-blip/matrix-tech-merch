const MAX_DATA_URL_LENGTH = 240_000;

/**
 * Compresses an uploaded image file to a JPEG/PNG Data URL strictly bounded
 * below Firestore's security rule size cap (280,000 chars).
 */
export function compressImageToDataUrl(
  file: File,
  options?: {
    maxDimension?: number;
    quality?: number;
    preserveTransparency?: boolean;
    maxDataUrlLength?: number;
  }
): Promise<string> {
  const maxDimension = options?.maxDimension ?? 720;
  const initialQuality = options?.quality ?? 0.78;
  const preserveTransparency = options?.preserveTransparency ?? false;
  const maxLength = options?.maxDataUrlLength ?? MAX_DATA_URL_LENGTH;

  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (PNG, JPG, or WebP).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read the selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unable to decode the selected image.'));
      img.onload = () => {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;

        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas compression is unavailable in this browser.'));
          return;
        }

        const mime = preserveTransparency && file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        if (mime === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        let result = mime === 'image/png' ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', initialQuality);

        // If PNG or high-detail JPEG exceeds limit, step down JPEG quality & size safely
        let quality = initialQuality;
        let currentWidth = canvas.width;
        let currentHeight = canvas.height;
        while (result.length > maxLength && quality > 0.35) {
          quality -= 0.12;
          result = canvas.toDataURL('image/jpeg', quality);
        }
        while (result.length > maxLength && currentWidth > 220 && currentHeight > 220) {
          currentWidth = Math.round(currentWidth * 0.78);
          currentHeight = Math.round(currentHeight * 0.78);
          canvas.width = currentWidth;
          canvas.height = currentHeight;
          const retryCtx = canvas.getContext('2d');
          if (!retryCtx) break;
          retryCtx.fillStyle = '#ffffff';
          retryCtx.fillRect(0, 0, currentWidth, currentHeight);
          retryCtx.drawImage(img, 0, 0, currentWidth, currentHeight);
          result = canvas.toDataURL('image/jpeg', 0.65);
        }

        if (result.length > maxLength) {
          reject(new Error('Image is still too large after compression. Please pick a smaller image.'));
          return;
        }
        resolve(result);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function sanitizeSlugId(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = Math.random().toString(36).slice(2, 7);
  return cleaned ? `${cleaned}-${suffix}` : `item-${suffix}`;
}
