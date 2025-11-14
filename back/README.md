# Backend - AppGeo

Backend con Express + Prisma + MySQL para gestionar marcadores geográficos.

## Configuración

### Requisitos
- Node.js 18+
- MySQL 8.0+

### Variables de entorno (.env)

```env
DATABASE_URL="mysql://root:Root123@localhost:3306/appgeo"
```

### Instalación

```bash
npm install
npx prisma generate
```

### Crear base de datos y tabla

1. Crea la base de datos en MySQL:
```sql
CREATE DATABASE appgeo;
```

2. Ejecuta la migración de Prisma:
```bash
npx prisma migrate dev --name init
```

### Iniciar servidor

```bash
node index.js
```

El servidor estará disponible en `http://0.0.0.0:3000`

## Endpoints

### Marcadores (Prisma)

- `GET /marcadores` - Listar todos los marcadores
- `POST /marcadores` - Crear un marcador
- `PUT /marcadores/:id` - Actualizar un marcador

### Upload de imágenes

- `POST /upload-base64` - Subir imagen en base64 y guardarla en el servidor
  - Body: `{ filename: string, content: string }` (content puede ser data URL o base64 puro)
  - Response: `{ url: string }` (URL para acceder a la imagen)

### Exportación

- `POST /export-shapefile` - Exportar marcadores a shapefile
  - Body: `{ markers: Marker[] }`
  - Response: `{ base64: string }` (ZIP con archivos .shp, .shx, .dbf, .prj)

### Archivos estáticos

- `GET /uploads/:filename` - Acceder a imágenes subidas

## Estructura de datos

### Marcador (Prisma)

```typescript
{
  id: number
  latitude: number
  longitude: number
  title?: string
  photos?: string[] // Array de URLs o data URLs base64
  streetNumber?: string
  poste?: string
  lum?: string
  marca?: string
  accion?: string
  observaciones?: string
  fecha: Date
}
```

## Almacenamiento de imágenes

Las imágenes se guardan en:
- **Sistema de archivos**: `back/uploads/` (archivos físicos)
- **Base de datos MySQL**: Solo se guardan las URLs en el campo `photos` (tipo JSON)

Cuando el frontend envía una imagen base64 al endpoint `/upload-base64`:
1. El backend guarda la imagen en `uploads/`
2. Devuelve la URL: `http://192.168.100.170:3000/uploads/filename.jpg`
3. El frontend guarda esa URL en el campo `photos` del marcador
4. MySQL solo almacena un JSON con URLs, no base64 completo

## Notas

- La carpeta `uploads/` se crea automáticamente si no existe
- Ajusta la IP `192.168.100.170` en el código si tu máquina tiene otra IP local
- Para producción, considera usar un CDN o servicio de almacenamiento externo
