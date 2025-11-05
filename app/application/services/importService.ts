import * as FileSystem from 'expo-file-system';
import type { Marker } from '../../domain/entities/Marker';

// JSZip se usa para descomprimir KMZ (zip que contiene KML + assets)
let JSZip: any = null;
try {
  // require dinámico para evitar problemas de bundling en algunas versiones de Expo
  JSZip = require('jszip');
} catch (e) {
  // si no está disponible en runtime, KMZ no estará soportado en ese entorno
  JSZip = null;
}

type ParseResult = {
  markers: Marker[];
  errors: string[];
};

/**
 * Dividir una línea CSV respetando comillas dobles y comillas escapadas "".
 */
function splitCsvLine(line: string): string[] {
  const res: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      // handle escaped quotes ""
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === ',' && !inQuotes) {
      res.push(cur);
      cur = '';
      continue;
    }
    cur += ch;
  }
  res.push(cur);
  return res.map(s => s.trim());
}

/**
 * Parsear contenido CSV a Marker[] con validación básica.
 * Encabezados esperados (case-insensitive): id, latitude, longitude, title, photos, streetNumber, poste, lum, marca, accion, observaciones, fecha
 */
export function parseCsvMarkers(csv: string): ParseResult {
  const normalized = csv.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n').filter(l => l.trim().length > 0);
  const errors: string[] = [];
  if (lines.length === 0) return { markers: [], errors: ['CSV vacío'] };

  const headerCols = splitCsvLine(lines[0]).map(h => h.toLowerCase());
  const markers: Marker[] = [];

  for (let i = 1; i < lines.length; i++) {
    const raw = lines[i];
    if (!raw.trim()) continue;
    const cols = splitCsvLine(raw);
    const row: Record<string, string> = {};
    for (let j = 0; j < headerCols.length; j++) {
      row[headerCols[j]] = cols[j] ?? '';
    }

    const latStr = (row.latitude ?? row.lat ?? '').toString();
    const lonStr = (row.longitude ?? row.lon ?? row.lng ?? row.long ?? '').toString();
    const lat = parseFloat(latStr);
    const lon = parseFloat(lonStr);
    if (Number.isNaN(lat) || Number.isNaN(lon)) {
      errors.push(`Fila ${i + 1}: lat/lon inválidos (${latStr}, ${lonStr})`);
      continue;
    }

    // photos: try JSON.parse, otherwise split by ; or |
    let photos: string[] = [];
    const photosRaw = (row.photos ?? '').trim();
    if (photosRaw) {
      try {
        const p = JSON.parse(photosRaw);
        if (Array.isArray(p)) photos = p.map(String);
        else if (typeof p === 'string') photos = [p];
      } catch {
        photos = photosRaw.split(/;|\|/).map(s => s.trim()).filter(Boolean);
      }
    }

    const fechaRaw = (row.fecha ?? '').trim();
    const fecha = fechaRaw ? fechaRaw : undefined;

    const marker: Marker = {
      id: row.id ? Number(row.id) : undefined,
      latitude: lat,
      longitude: lon,
      title: row.title ?? '',
      photos,
      streetNumber: (row.streetnumber ?? row.streetNumber ?? row.calle ?? '') as any,
      poste: (row.poste ?? '') as any,
      lum: (row.lum ?? '') as any,
      marca: (row.marca ?? '') as any,
      accion: (row.accion ?? '') as any,
      observaciones: (row.observaciones ?? row.observation ?? '') as any,
      fecha: fecha as any,
    } as unknown as Marker;

    markers.push(marker);
  }

  return { markers, errors };
}

/**
 * Parse minimal KML and extract Placemarks with Point coordinates.
 * Supports extracting <name>, <description> and first <coordinates> inside <Point>.
 * If imagesMap is provided, relative image references found in <description>
 * will be replaced by corresponding data URLs and added to the photos array.
 */
