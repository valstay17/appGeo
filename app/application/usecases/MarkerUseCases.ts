import { Marker } from "../../domain/entities/Marker";
import { MarkerRepository } from "../../domain/repositories/MarkerRepository";

export class MarkerUseCases {
  constructor(private repo: MarkerRepository) {}

  async getAllMarkers() {
    const data = await this.repo.getAll();
    // eslint-disable-next-line no-console
    console.log("Datos recibidos en casos de uso:", data);
    return data;
  }

  addMarker(marker: Marker) {
    return this.repo.add(marker);
  }

  updateMarker(marker: Marker) {
    return this.repo.update(marker);
  }

  removeMarker(id: string | number) {
    return this.repo.remove(id);
  }
}
