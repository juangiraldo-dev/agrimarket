// Datos de demostración: los mismos productores, compradores y productos del
// prototipo de la Actividad 2, para que el MVP se pueda recorrer desde el primer arranque.
// Todas las cuentas de demostración usan la contraseña "campo123".
// Los celulares son ficticios (300 000 000X): para probar WhatsApp, cambia el tuyo en "Mi perfil".
const bcrypt = require('bcryptjs');
const { normalizar } = require('./db');

const CLAVE_DEMO = 'campo123';

const PRODUCTORES = [
  {
    clave: 'hernan',
    nombre: 'Hernán Gómez',
    correo: 'hernan@agrimarket.co',
    celular: '3000000001',
    municipio: 'Santa Rosa de Cabal',
    finca: 'Finca La Esperanza',
    descripcion: 'Cultivo aguacate, tomate y mazorca en tres hectáreas, sin intermediarios. Entrego en Santa Rosa y Dosquebradas los sábados.',
    foto_finca: 'img/finca.svg',
    meses: 4,
  },
  {
    clave: 'marleny',
    nombre: 'Marleny Restrepo',
    correo: 'marleny@agrimarket.co',
    celular: '3000000002',
    municipio: 'Marsella',
    finca: 'Finca El Roble',
    descripcion: 'Hago queso campesino con la leche de mis vacas y cultivo fríjol cargamanto. Entrego en Marsella y Pereira.',
    foto_finca: 'img/finca.svg',
    meses: 3,
  },
  {
    clave: 'luis',
    nombre: 'Luis Ángel Cardona',
    correo: 'luis@agrimarket.co',
    celular: '3000000003',
    municipio: 'Dosquebradas',
    finca: 'Finca Los Alpes',
    descripcion: 'Mora de Castilla y plátano hartón de la vereda Los Alpes. Puedo dejar los pedidos en el centro de Dosquebradas.',
    foto_finca: 'img/finca.svg',
    meses: 2,
  },
];

const COMPRADORES = [
  { clave: 'laura', nombre: 'Laura Martínez', correo: 'laura@agrimarket.co', celular: '3000000004', municipio: 'Pereira' },
  { clave: 'carlos', nombre: 'Carlos Ruiz', correo: 'carlos@agrimarket.co', celular: '3000000005', municipio: 'Dosquebradas' },
  { clave: 'ana', nombre: 'Ana Lucía Ospina', correo: 'ana@agrimarket.co', celular: '3000000006', municipio: 'Santa Rosa de Cabal' },
];

// [productor, nombre, categoría, unidad, precio, cantidad, foto, estado, descripción, días desde que se publicó]
const PRODUCTOS = [
  ['hernan', 'Aguacate Hass', 'frutas', 'kg', 5500, 40, 'img/aguacate.svg', 'publicado', 'Aguacate cosechado esta semana, de pulpa cremosa. Ideal para consumir en 3 a 5 días.', 1],
  ['hernan', 'Tomate chonto', 'verduras', 'kg', 3200, 60, 'img/tomate.svg', 'publicado', 'Tomate maduro, bueno para guisos y ensaladas.', 2],
  ['hernan', 'Mazorca tierna', 'verduras', 'unidad', 1500, 80, 'img/mazorca.svg', 'publicado', 'Mazorca tierna recién cogida, para asar o para sopa.', 3],
  ['hernan', 'Lulo', 'frutas', 'kg', 4000, 0, 'img/lulo.svg', 'pausado', 'Lulo de castilla. Se acabó la cosecha; vuelve en enero.', 20],
  ['marleny', 'Queso campesino', 'lacteos', 'libra', 16000, 25, 'img/queso.svg', 'publicado', 'Queso fresco hecho en la finca, sin conservantes.', 1],
  ['marleny', 'Fríjol cargamanto', 'granos', 'libra', 9000, 50, 'img/frijol.svg', 'publicado', 'Fríjol seco de la última cosecha, limpio y seleccionado.', 5],
  ['luis', 'Mora de Castilla', 'frutas', 'libra', 4800, 30, 'img/mora.svg', 'publicado', 'Mora para jugo, recogida el mismo día de la entrega.', 2],
  ['luis', 'Plátano hartón', 'verduras', 'kg', 2400, 120, 'img/platano.svg', 'publicado', 'Plátano verde y pintón, a elección del comprador.', 4],
];

