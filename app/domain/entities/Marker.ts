export type Marker = {
  // Los ids de Firestore son strings; algunos ids locales/temporales son numéricos. Aceptar ambos.
  id: string | number;
  latitude: number;
  longitude: number;
  title: string;
  photos?: string[];
  streetNumber?: string;
  poste?: string;
  lum?: string;
  marca?: string;
  accion?: string;
  observaciones?: string;
  fecha: string;
};
