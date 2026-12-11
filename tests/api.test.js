// Pruebas automatizadas de la API, organizadas por historia de usuario (criterios de aceptación del ERS).
// Ejecutar con: npm test
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { crearApp } = require('../server');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agrimarket-test-'));
let servidor, BASE;
// Foto JPEG mínima válida (1×1 px) para las pruebas de publicación
const JPG =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

before(async () => {
  const { app } = crearApp({ archivoDb: path.join(dir, 'test.db'), carpetaFotos: path.join(dir, 'uploads') });
  await new Promise((ok) => (servidor = app.listen(0, ok)));
  BASE = `http://localhost:${servidor.address().port}/api`;
});
after(() => {
  servidor.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

// Cliente HTTP que guarda la cookie de sesión, como lo hace el navegador
function cliente() {
  let cookie = '';
  return async (ruta, { metodo = 'GET', datos } = {}) => {
    const r = await fetch(BASE + ruta, {
      method: metodo,
      headers: { ...(datos ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
      body: datos ? JSON.stringify(datos) : undefined,
    });
    const c = r.headers.get('set-cookie');
    if (c) cookie = c.split(';')[0];
    return { estado: r.status, cuerpo: await r.json().catch(() => null), cookie: c };
  };
}
const ingresar = async (correo) => {
  const c = cliente();
  const r = await c('/auth/ingreso', { metodo: 'POST', datos: { correo, clave: 'campo123' } });
  assert.equal(r.estado, 200);
  return c;
};

describe('HU-01 Registro de usuarios (RF-01)', () => {
  const nuevo = { rol: 'productor', nombre: 'Rosa Valencia', celular: '300 000 0099', correo: 'rosa@correo.com', clave: 'secreta1', municipio: 'Pereira', finca: 'Villa Rosa', autoriza_datos: true };

  test('con datos válidos crea la cuenta e inicia sesión', async () => {
    const c = cliente();
    const r = await c('/auth/registro', { metodo: 'POST', datos: nuevo });
    assert.equal(r.estado, 201);
    assert.equal(r.cuerpo.usuario.rol, 'productor');
    assert.match(r.cookie, /HttpOnly/i);
    const s = await c('/auth/sesion');
    assert.equal(s.cuerpo.usuario.correo, 'rosa@correo.com');
  });
  test('si el correo ya existe, avisa en el campo correo', async () => {
    const r = await cliente()('/auth/registro', { metodo: 'POST', datos: { ...nuevo, correo: 'ROSA@correo.com' } });
    assert.equal(r.estado, 409);
    assert.equal(r.cuerpo.campo, 'correo');
    assert.match(r.cuerpo.error, /ya tiene una cuenta/);
  });
  test('rechaza celular inválido, contraseña corta y falta de autorización de datos', async () => {
    const c = cliente();
    assert.equal((await c('/auth/registro', { metodo: 'POST', datos: { ...nuevo, correo: 'a@b.co', celular: '12345' } })).cuerpo.campo, 'celular');
    assert.equal((await c('/auth/registro', { metodo: 'POST', datos: { ...nuevo, correo: 'a@b.co', clave: '123' } })).cuerpo.campo, 'clave');
    assert.equal((await c('/auth/registro', { metodo: 'POST', datos: { ...nuevo, correo: 'a@b.co', autoriza_datos: false } })).cuerpo.campo, 'autoriza');
  });
});

describe('RF-02 Ingreso y salida (RNF-05 seguridad)', () => {
  test('contraseña incorrecta da un mensaje claro sin revelar si el correo existe', async () => {
    const a = await cliente()('/auth/ingreso', { metodo: 'POST', datos: { correo: 'hernan@agrimarket.co', clave: 'mala' } });
    const b = await cliente()('/auth/ingreso', { metodo: 'POST', datos: { correo: 'nadie@x.co', clave: 'mala' } });
    assert.equal(a.estado, 401);
    assert.equal(a.cuerpo.error, b.cuerpo.error);
  });
  test('las contraseñas se guardan con hash bcrypt', async () => {
    const { DatabaseSync } = require('node:sqlite');
    const d = new DatabaseSync(path.join(dir, 'test.db'));
    const fila = d.prepare("SELECT clave_hash FROM usuarios WHERE correo = 'hernan@agrimarket.co'").get();
    d.close();
    assert.match(fila.clave_hash, /^\$2[aby]\$10\$/);
    assert.ok(!fila.clave_hash.includes('campo123'));
  });
  test('al salir, la sesión deja de valer', async () => {
    const c = await ingresar('laura@agrimarket.co');
    await c('/auth/salida', { metodo: 'POST' });
    assert.equal((await c('/mis-solicitudes')).estado, 401);
  });
  test('cada rol solo usa sus funciones', async () => {
    const comprador = await ingresar('laura@agrimarket.co');
    assert.equal((await comprador('/mis-productos')).estado, 403);
    const productor = await ingresar('hernan@agrimarket.co');
    assert.equal((await productor('/solicitudes', { metodo: 'POST', datos: { producto_id: 1, cantidad: 1 } })).estado, 403);
  });
});

describe('HU-03 Búsqueda por categoría, nombre y municipio (RF-06)', () => {
  const c = cliente();
  test('por categoría solo devuelve productos disponibles de esa categoría', async () => {
    const r = await c('/productos?cat=frutas');
    assert.ok(r.cuerpo.total > 0);
    assert.ok(r.cuerpo.productos.every((p) => p.categoria === 'frutas' && p.estado === 'publicado' && p.cantidad > 0));
    assert.ok(!r.cuerpo.productos.some((p) => p.nombre === 'Lulo')); // pausado y agotado
  });
  test('el nombre se busca sin importar tildes ni mayúsculas', async () => {
    const r = await c('/productos?q=FRIJOL');
    assert.deepEqual(r.cuerpo.productos.map((p) => p.nombre), ['Fríjol cargamanto']);
  });
  test('filtra por municipio y devuelve lista vacía si no hay resultados', async () => {
    assert.ok((await c('/productos?mun=Marsella')).cuerpo.productos.every((p) => p.municipio === 'Marsella'));
    assert.equal((await c('/productos?mun=Pereira&cat=lacteos')).cuerpo.total, 0);
  });
  test('los comodines de SQL se tratan como texto', async () => {
    assert.equal((await c('/productos?q=%25')).cuerpo.total, 0);
  });
});

describe('HU-04 Detalle del producto (RF-07)', () => {
  test('incluye foto, precio, unidad, disponibilidad, productor y municipio, sin exponer el correo', async () => {
    const r = await cliente()('/productos/1');
    const { producto: p, productor } = r.cuerpo;
    for (const k of ['foto', 'precio', 'unidad', 'cantidad', 'municipio']) assert.ok(p[k] !== undefined, k);
    assert.equal(productor.nombre, 'Hernán Gómez');
    assert.equal(productor.correo, undefined);
    assert.equal(productor.clave_hash, undefined);
  });
  test('un producto inexistente responde 404 con mensaje claro', async () => {
    const r = await cliente()('/productos/9999');
    assert.equal(r.estado, 404);
    assert.ok(r.cuerpo.error);
  });
});

describe('HU-02 Publicar producto (RF-04)', () => {
  let hernan;
  before(async () => (hernan = await ingresar('hernan@agrimarket.co')));
  const base = { nombre: 'Guayaba pera', categoria: 'frutas', unidad: 'kg', precio: '2.800', cantidad: 15, descripcion: 'Dulce' };

  test('si falta la foto u otro campo obligatorio, indica cuál', async () => {
    assert.equal((await hernan('/mis-productos', { metodo: 'POST', datos: base })).cuerpo.campo, 'foto');
    assert.equal((await hernan('/mis-productos', { metodo: 'POST', datos: { ...base, foto: JPG, nombre: ' ' } })).cuerpo.campo, 'nombre');
    assert.equal((await hernan('/mis-productos', { metodo: 'POST', datos: { ...base, foto: JPG, precio: 'abc' } })).cuerpo.campo, 'precio');
  });
  test('rechaza archivos que no son imágenes aunque digan serlo', async () => {
    const falso = 'data:image/jpeg;base64,' + Buffer.from('<script>alert(1)</script>').toString('base64');
    const r = await hernan('/mis-productos', { metodo: 'POST', datos: { ...base, foto: falso } });
    assert.equal(r.estado, 400);
    assert.equal(r.cuerpo.campo, 'foto');
  });
  test('con todo completo, aparece en su catálogo y en las búsquedas', async () => {
    const r = await hernan('/mis-productos', { metodo: 'POST', datos: { ...base, foto: JPG } });
    assert.equal(r.estado, 201);
    assert.equal(r.cuerpo.producto.precio, 2800);
    assert.match(r.cuerpo.producto.foto, /^uploads\/[a-f0-9]+\.jpg$/);
    const mios = await hernan('/mis-productos');
    assert.ok(mios.cuerpo.productos.some((p) => p.nombre === 'Guayaba pera'));
    const busq = await cliente()('/productos?q=guayaba');
    assert.equal(busq.cuerpo.total, 1);
  });
});

describe('HU-08 Editar o pausar un producto (RF-05)', () => {
  test('al pausar deja de aparecer en búsquedas pero sigue en el perfil del productor', async () => {
    const hernan = await ingresar('hernan@agrimarket.co');
    const id = (await cliente()('/productos?q=guayaba')).cuerpo.productos[0].id;
    await hernan(`/mis-productos/${id}/estado`, { metodo: 'PATCH', datos: { estado: 'pausado' } });
    assert.equal((await cliente()('/productos?q=guayaba')).cuerpo.total, 0);
    const perfil = await cliente()('/productores/1');
    assert.ok(perfil.cuerpo.productos.some((p) => p.id === id && p.estado === 'pausado'));
  });
  test('no se puede reactivar un producto agotado sin actualizar la cantidad', async () => {
    const hernan = await ingresar('hernan@agrimarket.co');
    const lulo = (await hernan('/mis-productos')).cuerpo.productos.find((p) => p.nombre === 'Lulo');
    const r = await hernan(`/mis-productos/${lulo.id}/estado`, { metodo: 'PATCH', datos: { estado: 'publicado' } });
    assert.equal(r.estado, 400);
    assert.equal(r.cuerpo.campo, 'cantidad');
  });
  test('un productor no puede modificar productos de otro', async () => {
    const marleny = await ingresar('marleny@agrimarket.co');
    const r = await marleny('/mis-productos/1', { metodo: 'PUT', datos: { nombre: 'X', categoria: 'frutas', unidad: 'kg', precio: 1, cantidad: 1 } });
    assert.equal(r.estado, 404);
  });
  test('no deja eliminar un producto con solicitudes pendientes', async () => {
    const hernan = await ingresar('hernan@agrimarket.co');
    const r = await hernan('/mis-productos/1', { metodo: 'DELETE' });
    assert.equal(r.estado, 409);
    assert.match(r.cuerpo.error, /pendiente/);
  });
});

describe('HU-05 Enviar solicitud de compra (RF-08)', () => {
  test('sin sesión pide ingresar', async () => {
    assert.equal((await cliente()('/solicitudes', { metodo: 'POST', datos: { producto_id: 1, cantidad: 1 } })).estado, 401);
  });
  test('la cantidad no puede superar la disponible', async () => {
    const laura = await ingresar('laura@agrimarket.co');
    const r = await laura('/solicitudes', { metodo: 'POST', datos: { producto_id: 1, cantidad: 41 } });
    assert.equal(r.estado, 400);
    assert.equal(r.cuerpo.campo, 'cantidad');
    assert.match(r.cuerpo.error, /entre 1 y 40/);
  });
  test('queda "pendiente", el productor la ve y no se puede duplicar', async () => {
    const laura = await ingresar('laura@agrimarket.co');
    const r = await laura('/solicitudes', { metodo: 'POST', datos: { producto_id: 1, cantidad: 3, mensaje: '¿El viernes?' } });
    assert.equal(r.estado, 201);
    assert.equal(r.cuerpo.solicitud.estado, 'pendiente');
    const hernan = await ingresar('hernan@agrimarket.co');
    const recibidas = await hernan('/solicitudes-recibidas?estado=pendiente');
    assert.ok(recibidas.cuerpo.solicitudes.some((s) => s.id === r.cuerpo.solicitud.id));
    const otra = await laura('/solicitudes', { metodo: 'POST', datos: { producto_id: 1, cantidad: 2 } });
    assert.equal(otra.estado, 409);
  });
  test('no se puede pedir un producto pausado', async () => {
    const laura = await ingresar('laura@agrimarket.co');
    const lulo = (await cliente()('/productores/1')).cuerpo.productos.find((p) => p.nombre === 'Lulo');
    assert.equal((await laura('/solicitudes', { metodo: 'POST', datos: { producto_id: lulo.id, cantidad: 1 } })).estado, 404);
  });
});

describe('HU-06 Aceptar o rechazar solicitudes (RF-09)', () => {
  test('al aceptar cambia el estado, descuenta lo vendido y el comprador lo ve', async () => {
    const hernan = await ingresar('hernan@agrimarket.co');
    const s = (await hernan('/solicitudes-recibidas?estado=pendiente')).cuerpo.solicitudes.find((x) => x.comprador === 'Laura Martínez');
    const antes = (await cliente()('/productos/1')).cuerpo.producto.cantidad;
    const r = await hernan(`/solicitudes-recibidas/${s.id}`, { metodo: 'PATCH', datos: { accion: 'aceptar' } });
    assert.equal(r.cuerpo.solicitud.estado, 'aceptada');
    assert.equal((await cliente()('/productos/1')).cuerpo.producto.cantidad, antes - s.cantidad);
    const laura = await ingresar('laura@agrimarket.co');
    assert.equal((await laura('/mis-solicitudes')).cuerpo.solicitudes.find((x) => x.id === s.id).estado, 'aceptada');
  });
  test('al rechazar guarda el motivo y no se puede responder dos veces', async () => {
    const hernan = await ingresar('hernan@agrimarket.co');
    const s = (await hernan('/solicitudes-recibidas?estado=pendiente')).cuerpo.solicitudes[0];
    const r = await hernan(`/solicitudes-recibidas/${s.id}`, { metodo: 'PATCH', datos: { accion: 'rechazar', motivo: 'No alcanzo a entregar en esa zona' } });
    assert.equal(r.cuerpo.solicitud.motivo_rechazo, 'No alcanzo a entregar en esa zona');
    const otra = await hernan(`/solicitudes-recibidas/${s.id}`, { metodo: 'PATCH', datos: { accion: 'aceptar' } });
    assert.equal(otra.estado, 409);
  });
  test('no deja aceptar si ya no alcanza la cantidad disponible', async () => {
    const hernan = await ingresar('hernan@agrimarket.co');
    const tomate = (await cliente()('/productos?q=tomate')).cuerpo.productos[0];
    // Carlos ya tiene una solicitud pendiente de tomate en los datos de demostración; Ana pide casi todo
    const ana = await ingresar('ana@agrimarket.co');
    const pedido = await ana('/solicitudes', { metodo: 'POST', datos: { producto_id: tomate.id, cantidad: tomate.cantidad } });
    assert.equal(pedido.estado, 201);
    const deCarlos = (await hernan('/solicitudes-recibidas?estado=pendiente')).cuerpo.solicitudes.find((x) => x.comprador === 'Carlos Ruiz' && x.producto === 'Tomate chonto');
    await hernan(`/solicitudes-recibidas/${deCarlos.id}`, { metodo: 'PATCH', datos: { accion: 'aceptar' } });
    const r = await hernan(`/solicitudes-recibidas/${pedido.cuerpo.solicitud.id}`, { metodo: 'PATCH', datos: { accion: 'aceptar' } });
    assert.equal(r.estado, 409);
    assert.match(r.cuerpo.error, /Solo te quedan/);
  });
});

describe('RF-03 Perfil y panel del productor', () => {
  test('el productor actualiza su perfil y el comprador ve los cambios', async () => {
    const hernan = await ingresar('hernan@agrimarket.co');
    const r = await hernan('/perfil', { metodo: 'PUT', datos: { nombre: 'Hernán Gómez', celular: '3000000001', municipio: 'Santa Rosa de Cabal', finca: 'Finca La Esperanza', descripcion: 'Nueva descripción', aviso_whatsapp: true, foto_finca: JPG } });
    assert.equal(r.estado, 200);
    assert.match(r.cuerpo.usuario.foto_finca, /^uploads\//);
    assert.equal((await cliente()('/productores/1')).cuerpo.productor.descripcion, 'Nueva descripción');
  });
  test('el comprador también puede actualizar sus datos', async () => {
    const laura = await ingresar('laura@agrimarket.co');
    const r = await laura('/perfil', { metodo: 'PUT', datos: { nombre: 'Laura Martínez', celular: '300 000 0004', municipio: 'Dosquebradas' } });
    assert.equal(r.cuerpo.usuario.municipio, 'Dosquebradas');
    assert.equal(r.cuerpo.usuario.finca, null);
  });
  test('el panel resume pendientes, productos y el mes', async () => {
    const hernan = await ingresar('hernan@agrimarket.co');
    const r = await hernan('/panel');
    for (const k of ['pendientes', 'productos', 'aceptadas', 'porProducto', 'tiempoRespuestaHoras', 'recientes']) assert.ok(k in r.cuerpo, k);
    const sesion = await hernan('/auth/sesion');
    assert.equal(sesion.cuerpo.pendientes, r.cuerpo.pendientes);
  });
});
