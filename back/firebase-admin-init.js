const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');

function initFirebase() {
  if (admin.apps && admin.apps.length) return admin;

  const {
    FIREBASE_SERVICE_ACCOUNT,
    FIREBASE_SERVICE_ACCOUNT_PATH,
    FIREBASE_STORAGE_BUCKET,
    FIREBASE_DATABASE_URL
  } = process.env;

  let serviceAccount = null;

  const looksLikeServiceAccount = (obj) => {
    if (!obj || typeof obj !== 'object') return false;
    // Indicadores comunes: type === 'service_account', o presencia de client_email + private_key + project_id
    if (obj.type === 'service_account') return true;
    if (obj.client_email && obj.private_key && obj.project_id) return true;
    return false;
  };

  if (FIREBASE_SERVICE_ACCOUNT_PATH) {
    const resolved = path.resolve(FIREBASE_SERVICE_ACCOUNT_PATH);
    if (fs.existsSync(resolved)) {
      try {
        const loaded = require(resolved);
        if (looksLikeServiceAccount(loaded)) {
          serviceAccount = loaded;
        } else {
          console.warn(`File at FIREBASE_SERVICE_ACCOUNT_PATH does not look like a service account JSON: ${resolved}`);
        }
      } catch (e) {
        console.warn(`Failed to load JSON from FIREBASE_SERVICE_ACCOUNT_PATH: ${resolved}`, e.message);
      }
    } else {
      console.warn(`FIREBASE_SERVICE_ACCOUNT_PATH set but file not found: ${resolved}`);
    }
  }

  if (!serviceAccount && FIREBASE_SERVICE_ACCOUNT) {
    try {
      const parsed = JSON.parse(FIREBASE_SERVICE_ACCOUNT);
      if (looksLikeServiceAccount(parsed)) {
        serviceAccount = parsed;
      } else {
        console.warn('FIREBASE_SERVICE_ACCOUNT env var parsed but does not look like a service account JSON');
      }
    } catch (e) {
      console.error('FIREBASE_SERVICE_ACCOUNT contains invalid JSON:', e.message);
    }
  }

  if (!serviceAccount) {
    // Intento local de último recurso (no subir credenciales al repositorio)
    const fallback = path.join(__dirname, 'firebase', 'keys');
    try {
      const files = fs.readdirSync(fallback).filter(f => f.endsWith('.json'));
      // preferir archivos que parezcan cuentas de servicio
      for (const f of files) {
        try {
          const candidate = require(path.join(fallback, f));
          if (looksLikeServiceAccount(candidate)) {
            serviceAccount = candidate;
            console.warn('Using local service account from', f);
            break;
          }
        } catch (e) {
            // ignorar JSON inválido
        }
      }
      if (!serviceAccount && files.length) {
        console.warn('Se encontraron archivos JSON en la carpeta keys pero ninguno parecía una cuenta de servicio. Archivos:', files);
      }
    } catch (e) {
      // ignorar
    }
  }

  const initOptions = {};
  if (serviceAccount) initOptions.credential = admin.credential.cert(serviceAccount);
  if (FIREBASE_DATABASE_URL) initOptions.databaseURL = FIREBASE_DATABASE_URL;
  if (FIREBASE_STORAGE_BUCKET) {
    initOptions.storageBucket = FIREBASE_STORAGE_BUCKET;
  } else {
    // Intentar obtener por último recurso el storage bucket de un google-services.json local
    try {
      const gsPath = path.join(__dirname, 'firebase', 'keys', 'google-services.json');
      if (fs.existsSync(gsPath)) {
        const gs = require(gsPath);
        if (gs && gs.project_info && gs.project_info.storage_bucket) {
          initOptions.storageBucket = gs.project_info.storage_bucket;
          console.warn('Using storageBucket from local google-services.json:', initOptions.storageBucket);
        }
      }
    } catch (e) {
      // ignorar
    }
  }

  admin.initializeApp(initOptions);
  return admin;
}

module.exports = initFirebase;
