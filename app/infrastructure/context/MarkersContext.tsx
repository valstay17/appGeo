import React, { createContext, ReactNode, useContext } from "react";
import { useMarkersController } from "../../adapters/controllers/useMarkersController";

type MarkersCtx = ReturnType<typeof useMarkersController>;
const MarkersContext = createContext<MarkersCtx | undefined>(undefined);

export function MarkersProvider({ children }: { children?: ReactNode }) {
  const ctrl = useMarkersController();
  return <MarkersContext.Provider value={ctrl}>{children}</MarkersContext.Provider>;
}

export function useMarkers() {
  const ctx = useContext(MarkersContext);
  if (!ctx) throw new Error("useMarkers must be used inside MarkersProvider");
  return ctx;
}
