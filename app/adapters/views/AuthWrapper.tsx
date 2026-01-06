import React from "react";
import { useAuth } from "../../infrastructure/context/AuthContext";
import { useMarkers } from "../../infrastructure/context/MarkersContext";
import LoginScreen from "./LoginScreen";
import MapScreen from "./MapScreen";
import NoLicenseScreen from "./NoLicenseScreen";

export default function AuthWrapper() {
  const { currentView } = useAuth();
  const controller = useMarkers();

  switch (currentView) {
    case "login":
      return <LoginScreen />;
    case "no-license":
      return <NoLicenseScreen />;
    case "map":
      return <MapScreen {...controller} />;
    default:
      return <LoginScreen />;
  }
}
