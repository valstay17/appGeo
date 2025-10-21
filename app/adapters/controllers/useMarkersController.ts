import { useEffect, useState } from "react";
import { MarkerUseCases } from "../../application/usecases/MarkerUseCases";
import { Marker } from "../../domain/entities/Marker";
import { uploadImageToCloudinary } from "../../infrastructure/ImageUploader";
import { MarkerApiRepository } from "../../infrastructure/MarkerApiRepository";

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
        console.log("Backend markers cargados (no mostrados):", Array.isArray(all) ? all.length : 0);
      } catch (err) {
        console.error("Error cargando backendMarkers:", err);
        setBackendMarkers([]);
      }
    })();
  }, []);

  useEffect(() => {
    console.log("sessionMarkers (visibles):", sessionMarkers.length, "backendMarkers:", backendMarkers.length);
  }, [sessionMarkers, backendMarkers]);

  const addMarker = async (marker: Omit<Marker, "id">, photos: string[]) => {
    setLoading(true);
    try {
      const photoUrls: string[] = [];
      for (const uri of photos || []) {
        photoUrls.push(uri.startsWith("https://res.cloudinary.com/") ? uri : await uploadImageToCloudinary(uri));
      }
      const payload = { ...marker, photos: photoUrls };

      // Intentar persistir en backend (no esperamos objeto devuelto)
      await useCases.addMarker(payload as Marker);

      // Intentar obtener el marcador desde el backend por coincidencia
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
          setSessionMarkers((s) => [...s, toAdd as Marker]);
          console.log("Marcador añadido por backend tras add:", toAdd);
        } else {
          const temp: any = { ...payload, id: Date.now() * -1 };
          setSessionMarkers((s) => [...s, temp as Marker]);
          console.warn("Se agregó marcador temporal (no encontrado en backend):", temp);
        }
      } catch (err) {
        console.error("Error al refrescar marcadores tras addMarker:", err);
        const temp: any = { ...payload, id: Date.now() * -1 };
        setSessionMarkers((s) => [...s, temp as Marker]);
      }
    } catch (err) {
      console.error("Error en addMarker:", err);
    } finally {
      setLoading(false);
    }
  };

  const updateMarker = async (marker: Marker, photos: string[]) => {
    setLoading(true);
    try {
      const photoUrls: string[] = [];
      for (const uri of photos || []) {
        photoUrls.push(uri.startsWith("https://res.cloudinary.com/") ? uri : await uploadImageToCloudinary(uri));
      }
      const markerWithPhotos = { ...marker, photos: photoUrls };

      await useCases.updateMarker(markerWithPhotos);

      setBackendMarkers((b) => b.map((m) => (m.id === marker.id ? markerWithPhotos : m)));
      setSessionMarkers((s) => s.map((m) => (m.id === marker.id ? markerWithPhotos : m)));
      console.log("Marcador actualizado (local):", markerWithPhotos);
    } catch (err) {
      console.error("Error en updateMarker:", err);
    } finally {
      setLoading(false);
    }
  };

  const removeMarker = async (id: number) => {
    setLoading(true);
    try {
      await useCases.removeMarker(id);
      setBackendMarkers((b) => b.filter((m) => m.id !== id));
      setSessionMarkers((s) => s.filter((m) => m.id !== id));
      console.log("Marcador eliminado (local):", id);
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
