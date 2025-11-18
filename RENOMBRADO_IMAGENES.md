# Sistema de Renombrado de Imágenes

## 📋 Descripción

Este sistema permite que las imágenes subidas al servidor se guarden con nombres descriptivos que incluyen información del marcador, facilitando su identificación y descarga con el nombre correcto.

## 🎯 Características

### 1. **Nombres Descriptivos**
Las imágenes se renombran automáticamente usando el siguiente formato:

```
{prefijo}_{calle}_{titulo}_{timestamp}_{indice}.{extension}
```

**Componentes del nombre:**
- **prefijo**: `marcador_{id}` (si existe) o `nuevo` (si es nuevo)
- **calle**: Número/nombre de calle sanitizado (solo letras y números)
- **titulo**: Título del marcador sanitizado (solo letras y números)
- **timestamp**: Marca de tiempo Unix para garantizar unicidad
- **indice**: `_foto1`, `_foto2`, `_foto3` (opcional, según el índice de la foto)
- **extension**: `jpg`, `png`, `webp`, etc. (detectada automáticamente)

### 2. **Ejemplos de Nombres Generados**

#### Para un marcador existente con ID 25, calle "Av Rivadavia 1234" y título "Poste 123":
```
marcador_25_Av_Rivadavia_1234_Poste_123_1731600000000_foto1.jpg
marcador_25_Av_Rivadavia_1234_Poste_123_1731600000000_foto2.jpg
marcador_25_Av_Rivadavia_1234_Poste_123_1731600000000_foto3.jpg
```

#### Para un marcador nuevo con calle "San Martin 567" y título "Luminaria Principal":
```
nuevo_San_Martin_567_Luminaria_Principal_1731600000000_foto1.jpg
nuevo_San_Martin_567_Luminaria_Principal_1731600000000_foto2.jpg
```

#### Para un marcador sin calle ni título:
```
marcador_47_sin_titulo_1731600000000_foto1.jpg
```

#### Para un marcador con calle pero sin título:
```
marcador_47_Belgrano_450_sin_titulo_1731600000000_foto1.jpg
```

## 🔧 Implementación Técnica

### Backend (Node.js/Express)

El endpoint `/upload-base64` ahora acepta parámetros adicionales:

```javascript
app.post('/upload-base64', async (req, res) => {
  const { 
    content,           // Base64 de la imagen (requerido)
    markerId,          // ID del marcador (opcional)
    markerTitle,       // Título del marcador (opcional)
    photoIndex,        // Índice de la foto 0, 1, 2 (opcional)
    streetNumber       // Número/nombre de calle (opcional)
  } = req.body;
  
  // Genera nombre descriptivo
  const markerPrefix = markerId ? `marcador_${markerId}` : 'nuevo';
  const streetPart = streetNumber ? `_${sanitize(streetNumber)}` : '';
  const titlePart = sanitize(markerTitle || 'sin_titulo');
  const indexPart = photoIndex !== undefined ? `_foto${photoIndex + 1}` : '';
  const finalFilename = `${markerPrefix}${streetPart}_${titlePart}_${timestamp}${indexPart}.${ext}`;
  
  // ... guarda el archivo y devuelve URL
});
```

**Función de sanitización:**
```javascript
const sanitize = (str) => (str || '')
  .replace(/[^a-zA-Z0-9]/g, '_')  // Reemplaza caracteres especiales
  .substring(0, 30);               // Limita a 30 caracteres
```

### Frontend (React Native)

#### 1. **Servicio de Upload (mediaService.ts)**
```typescript
export const uploadBase64ToBackend = async (
  dataUrl: string, 
  filename: string, 
  endpoint: string,
  markerId?: number,        // ← Nuevo
  markerTitle?: string,     // ← Nuevo
  photoIndex?: number,      // ← Nuevo
  streetNumber?: string     // ← Nuevo
): Promise<any> => {
  const body = { 
    filename, 
    content: dataUrl,
    markerId,      // ← Se envía al backend
    markerTitle,   // ← Se envía al backend
    photoIndex,    // ← Se envía al backend
    streetNumber   // ← Se envía al backend
  };
  // ... resto del código
};
```