// [comprador, producto, cantidad, mensaje, estado, horas desde que se envió, horas que tardó la respuesta, motivo]
const SOLICITUDES = [
  ['carlos', 'Aguacate Hass', 8, 'Es para el restaurante. ¿Me lo puede dejar el sábado en Dosquebradas?', 'pendiente', 2],
  ['carlos', 'Tomate chonto', 10, 'Es para un restaurante, puedo recoger en la finca.', 'pendiente', 5],
  ['ana', 'Mazorca tierna', 20, null, 'pendiente', 26],
  ['laura', 'Queso campesino', 2, 'Para el desayuno del domingo.', 'aceptada', 30, 3],
  ['laura', 'Mora de Castilla', 6, null, 'rechazada', 190, 6, 'No alcanzo a entregar en Pereira esta semana'],
  // Historial de Hernán para el "Resumen del mes" del panel
  ['laura', 'Aguacate Hass', 4, null, 'aceptada', 72, 4],
  ['ana', 'Aguacate Hass', 3, null, 'aceptada', 140, 6],
  ['carlos', 'Tomate chonto', 15, null, 'aceptada', 200, 5],
  ['ana', 'Tomate chonto', 30, 'Es para un evento.', 'rechazada', 120, 2, 'Ya no tengo suficiente producto'],
  ['laura', 'Mazorca tierna', 12, null, 'aceptada', 100, 8],
  ['carlos', 'Aguacate Hass', 6, null, 'aceptada', 24 * 20, 5],
  ['laura', 'Tomate chonto', 4, null, 'aceptada', 24 * 25, 7],
];

function sembrar(db) {
  if (db.prepare('SELECT COUNT(*) AS n FROM usuarios').get().n > 0) return false;
  const hash = bcrypt.hashSync(CLAVE_DEMO, 10);
  const ids = {};
  const insUsuario = db.prepare(
    `INSERT INTO usuarios (rol, nombre, celular, correo, clave_hash, municipio, finca, descripcion, foto_finca, aviso_whatsapp, autoriza_datos_en, creado_en)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?), datetime('now', ?))`
  );
  for (const p of PRODUCTORES) {
    const hace = `-${p.meses} months`;
    ids[p.clave] = Number(
      insUsuario.run('productor', p.nombre, p.celular, p.correo, hash, p.municipio, p.finca, p.descripcion, p.foto_finca, 1, hace, hace).lastInsertRowid
    );
  }
  for (const c of COMPRADORES) {
    ids[c.clave] = Number(insUsuario.run('comprador', c.nombre, c.celular, c.correo, hash, c.municipio, null, null, null, 0, '-1 months', '-1 months').lastInsertRowid);
  }

  const productoId = {};
  const insProducto = db.prepare(
    `INSERT INTO productos (productor_id, nombre, nombre_busqueda, categoria, unidad, precio, cantidad, foto, estado, descripcion, creado_en, actualizado_en)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?), datetime('now', ?))`
  );
  for (const [prod, nombre, cat, unidad, precio, cant, foto, estado, desc, dias] of PRODUCTOS) {
    const hace = `-${dias} days`;
    productoId[nombre] = Number(
      insProducto.run(ids[prod], nombre, normalizar(nombre), cat, unidad, precio, cant, foto, estado, desc, hace, hace).lastInsertRowid
    );
  }

  const insSolicitud = db.prepare(
    `INSERT INTO solicitudes (producto_id, comprador_id, cantidad, mensaje, estado, motivo_rechazo, creado_en, respondido_en)
     VALUES (?, ?, ?, ?, ?, ?, datetime('now', ?), CASE WHEN ? IS NULL THEN NULL ELSE datetime('now', ?) END)`
  );
  for (const [comp, prod, cant, msg, estado, horas, tardo, motivo] of SOLICITUDES) {
    const respondida = estado === 'pendiente' ? null : `-${horas - tardo} hours`;
    insSolicitud.run(productoId[prod], ids[comp], cant, msg, estado, motivo || null, `-${horas} hours`, respondida, respondida);
  }
  return true;
}

module.exports = { sembrar, CLAVE_DEMO, PRODUCTORES, COMPRADORES };
