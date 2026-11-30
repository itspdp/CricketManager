export async function compressImageToWebP(file, options = {}) {
  const { maxWidth = 400, maxHeight = 400, squareCrop = true, quality = 0.72 } = options;
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Invalid image'));
    el.src = dataUrl;
  });
  let sx = 0, sy = 0, sw = img.width, sh = img.height, dw = maxWidth, dh = maxHeight;
  if (squareCrop) {
    const side = Math.min(img.width, img.height);
    sx = Math.floor((img.width - side) / 2); sy = Math.floor((img.height - side) / 2);
    sw = side; sh = side; dw = Math.min(maxWidth, side); dh = dw;
  } else {
    const scale = Math.min(1, maxWidth / img.width);
    dw = Math.round(img.width * scale); dh = Math.round(img.height * scale);
  }
  const canvas = document.createElement('canvas'); canvas.width = dw; canvas.height = dh;
  canvas.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
  const webpDataUrl = canvas.toDataURL('image/webp', quality);
  return { dataUrl: webpDataUrl, width: dw, height: dh, approxKB: Number(((webpDataUrl.length * 3) / 4 / 1024).toFixed(1)) };
}
