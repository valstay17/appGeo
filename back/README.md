# Backend - AppGeo

Backend con Express + Prisma + MySQL para gestionar marcadores geográficos.

## 🐳 Docker Setup (Recomendado)

### Requisitos
- Docker Desktop
- Docker Compose

### Arquitectura
```
├── docker-compose.yml    # Orquestación de servicios
├── Dockerfile           # Imagen del backend Node.js
├── .dockerignore        # Archivos excluidos del build
└── prisma/
    ├── schema.prisma    # Esquema de base de datos
    └── migrations/      # Historial de migraciones
```

### Servicios

**`db` (MySQL 8.0)**
- Puerto: `3307:3306` (host:container)
- Usuario: `root`
- Contraseña: `Root123`
- Base de datos: `appgeo`
- Volumen persistente: `db_data`
- Healthcheck: Verifica que MySQL esté listo antes de iniciar el backend

**`app` (Node.js 22)**
- Puerto: `3000:3000`
- Comando: `npm run start` (nodemon para hot-reload)
- Dependencias: Espera a que `db` esté healthy
- Volúmenes:
  - `./uploads:/app/uploads` - Persistencia de imágenes subidas

### Variables de entorno (Docker)

Definidas en `docker-compose.yml`:
```yaml
DATABASE_URL=mysql://root:Root123@db:3306/appgeo
NODE_ENV=development
```

**Nota:** El hostname `db` se resuelve internamente en la red Docker.

### Comandos

#### Iniciar servicios
```bash
docker compose up -d
```

#### Ver logs en tiempo real
```bash
docker compose logs -f
docker compose logs -f app  # Solo backend
docker compose logs -f db   # Solo MySQL
```

#### Detener servicios
```bash
docker compose down
```

#### Detener y eliminar volúmenes (⚠️ borra la base de datos)
```bash
docker compose down -v
```

#### Reconstruir tras cambios en código
```bash
docker compose up -d --build
```

#### Reconstruir desde cero (limpia cache)
```bash
docker compose build --no-cache
docker compose up -d
```

#### Verificar estado de servicios
```bash
docker compose ps
```

#### Ejecutar comandos dentro del contenedor
```bash
docker compose exec app sh                    # Shell interactivo
docker compose exec app npm install <paquete> # Instalar dependencia
docker compose exec app npx prisma studio     # Prisma Studio
```

### Migraciones de Prisma en Docker

#### Aplicar migraciones pendientes
```bash
docker compose exec app npx prisma migrate deploy
```

#### Resetear base de datos (desarrollo)
```bash
docker compose exec app npx prisma migrate reset --force
```

#### Sincronizar schema sin migraciones
```bash
docker compose exec app npx prisma db push
```

#### Ver base de datos directamente
```bash
docker compose exec db mysql -uroot -pRoot123 appgeo
```

### Troubleshooting

**Error: "Can't reach database server at `db:3306`"**
- El backend arranca antes que MySQL esté listo
- Solución: El healthcheck ya lo maneja, espera 30 segundos

**Error: "The table `Marcador` does not exist"**
- Las migraciones no se ejecutaron
- Solución: `docker compose exec app npx prisma migrate deploy`

**Error: "ports are not available: port 3306"**
- MySQL local está usando el puerto 3306
- Solución: El docker-compose usa puerto 3307 externamente

**Error: "parent snapshot does not exist"**
- Cache de Docker corrupta
- Solución:
  ```bash
  docker builder prune -f
  docker compose build --no-cache
  ```

**Cambios en código no se reflejan**
- Reconstruir imagen: `docker compose up -d --build`

### Archivos de configuración

**Dockerfile**
```dockerfile
FROM node:22-alpine          # Imagen base ligera
WORKDIR /app                 # Directorio de trabajo
COPY package*.json ./        # Copiar dependencias primero (cache)
RUN npm install              # Instalar dependencias
COPY . .                     # Copiar código fuente
RUN npx prisma generate      # Generar Prisma Client
CMD npx prisma migrate deploy && npm run start  # Migraciones + inicio
```

**docker-compose.yml**
- Define dos servicios: `db` y `app`
- Crea dos redes: `appgeo-backend` y `appgeo-frontend`
- Configura healthcheck para MySQL
- Usa `depends_on` con condición `service_healthy`

**.dockerignore**
```
node_modules    # No copiar node_modules (se instalan en build)
.env            # No copiar .env local (usa variables del compose)
uploads         # No copiar uploads locales (usa volumen)
```

---

## 💻 Desarrollo Local (Sin Docker)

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
