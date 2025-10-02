// Exportar SHP real usando el backend
export async function exportMarkersToSHPBackend(markers: any[], filename: string) {
  try {
    const response = await fetch('http://192.168.1.42:3000/export-shapefile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markers }),
    });
    if (!response.ok) throw new Error('Error al generar el shapefile');
    const blob = await response.blob();
    const fileUri = FileSystem.documentDirectory + `${filename}_shapefile.zip`;
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64data = reader.result?.toString().split(',')[1];
      await FileSystem.writeAsStringAsync(fileUri, base64data!, { encoding: FileSystem.EncodingType.Base64 });
      await Sharing.shareAsync(fileUri, { mimeType: 'application/zip' });
    };
    reader.readAsDataURL(blob);
  } catch (e: any) {
    alert('Error al exportar SHP: ' + e.message);
    console.error(e);
  }
}
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import JSZip from 'jszip';

export async function exportMarkersToCSV(markers: any[], filename: string) {
  const headers = [
    "id", "latitude", "longitude", "title", "photos", "streetNumber", "poste", "lum", "marca", "accion", "observaciones"
  ];
  const rows = markers.map(marker =>
    [
      marker.id,
      marker.latitude,
      marker.longitude,
      `"${marker.title}"`,
      `"${(marker.photos || []).join(';')}"`,
      `"${marker.streetNumber || ""}"`,
      `"${marker.poste || ""}"`,
      `"${marker.lum || ""}"`,
      `"${marker.marca || ""}"`,
      `"${marker.accion || ""}"`,
      `"${marker.observaciones || ""}"`,
      `"${marker.fecha || ""}"`
    ].join(",")
  );
  const csvContent = [headers.join(","), ...rows].join("\n");
  const fileUri = FileSystem.documentDirectory + `${filename}.csv`;
  await FileSystem.writeAsStringAsync(fileUri, csvContent, { encoding: FileSystem.EncodingType.UTF8 });
  await Sharing.shareAsync(fileUri, { mimeType: "text/csv" });
}

export async function exportMarkersToKML(markers: any[], filename: string) {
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
  const fileUri = FileSystem.documentDirectory + `${filename}.kml`;
  await FileSystem.writeAsStringAsync(fileUri, kmlContent, { encoding: FileSystem.EncodingType.UTF8 });
  await Sharing.shareAsync(fileUri, { mimeType: "application/vnd.google-earth.kml+xml" });
}

export async function exportMarkersToKMZ(markers: any[], filename: string) {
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
    console.log("Archivo KMZ generado:", info);

    await Sharing.shareAsync(fileUri, { mimeType: "application/vnd.google-earth.kmz" });
  } catch (e: any) {
    alert("Error al compartir KMZ: " + e.message);
    console.error("Error al compartir KMZ:", e);
  }
}

export async function exportMarkersToSHP(markers: any[], filename: string) {
  try {
    const geojson = {
      type: "FeatureCollection",
      features: markers.map(marker => ({
        type: "Feature",
        geometry: {
          type: "Point",
          coordinates: [marker.longitude, marker.latitude]
        },
        properties: {
          id: marker.id,
          title: marker.title,
          photos: (marker.photos || []).join(';'),
          streetNumber: marker.streetNumber || "",
          poste: marker.poste || "",
          lum: marker.lum || "",
          marca: marker.marca || "",
          accion: marker.accion || "",
          observaciones: marker.observaciones || "",
          fecha: marker.fecha || ""
        }
      }))
    };

    const zip = new JSZip();
    zip.file("marcadores.geojson", JSON.stringify(geojson, null, 2));
    const zipData = await zip.generateAsync({ type: "base64" });

  const fileUri = FileSystem.documentDirectory + `${filename}_shape.zip`;
    await FileSystem.writeAsStringAsync(fileUri, zipData, { encoding: FileSystem.EncodingType.Base64 });

    const info = await FileSystem.getInfoAsync(fileUri);
    console.log("Archivo SHP (GeoJSON ZIP) generado:", info);

    await Sharing.shareAsync(fileUri, { mimeType: "application/zip" });
  } catch (e: any) {
    alert("Error al compartir SHP: " + e.message);
    console.error("Error al compartir SHP:", e);
  }
}
