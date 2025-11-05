const express = require("express");
const { PrismaClient } = require("@prisma/client");
const cors = require("cors");
const shpwrite = require('shp-write');
const initFirebase = require('./firebase-admin-init');
const admin = initFirebase();

const app = express();
const prisma = new PrismaClient();

app.use(cors());

// DEBUG: registrador de peticiones (temporal) - registra método, ruta y cabeceras principales
app.use((req, res, next) => {
  console.log('[REQ]', req.method, req.path, 'headers:', {
    host: req.headers.host,
    'content-type': req.headers['content-type'],
    'content-length': req.headers['content-length'],
    'transfer-encoding': req.headers['transfer-encoding']
  });
  next();
});

// Permitir payloads JSON grandes para uploads base64 desde el cliente
app.use(express.json({ limit: '20mb' }));

app.post('/export-shapefile', async (req, res) => {
  try {
    const markers = req.body.markers;
    const geojson = {
      type: "FeatureCollection",
      features: markers.map(marker => ({
        type: "Feature",
        geometry: {
          type: "Point",
          coordinates: [Number(marker.longitude), Number(marker.latitude)]
        },
        properties: {
          id: marker.id,
          title: marker.title,
          photos: (marker.photos || []).join(';'),
          streetNumber: marker.streetNumber || "",
          poste: marker.poste || "",
          lum: marker.lum || "",
          marca: marker.marca || "",
          accion: marker.accion || "",
          observaciones: marker.observaciones || "",
          fecha: marker.fecha || ""
        }
      }))
    };
    const options = { folder: 'shapefile', types: { point: 'Marcadores' } };
    const zipBuffer = shpwrite.zip(geojson, options);

  // Normalizar zipBuffer a un Buffer de Node
    const buf = Buffer.isBuffer(zipBuffer) ? zipBuffer : Buffer.from(zipBuffer);
    const base64 = buf.toString('base64');

  // Devolver JSON con base64 para facilitar su consumo desde clientes React Native
    return res.json({ base64 });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al generar el shapefile', details: err && err.message });
  }
});


// Endpoint para consultar todos los marcadores
app.get("/marcadores", async (req, res) => {
  const marcadores = await prisma.marcador.findMany();
  // Asegura que photos se envía como arreglo
  const marcadoresConFotos = marcadores.map(m => ({
    ...m,
    photos: m.photos ? JSON.parse(m.photos) : []
  }));
  res.json(marcadoresConFotos);
});

// Endpoint para crear un marcador
app.post("/marcadores", async (req, res) => {
  console.log("Datos recibidos (POST):", req.body);
  const {
    latitude,
    longitude,
    title,
    photos,
    streetNumber,
    poste,
    lum,
    marca,
    accion,
    observaciones,
    fecha
  } = req.body;

  const nuevoMarcador = await prisma.marcador.create({
    data: {
      latitude,
      longitude,
      title,
      photos: photos ? JSON.stringify(photos) : null,
      streetNumber,
      poste,
      lum,
      marca,
      accion,
      observaciones,
      fecha: fecha ? new Date(fecha) : new Date()
    }
  });
  res.json(nuevoMarcador);
});

// Actualizar marcador por id
app.put("/marcadores/:id", async (req, res) => {
  console.log("Datos recibidos (PUT):", req.body);
  const { id } = req.params;
  const {
    latitude,
    longitude,
    title,
    photos,
    streetNumber,
    poste,
    lum,
    marca,
    accion,
    observaciones,
    fecha
  } = req.body;

  const marcadorActualizado = await prisma.marcador.update({
    where: { id: Number(id) },
    data: {
      latitude,
      longitude,
      title,
      photos: photos ? JSON.stringify(photos) : null,
      streetNumber,
      poste,
      lum,
      marca,
      accion,
      observaciones,
      fecha : fecha ? new Date(fecha) : new Date()
    }
  });
  res.json(marcadorActualizado);
});

app.listen(3000, "0.0.0.0", () => console.log("http://0.0.0.0:3000"));
//app.listen(3000, "0.0.0.0", () => console.log("http://192.168.100.170:3000"));

