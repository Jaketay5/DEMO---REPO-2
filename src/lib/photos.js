import { get, set, del } from 'idb-keyval';

// Resize to max 1280px JPEG so photos stay small on-device.
export async function compressImage(file, max = 1280) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.85));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const savePhoto = (id, blob) => set('photo:' + id, blob);
export const deletePhoto = (id) => del('photo:' + id);

const cache = new Map();
export async function photoURL(id) {
  if (cache.has(id)) return cache.get(id);
  const blob = await get('photo:' + id);
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  cache.set(id, url);
  return url;
}
