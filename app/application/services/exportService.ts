import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import JSZip from 'jszip';
import type { Marker } from '../../domain/entities/Marker';

// Exportar SHP real usando el backend
export async function exportMarkersToSHPBackend(markers: Marker[], filename: string) {
  try {
  // Usar 10.0.2.2 en emulador Android para alcanzar el host (máquina local)
    const endpoint = 'http://10.0.2.2:3000/export-shapefile';
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markers }),
    });
    if (!response.ok) {
      const txt = await response.text();
      throw new Error('Error al generar el shapefile: ' + txt);
    }
    const json = await response.json();
    if (!json || !json.base64) throw new Error('Respuesta inválida del servidor (no base64)');

    const fileUri = FileSystem.documentDirectory + `${filename}_shapefile.zip`;
    await FileSystem.writeAsStringAsync(fileUri, json.base64, { encoding: FileSystem.EncodingType.Base64 });
    await Sharing.shareAsync(fileUri, { mimeType: 'application/zip' });
  } catch (e: any) {
    alert('Error al exportar SHP: ' + (e?.message || String(e)));
    console.error(e);
  }
}

export async function exportMarkersToCSV(markers: Marker[], filename: string, responsible?: string) {
  const headers = [
    "title",
    "latitude",
    "longitude",
    "photos",
    "streetNumber",
    "poste",
    "lum",
    "marca",
    "accion",
    "observaciones",
    "fecha",
  ];

  const safeCell = (v: any) => {
    if (v == null) return "";
    if (Array.isArray(v)) return v.join(";");
    if (typeof v === "object") {
  // Forma de timestamp de Firestore
      if (typeof v._seconds === "number" && typeof v._nanoseconds === "number") {
        const ms = v._seconds * 1000 + Math.round(v._nanoseconds / 1e6);
        return new Date(ms).toISOString();
      }
      // Instancia de Firestore Timestamp con toDate()
      if (typeof v.toDate === "function") {
        try {
          return v.toDate().toISOString();
        } catch (e) {
          // continuar
        }
      }
      try {
        return JSON.stringify(v);
      } catch (e) {
        return String(v);
      }
    }
    return String(v);
  };

  const escapeForCsv = (s: string) => `"${s.replace(/"/g, '""')}"`;

  const rows = markers.map((marker) => {
    const values = [
      safeCell(marker.title),
      safeCell(marker.latitude),
      safeCell(marker.longitude),
      safeCell(marker.photos || []),
      safeCell(marker.streetNumber || ""),
      safeCell(marker.poste || ""),
      safeCell(marker.lum || ""),
      safeCell(marker.marca || ""),
      safeCell(marker.accion || ""),
      safeCell(marker.observaciones || ""),
      safeCell(marker.fecha || ""),
    ];
    return values.map((v) => escapeForCsv(String(v))).join(",");
  });

  // Si se proporcionó responsable, incluirlo como primera línea, luego una línea en blanco y después los encabezados
  const headerLine = headers.map((h) => h).join(",");
  const csvLines: string[] = [];
  if (responsible && responsible.trim().length > 0) {
    csvLines.push(escapeForCsv("Responsable") + "," + escapeForCsv(responsible.replace(/"/g, '""')));
    csvLines.push("");
  }
  csvLines.push(headerLine);
  csvLines.push(...rows);
  const csvContent = csvLines.join("\n");
  const fileUri = FileSystem.documentDirectory + `${filename}.csv`;
  await FileSystem.writeAsStringAsync(fileUri, csvContent, { encoding: FileSystem.EncodingType.UTF8 });
  await Sharing.shareAsync(fileUri, { mimeType: "text/csv" });
}

export async function exportMarkersToKML(markers: Marker[], filename: string) {
  const kmlHeader = `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2">\n  <Document>\n    <name>Marcadores</name>`;
  const kmlFooter = `\n  </Document>\n</kml>\n`;
  const placemarks = markers.map(marker => {
    const photoInfo = marker.photos && marker.photos.length > 0
      ? `Fotos:\n${marker.photos.map((url: string, i: number) => `Foto ${i + 1}: ${url}`).join("\n")}`
      : "";
    return `    <Placemark>\n      <name>${marker.title}</name>\n      <description>No. Calle: ${marker.streetNumber || ""}\nPoste: ${marker.poste || ""}\nLum: ${marker.lum || ""}\nMarca: ${marker.marca || ""}\nAcción: ${marker.accion || ""}\nObservaciones: ${marker.observaciones || ""}\nFecha: ${marker.fecha || ""}${photoInfo ? `\n${photoInfo}` : ""}</description>\n      <Point>\n        <coordinates>${marker.longitude},${marker.latitude},0</coordinates>\n      </Point>\n    </Placemark>`;
  });
  const kmlContent = kmlHeader + "\n" + placemarks.join("\n") + kmlFooter;
  const fileUri = FileSystem.documentDirectory + `${filename}.kml`;
  await FileSystem.writeAsStringAsync(fileUri, kmlContent, { encoding: FileSystem.EncodingType.UTF8 });
  await Sharing.shareAsync(fileUri, { mimeType: "application/vnd.google-earth.kml+xml" });
}

export async function exportMarkersToKMZ(markers: Marker[], filename: string) {
  try {
    const kmlHeader = `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2">\n  <Document>\n    <name>Marcadores</name>`;
    const kmlFooter = `\n  </Document>\n</kml>\n`;
    const placemarks = markers.map(marker => {
      const photoInfo = marker.photos && marker.photos.length > 0
        ? `Fotos:\n${marker.photos.map((url: string, i: number) => `Foto ${i + 1}: ${url}`).join("\n")}`
        : "";
      const allInfo = `No. Calle: ${marker.streetNumber || ""}\nPoste: ${marker.poste || ""}\nLum: ${marker.lum || ""}\nMarca: ${marker.marca || ""}\nAcción: ${marker.accion || ""}\nObservaciones: ${marker.observaciones || ""}\nFecha: ${marker.fecha || ""}${photoInfo ? `\n${photoInfo}` : ""}`;
      return `\n    <Placemark>\n      <name>${marker.title}</name>\n      <description>${allInfo}</description>\n      <Point>\n        <coordinates>${marker.longitude},${marker.latitude},0</coordinates>\n      </Point>\n    </Placemark>`;
    }).join("\n");
    const kmlContent = kmlHeader + placemarks + kmlFooter;

    const zip = new JSZip();
    zip.file("doc.kml", kmlContent);
    const kmzData = await zip.generateAsync({ type: "base64" });

    const fileUri = FileSystem.documentDirectory + `${filename}.kmz`;
    await FileSystem.writeAsStringAsync(fileUri, kmzData, { encoding: FileSystem.EncodingType.Base64 });

    const info = await FileSystem.getInfoAsync(fileUri);
  // console.log("Archivo KMZ generado:", info);

    await Sharing.shareAsync(fileUri, { mimeType: "application/vnd.google-earth.kmz" });
  } catch (e: any) {
    alert("Error al compartir KMZ: " + e.message);
    console.error("Error al compartir KMZ:", e);
  }
}