// Subir base64/dataURL a Firebase Storage
app.post('/upload-base64', async (req, res) => {
  const { filename, content } = req.body;
  if (!filename || !content) return res.status(400).json({ error: 'filename and content required' });
  try {
    const bucket = admin.storage().bucket();
    let base64 = content;
    let contentType = 'application/octet-stream';
    const matches = /^data:(.+);base64,(.*)$/.exec(content);
    if (matches) {
      contentType = matches[1];
      base64 = matches[2];
    }
    const buffer = Buffer.from(base64, 'base64');
    const file = bucket.file(filename);
    await file.save(buffer, { metadata: { contentType } });

  // Preferir hacer público (funciona si la política del bucket lo permite). En caso contrario usar URL firmada.
    try {
      await file.makePublic();
      const publicUrl = `https://storage.googleapis.com/${bucket.name}/${file.name}`;
      return res.json({ url: publicUrl });
    } catch (e) {
  const expires = Date.now() + 7 * 24 * 60 * 60 * 1000; // 7 días
      const [url] = await file.getSignedUrl({ action: 'read', expires });
      return res.json({ url });
    }
  } catch (err) {
    console.error('upload-base64 error', err);
    return res.status(500).json({ error: 'upload failed', details: err.message });
  }
});

// Guardar marcador en Firestore (admin SDK)
app.post('/markers', async (req, res) => {
  const marker = req.body || {};
  // Basic validation
  if (marker.latitude == null || marker.longitude == null) {
    return res.status(400).json({ error: 'marker with latitude and longitude required' });
  }

  // Map and sanitize expected fields
  const toNumber = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };

  const mapped = {
    latitude: toNumber(marker.latitude),
    longitude: toNumber(marker.longitude),
    title: typeof marker.title === 'string' ? marker.title.trim() : '',
    photos: Array.isArray(marker.photos) ? marker.photos.filter(p => typeof p === 'string') : [],
    streetNumber: marker.streetNumber != null ? String(marker.streetNumber) : null,
    poste: marker.poste != null ? String(marker.poste) : null,
    lum: marker.lum != null ? String(marker.lum) : null,
    marca: marker.marca != null ? String(marker.marca) : null,
    accion: marker.accion != null ? String(marker.accion) : null,
    observaciones: marker.observaciones != null ? String(marker.observaciones) : null,
    fecha: null,
  };

  // Validate numeric coords
  if (mapped.latitude === null || mapped.longitude === null) {
    return res.status(400).json({ error: 'latitude and longitude must be numbers' });
  }

  // Parse optional fecha
  if (marker.fecha) {
    const d = new Date(marker.fecha);
    if (!isNaN(d.getTime())) mapped.fecha = d;
  }

  try {
    const db = admin.firestore();
    const docData = {
      ...mapped,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    const docRef = await db.collection('markers').add(docData);
    const snap = await docRef.get();
    return res.json({ id: docRef.id, data: snap.data() });
  } catch (err) {
    console.error('markers save error', err);
    return res.status(500).json({ error: 'failed to save marker', details: err.message });
  }
});

// Listar marcadores desde Firestore (admin SDK)
app.get('/markers', async (req, res) => {
  try {
    const db = admin.firestore();
    const snaps = await db.collection('markers').orderBy('createdAt', 'desc').get();
    const items = snaps.docs.map((d) => ({ id: d.id, ...d.data() }));
    return res.json(items);
  } catch (err) {
    console.error('markers list error', err);
    return res.status(500).json({ error: 'failed to list markers', details: err.message });
  }
});

// Actualizar un marcador en Firestore (admin SDK)
app.put('/markers/:id', async (req, res) => {
  const id = req.params.id;
  const marker = req.body || {};
  try {
    const db = admin.firestore();
    const docRef = db.collection('markers').doc(String(id));
    const updateData = {
      ...marker,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    await docRef.update(updateData);
    const snap = await docRef.get();
    return res.json({ id: snap.id, data: snap.data() });
  } catch (err) {
    console.error('markers update error', err);
    return res.status(500).json({ error: 'failed to update marker', details: err.message });
  }
});

// Eliminar un marcador de Firestore (admin SDK)
app.delete('/markers/:id', async (req, res) => {
  const id = req.params.id;
  try {
    const db = admin.firestore();
    await db.collection('markers').doc(String(id)).delete();
    return res.json({ ok: true });
  } catch (err) {
    console.error('markers delete error', err);
    return res.status(500).json({ error: 'failed to delete marker', details: err.message });
  }
});



// DEBUG: listar rutas registradas (temporal)
try {
  if (app && app._router && app._router.stack) {
    console.log('Registered routes:');
    app._router.stack.forEach((r) => {
      if (r.route && r.route.path) {
        const methods = Object.keys(r.route.methods).join(',').toUpperCase();
        console.log(`${methods} ${r.route.path}`);
      }
    });
  }
} catch (e) {
  console.warn('Could not list routes:', e && e.message);
}

// exponer la app para scripts de depuración
try {
  global.__APP = app;
} catch (e) {
  // ignorar
}