export function parseKmlMarkers(kml: string, imagesMap?: Record<string, string>): ParseResult {
  const errors: string[] = [];
  const markers: Marker[] = [];
  if (!kml || !kml.trim()) return { markers: [], errors: ['KML vacío'] };

  // Normalize
  const content = kml.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  // Find Placemark blocks
  const placemarkRe = /<Placemark[\s\S]*?>[\s\S]*?<\/Placemark>/gi;
  const matches = content.match(placemarkRe) || [];

  for (const pm of matches) {
    try {
      const nameMatch = pm.match(/<name>([\s\S]*?)<\/name>/i);
      const name = nameMatch ? nameMatch[1].trim().replace(/<!\[CDATA\[|\]\]>/g, '') : '';

      // description may contain HTML; keep it but try to extract imgs
      const descMatch = pm.match(/<description>([\s\S]*?)<\/description>/i);
      let description = descMatch ? descMatch[1].trim() : '';
      if (description.startsWith('<![CDATA[') && description.endsWith(']]>')) {
        description = description.slice(9, -3);
      }

      // Extract image sources from description
      const photos: string[] = [];
      const imgRe = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;
      let imgMatch;
      while ((imgMatch = imgRe.exec(description)) !== null) {
        const src = imgMatch[1];
        if (/^https?:\/\//i.test(src)) {
          photos.push(src);
        } else if (imagesMap && imagesMap[src]) {
          photos.push(imagesMap[src]);
        } else {
          // keep relative path as-is
          photos.push(src);
        }
      }

      // coordinates: look for Point->coordinates first
      let coordMatch = pm.match(/<Point[\s\S]*?>[\s\S]*?<coordinates>([\s\S]*?)<\/coordinates>[\s\S]*?<\/Point>/i);
      if (!coordMatch) {
        // alternativa: coordenadas directas dentro de Placemark (LineString, etc.); tomar el primer par
        coordMatch = pm.match(/<coordinates>([\s\S]*?)<\/coordinates>/i);
      }

      if (!coordMatch) {
        // no coordinates: skip
        errors.push('Placemark sin coordenadas encontrado, se omitirá');
        continue;
      }

      const coordText = coordMatch[1].trim();
      // first coordinate pair. coordinates can be like: lon,lat[,alt] or multiple coords separated by whitespace
      const firstCoord = coordText.split(/\s+/)[0].trim();
      const parts = firstCoord.split(',').map(p => p.trim()).filter(Boolean);
      if (parts.length < 2) {
        errors.push('Coordenadas inválidas en Placemark');
        continue;
      }
      const lon = parseFloat(parts[0]);
      const lat = parseFloat(parts[1]);
      if (Number.isNaN(lat) || Number.isNaN(lon)) {
        errors.push('Coordenadas no numéricas en Placemark');
        continue;
      }

      const marker: Marker = {
        id: Date.now() * -1, // temporal id negative
        latitude: lat,
        longitude: lon,
        title: name || '',
        photos,
        streetNumber: '' as any,
        poste: '' as any,
        lum: '' as any,
        marca: '' as any,
        accion: '' as any,
        observaciones: description as any,
        fecha: new Date().toISOString(),
      } as unknown as Marker;

      markers.push(marker);
    } catch (err) {
      errors.push('Error parseando Placemark: ' + String(err));
    }
  }

  return { markers, errors };
}

/**
 * Detect extension from uri or provided object shapes
 */
