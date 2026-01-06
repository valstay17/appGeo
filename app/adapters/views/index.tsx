import React from "react";
import { MarkersProvider } from "../../infrastructure/context/MarkersContext";
import AuthWrapper from "./AuthWrapper";

export default function App() {
  //const controller = useMarkers();
  // console.log("Controlador (desde provider) montado en index.tsx"); // removed startup log
  //return <MapScreen {...controller} />;
  return (
      <MarkersProvider>
        <AuthWrapper />
      </MarkersProvider>
  );
}
