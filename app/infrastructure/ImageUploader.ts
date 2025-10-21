import { uploadBase64ToBackend, uriToDataUrl } from '../application/services/mediaService';

export async function uploadImageToCloudinary(uri: string): Promise<string> {
  const data = new FormData();

  // Cloudinary accepts base64/data URLs as the 'file' form field (string)
  if (typeof uri === 'string' && uri.startsWith('data:')) {
    data.append('file', uri);
  } else {
    // RN file upload object
    data.append('file', {
      uri,
      type: 'image/jpeg',
      name: 'photo.jpg',
    } as any);
  }

  data.append('upload_preset', 'ml_default');
  const res = await fetch('https://api.cloudinary.com/v1_1/dot8nmj6m/image/upload', {
    method: 'POST',
    body: data,
  });
  const result = await res.json();
  return result.secure_url;
}

/**
 * Convierte una URI (file|content|http) a data:<mime>;base64,... y opcionalmente la sube
 * al endpoint JSON que acepte { filename, content } y devuelva { url }
 */
export async function convertAndOptionallyUpload(uri: string, options?: { uploadEndpoint?: string; filename?: string }) {
  const dataUrl = await uriToDataUrl(uri);
  if (options && options.uploadEndpoint) {
    const filename = options.filename ?? `upload_${Date.now()}.jpg`;
    const res = await uploadBase64ToBackend(dataUrl, filename, options.uploadEndpoint);
    // si el backend devuelve url, retornarla; sino retornar dataUrl
    return (res && (res.url || res.secure_url)) ? (res.url || res.secure_url) : dataUrl;
  }
  return dataUrl;
}
