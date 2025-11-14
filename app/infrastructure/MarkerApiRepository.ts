import { Marker } from "../domain/entities/Marker";
import { MarkerRepository } from "../domain/repositories/MarkerRepository";

// Intentar automáticamente con varias bases (LAN y emulador Android)
const LAN_IP = "192.168.100.170"; // Actualiza si tu IP cambia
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
      // Probar conectividad rápida: HEAD /health (si existe) o GET /marcadores (permitirá 404/405)
      const res = await withTimeout(fetch(`${base}/health`, { method: 'GET' }), 800);
      if (res.ok || res.status === 404 || res.status === 405) {
        resolvedBase = base;
        return base;
      }
    } catch (e) {
      // Ignorar y probar el siguiente
    }
    try {
      const res2 = await withTimeout(fetch(`${base}/marcadores`, { method: 'HEAD' }), 800);
      if (res2.ok || res2.status === 404 || res2.status === 405) {
        resolvedBase = base;
        return base;
      }
    } catch (e) {
      // ignorar
    }
  }
  // Fallback: primera opción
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
      const response = await fetch(`${base}/marcadores`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(marker),
      });
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      const data = await response.json();
      return data;
    } catch (error) {
      console.error('MarkerApiRepository.add error', error);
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
