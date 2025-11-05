import React from "react";
import { useMarkers } from "../../infrastructure/context/MarkersContext";
import MapScreen from "./MapScreen";

export default function App() {
  const controller = useMarkers();
  // console.log("Controlador (desde provider) montado en index.tsx"); // removed startup log
  return <MapScreen {...controller} />;
}
