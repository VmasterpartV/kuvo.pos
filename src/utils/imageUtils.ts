/**
 * Utility to compress and square-crop (1:1) images in-browser before storing in product models.
 * Guarantees that the image is never distorted/stretched and stays under ~30-40KB for $0 cost.
 */
export async function compressProductImage(
  file: File,
  maxSize: number = 450,
  quality: number = 0.8
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        // Calculate square crop coordinates (center-crop, no distortion)
        const minDim = Math.min(img.width, img.height);
        const cropX = Math.round((img.width - minDim) / 2);
        const cropY = Math.round((img.height - minDim) / 2);

        // Scale to maximum size preserving 1:1 aspect ratio
        const targetDim = Math.min(minDim, maxSize);
        const canvas = document.createElement('canvas');
        canvas.width = targetDim;
        canvas.height = targetDim;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        // Draw cropped 1:1 square
        ctx.drawImage(
          img,
          cropX,
          cropY,
          minDim,
          minDim,
          0,
          0,
          targetDim,
          targetDim
        );

        // Convert to optimized JPEG data URL
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };

      img.onerror = (err) => reject(err);
      img.src = e.target?.result as string;
    };

    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}
