import * as FileSystem from 'expo-file-system';
import type { Marker } from '../../domain/entities/Marker';

type ParseResult = {
  markers: Marker[];
  errors: string[];
};

/**
 * Split a CSV line respecting double quotes and escaped quotes "".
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
 * Parse CSV content into Marker[] with basic validation.
 * Expected headers (case-insensitive): id, latitude, longitude, title, photos, streetNumber, poste, lum, marca, accion, observaciones, fecha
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

export async function importMarkersFromCsvUri(
  uriOrResult: any,
  options?: { readFile?: (uri: string) => Promise<string> }
): Promise<ParseResult> {
  // improved extractor: supports Expo DocumentPicker vX ({ assets: [...] }), older shapes and web links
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

    // helper to read text content from a variety of URI schemes
    async function readTextFromUri(uri: string): Promise<string> {
      try {
        // Handle Android content URIs by copying to a local cache file first
        if (uri.startsWith('content://')) {
          const filename = `import_${Date.now()}.csv`;
          const dest = FileSystem.cacheDirectory + filename;
          try {
            const dl = await FileSystem.downloadAsync(uri, dest);
            return await FileSystem.readAsStringAsync(dl.uri, { encoding: FileSystem.EncodingType.UTF8 });
          } catch (dErr) {
            const m = dErr instanceof Error ? dErr.message : String(dErr);
            console.warn('downloadAsync failed for content:// URI:', m);
            // fallthrough to other strategies
          }
        }

        // If it's a local file URI, try FileSystem.readAsStringAsync
        if (uri.startsWith('file://') || uri.startsWith('/')) {
          return await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.UTF8 });
        }

        // If HTTP(S), try fetch
        if (uri.startsWith('http://') || uri.startsWith('https://')) {
          const resp = await fetch(uri);
          if (!resp.ok) throw new Error(`fetch failed: ${resp.status}`);
          return await resp.text();
        }

        // Last resort: try FileSystem.readAsStringAsync then fetch as fallback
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

    const content = options?.readFile ? await options.readFile(uri) : await readTextFromUri(uri);
    const cleaned = typeof content === 'string' ? content.replace(/^\uFEFF/, '') : String(content);
    return parseCsvMarkers(cleaned);
  } catch (err: any) {
    return { markers: [], errors: [`Error leyendo CSV: ${err?.message ?? String(err)}`] };
  }
}