function detectExtension(input: any): string | undefined {
  if (!input) return undefined;
  if (typeof input === 'string') {
    const m = input.match(/\.([a-z0-9]+)(?:[?#]|$)/i);
    return m ? m[1].toLowerCase() : undefined;
  }
  // asset shapes
  if (input.name) {
    const m = String(input.name).match(/\.([a-z0-9]+)(?:[?#]|$)/i);
    if (m) return m[1].toLowerCase();
  }
  if (input.fileName) {
    const m = String(input.fileName).match(/\.([a-z0-9]+)(?:[?#]|$)/i);
    if (m) return m[1].toLowerCase();
  }
  if (input.assets && Array.isArray(input.assets) && input.assets.length > 0) {
    return detectExtension(input.assets[0]);
  }
  return undefined;
}

export async function importMarkersFromCsvUri(
  uriOrResult: any,
  options?: { readFile?: (uri: string) => Promise<string> }
): Promise<ParseResult> {
  // Extractor mejorado: soporta Expo DocumentPicker vX ({ assets: [...] }), formas antiguas y enlaces web
  const extractUri = (input: any): string | undefined => {
    if (!input) return undefined;
    if (typeof input === 'string') return input;
    // Expo DocumentPicker newer versions return { assets: [{ uri, name, ... }], canceled }
    if (input.assets && Array.isArray(input.assets) && input.assets.length > 0) {
      const asset = input.assets[0];
      if (asset && typeof asset.uri === 'string') return asset.uri;
    }
    if (typeof input.uri === 'string') return input.uri;
    if (typeof input.fileUri === 'string') return input.fileUri;
    if (typeof input.localUri === 'string') return input.localUri;
    if (typeof input.path === 'string') return input.path;
    if (Array.isArray(input) && input.length > 0) return extractUri(input[0]);
    if (typeof input.webContentLink === 'string') return input.webContentLink;
    if (typeof input.link === 'string') return input.link;
    return undefined;
  };

    // helper para leer contenido de texto desde una variedad de esquemas de URI
    async function readTextFromUri(uri: string): Promise<string> {
      try {
        // Manejar URIs content:// de Android copiando primero a un fichero de caché local
        if (uri.startsWith('content://')) {
          const filename = `import_${Date.now()}.csv`;
          const dest = FileSystem.cacheDirectory + filename;
          try {
            const dl = await FileSystem.downloadAsync(uri, dest);
            return await FileSystem.readAsStringAsync(dl.uri, { encoding: FileSystem.EncodingType.UTF8 });
      } catch (dErr) {
        const m = dErr instanceof Error ? dErr.message : String(dErr);
        console.warn('downloadAsync falló para content:// URI:', m);
        // continuar con otras estrategias
          }
        }

        // Si es un URI de archivo local, intentar FileSystem.readAsStringAsync
        if (uri.startsWith('file://') || uri.startsWith('/')) {
          return await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.UTF8 });
        }

        // Si es HTTP(S), intentar fetch
        if (uri.startsWith('http://') || uri.startsWith('https://')) {
          const resp = await fetch(uri);
          if (!resp.ok) throw new Error(`fetch failed: ${resp.status}`);
          return await resp.text();
        }

        // Último recurso: intentar FileSystem.readAsStringAsync y, si falla, usar fetch como alternativa
        try {
          return await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.UTF8 });
        } catch (e1) {
          try {
            const resp = await fetch(uri);
            if (!resp.ok) throw new Error(`fetch failed: ${resp.status}`);
            return await resp.text();
          } catch (e2) {
            const msg1 = e1 instanceof Error ? e1.message : String(e1);
            const msg2 = e2 instanceof Error ? e2.message : String(e2);
            throw new Error(`read failed (fs: ${msg1}; fetch: ${msg2})`);
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        throw new Error(msg);
      }
    }

  try {
    const uri = extractUri(uriOrResult);
    if (!uri) {
      return { markers: [], errors: ['URI inválida o no encontrada en el resultado del selector'] };
    }

    // detect extension to support CSV, KML and KMZ
    const ext = detectExtension(uriOrResult) || (uri.split('?')[0].match(/\.([a-z0-9]+)$/i) || [])[1];
    const extension = ext ? String(ext).toLowerCase() : undefined;

    if (extension === 'kml') {
      const content = options?.readFile ? await options.readFile(uri) : await readTextFromUri(uri);
      const cleaned = typeof content === 'string' ? content.replace(/^\uFEFF/, '') : String(content);
      return parseKmlMarkers(cleaned);
    }

    if (extension === 'kmz') {
      if (!JSZip) {
        return { markers: [], errors: ['KMZ no soportado: falta la dependencia JSZip en runtime'] };
      }

      // leer KMZ como base64 y descomprimir
      try {
        const base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
        const zip = await JSZip.loadAsync(base64, { base64: true });

        // buscar primer archivo KML
        const kmlFileName = Object.keys(zip.files).find((f: string) => f.toLowerCase().endsWith('.kml'));
        if (!kmlFileName) return { markers: [], errors: ['KMZ no contiene archivo KML'] };

        // construir mapa de imágenes: para cada archivo que no sea KML, mantener data URL base64 para tipos de imagen comunes
        const imagesMap: Record<string, string> = {};
        const imageExtRe = /\.(jpe?g|png|gif|webp)$/i;
        const fileNames = Object.keys(zip.files);
        await Promise.all(fileNames.map(async (fname) => {
          if (fname === kmlFileName) return;
          if (imageExtRe.test(fname)) {
            try {
              const b64 = await zip.file(fname).async('base64');
              const extMatch = fname.match(/\.([a-z0-9]+)$/i);
              const extn = extMatch ? extMatch[1].toLowerCase() : 'jpg';
              const mime = extn === 'png' ? 'image/png' : extn === 'gif' ? 'image/gif' : extn === 'webp' ? 'image/webp' : 'image/jpeg';
              imagesMap[fname] = `data:${mime};base64,${b64}`;
              // también almacenar referencias con nombre base (algunos KMLs referencian rutas relativas sin carpetas)
              const parts = fname.split('/');
              imagesMap[parts[parts.length - 1]] = imagesMap[fname];
            } catch (e) {
              // ignorar
            }
          }
        }));

        const kmlText = await zip.file(kmlFileName).async('text');
        return parseKmlMarkers(kmlText, imagesMap);
      } catch (err: any) {
        return { markers: [], errors: ['Error leyendo KMZ: ' + (err?.message || String(err))] };
      }
    }

    // default: CSV
    const content = options?.readFile ? await options.readFile(uri) : await readTextFromUri(uri);
    const cleaned = typeof content === 'string' ? content.replace(/^\uFEFF/, '') : String(content);
    return parseCsvMarkers(cleaned);
  } catch (err: any) {
    return { markers: [], errors: [`Error leyendo CSV: ${err?.message ?? String(err)}`] };
  }
}
