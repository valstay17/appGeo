import { useEffect, useState } from "react";
import { uriToDataUrl } from "../../application/services/mediaService";
import { MarkerUseCases } from "../../application/usecases/MarkerUseCases";
import { Marker } from "../../domain/entities/Marker";
import { convertAndOptionallyUpload } from "../../infrastructure/ImageUploader";
import { MarkerApiRepository, getBaseUrl } from "../../infrastructure/MarkerApiRepository";

// Endpoint de upload resuelto dinámicamente usando la misma detección que la API
async function resolveUploadEndpoint() {
  const base = await getBaseUrl();
  return `${base}/upload-base64`;
}

// Usar repositorio con API en el backend para que el backend (Prisma) persista los marcadores.
const repo = new MarkerApiRepository();
const useCases = new MarkerUseCases(repo);

export function useMarkersController() {
  // copia completa del backend (no expuesta directamente a la UI)
  const [backendMarkers, setBackendMarkers] = useState<Marker[]>([]);
  // marcadores visibles en la UI (solo los agregados en esta sesión)
  const [sessionMarkers, setSessionMarkers] = useState<Marker[]>([]);
  const [loading, setLoading] = useState(false);
  const [showUserLocation, setShowUserLocation] = useState(false);

  // Cargar backend en background para sincronización, pero no mostrar todo en la UI
  useEffect(() => {
    (async () => {
      try {
        const all = await useCases.getAllMarkers();
        setBackendMarkers(Array.isArray(all) ? all : []);
  // console.log("Backend markers cargados (no mostrados):", Array.isArray(all) ? all.length : 0);
      } catch (err) {
        console.error("Error cargando backendMarkers:", err);
        setBackendMarkers([]);
      }
    })();
  }, []);

  useEffect(() => {
  // console.log("sessionMarkers (visibles):", sessionMarkers.length, "backendMarkers:", backendMarkers.length);
  }, [sessionMarkers, backendMarkers]);

  const addMarker = async (marker: Omit<Marker, "id">, photos: string[]) => {
    setLoading(true);
    try {
      const photoUrls: string[] = [];
      const fecha = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
      for (let i = 0; i < (photos || []).length; i++) {
        const uri = photos[i];
        if (!uri) continue;
        if (uri.startsWith("https://") || uri.startsWith("http://")) {
          // Si ya es una URL http(s), conservarla
          photoUrls.push(uri);
        } else {
          // Convertir y enviar la Base64 al backend (se guarda en /uploads y devuelve una URL)
          // Formato: marcador_calle_fecha_numeroImagen.jpg
          const safeTitle = (marker.title || 'sin_titulo').replace(/[^a-zA-Z0-9]/g, '_');
          const safeStreet = (marker.streetNumber || 'sin_calle').replace(/[^a-zA-Z0-9]/g, '_');
          const filename = `${safeTitle}_${safeStreet}_${fecha}_img${i + 1}.jpg`;
          try {
            const endpoint = await resolveUploadEndpoint();
            const url = await convertAndOptionallyUpload(uri, { uploadEndpoint: endpoint, filename });
            photoUrls.push(url);
          } catch (err) {
            console.error('Error subiendo foto vía backend:', err);
            // Alternativa: conservar la Base64 en el cliente
            const dataUrl = await uriToDataUrl(uri);
            photoUrls.push(dataUrl);
          }
        }
      }
      const payload = { ...marker, photos: photoUrls };

      // Persistir en backend y usar el marcador creado (si el backend lo devuelve)
      const created = await useCases.addMarker(payload as Marker);

      if (created && (created as any).id) {
        const createdMarker = created as Marker;
  // Actualizar la caché del backend y los marcadores de sesión usando el id definitivo devuelto por el servidor
        setBackendMarkers((b) => [createdMarker, ...b]);
        setSessionMarkers((s) => {
          const exists = s.some((x) => String(x.id) === String(createdMarker.id));
          if (exists) {
            // eslint-disable-next-line no-console
            console.log('sessionMarkers ya contiene el id (creado):', String(createdMarker.id));
            return s;
          }
            const newS = [...s, createdMarker];
            // eslint-disable-next-line no-console
            console.log('sessionMarkers agregado (creado). nuevo total:', newS.length, 'id:', String(createdMarker.id));
          return newS;
        });
      } else {
  // Fallback: si el backend no devolvió el marcador creado, refrescar la lista e intentar empatar.
        try {
          const all = await useCases.getAllMarkers();
          setBackendMarkers(Array.isArray(all) ? all : []);
          const match = Array.isArray(all)
            ? all.find(
                (m: any) =>
                  m.latitude === payload.latitude &&
                  m.longitude === payload.longitude &&
                  (payload.fecha ? m.fecha === payload.fecha : true)
              )
            : undefined;
          const toAdd = match || (Array.isArray(all) && all.length ? all[all.length - 1] : undefined);
          if (toAdd) {
            setSessionMarkers((s) => {
              const exists = s.some((x) => String(x.id) === String((toAdd as any).id));
              if (exists) return s;
              const newS = [...s, toAdd as Marker];
              // eslint-disable-next-line no-console
              console.log('sessionMarkers agregado (coincidencia backend). nuevo total:', newS.length, 'id:', String((toAdd as any).id));
              return newS;
            });
          } else {
            const temp: any = { ...payload, id: Date.now() * -1 };
            setSessionMarkers((s) => {
              const exists = s.some((x) => String(x.id) === String(temp.id));
              if (exists) return s;
              const newS = [...s, temp as Marker];
              // eslint-disable-next-line no-console
              console.log('sessionMarkers agregado (fallback temporal). nuevo total:', newS.length, 'id temporal:', String(temp.id));
              return newS;
            });
          }
        } catch (err) {
          console.error('Error al refrescar marcadores tras addMarker (fallback):', err);
          const temp: any = { ...payload, id: Date.now() * -1 };
          setSessionMarkers((s) => {
            const exists = s.some((x) => String(x.id) === String(temp.id));
            if (exists) return s;
            const newS = [...s, temp as Marker];
            // eslint-disable-next-line no-console
            console.log('sessionMarkers agregado en fallback (catch). nuevo total:', newS.length, 'id temporal:', String(temp.id));
            return newS;
          });
        }
      }
    } catch (err: any) {
      console.error("Error en addMarker:", err && err.message ? err.message : err);
    } finally {
      setLoading(false);
    }
  };

  const updateMarker = async (marker: Marker, photos: string[]) => {
    setLoading(true);
    try {
      // Si el marcador aún no tiene un id de servidor (p.ej. id temporal negativo),
      // actualizamos solo en estado local y evitamos llamar al backend.
      const idNum = Number(marker?.id);
      const hasServerId = Number.isFinite(idNum) && idNum > 0;

      const newPhotoUrls: string[] = [];
      const fecha = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
      const existingPhotosCount = (marker.photos || []).length;
      for (let i = 0; i < (photos || []).length; i++) {
        const uri = photos[i];
        if (!uri) continue;
        if (uri.startsWith("https://") || uri.startsWith("http://")) {
          newPhotoUrls.push(uri);
        } else {
          // Formato: marcador_calle_fecha_numeroImagen.jpg
          const safeTitle = (marker.title || 'sin_titulo').replace(/[^a-zA-Z0-9]/g, '_');
          const safeStreet = (marker.streetNumber || 'sin_calle').replace(/[^a-zA-Z0-9]/g, '_');
          const filename = `${safeTitle}_${safeStreet}_${fecha}_img${existingPhotosCount + i + 1}.jpg`;
          try {
            const endpoint = await resolveUploadEndpoint();
            const url = await convertAndOptionallyUpload(uri, { uploadEndpoint: endpoint, filename });
            newPhotoUrls.push(url);
          } catch (err) {
            console.error('Error uploading photo via backend:', err);
            const dataUrl = await uriToDataUrl(uri);
            newPhotoUrls.push(dataUrl);
          }
        }
      }
      const markerWithPhotos = { ...marker, photos: newPhotoUrls };
      if (hasServerId) {
        await useCases.updateMarker(markerWithPhotos);
      } else {
        // No hay id válido de servidor: solo actualizamos localmente
        // eslint-disable-next-line no-console
        console.log('Update local-only (sin id de servidor):', String(marker.id));
      }

  setBackendMarkers((b) => b.map((m) => (String(m.id) === String(marker.id) ? markerWithPhotos : m)));
  setSessionMarkers((s) => s.map((m) => (String(m.id) === String(marker.id) ? markerWithPhotos : m)));
  // console.log("Marcador actualizado (local):", markerWithPhotos);
    } catch (err) {
      console.error("Error en updateMarker:", err);
    } finally {
      setLoading(false);
    }
  };

  const removeMarker = async (id: string | number) => {
    setLoading(true);
    try {
      // Intentar eliminar en backend siempre que sea posible.
      // 1) Si el id es válido de servidor (> 0), borrar por ese id.
      // 2) Si es un id temporal/local, intentar resolver el id real buscando coincidencia en backendMarkers.
      const idNum = Number(id);
      const hasServerId = Number.isFinite(idNum) && idNum > 0;

      if (hasServerId) {
        await useCases.removeMarker(id);
      } else {
        // Buscar el marcador en la sesión para obtener sus datos
        const sm = sessionMarkers.find((m) => String(m.id) === String(id));
        if (sm) {
          // Estrategia de coincidencia: lat/long exactos y misma fecha (si existe)
          const sameFecha = (a?: string, b?: string) => {
            if (!a || !b) return false;
            return String(a) === String(b);
          };
          const match = backendMarkers.find((bm) =>
            Number(bm.latitude) === Number(sm.latitude) &&
            Number(bm.longitude) === Number(sm.longitude) &&
            (sm.fecha ? sameFecha(bm.fecha as any, sm.fecha as any) : true)
          );
          const candidateIdNum = match ? Number((match as any).id) : NaN;
          if (match && Number.isFinite(candidateIdNum) && candidateIdNum > 0) {
            try {
              await useCases.removeMarker(candidateIdNum);
              // eslint-disable-next-line no-console
              console.log('Delete by resolved backend id:', String(candidateIdNum));
            } catch (e) {
              console.error('Error eliminando en backend con id resuelto:', e);
            }
          } else {
            // eslint-disable-next-line no-console
            console.log('No se encontró id de servidor para eliminar; se borra solo localmente.');
          }
        }
      }
  setBackendMarkers((b) => b.filter((m) => String(m.id) !== String(id)));
  setSessionMarkers((s) => s.filter((m) => String(m.id) !== String(id)));
  // console.log("Marcador eliminado (local):", id);
    } catch (err) {
      console.error("Error en removeMarker:", err);
    } finally {
      setLoading(false);
    }
  };

  const toggleUserLocation = () => setShowUserLocation((p) => !p);

  const clearSessionMarkers = () => {
    // Solo borra los marcadores visibles en esta sesión (no toca el backend)
    setSessionMarkers([]);
  };

  // no-op: document helpers removed — controller stays session-only

  // Devolver solo los marcadores de la sesión a la UI (petición del usuario: mostrar solo los añadidos en esta sesión)
  return {
    markers: sessionMarkers,
    loading,
    addMarker,
    updateMarker,
    removeMarker,
    clearSessionMarkers,
    
    showUserLocation,
    toggleUserLocation,
  };
}
