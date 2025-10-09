import { Marker } from "../../domain/entities/Marker";
import { MarkerRepository } from "../../domain/repositories/MarkerRepository";

export class MarkerUseCases {
  constructor(private repo: MarkerRepository) {}

  getAllMarkers() {
    return this.repo.getAll();
  }

  addMarker(marker: Marker) {
    return this.repo.add(marker);
  }

  updateMarker(marker: Marker) {
    return this.repo.update(marker);
  }

  removeMarker(id: number) {
    return this.repo.remove(id);
  }
}
