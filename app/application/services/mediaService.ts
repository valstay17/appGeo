import * as FileSystem from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from '../../infrastructure/firebaseConfig';

type ManipulateOptions = {
  maxWidth?: number;
  maxHeight?: number;
  compress?: number; // 0..1
  format?: ImageManipulator.SaveFormat;
};

export const uriToDataUrl = async (
  uri: string,
  options: ManipulateOptions = { maxWidth: 1024, compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
): Promise<string> => {
  if (!uri) throw new Error('uri empty');

  // si ya es un data URL, devolver tal cual
  if (uri.startsWith('data:')) return uri;

  let readUri = uri;
  const extMatch = uri.match(/\.([a-z0-9]+)(?:[?#]|$)/i);
  const ext = extMatch ? extMatch[1].toLowerCase() : undefined;

  try {
  // descargar primero las URLs remotas
    if (uri.startsWith('http://') || uri.startsWith('https://')) {
      const dest = `${FileSystem.cacheDirectory}tmp_dl_${Date.now()}.${ext ?? 'jpg'}`;
      try {
        const dl = await FileSystem.downloadAsync(uri, dest);
        readUri = dl.uri;
      } catch (err) {
        console.warn('mediaService: download failed, will try original uri', err);
        readUri = uri;
      }
    }

  // copiar content:// al caché en Android
    if (readUri.startsWith('content://')) {
      try {
        const tmp = `${FileSystem.cacheDirectory}tmp_content_${Date.now()}.${ext ?? 'jpg'}`;
        await FileSystem.copyAsync({ from: readUri, to: tmp });
        readUri = tmp;
      } catch (err) {
        console.warn('mediaService: copy content:// failed', err);
      }
    }

  // asegurar el prefijo file:// cuando corresponda
    if (!readUri.startsWith('file://') && !readUri.startsWith('data:') && !readUri.startsWith('http')) {
      if (readUri.startsWith('/')) readUri = `file://${readUri}`;
    }

  // Intentar usar ImageManipulator para redimensionar/comprimir y retornar base64 (más eficiente)
    try {
      const manipResult = await ImageManipulator.manipulateAsync(
        readUri,
        [
          // Redimensionar solo si las opciones lo especifican
          ...(options.maxWidth || options.maxHeight ? [{ resize: { width: options.maxWidth, height: options.maxHeight } as any }] : []),
        ],
        { compress: options.compress ?? 0.8, format: options.format ?? ImageManipulator.SaveFormat.JPEG, base64: true }
      );

      if (manipResult && manipResult.base64) {
        let mime = 'image/jpeg';
        if (options.format === ImageManipulator.SaveFormat.PNG || ext === 'png') mime = 'image/png';
        else if (options.format === ImageManipulator.SaveFormat.JPEG) mime = 'image/jpeg';
        return `data:${mime};base64,${manipResult.base64}`;
      }
    } catch (manipErr) {
      console.warn('mediaService: ImageManipulator failed, falling back to readAsStringAsync', manipErr);
    }

  // alternativa: leer el archivo directamente como base64
    const b64 = await FileSystem.readAsStringAsync(readUri, { encoding: FileSystem.EncodingType.Base64 });
    let mime = 'image/jpeg';
    if (ext === 'png') mime = 'image/png';
    else if (ext === 'webp') mime = 'image/webp';
    else if (ext === 'gif') mime = 'image/gif';
    return `data:${mime};base64,${b64}`;
  } catch (err) {
    console.error('mediaService: uriToDataUrl error', err);
    throw err;
  }
};

export const uploadBase64ToBackend = async (dataUrl: string, filename: string, endpoint: string): Promise<any> => {
  if (!endpoint) throw new Error('endpoint required');
  const body = { filename, content: dataUrl };
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`uploadBase64ToBackend failed: ${res.status} ${txt}`);
  }
  return res.json();
};

export const uploadDataUrlToFirebase = async (dataUrl: string, filename?: string): Promise<string> => {
  if (!dataUrl || !dataUrl.startsWith('data:')) throw new Error('dataUrl must be a data: URL');
  // convertir dataUrl a blob mediante fetch
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const name = filename ?? `upload_${Date.now()}.jpg`;
  const fileRef = ref(storage, `images/${name}`);
  // uploadBytes acepta un Blob en entornos RN cuando se usa fetch(...).blob()
  await uploadBytes(fileRef, blob, { contentType: blob.type || 'application/octet-stream' });
  const url = await getDownloadURL(fileRef);
  return url;
};
