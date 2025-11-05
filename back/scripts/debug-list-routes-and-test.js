const http = require('http');

// Requerir el servidor (esto arrancará la aplicación Express)
require('..');

function listRoutes() {
  const app = global.__APP;
  if (!app || !app._router) {
    console.error('No se encontró app o router en global.__APP');
    return;
  }
  console.log('--- ROUTES ---');
  app._router.stack.forEach((r) => {
    if (r.route && r.route.path) {
      const methods = Object.keys(r.route.methods).join(',').toUpperCase();
      console.log(`${methods} ${r.route.path}`);
    }
  });
  console.log('--------------');
}

function doPostTest() {
  const data = JSON.stringify({ filename: 'test-small.png', content: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGNgYAAAAAMAASsJTYQAAAAASUVORK5CYII=' });
  const req = http.request({ hostname: 'localhost', port: 3000, path: '/upload-base64', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } }, (res) => {
    let b = '';
    res.on('data', (c) => b += c);
    res.on('end', () => {
      console.log('POST STATUS', res.statusCode);
      console.log('POST BODY', b);
      process.exit(0);
    });
  });
  req.on('error', (e) => {
    console.error('request error', e);
    process.exit(1);
  });
  req.write(data);
  req.end();
}

// Esperar un momento para que el servidor registre las rutas
setTimeout(() => {
  listRoutes();
  doPostTest();
}, 700);
