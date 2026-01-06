const express = require("express");
const { PrismaClient } = require("@prisma/client");
const cors = require("cors");
const shpwrite = require('shp-write');
const fs = require('fs');
const path = require('path');
let shpParse = null; // cargaremos shpjs bajo demanda

const app = express();
const prisma = new PrismaClient();

app.use(cors());

// Warm-up con reintentos: esperar a que la DB esté lista al arrancar
async function waitForDb(maxRetries = 20, delayMs = 2000) {
  for (let i = 1; i <= maxRetries; i++) {
    try {
      await prisma.$connect();
      await prisma.$queryRaw`SELECT 1`;
      console.log('[DB] Conectada y lista');
      return;
    } catch (e) {
      console.error(`[DB] intento ${i}/${maxRetries} falló:`, e && e.message ? e.message : e);
      if (i === maxRetries) {
        console.error('[DB] No se pudo conectar tras reintentos');
        return;
      }
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}

waitForDb();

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

// Servir archivos estáticos desde la carpeta uploads
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Healthcheck simple
app.get('/health', (req, res) => res.json({ ok: true }));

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
  try {
    const marcadores = await prisma.marcador.findMany();
    // Asegura que photos se envía como arreglo (columna JSON en MySQL)
    const marcadoresConFotos = marcadores.map(m => ({
      ...m,
      photos: Array.isArray(m.photos) ? m.photos : (m.photos ?? [])
    }));
    res.json(marcadoresConFotos);
  } catch (e) {
    console.error('GET /marcadores error', e && e.message);
    res.status(500).json({ error: 'Error al listar marcadores' });
  }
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

  try {
    // Validación básica
    if (latitude === undefined || longitude === undefined) {
      console.error('POST /marcadores: latitude o longitude faltantes');
      return res.status(400).json({ error: 'latitude y longitude son requeridos' });
    }

    const nuevoMarcador = await prisma.marcador.create({
      data: {
        latitude: Number(latitude),
        longitude: Number(longitude),
        title: title || '',
        photos: Array.isArray(photos) ? photos : (photos ?? []),
        streetNumber: streetNumber || null,
        poste: poste || null,
        lum: lum || null,
        marca: marca || null,
        accion: accion || null,
        observaciones: observaciones || null,
        fecha: fecha ? new Date(fecha) : new Date()
      }
    });
    res.json(nuevoMarcador);
  } catch (e) {
    console.error('POST /marcadores error completo:', e);
    console.error('Stack:', e && e.stack);
    res.status(500).json({ error: 'Error al crear marcador', details: e && e.message });
  }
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

  try {
    const marcadorActualizado = await prisma.marcador.update({
      where: { id: Number(id) },
      data: {
        latitude,
        longitude,
        title,
        photos: Array.isArray(photos) ? photos : (photos ?? []),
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
  } catch (e) {
    console.error('PUT /marcadores error', e && e.message);
    res.status(500).json({ error: 'Error al actualizar marcador' });
  }
});

// Eliminar marcador por id
app.delete("/marcadores/:id", async (req, res) => {
  const { id } = req.params;
  try {
    await prisma.marcador.delete({ where: { id: Number(id) } });
    return res.json({ ok: true });
  } catch (e) {
    console.error('DELETE /marcadores error', e && e.message);
    // Si no existe, devolver 404 coherente
    if (e && e.code === 'P2025') {
      return res.status(404).json({ error: 'Marcador no encontrado' });
    }
    return res.status(500).json({ error: 'Error al eliminar marcador' });
  }
});

// Endpoint para subir imágenes base64 y guardarlas en el servidor
app.post('/upload-base64', async (req, res) => {
  const { filename, content } = req.body;
  
  if (!filename || !content) {
    return res.status(400).json({ error: 'filename y content son requeridos' });
  }

  try {
    // Extraer el base64 del data URL si viene en ese formato
    let base64Data = content;
    let mimeType = 'image/jpeg';
    
    const matches = /^data:(.+);base64,(.*)$/.exec(content);
    if (matches) {
      mimeType = matches[1];
      base64Data = matches[2];
    }

    // Determinar extensión según mime type
    let ext = 'jpg';
    if (mimeType.includes('png')) ext = 'png';
    else if (mimeType.includes('webp')) ext = 'webp';
    else if (mimeType.includes('gif')) ext = 'gif';

    // Generar nombre único para el archivo
    const uniqueFilename = `${Date.now()}_${filename}`.replace(/[^a-zA-Z0-9._-]/g, '_');
    const finalFilename = uniqueFilename.endsWith(`.${ext}`) ? uniqueFilename : `${uniqueFilename}.${ext}`;
    
    // Crear directorio uploads si no existe
    const uploadsDir = path.join(__dirname, 'uploads');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    // Guardar el archivo
    const filePath = path.join(uploadsDir, finalFilename);
    const buffer = Buffer.from(base64Data, 'base64');
    fs.writeFileSync(filePath, buffer);

  // Devolver la URL para acceder a la imagen, usando el host de la petición
  const host = req.get('host');
  const protocol = (req.headers['x-forwarded-proto'] || req.protocol || 'http');
  const baseUrl = `${protocol}://${host}`;
  const url = `${baseUrl}/uploads/${finalFilename}`;
    
    res.json({ url });
  } catch (err) {
    console.error('Error en upload-base64:', err);
    res.status(500).json({ error: 'Error al guardar la imagen', details: err.message });
  }
});

// Importar shapefile ZIP (base64) y devolver markers
app.post('/import-shp', async (req, res) => {
  try {
    const { base64 } = req.body || {};
    if (!base64) {
      return res.status(400).json({ error: 'base64 es requerido' });
    }
    if (!shpParse) {
      try {
        // shpjs necesita 'self' definido (espera entorno de navegador)
        // Crear polyfill temporal para Node.js
        if (typeof self === 'undefined') {
          global.self = global;
        }
        // shpjs es un módulo ES, usar import() dinámico
        const shpModule = await import('shpjs');
        shpParse = shpModule.default || shpModule;
      } catch (e) {
        console.error('No se pudo cargar shpjs en backend:', e && e.message);
        return res.status(500).json({ error: 'shpjs no disponible en servidor' });
      }
    }

    const buf = Buffer.from(base64, 'base64');
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    let geo;
    try {
      // shpjs soporta pasar el ArrayBuffer del ZIP
      geo = await shpParse(ab);
    } catch (e) {
      console.error('Error parseando shapefile:', e && e.message);
      return res.status(400).json({ error: 'Error parseando shapefile', details: e && e.message });
    }

    const acc = [];
    const handleFeature = (feat) => {
      if (!feat || !feat.geometry) return;
      const g = feat.geometry;
      if (g.type !== 'Point' || !Array.isArray(g.coordinates)) return;
      const [lon, lat] = g.coordinates || [];
      const props = feat.properties || {};
      const photos = [];
      if (typeof props.photos === 'string') {
        photos.push(...String(props.photos).split(';').map((s) => s.trim()).filter(Boolean));
      } else if (Array.isArray(props.photos)) {
        photos.push(...props.photos.map(String));
      }
      acc.push({
        id: props.id || Date.now() * -1,
        latitude: Number(lat),
        longitude: Number(lon),
        title: props.title || props.name || '',
        photos,
        streetNumber: props.streetNumber || props.calle || '',
        poste: props.poste || '',
        lum: props.lum || '',
        marca: props.marca || '',
        accion: props.accion || '',
        observaciones: props.observaciones || '',
        fecha: props.fecha || new Date().toISOString(),
      });
    };

    if (geo && geo.type === 'FeatureCollection' && Array.isArray(geo.features)) {
      geo.features.forEach(handleFeature);
    } else if (Array.isArray(geo)) {
      geo.forEach((fc) => {
        if (fc && fc.type === 'FeatureCollection' && Array.isArray(fc.features)) {
          fc.features.forEach(handleFeature);
        }
      });
    }

    return res.json({ markers: acc });
  } catch (err) {
    console.error('Error en /import-shp:', err);
    return res.status(500).json({ error: 'Error al importar shapefile', details: err && err.message });
  }
});

// Endpoint para descargar el APK
app.get('/download/apk', (req, res) => {
  // El volumen monta ../android en /app/android dentro del contenedor
  const APK_PATH = './apk/app-release.apk';
  
  // Verificar que el archivo existe
  if (!fs.existsSync(APK_PATH)) {
    console.error('APK no encontrado en:', APK_PATH);
    return res.status(404).json({ error: 'APK no encontrado' });
  }
  
  res.download(APK_PATH, 'appgeo.apk', (err) => {
    if (err) {
      console.error('Error al descargar APK:', err);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Error al descargar el APK' });
      }
    }
  });
});

app.listen(3030, "0.0.0.0", () => {
  console.log("http://0.0.0.0:3030");
  
  // DEBUG: listar rutas registradas
  try {
    if (app && app._router && app._router.stack) {
      console.log('Rutas registradas:');
      app._router.stack.forEach((r) => {
        if (r.route && r.route.path) {
          const methods = Object.keys(r.route.methods).join(',').toUpperCase();
          console.log(`  ${methods} ${r.route.path}`);
        }
      });
    }
  } catch (e) {
    console.warn('Could not list routes:', e && e.message);
  }
});

// exponer la app para scripts de depuración
try {
  global.__APP = app;
} catch (e) {
  // ignorar
}
