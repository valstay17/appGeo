import { Marker } from "../domain/entities/Marker";
import { MarkerRepository } from "../domain/repositories/MarkerRepository";

// Intentar automáticamente con varias bases (LAN y emulador Android)
const LAN_IP = "192.168.2.17"; // Actualiza si tu IP cambia
const CANDIDATE_BASES = [
  `http://${LAN_IP}:3000`,        // Dispositivo físico en misma red
  "http://10.0.2.2:3000",       // Emulador Android
];

let resolvedBase: string | null = null;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const id = setTimeout(() => reject(new Error(`timeout after ${ms}ms`)), ms);
    p.then((v) => { clearTimeout(id); resolve(v); }, (e) => { clearTimeout(id); reject(e); });
  });
}

export async function getBaseUrl(): Promise<string> {
  if (resolvedBase) return resolvedBase;
  for (const base of CANDIDATE_BASES) {
    try {
      console.log('getBaseUrl - Intentando:', base);
      // Probar conectividad al backend con más tiempo de espera
      const res = await withTimeout(fetch(`${base}/health`, { method: 'GET' }), 3000);
      if (res.ok || res.status === 404 || res.status === 405) {
        console.log('getBaseUrl - Éxito con:', base);
        resolvedBase = base;
        return base;
      }
    } catch (e) {
      console.log('getBaseUrl - Falló:', base, e);
      // Ignorar y probar el siguiente
    }
  }
  // Fallback: primera opción
  console.log('getBaseUrl - Fallback a:', CANDIDATE_BASES[0]);
  resolvedBase = CANDIDATE_BASES[0];
  return resolvedBase;
}

export class MarkerApiRepository implements MarkerRepository {
  async getAll(): Promise<Marker[]> {
    try {
      const base = await getBaseUrl();
      const response = await fetch(`${base}/marcadores`);
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      const data = await response.json();
      return data;
    } catch (error) {
      console.error('MarkerApiRepository.getAll error', error);
      return [];
    }
  }

  async add(marker: Marker): Promise<Marker | void> {
    try {
      const base = await getBaseUrl();
      console.log('MarkerApiRepository.add - Base URL:', base);
      console.log('MarkerApiRepository.add - Enviando marker:', JSON.stringify(marker).length, 'bytes');
      
      const response = await fetch(`${base}/marcadores`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(marker),
      });
      
      console.log('MarkerApiRepository.add - Response status:', response.status);
      if (!response.ok) {
        const errorText = await response.text();
        console.error('MarkerApiRepository.add - Error response:', errorText);
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();
      console.log('MarkerApiRepository.add - Response data:', data);
      return data;
    } catch (error: any) {
      console.error('MarkerApiRepository.add error:', error?.message || error);
      return;
    }
  }

  async update(marker: Marker): Promise<void> {
    try {
      const base = await getBaseUrl();
      const response = await fetch(`${base}/marcadores/${marker.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(marker),
      });
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
    } catch (error) {
      console.error('MarkerApiRepository.update error', error);
    }
  }

  async remove(id: string | number): Promise<void> {
    try {
      const base = await getBaseUrl();
      const response = await fetch(`${base}/marcadores/${id}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
    } catch (error) {
      console.error('MarkerApiRepository.remove error', error);
    }
  }
}
