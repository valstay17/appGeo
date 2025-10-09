import React from "react";
import { useMarkersController } from "../controllers/useMarkersController";
import MapScreen from "./MapScreen";

export default function App() {
  const controller = useMarkersController();
  console.log("Controlador montado en index.tsx");
  return <MapScreen {...controller} />;
}
