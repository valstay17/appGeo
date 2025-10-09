const express = require("express");
const { PrismaClient } = require("@prisma/client");
const cors = require("cors");
const shpwrite = require('shp-write');

const app = express();
const prisma = new PrismaClient();

app.use(cors());
app.use(express.json());

app.post('/export-shapefile', async (req, res) => {
  try {
    const markers = req.body.markers;
    const geojson = {
      type: "FeatureCollection",
      features: markers.map(marker => ({
        type: "Feature",
        geometry: {
          type: "Point",
          coordinates: [marker.longitude, marker.latitude]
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
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename=marcadores_shapefile.zip');
    res.send(Buffer.from(zipBuffer));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al generar el shapefile' });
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

//app.listen(3000, "0.0.0.0", () => console.log("http://0.0.0.0:3000"));
app.listen(3000, "0.0.0.0", () => console.log("http://192.168.100.170:3000"));
