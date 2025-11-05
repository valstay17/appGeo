import { useEffect, useState } from "react";
import { uriToDataUrl } from "../../application/services/mediaService";
import { MarkerUseCases } from "../../application/usecases/MarkerUseCases";
import { Marker } from "../../domain/entities/Marker";
import { convertAndOptionallyUpload } from "../../infrastructure/ImageUploader";
import { MarkerApiRepository } from "../../infrastructure/MarkerApiRepository";
import { auth } from "../../infrastructure/firebaseConfig";

// Endpoint local para el servicio que convierte Base64 -> Firebase Storage (backend)
// Ajusta la IP/host si corres en dispositivo físico o en otro puerto
const UPLOAD_ENDPOINT = "http://10.0.2.2:4000/upload-base64";

// Usar repositorio con API en el backend para evitar problemas de permisos de Firestore en el cliente.
// Se utiliza MarkerApiRepository para que el backend (Prisma/admin) persista los marcadores.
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
      for (const uri of photos || []) {
        if (!uri) continue;
        if (uri.startsWith("https://") || uri.startsWith("http://")) {
          // Si ya es una URL http(s), conservarla
          photoUrls.push(uri);
        } else {
          // Convertir y enviar la Base64 al backend que hará el upload a Firebase Storage
          const filename = `marker_${Date.now()}.jpg`;
          try {
            const url = await convertAndOptionallyUpload(uri, { uploadEndpoint: UPLOAD_ENDPOINT, filename });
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
      // Registrar información de error más completa para ayudar a depurar problemas de permisos en Firestore
      try {
        const user = auth && auth.currentUser ? { uid: auth.currentUser.uid, isAnonymous: auth.currentUser.isAnonymous } : null;
        console.error("Error en addMarker:", {
          message: err && err.message ? err.message : err,
          code: err && err.code ? err.code : undefined,
          authUser: user,
        });
      } catch (logErr) {
        console.error("Error en addMarker (failed to inspect auth):", err, logErr);
      }
    } finally {
      setLoading(false);
    }
  };

  const updateMarker = async (marker: Marker, photos: string[]) => {
    setLoading(true);
    try {
      const photoUrls: string[] = [];
      for (const uri of photos || []) {
        if (!uri) continue;
        if (uri.startsWith("https://") || uri.startsWith("http://")) {
          photoUrls.push(uri);
        } else {
          const filename = `marker_${Date.now()}.jpg`;
          try {
            const url = await convertAndOptionallyUpload(uri, { uploadEndpoint: UPLOAD_ENDPOINT, filename });
            photoUrls.push(url);
          } catch (err) {
            console.error('Error uploading photo via backend:', err);
            const dataUrl = await uriToDataUrl(uri);
            photoUrls.push(dataUrl);
          }
        }
      }
      const markerWithPhotos = { ...marker, photos: photoUrls };

      await useCases.updateMarker(markerWithPhotos);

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
      await useCases.removeMarker(id);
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
