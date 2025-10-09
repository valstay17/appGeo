import { Marker } from "../entities/Marker";

export interface MarkerRepository {
  getAll(): Promise<Marker[]>;
  add(marker: Marker): Promise<void>;
  update(marker: Marker): Promise<void>;
  remove(id: number): Promise<void>;
}
