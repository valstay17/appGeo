import React, { createContext, useCallback, useContext, useState } from "react";

export type AuthView = "login" | "no-license" | "map";

export interface AuthContextType {
  currentView: AuthView;
  goToLogin: () => void;
  goToNoLicense: () => void;
  goToMap: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentView, setCurrentView] = useState<AuthView>("login");

  const goToLogin = useCallback(() => {
    setCurrentView("login");
  }, []);

  const goToNoLicense = useCallback(() => {
    setCurrentView("no-license");
  }, []);

  const goToMap = useCallback(() => {
    setCurrentView("map");
  }, []);

  const value: AuthContextType = {
    currentView,
    goToLogin,
    goToNoLicense,
    goToMap,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth debe ser usado dentro de AuthProvider");
  }
  return context;
}