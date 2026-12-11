// Prueba de rendimiento del RNF-04: "las búsquedas deben responder en menos de 2 segundos con 1.000 productos".
// Crea una base temporal con 1.000 productos y mide el tiempo de respuesta real de la API de búsqueda.
// Ejecutar con: npm run rendimiento
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { crearApp } = require('../server');
const { normalizar } = require('../src/db');

const NOMBRES = ['Aguacate', 'Tomate', 'Mazorca', 'Queso', 'Fríjol', 'Mora', 'Plátano', 'Lulo', 'Guayaba', 'Papa', 'Cebolla', 'Yuca', 'Arveja', 'Naranja', 'Mango', 'Huevos', 'Café', 'Panela', 'Cilantro', 'Ahuyama'];
const CATS = ['frutas', 'verduras', 'lacteos', 'granos'];
const REPETICIONES = 50;

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agrimarket-rend-'));
  const { app, db } = crearApp({ archivoDb: path.join(dir, 'rend.db'), carpetaFotos: path.join(dir, 'uploads') });
  const productores = db.prepare("SELECT id FROM usuarios WHERE rol = 'productor'").all().map((u) => u.id);
  const ins = db.prepare(
    `INSERT INTO productos (productor_id, nombre, nombre_busqueda, categoria, unidad, precio, cantidad, foto, descripcion)
     VALUES (?, ?, ?, ?, 'kg', ?, ?, 'img/finca.svg', 'Producto de prueba de rendimiento')`
  );
  const actuales = db.prepare('SELECT COUNT(*) AS n FROM productos').get().n;
  db.exec('BEGIN');
  for (let i = actuales; i < 1000; i++) {
    const nombre = `${NOMBRES[i % NOMBRES.length]} lote ${i}`;
    ins.run(productores[i % productores.length], nombre, normalizar(nombre), CATS[i % 4], 1000 + (i % 50) * 100, 1 + (i % 90));
  }
  db.exec('COMMIT');
  const total = db.prepare('SELECT COUNT(*) AS n FROM productos').get().n;

  const servidor = await new Promise((ok) => {
    const s = app.listen(0, () => ok(s));
  });
  const base = `http://localhost:${servidor.address().port}/api/productos`;
  const consultas = {
    'Sin filtros': '',
    'Por categoría': '?cat=frutas',
    'Por nombre': '?q=aguacate',
    'Por municipio': '?mun=Marsella',
    'Nombre + categoría + municipio': '?q=mora&cat=frutas&mun=Dosquebradas',
  };
  console.log(`\nPrueba RNF-04 · ${total} productos en la base · ${REPETICIONES} repeticiones por consulta\n`);
  console.log('Consulta'.padEnd(34) + 'Resultados'.padStart(11) + 'Promedio'.padStart(11) + 'P95'.padStart(10) + 'Máximo'.padStart(10));
  let peor = 0;
  for (const [nombre, qs] of Object.entries(consultas)) {
    const tiempos = [];
    let resultados = 0;
    for (let i = 0; i < REPETICIONES; i++) {
      const t = process.hrtime.bigint();
      const r = await fetch(base + qs);
      const j = await r.json();
      tiempos.push(Number(process.hrtime.bigint() - t) / 1e6);
      resultados = j.total;
    }
    tiempos.sort((a, b) => a - b);
    const prom = tiempos.reduce((a, b) => a + b, 0) / tiempos.length;
    const p95 = tiempos[Math.floor(tiempos.length * 0.95) - 1];
    const max = tiempos[tiempos.length - 1];
    peor = Math.max(peor, max);
    console.log(nombre.padEnd(34) + String(resultados).padStart(11) + `${prom.toFixed(1)} ms`.padStart(11) + `${p95.toFixed(1)} ms`.padStart(10) + `${max.toFixed(1)} ms`.padStart(10));
  }
  console.log(`\nResultado: el peor tiempo fue ${peor.toFixed(1)} ms, ${peor < 2000 ? 'CUMPLE' : 'NO CUMPLE'} el límite de 2.000 ms.\n`);
  servidor.close();
  db.close();
  fs.rmSync(dir, { recursive: true, force: true });
})();
