// Listas fijas del MVP. El frontend las pide a GET /api/catalogos,
// así la información vive en un solo lugar.

const CATEGORIAS = [
  { id: 'frutas', nombre: 'Frutas' },
  { id: 'verduras', nombre: 'Verduras' },
  { id: 'lacteos', nombre: 'Lácteos' },
  { id: 'granos', nombre: 'Granos' },
];

const UNIDADES = [
  { id: 'kg', singular: 'kilo', plural: 'kilos', corta: 'kg' },
  { id: 'libra', singular: 'libra', plural: 'libras', corta: 'libra' },
  { id: 'docena', singular: 'docena', plural: 'docenas', corta: 'docena' },
  { id: 'unidad', singular: 'unidad', plural: 'unidades', corta: 'unidad' },
];

// Municipios del piloto (Risaralda), los mismos del prototipo de la Actividad 2.
const MUNICIPIOS = ['Dosquebradas', 'Marsella', 'Pereira', 'Santa Rosa de Cabal'];

// Motivos rápidos de rechazo (el comprador ve el motivo en "Mis solicitudes").
const MOTIVOS_RECHAZO = [
  'No alcanzo a entregar en esa zona',
  'Ya no tengo suficiente producto',
  'No puedo entregar en la fecha que pide',
];

module.exports = { CATEGORIAS, UNIDADES, MUNICIPIOS, MOTIVOS_RECHAZO };
