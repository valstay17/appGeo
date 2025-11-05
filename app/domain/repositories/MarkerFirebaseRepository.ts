import {
    collection,
    deleteDoc,
    doc,
    getDocs,
    setDoc,
    updateDoc
} from "firebase/firestore";
import { db } from "../../infrastructure/firebaseConfig";
import { Marker } from "../entities/Marker";
import { MarkerRepository } from "./MarkerRepository";

const collectionName = "markers";

function normalizePhotos(photos: any): string[] {
  if (!photos) return [];
  if (Array.isArray(photos)) return photos as string[];
  if (typeof photos === "string") {
    try {
      return JSON.parse(photos);
    } catch (e) {
      return [];
    }
  }
  return [];
}

export class MarkerFirebaseRepository implements MarkerRepository {
  private colRef = collection(db, collectionName);

  async getAll(): Promise<Marker[]> {
    const snaps = await getDocs(this.colRef);
    return snaps.docs.map((d) => {
      const data = d.data() as any;
      return {
        id: typeof data.id === "number" ? data.id : Number(data.id) || Date.now(),
        latitude: data.latitude,
        longitude: data.longitude,
        title: data.title,
        photos: normalizePhotos(data.photos),
        streetNumber: data.streetNumber,
        poste: data.poste,
        lum: data.lum,
        marca: data.marca,
        accion: data.accion,
        observaciones: data.observaciones,
        fecha: data.fecha ? (typeof data.fecha === 'string' ? data.fecha : (data.fecha.toDate ? data.fecha.toDate().toISOString() : String(data.fecha))) : new Date().toISOString(),
      } as Marker;
    });
  }

  async add(marker: Marker): Promise<void> {
    // Asegurar que exista un id (usar id numérico basado en timestamp)
    const id = marker.id || Date.now();
    const docId = String(id);
    const docRef = doc(db, collectionName, docId);
    const payload = {
      ...marker,
      id,
      fecha: marker.fecha || new Date().toISOString(),
    } as any;
    // setDoc creará o sobrescribirá el documento con ese id
    await setDoc(docRef, payload);
  }

  async update(marker: Marker): Promise<void> {
    const id = marker.id;
    if (!id) throw new Error("El marcador debe tener un id para poder actualizarse");
    const docRef = doc(db, collectionName, String(id));
    const payload = { ...marker } as any;
    await updateDoc(docRef, payload);
  }

  async remove(id: string | number): Promise<void> {
    const docRef = doc(db, collectionName, String(id));
    await deleteDoc(docRef);
  }
}
