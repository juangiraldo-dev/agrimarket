// AgriMarket — servidor del MVP (Actividad 3)
// Frontend: HTML5 + CSS + JavaScript (carpeta public/)
// Backend: Node.js + Express (API REST en /api)
// Datos: SQLite (archivo data/agrimarket.db) y fotos en data/uploads/
const path = require('node:path');
const express = require('express');
const { abrir } = require('./src/db');
const { crearApi, ErrorApi } = require('./src/api');
const { ErrorFoto } = require('./src/imagenes');
const { sembrar, CLAVE_DEMO } = require('./src/seed');

function crearApp({ archivoDb, carpetaFotos, datosDemo = true } = {}) {
  archivoDb = archivoDb || path.join(__dirname, 'data', 'agrimarket.db');
  carpetaFotos = carpetaFotos || path.join(__dirname, 'data', 'uploads');
  const db = abrir(archivoDb);
  if (datosDemo) sembrar(db);

  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('X-Frame-Options', 'DENY');
    res.set('Referrer-Policy', 'same-origin');
    next();
  });
  app.use(express.json({ limit: '8mb' })); // las fotos llegan en base64

  app.use('/api', crearApi({ db, carpetaFotos }));
  app.use('/uploads', express.static(carpetaFotos, { maxAge: '7d' }));
  app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));
  app.use((req, res) => res.status(404).sendFile(path.join(__dirname, 'public', '404.html')));

  // Manejo central de errores: siempre responde un mensaje en lenguaje claro.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof ErrorApi) return res.status(err.estado).json({ error: err.message, campo: err.campo });
    if (err instanceof ErrorFoto) return res.status(400).json({ error: err.message, campo: 'foto' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'La foto es muy pesada. Usa una de menos de 3 MB.', campo: 'foto' });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Los datos enviados no son válidos.' });
    console.error(err);
    res.status(500).json({ error: 'Ocurrió un problema en el servidor. Intenta de nuevo en un momento.' });
  });

  return { app, db };
}

if (require.main === module) {
  const PUERTO = Number(process.env.PORT) || 3000;
  const { app } = crearApp();
  app.listen(PUERTO, () => {
    console.log('\n  AgriMarket está funcionando');
    console.log(`  Abre en el navegador: http://localhost:${PUERTO}\n`);
    console.log(`  Cuentas de demostración (contraseña: ${CLAVE_DEMO})`);
    console.log('   - Productor:  hernan@agrimarket.co');
    console.log('   - Compradora: laura@agrimarket.co\n');
    console.log('  Para detener el servidor presiona Ctrl + C\n');
  });
}

module.exports = { crearApp };
