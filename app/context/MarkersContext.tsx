import React, { createContext, useContext, useState } from "react";

export const MarkersContext = createContext<any>(null);

export function MarkersProvider({ children }: { children: React.ReactNode }) {
  const [markers, setMarkers] = useState<any[]>([]);
  return (
    <MarkersContext.Provider value={{ markers, setMarkers }}>
      {children}
    </MarkersContext.Provider>
  );
}

export function useMarkers() {
  return useContext(MarkersContext);
}
