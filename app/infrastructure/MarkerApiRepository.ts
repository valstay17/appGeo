import { Marker } from "../domain/entities/Marker";
import { MarkerRepository } from "../domain/repositories/MarkerRepository";

// Usa la IP local de tu PC si usas dispositivo físico. Ejemplo:
// Apunta ahora a los endpoints del backend (admin) que persisten en Firestore
const API_URL = "http://10.0.2.2:3000/markers";
//const API_URL = "http://192.168.100.170:3000/marcadores";

export class MarkerApiRepository implements MarkerRepository {
  
  async getAll(): Promise<Marker[]> {
    const res = await fetch(API_URL);

    // Intentar parseo directo con res.json()
    let data: any;
    try {
    data = await res.json();
  // console.log("Datos recibidos del backend (res.json):", data);
    } catch (err) {
      // Si falla, intentar leer como texto y extraer JSON
  const text = await res.text();
  console.error("Error al parsear JSON con res.json(), respuesta cruda:", text);
      // Buscar primer array JSON dentro del texto
      const match = text.match(/\[.*\]/s);
      if (!match) {
        throw new Error(`Error parsing JSON from ${API_URL}: ${String(err)}`);
      }
    try {
    data = JSON.parse(match[0]);
  // console.log("Datos extraídos del fragmento JSON:", data);
      } catch (err2) {
        console.error("No se pudo parsear el fragmento JSON extraído:", err2);
        throw new Error(`Error parseando JSON desde ${API_URL}: ${String(err2)}`);
      }
    }

    if (!Array.isArray(data)) {
      console.warn("getAll: se esperaba un array desde la API, se obtuvo:", typeof data, data);
      return [];
    }

    const safeParsePhotos = (photos: any) => {
      if (!photos) return [];
      if (Array.isArray(photos)) return photos;
      if (typeof photos === 'string') {
        try {
          return JSON.parse(photos);
        } catch (e) {
          // Intentar corregir comillas simples por dobles
          try {
            const fixed = photos.replace(/'/g, '"');
            return JSON.parse(fixed);
          } catch (e2) {
            console.warn('safeParsePhotos: no se pudo parsear photos, se devuelve []', photos);
            return [];
          }
        }
      }
      return [];
    };

    return data.map((m: any) => ({
      ...(m || {}),
      photos: safeParsePhotos(m?.photos),
    })) as Marker[];
  }

  async add(marker: Marker): Promise<Marker | void> {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(marker),
    });

  // Intentar parsear la respuesta JSON que debería incluir el id creado y los datos
    let data: any;
    try {
      data = await res.json();
    } catch (err) {
      const text = await res.text();
      console.error("MarkerApiRepository.add: no se pudo parsear la respuesta JSON:", text);
      return;
    }

    if (!data) return;

  // El backend devuelve { id, data }
    const created = data.data ? { id: data.id, ...data.data } : data;

  // Normalizar photos si es necesario
    const safeParsePhotos = (photos: any) => {
      if (!photos) return [];
      if (Array.isArray(photos)) return photos;
      if (typeof photos === 'string') {
        try {
          return JSON.parse(photos);
        } catch (e) {
          try {
            return JSON.parse(photos.replace(/'/g, '"'));
          } catch (e2) {
            return [];
          }
        }
      }
      return [];
    };

    return {
      ...(created || {}),
      photos: safeParsePhotos((created || {}).photos),
    } as Marker;
  }

  


  async update(marker: Marker): Promise<void> {
    await fetch(`${API_URL}/${marker.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(marker)
    });
  }

  async remove(id: string | number): Promise<void> {
    await fetch(`${API_URL}/${id}`, { method: "DELETE" });
  }
}
