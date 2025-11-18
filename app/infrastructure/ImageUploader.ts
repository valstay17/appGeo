import { uploadBase64ToBackend, uriToDataUrl } from '../application/services/mediaService';

/**
 * Convierte una URI (file|content|http) a data:<mime>;base64,... y opcionalmente la sube
 * al endpoint JSON que acepte { filename, content, markerId, markerTitle, photoIndex, streetNumber } y devuelva { url, filename }
 */
export async function convertAndOptionallyUpload(
  uri: string, 
  options?: { 
    uploadEndpoint?: string; 
    filename?: string;
    markerId?: number;
    markerTitle?: string;
    photoIndex?: number;
    streetNumber?: string;
  }
) {
  const dataUrl = await uriToDataUrl(uri);
  // En esta configuración preferimos enviar la Base64 al backend cuando se indica uploadEndpoint
  if (options && options.uploadEndpoint) {
    const filename = options.filename ?? `upload_${Date.now()}.jpg`;
    const res = await uploadBase64ToBackend(
      dataUrl, 
      filename, 
      options.uploadEndpoint,
      options.markerId,
      options.markerTitle,
      options.photoIndex,
      options.streetNumber
    );
    // si el backend devuelve url, retornarla; sino retornar dataUrl
    return (res && (res.url || res.secure_url)) ? (res.url || res.secure_url) : dataUrl;
  }

  // Si no se indicó endpoint, devolvemos la data URL (manteniendo la Base64 en el cliente)
  return dataUrl;
}
