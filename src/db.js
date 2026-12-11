// Capa de datos: SQLite integrado en Node.js (módulo node:sqlite).
// No requiere instalar un motor de base de datos aparte.
let DatabaseSync;
try {
  ({ DatabaseSync } = require('node:sqlite'));
} catch (e) {
  console.error('\nAgriMarket necesita Node.js 22.13 o superior (versión LTS recomendada).');
  console.error('Descárgalo en https://nodejs.org y vuelve a ejecutar "npm start".\n');
  process.exit(1);
}
const fs = require('node:fs');
const path = require('node:path');

const ESQUEMA = `
CREATE TABLE IF NOT EXISTS usuarios (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  rol               TEXT    NOT NULL CHECK (rol IN ('productor', 'comprador')),
  nombre            TEXT    NOT NULL,
  celular           TEXT    NOT NULL,
  correo            TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  clave_hash        TEXT    NOT NULL,
  municipio         TEXT    NOT NULL,
  finca             TEXT,
  descripcion       TEXT,
  foto              TEXT,
  foto_finca        TEXT,
  aviso_whatsapp    INTEGER NOT NULL DEFAULT 1,
  autoriza_datos_en TEXT    NOT NULL,
  creado_en         TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS productos (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  productor_id     INTEGER NOT NULL REFERENCES usuarios(id),
  nombre           TEXT    NOT NULL,
  nombre_busqueda  TEXT    NOT NULL,
  categoria        TEXT    NOT NULL CHECK (categoria IN ('frutas', 'verduras', 'lacteos', 'granos')),
  unidad           TEXT    NOT NULL CHECK (unidad IN ('kg', 'libra', 'docena', 'unidad')),
  precio           INTEGER NOT NULL CHECK (precio > 0),
  cantidad         INTEGER NOT NULL CHECK (cantidad >= 0),
  descripcion      TEXT,
  foto             TEXT    NOT NULL,
  estado           TEXT    NOT NULL DEFAULT 'publicado' CHECK (estado IN ('publicado', 'pausado', 'eliminado')),
  creado_en        TEXT    NOT NULL DEFAULT (datetime('now')),
  actualizado_en   TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_productos_estado_categoria ON productos (estado, categoria);
CREATE INDEX IF NOT EXISTS idx_productos_productor ON productos (productor_id);

CREATE TABLE IF NOT EXISTS solicitudes (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  producto_id     INTEGER NOT NULL REFERENCES productos(id),
  comprador_id    INTEGER NOT NULL REFERENCES usuarios(id),
  cantidad        INTEGER NOT NULL CHECK (cantidad > 0),
  mensaje         TEXT,
  estado          TEXT    NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aceptada', 'rechazada')),
  motivo_rechazo  TEXT,
  creado_en       TEXT    NOT NULL DEFAULT (datetime('now')),
  respondido_en   TEXT
);
CREATE INDEX IF NOT EXISTS idx_solicitudes_producto ON solicitudes (producto_id, estado);
CREATE INDEX IF NOT EXISTS idx_solicitudes_comprador ON solicitudes (comprador_id);

CREATE TABLE IF NOT EXISTS sesiones (
  token       TEXT    PRIMARY KEY,
  usuario_id  INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  expira_en   TEXT    NOT NULL
);
`;

// Texto en minúsculas y sin tildes: "Fríjol" y "frijol" encuentran lo mismo.
function normalizar(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

function abrir(archivo) {
  if (archivo !== ':memory:') fs.mkdirSync(path.dirname(archivo), { recursive: true });
  const db = new DatabaseSync(archivo);
  db.exec('PRAGMA foreign_keys = ON;');
  if (archivo !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
  db.exec(ESQUEMA);
  return db;
}

// Ejecuta varias operaciones como una sola transacción.
function transaccion(db, fn) {
  db.exec('BEGIN');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

module.exports = { abrir, normalizar, transaccion };
