// Borra la base de datos y las fotos subidas, y vuelve a cargar los datos de demostración.
// Uso: npm run reset   (útil antes de grabar el video o de una prueba de usabilidad)
const fs = require('node:fs');
const path = require('node:path');

const data = path.join(__dirname, '..', 'data');
for (const f of ['agrimarket.db', 'agrimarket.db-wal', 'agrimarket.db-shm']) fs.rmSync(path.join(data, f), { force: true });
fs.rmSync(path.join(data, 'uploads'), { recursive: true, force: true });

const { abrir } = require('./db');
const { sembrar } = require('./seed');
const db = abrir(path.join(data, 'agrimarket.db'));
sembrar(db);
db.close();
console.log('Listo: la base de datos quedó como recién instalada, con los datos de demostración.');
