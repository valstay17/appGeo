import { initializeApp } from "firebase/app";
import { getAuth, signInAnonymously } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";


const firebaseConfig = {
  apiKey: process.env.FIREBASE_API_KEY || "AIzaSyC1ah8P5Q-BQn8VcwNQ0LjoYBr71ccFkew",
  authDomain: process.env.FIREBASE_AUTH_DOMAIN || "appgeo.geoalumbrado.com",
  projectId: process.env.FIREBASE_PROJECT_ID || "wired-torus-471717-f4",
  storageBucket: process.env.FIREBASE_STORAGE_BUCKET || "wired-torus-471717-f4.firebasestorage.app",
  messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || "78296187267",
  appId: process.env.FIREBASE_APP_ID || "1:190612292867:android:d12f2aa79d5231ab711536",
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const auth = getAuth(app);

// Intentar inicio de sesión anónimo para que clientes no autenticados puedan escribir si las reglas lo permiten
signInAnonymously(auth).catch((err) => {
  // Error típico: la autenticación anónima no está habilitada en la consola de Firebase
  // Mantener una advertencia no fatal para que la app siga funcionando cuando esté permitido
  // y para permitir que otros flujos de autenticación sigan funcionando si se implementan.
  // eslint-disable-next-line no-console
  console.warn("Inicio anónimo fallido:", err && err.message ? err.message : err);
});

export default app;