#### 2. **ImageUploader**
```typescript
export async function convertAndOptionallyUpload(
  uri: string, 
  options?: { 
    uploadEndpoint?: string;
    filename?: string;
    markerId?: number;        // ← Nuevo
    markerTitle?: string;     // ← Nuevo
    photoIndex?: number;      // ← Nuevo
    streetNumber?: string;    // ← Nuevo
  }
) {
  // ... convierte y sube con los parámetros adicionales
}
```

#### 3. **Controller (useMarkersController.ts)**
```typescript
// Al crear un marcador
const url = await convertAndOptionallyUpload(uri, { 
  uploadEndpoint: endpoint, 
  filename,
  markerTitle: marker.title,    // ← Envía el título
  streetNumber: marker.streetNumber,  // ← Envía la calle
  photoIndex: i                 // ← Envía el índice
});

// Al actualizar un marcador
const url = await convertAndOptionallyUpload(uri, { 
  uploadEndpoint: endpoint, 
  filename,
  markerId: hasServerId ? idNum : undefined,  // ← Envía el ID
  markerTitle: marker.title,                  // ← Envía el título
  streetNumber: marker.streetNumber,          // ← Envía la calle
  photoIndex: i                               // ← Envía el índice
});
```

## 📥 Descarga con Nombre Original

El servidor configura los headers HTTP para que las imágenes se descarguen con su nombre:

```javascript
app.use('/uploads', (req, res, next) => {
  const filename = path.basename(req.path);
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
  res.setHeader('Content-Type', 'image/jpeg');
  next();
}, express.static(path.join(__dirname, 'uploads')));
```

**Resultado:**
- Al hacer clic derecho → "Guardar imagen como...", el navegador sugerirá el nombre descriptivo
- Al descargar mediante código, el nombre se preserva

## 🎨 Ventajas del Sistema

### ✅ Organización
- Nombres descriptivos en lugar de timestamps aleatorios
- Fácil identificación visual en el servidor

### ✅ Trazabilidad
- Cada foto incluye el ID del marcador (si existe)
- El título del marcador está en el nombre del archivo
- El índice permite saber qué foto es (1, 2 o 3)

### ✅ Compatibilidad
- Funciona con cualquier cliente HTTP
- No requiere metadata adicional
- Compatible con navegadores, apps móviles, etc.

### ✅ Búsqueda
- Puedes buscar fotos por ID: `marcador_25_*`
- Puedes buscar por calle: `*San_Martin_567*`
- Puedes buscar por título: `*Poste_123*`
- Puedes filtrar por fecha usando el timestamp

## 🔍 Caso de Uso Ejemplo

### Escenario: Actualizar el marcador ID 42 con calle "Av San Martín 850" y título "Luminaria Principal"

1. Usuario selecciona 2 fotos desde la galería
2. El sistema procesa cada foto:
   - **Foto 1**: `marcador_42_Av_San_Mart_n_850_Luminaria_Principal_1731600000000_foto1.jpg`
   - **Foto 2**: `marcador_42_Av_San_Mart_n_850_Luminaria_Principal_1731600000050_foto2.jpg`

3. Las fotos se suben al servidor en `/uploads/`
4. El backend devuelve las URLs:
   - `http://localhost:3000/uploads/marcador_42_Av_San_Mart_n_850_Luminaria_Principal_1731600000000_foto1.jpg`
   - `http://localhost:3000/uploads/marcador_42_Av_San_Mart_n_850_Luminaria_Principal_1731600000050_foto2.jpg`

5. Estas URLs se guardan en la base de datos
6. Al descargar las imágenes, conservan el mismo nombre descriptivo

## 🚀 Próximas Mejoras Posibles

- [ ] Agregar fecha legible en el nombre: `marcador_42_Poste123_2025-11-14_foto1.jpg`
- [ ] Incluir coordenadas GPS truncadas: `marcador_42_Poste123_-34.6_-58.4_foto1.jpg`
- [ ] Agregar categoría/acción: `marcador_42_Poste123_reparacion_foto1.jpg`
- [ ] Soporte para subdirectorios por fecha: `/uploads/2025/11/marcador_42_...jpg`

## 📝 Notas Técnicas

- La sanitización elimina caracteres especiales para evitar problemas en sistemas de archivos
- El timestamp garantiza unicidad incluso si dos marcadores tienen el mismo título
- El límite de 30 caracteres en el título evita nombres de archivo excesivamente largos
- Compatible con Windows, Linux y macOS
