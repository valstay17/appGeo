import { Marker } from "../entities/Marker";

export interface MarkerRepository {
  getAll(): Promise<Marker[]>;
  // Devolver el marcador creado (con id) cuando sea posible
  add(marker: Marker): Promise<Marker | void>;
  update(marker: Marker): Promise<void>;
  remove(id: string | number): Promise<void>;
}
