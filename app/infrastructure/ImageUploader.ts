import { uploadBase64ToBackend, uriToDataUrl } from '../application/services/mediaService';

/**
 * Convierte una URI (file|content|http) a data:<mime>;base64,... y opcionalmente la sube
 * al endpoint JSON que acepte { filename, content } y devuelva { url }
 */
export async function convertAndOptionallyUpload(uri: string, options?: { uploadEndpoint?: string; filename?: string }) {
  const dataUrl = await uriToDataUrl(uri);
  // En esta configuración preferimos enviar la Base64 al backend cuando se indica uploadEndpoint
  if (options && options.uploadEndpoint) {
    const filename = options.filename ?? `upload_${Date.now()}.jpg`;
    const res = await uploadBase64ToBackend(dataUrl, filename, options.uploadEndpoint);
    // si el backend devuelve url, retornarla; sino retornar dataUrl
    return (res && (res.url || res.secure_url)) ? (res.url || res.secure_url) : dataUrl;
  }

  // Si no se indicó endpoint, devolvemos la data URL (manteniendo la Base64 en el cliente)
  return dataUrl;
}
