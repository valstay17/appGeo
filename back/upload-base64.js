// back/upload-base64.js (servidor auxiliar para subir base64 a Firebase Storage)
const express = require('express');
const bodyParser = require('body-parser');
const admin = require('firebase-admin');

const app = express();
app.use(bodyParser.json({ limit: '10mb' })); // aumentar según tamaño esperado

// Inicializar firebase-admin from env var with SERVICE ACCOUNT JSON string:
const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT; // JSON string
if (!serviceAccountJson) {
  console.error('FIREBASE_SERVICE_ACCOUNT no configurado');
  process.exit(1);
}
const serviceAccount = JSON.parse(serviceAccountJson);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  storageBucket: process.env.FIREBASE_STORAGE_BUCKET // ej. "my-app.appspot.com"
});
const bucket = admin.storage().bucket();

app.post('/upload-base64', async (req, res) => {
  try {
    const { filename, content } = req.body; // content = data:<mime>;base64,<base64Payload>
    if (!filename || !content) return res.status(400).json({ error: 'missing fields' });

    const matches = content.match(/^data:(.+);base64,(.+)$/);
    if (!matches) return res.status(400).json({ error: 'invalid data url' });

    const mimeType = matches[1];
    const base64Data = matches[2];
    const buffer = Buffer.from(base64Data, 'base64');

    const file = bucket.file(`images/${Date.now()}_${filename}`);
    await file.save(buffer, {
      metadata: { contentType: mimeType },
      public: true // opcional: hace público el objeto; en produccion prefiere URLs firmadas o reglas seguras
    });

    // URL pública simple:
    const publicUrl = `https://storage.googleapis.com/${bucket.name}/${file.name}`;

    return res.json({ url: publicUrl, path: file.name });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log('upload server listening on', PORT));