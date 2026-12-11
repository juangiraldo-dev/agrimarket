// API REST de AgriMarket. Todas las rutas quedan bajo /api.
// Cada bloque indica el requisito (RF) o la historia de usuario (HU) que atiende.
const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('node:crypto');
const { normalizar, transaccion } = require('./db');
const { CATEGORIAS, UNIDADES, MUNICIPIOS, MOTIVOS_RECHAZO } = require('./catalogos');
const { guardarFoto } = require('./imagenes');

const COOKIE = 'am_sesion';
const DIAS_SESION = 7;
const IDS_CATEGORIA = CATEGORIAS.map((c) => c.id);
const IDS_UNIDAD = UNIDADES.map((u) => u.id);
const UNIDAD = Object.fromEntries(UNIDADES.map((u) => [u.id, u]));
const LIMITE_RESULTADOS = 60;

class ErrorApi extends Error {
  constructor(estado, mensaje, campo) {
    super(mensaje);
    this.estado = estado;
    this.campo = campo;
  }
}
const falla = (estado, mensaje, campo) => {
  throw new ErrorApi(estado, mensaje, campo);
};

// ---------- Validación de datos de entrada ----------
function texto(valor, { campo, nombre, max = 120, requerido = true }) {
  const t = String(valor ?? '').trim();
  if (!t) {
    if (requerido) falla(400, `Escribe ${nombre}.`, campo);
    return null;
  }
  if (t.length > max) falla(400, `El campo "${nombre}" admite máximo ${max} caracteres.`, campo);
  return t;
}

function entero(valor, { campo, mensaje, min = 1, max = 1e7 }) {
  // Acepta "5.500" o "$ 5 500" como 5500
  const n = Number(String(valor ?? '').replace(/[.\s$]/g, ''));
  if (!Number.isInteger(n) || n < min || n > max) falla(400, mensaje, campo);
  return n;
}

function celular(valor) {
  const c = String(valor ?? '').replace(/\D/g, '').replace(/^57(?=3\d{9}$)/, '');
  if (!/^3\d{9}$/.test(c)) falla(400, 'Escribe un celular de 10 dígitos, por ejemplo 300 123 4567.', 'celular');
  return c;
}

function correo(valor) {
  const c = String(valor ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c) || c.length > 120)
    falla(400, 'Escribe un correo válido, por ejemplo nombre@correo.com.', 'correo');
  return c;
}

function municipio(valor) {
  if (!MUNICIPIOS.includes(valor)) falla(400, 'Elige tu municipio de la lista.', 'municipio');
  return valor;
}

function idParam(valor) {
  const n = Number(valor);
  if (!Number.isInteger(n) || n < 1) falla(404, 'No encontramos lo que buscas.');
  return n;
}

// ---------- Formato de salida ----------
function usuarioPublico(u) {
  if (!u) return null;
  return {
    id: u.id,
    rol: u.rol,
    nombre: u.nombre,
    celular: u.celular,
    correo: u.correo,
    municipio: u.municipio,
    finca: u.finca,
    descripcion: u.descripcion,
    foto: u.foto,
    foto_finca: u.foto_finca,
    aviso_whatsapp: !!u.aviso_whatsapp,
    creado_en: u.creado_en,
  };
}

const SELECT_PRODUCTO = `
  SELECT p.id, p.nombre, p.categoria, p.unidad, p.precio, p.cantidad, p.descripcion, p.foto,
         p.estado, p.creado_en, p.actualizado_en, p.productor_id,
         u.nombre AS productor_nombre, u.finca AS productor_finca, u.municipio,
         u.foto AS productor_foto
  FROM productos p
  JOIN usuarios u ON u.id = p.productor_id`;

function crearApi({ db, carpetaFotos }) {
  const r = express.Router();
  const sql = (texto) => db.prepare(texto);

  // ---------- Sesiones (cookie HttpOnly + tabla "sesiones") ----------
  function leerCookie(req, nombre) {
    for (const parte of (req.headers.cookie || '').split(';')) {
      const [k, ...v] = parte.trim().split('=');
      if (k === nombre) return decodeURIComponent(v.join('='));
    }
    return null;
  }

  function abrirSesion(req, res, usuarioId) {
    const token = crypto.randomBytes(32).toString('hex');
    sql(`INSERT INTO sesiones (token, usuario_id, expira_en) VALUES (?, ?, datetime('now', '+${DIAS_SESION} days'))`).run(
      token,
      usuarioId
    );
    res.cookie(COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: req.secure,
      maxAge: DIAS_SESION * 24 * 60 * 60 * 1000,
      path: '/',
    });
  }

  r.use((req, res, next) => {
    const token = leerCookie(req, COOKIE);
    req.usuario = token
      ? sql(
          `SELECT u.* FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id
           WHERE s.token = ? AND s.expira_en > datetime('now')`
        ).get(token)
      : null;
    req.token = token;
    next();
  });

  const requiere = (rol) => (req, res, next) => {
    if (!req.usuario) return falla(401, 'Ingresa a tu cuenta para continuar.');
    if (rol && req.usuario.rol !== rol)
      return falla(403, rol === 'productor' ? 'Esta opción es solo para productores.' : 'Esta opción es solo para compradores.');
    next();
  };

  const contarPendientes = (productorId) =>
    sql(
      `SELECT COUNT(*) AS n FROM solicitudes s JOIN productos p ON p.id = s.producto_id
       WHERE p.productor_id = ? AND s.estado = 'pendiente'`
    ).get(productorId).n;

  // ---------- Catálogos ----------
  r.get('/catalogos', (req, res) => {
    res.json({ categorias: CATEGORIAS, unidades: UNIDADES, municipios: MUNICIPIOS, motivosRechazo: MOTIVOS_RECHAZO });
  });

  // ---------- Autenticación: RF-01, RF-02, HU-01 ----------
  r.post('/auth/registro', async (req, res) => {
    const b = req.body || {};
    if (!['productor', 'comprador'].includes(b.rol)) falla(400, 'Elige si quieres vender o comprar.', 'rol');
    const datos = {
      rol: b.rol,
      nombre: texto(b.nombre, { campo: 'nombre', nombre: 'tu nombre completo', max: 80 }),
      celular: celular(b.celular),
      correo: correo(b.correo),
      municipio: municipio(b.municipio),
      finca: b.rol === 'productor' ? texto(b.finca, { campo: 'finca', nombre: 'el nombre de tu finca', max: 80, requerido: false }) : null,
      aviso: b.rol === 'productor' && b.aviso_whatsapp !== false ? 1 : 0,
    };
    const clave = String(b.clave ?? '');
    if (clave.length < 6) falla(400, 'La contraseña debe tener mínimo 6 caracteres.', 'clave');
    if (clave.length > 72) falla(400, 'La contraseña admite máximo 72 caracteres.', 'clave');
    if (b.autoriza_datos !== true) falla(400, 'Para crear la cuenta debes autorizar el tratamiento de tus datos.', 'autoriza');
    if (sql('SELECT id FROM usuarios WHERE correo = ?').get(datos.correo))
      falla(409, 'Este correo ya tiene una cuenta.', 'correo');

    const hash = await bcrypt.hash(clave, 10); // RNF-05: contraseña cifrada con bcrypt
    const { lastInsertRowid } = sql(
      `INSERT INTO usuarios (rol, nombre, celular, correo, clave_hash, municipio, finca, aviso_whatsapp, autoriza_datos_en)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
    ).run(datos.rol, datos.nombre, datos.celular, datos.correo, hash, datos.municipio, datos.finca, datos.aviso);
    abrirSesion(req, res, Number(lastInsertRowid));
    const usuario = sql('SELECT * FROM usuarios WHERE id = ?').get(lastInsertRowid);
    res.status(201).json({ usuario: usuarioPublico(usuario) });
  });

  const HASH_FALSO = bcrypt.hashSync('no-existe', 10);
  r.post('/auth/ingreso', async (req, res) => {
    const b = req.body || {};
    const c = String(b.correo ?? '').trim().toLowerCase();
    const u = c ? sql('SELECT * FROM usuarios WHERE correo = ?').get(c) : null;
    // Se compara siempre, aunque el correo no exista, para no revelar qué correos están registrados.
    const ok = await bcrypt.compare(String(b.clave ?? ''), u ? u.clave_hash : HASH_FALSO);
    if (!u || !ok) falla(401, 'El correo o la contraseña no coinciden. Revisa e intenta de nuevo.');
    abrirSesion(req, res, u.id);
    res.json({ usuario: usuarioPublico(u) });
  });

  r.post('/auth/salida', (req, res) => {
    if (req.token) sql('DELETE FROM sesiones WHERE token = ?').run(req.token);
    res.clearCookie(COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  r.get('/auth/sesion', (req, res) => {
    const u = req.usuario;
    res.json({
      usuario: usuarioPublico(u),
      pendientes: u && u.rol === 'productor' ? contarPendientes(u.id) : 0,
    });
  });

  // ---------- Búsqueda y detalle públicos: RF-06, RF-07, HU-03, HU-04 ----------
  r.get('/productos', (req, res) => {
    const where = ["p.estado = 'publicado'", 'p.cantidad > 0'];
    const params = [];
    if (IDS_CATEGORIA.includes(req.query.cat)) {
      where.push('p.categoria = ?');
      params.push(req.query.cat);
    }
    if (MUNICIPIOS.includes(req.query.mun)) {
      where.push('u.municipio = ?');
      params.push(req.query.mun);
    }
    const q = normalizar(req.query.q).slice(0, 60);
    if (q) {
      where.push("p.nombre_busqueda LIKE ? ESCAPE '\\'");
      params.push('%' + q.replace(/[\\%_]/g, (c) => '\\' + c) + '%');
    }
    const condicion = ' WHERE ' + where.join(' AND ');
    const limite = Math.min(Math.max(Number(req.query.limite) || LIMITE_RESULTADOS, 1), LIMITE_RESULTADOS);
    const total = sql(`SELECT COUNT(*) AS n FROM productos p JOIN usuarios u ON u.id = p.productor_id ${condicion}`).get(...params).n;
    const productos = sql(`${SELECT_PRODUCTO} ${condicion} ORDER BY p.creado_en DESC, p.id DESC LIMIT ${limite}`).all(...params);
    res.json({ total, productos });
  });

  r.get('/productos/:id', (req, res) => {
    const p = sql(`${SELECT_PRODUCTO} WHERE p.id = ? AND p.estado <> 'eliminado'`).get(idParam(req.params.id));
    if (!p) falla(404, 'Este producto ya no está publicado.');
    const productor = sql('SELECT * FROM usuarios WHERE id = ?').get(p.productor_id);
    const pub = usuarioPublico(productor);
    delete pub.correo; // el correo no se muestra a otros usuarios
    res.json({ producto: p, productor: pub });
  });

  // Perfil público del productor ("Ver cómo me ven"). HU-08: los pausados siguen en el perfil.
  r.get('/productores/:id', (req, res) => {
    const u = sql("SELECT * FROM usuarios WHERE id = ? AND rol = 'productor'").get(idParam(req.params.id));
    if (!u) falla(404, 'No encontramos a este productor.');
    const productor = usuarioPublico(u);
    delete productor.correo;
    const productos = sql(
      `${SELECT_PRODUCTO} WHERE p.productor_id = ? AND p.estado <> 'eliminado' ORDER BY p.estado = 'publicado' DESC, p.creado_en DESC`
    ).all(u.id);
    res.json({ productor, productos });
  });

  // ---------- Catálogo del productor: RF-04, RF-05, HU-02, HU-08 ----------
  const soloProductor = requiere('productor');

  function leerProducto(b, { fotoRequerida }) {
    const datos = {
      nombre: texto(b.nombre, { campo: 'nombre', nombre: 'el nombre del producto', max: 60 }),
      categoria: IDS_CATEGORIA.includes(b.categoria) ? b.categoria : falla(400, 'Elige una categoría.', 'categoria'),
      unidad: IDS_UNIDAD.includes(b.unidad) ? b.unidad : falla(400, 'Elige cómo lo vendes: por kilo, libra, docena o unidad.', 'unidad'),
      precio: entero(b.precio, { campo: 'precio', mensaje: 'Escribe el precio en pesos, solo números. Ej.: 5500.', max: 10000000 }),
      cantidad: entero(b.cantidad, { campo: 'cantidad', mensaje: 'Escribe cuánto tienes disponible (número entero).', min: 0, max: 100000 }),
      descripcion: texto(b.descripcion, { campo: 'descripcion', nombre: 'la descripción', max: 300, requerido: false }),
      foto: null,
    };
    if (b.foto) datos.foto = guardarFoto(b.foto, carpetaFotos);
    else if (fotoRequerida) falla(400, 'Agrega una foto del producto: es lo primero que miran los compradores.', 'foto');
    return datos;
  }

  function productoPropio(req) {
    const p = sql("SELECT * FROM productos WHERE id = ? AND productor_id = ? AND estado <> 'eliminado'").get(
      idParam(req.params.id),
      req.usuario.id
    );
    if (!p) falla(404, 'No encontramos ese producto en tu catálogo.');
    return p;
  }

  r.get('/mis-productos', soloProductor, (req, res) => {
    const productos = sql(
      `SELECT p.*, (SELECT COUNT(*) FROM solicitudes s WHERE s.producto_id = p.id AND s.estado = 'pendiente') AS pendientes
       FROM productos p WHERE p.productor_id = ? AND p.estado <> 'eliminado' ORDER BY p.creado_en DESC, p.id DESC`
    ).all(req.usuario.id);
    res.json({ productos });
  });

  r.get('/mis-productos/:id', soloProductor, (req, res) => {
    res.json({ producto: productoPropio(req) });
  });

  r.post('/mis-productos', soloProductor, (req, res) => {
    const d = leerProducto(req.body || {}, { fotoRequerida: true });
    if (d.cantidad < 1) falla(400, 'Para publicar, la cantidad disponible debe ser al menos 1.', 'cantidad');
    const { lastInsertRowid } = sql(
      `INSERT INTO productos (productor_id, nombre, nombre_busqueda, categoria, unidad, precio, cantidad, descripcion, foto)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(req.usuario.id, d.nombre, normalizar(d.nombre), d.categoria, d.unidad, d.precio, d.cantidad, d.descripcion, d.foto);
    res.status(201).json({ producto: sql('SELECT * FROM productos WHERE id = ?').get(lastInsertRowid) });
  });

  r.put('/mis-productos/:id', soloProductor, (req, res) => {
    const actual = productoPropio(req);
    const d = leerProducto(req.body || {}, { fotoRequerida: false });
    // Si se agota, sale de las búsquedas (la consulta pública exige cantidad > 0).
    sql(
      `UPDATE productos SET nombre = ?, nombre_busqueda = ?, categoria = ?, unidad = ?, precio = ?, cantidad = ?,
         descripcion = ?, foto = ?, actualizado_en = datetime('now') WHERE id = ?`
    ).run(d.nombre, normalizar(d.nombre), d.categoria, d.unidad, d.precio, d.cantidad, d.descripcion, d.foto || actual.foto, actual.id);
    res.json({ producto: sql('SELECT * FROM productos WHERE id = ?').get(actual.id) });
  });

  r.patch('/mis-productos/:id/estado', soloProductor, (req, res) => {
    const p = productoPropio(req);
    const estado = (req.body || {}).estado;
    if (!['publicado', 'pausado'].includes(estado)) falla(400, 'Estado no válido.');
    if (estado === 'publicado' && p.cantidad < 1)
      falla(400, 'Este producto está agotado. Edita la cantidad disponible antes de volver a publicarlo.', 'cantidad');
    sql("UPDATE productos SET estado = ?, actualizado_en = datetime('now') WHERE id = ?").run(estado, p.id);
    res.json({ producto: sql('SELECT * FROM productos WHERE id = ?').get(p.id) });
  });

  r.delete('/mis-productos/:id', soloProductor, (req, res) => {
    const p = productoPropio(req);
    const pend = sql("SELECT COUNT(*) AS n FROM solicitudes WHERE producto_id = ? AND estado = 'pendiente'").get(p.id).n;
    if (pend > 0)
      falla(409, `Tienes ${pend} solicitud${pend === 1 ? '' : 'es'} pendiente${pend === 1 ? '' : 's'} de este producto. Respóndelas antes de eliminarlo.`);
    // Borrado lógico: el historial de solicitudes de los compradores se conserva.
    sql("UPDATE productos SET estado = 'eliminado', actualizado_en = datetime('now') WHERE id = ?").run(p.id);
    res.json({ ok: true });
  });

  // ---------- Solicitudes de compra: RF-08, RF-09, HU-05, HU-06 ----------
  const soloComprador = requiere('comprador');

  r.post('/solicitudes', soloComprador, (req, res) => {
    const b = req.body || {};
    const p = sql(`${SELECT_PRODUCTO} WHERE p.id = ?`).get(Number(b.producto_id) || 0);
    if (!p || p.estado !== 'publicado' || p.cantidad < 1) falla(404, 'Este producto ya no está disponible.');
    const u = UNIDAD[p.unidad];
    const cantidad = entero(b.cantidad, {
      campo: 'cantidad',
      mensaje: `La cantidad debe estar entre 1 y ${p.cantidad} ${p.cantidad === 1 ? u.singular : u.plural}.`,
      max: p.cantidad, // HU-05: no puede superar la disponible
    });
    const mensaje = texto(b.mensaje, { campo: 'mensaje', nombre: 'el mensaje', max: 300, requerido: false });
    const repetida = sql("SELECT id FROM solicitudes WHERE producto_id = ? AND comprador_id = ? AND estado = 'pendiente'").get(
      p.id,
      req.usuario.id
    );
    if (repetida) falla(409, 'Ya tienes una solicitud pendiente de este producto. Espera la respuesta del productor.');
    const { lastInsertRowid } = sql('INSERT INTO solicitudes (producto_id, comprador_id, cantidad, mensaje) VALUES (?, ?, ?, ?)').run(
      p.id,
      req.usuario.id,
      cantidad,
      mensaje
    );
    res.status(201).json({ solicitud: { id: Number(lastInsertRowid), estado: 'pendiente', cantidad }, productor: p.productor_nombre });
  });

  r.get('/mis-solicitudes', soloComprador, (req, res) => {
    const solicitudes = sql(
      `SELECT s.id, s.cantidad, s.mensaje, s.estado, s.motivo_rechazo, s.creado_en, s.respondido_en,
              p.id AS producto_id, p.nombre AS producto, p.unidad, p.precio, p.foto, p.categoria, p.estado AS producto_estado,
              u.id AS productor_id, u.nombre AS productor, u.municipio, u.celular
       FROM solicitudes s JOIN productos p ON p.id = s.producto_id JOIN usuarios u ON u.id = p.productor_id
       WHERE s.comprador_id = ? ORDER BY s.creado_en DESC, s.id DESC`
    ).all(req.usuario.id);
    res.json({ solicitudes });
  });

  r.get('/solicitudes-recibidas', soloProductor, (req, res) => {
    const estado = ['pendiente', 'aceptada', 'rechazada'].includes(req.query.estado) ? req.query.estado : null;
    const solicitudes = sql(
      `SELECT s.id, s.cantidad, s.mensaje, s.estado, s.motivo_rechazo, s.creado_en, s.respondido_en,
              p.id AS producto_id, p.nombre AS producto, p.unidad, p.foto, p.cantidad AS disponible,
              c.nombre AS comprador, c.celular AS comprador_celular, c.municipio AS comprador_municipio
       FROM solicitudes s JOIN productos p ON p.id = s.producto_id JOIN usuarios c ON c.id = s.comprador_id
       WHERE p.productor_id = ? ${estado ? 'AND s.estado = ?' : ''}
       ORDER BY s.creado_en DESC, s.id DESC`
    ).all(...(estado ? [req.usuario.id, estado] : [req.usuario.id]));
    const conteo = { pendiente: 0, aceptada: 0, rechazada: 0 };
    for (const f of sql(
      `SELECT s.estado, COUNT(*) AS n FROM solicitudes s JOIN productos p ON p.id = s.producto_id
       WHERE p.productor_id = ? GROUP BY s.estado`
    ).all(req.usuario.id))
      conteo[f.estado] = f.n;
    res.json({ solicitudes, conteo });
  });

  r.patch('/solicitudes-recibidas/:id', soloProductor, (req, res) => {
    const id = idParam(req.params.id);
    const { accion, motivo } = req.body || {};
    if (!['aceptar', 'rechazar'].includes(accion)) falla(400, 'Acción no válida.');
    const resultado = transaccion(db, () => {
      const s = sql(
        `SELECT s.*, p.cantidad AS disponible, p.unidad, p.id AS pid FROM solicitudes s
         JOIN productos p ON p.id = s.producto_id WHERE s.id = ? AND p.productor_id = ?`
      ).get(id, req.usuario.id);
      if (!s) falla(404, 'No encontramos esa solicitud.');
      if (s.estado !== 'pendiente') falla(409, 'Esta solicitud ya fue respondida.');
      if (accion === 'aceptar') {
        if (s.cantidad > s.disponible) {
          const u = UNIDAD[s.unidad];
          falla(
            409,
            `Solo te quedan ${s.disponible} ${s.disponible === 1 ? u.singular : u.plural} y el pedido es de ${s.cantidad}. Actualiza la cantidad disponible o rechaza el pedido.`
          );
        }
        // Al aceptar se descuenta lo vendido de la cantidad disponible.
        sql("UPDATE productos SET cantidad = cantidad - ?, actualizado_en = datetime('now') WHERE id = ?").run(s.cantidad, s.pid);
        sql("UPDATE solicitudes SET estado = 'aceptada', respondido_en = datetime('now') WHERE id = ?").run(id);
      } else {
        const m = texto(motivo, { campo: 'motivo', nombre: 'el motivo', max: 200, requerido: false });
        sql("UPDATE solicitudes SET estado = 'rechazada', motivo_rechazo = ?, respondido_en = datetime('now') WHERE id = ?").run(m, id);
      }
      return sql('SELECT * FROM solicitudes WHERE id = ?').get(id);
    });
    res.json({ solicitud: resultado, pendientes: contarPendientes(req.usuario.id) });
  });

  // ---------- Panel del productor y resumen del mes (reporte del MVP) ----------
  r.get('/panel', soloProductor, (req, res) => {
    const id = req.usuario.id;
    // Fechas en hora de Colombia (UTC-5)
    const MES = "strftime('%Y-%m', 'now', '-5 hours')";
    const MES_ANTERIOR = "strftime('%Y-%m', 'now', '-5 hours', 'start of month', '-1 month')";
    const delMes = (col, mes) => `strftime('%Y-%m', ${col}, '-5 hours') = ${mes}`;
    const base = 'FROM solicitudes s JOIN productos p ON p.id = s.producto_id WHERE p.productor_id = ?';

    const productos = sql(
      `SELECT SUM(estado = 'publicado' AND cantidad > 0) AS publicados, SUM(estado = 'pausado') AS pausados,
              SUM(estado = 'publicado' AND cantidad = 0) AS agotados
       FROM productos WHERE productor_id = ? AND estado <> 'eliminado'`
    ).get(id);
    const aceptadasMes = sql(`SELECT COUNT(*) AS n ${base} AND s.estado = 'aceptada' AND ${delMes('s.respondido_en', MES)}`).get(id).n;
    const aceptadasAnterior = sql(`SELECT COUNT(*) AS n ${base} AND s.estado = 'aceptada' AND ${delMes('s.respondido_en', MES_ANTERIOR)}`).get(id).n;
    const porProducto = sql(
      `SELECT p.nombre, COUNT(*) AS n ${base} AND ${delMes('s.creado_en', MES)} GROUP BY p.id ORDER BY n DESC, p.nombre LIMIT 5`
    ).all(id);
    const respuesta = sql(
      `SELECT AVG((julianday(s.respondido_en) - julianday(s.creado_en)) * 24) AS horas, COUNT(*) AS respondidas,
              SUM(s.estado = 'rechazada') AS rechazadas
       ${base} AND s.respondido_en IS NOT NULL AND ${delMes('s.respondido_en', MES)}`
    ).get(id);
    const ultimoMotivo = sql(
      `SELECT s.motivo_rechazo AS motivo ${base} AND s.estado = 'rechazada' AND s.motivo_rechazo IS NOT NULL
       ORDER BY s.respondido_en DESC LIMIT 1`
    ).get(id);
    const recientes = sql(
      `SELECT s.id, s.cantidad, s.mensaje, s.estado, s.motivo_rechazo, s.creado_en, p.nombre AS producto, p.unidad, p.foto,
              c.nombre AS comprador, c.celular AS comprador_celular, c.municipio AS comprador_municipio
       ${base.replace('WHERE', 'JOIN usuarios c ON c.id = s.comprador_id WHERE')} AND s.estado = 'pendiente'
       ORDER BY s.creado_en DESC LIMIT 2`
    ).all(id);

    res.json({
      mes: sql(`SELECT ${MES} AS m`).get().m,
      pendientes: contarPendientes(id),
      productos: { publicados: productos.publicados || 0, pausados: productos.pausados || 0, agotados: productos.agotados || 0 },
      aceptadas: { mes: aceptadasMes, anterior: aceptadasAnterior },
      porProducto,
      tiempoRespuestaHoras: respuesta.horas == null ? null : Math.round(respuesta.horas * 10) / 10,
      respondidas: respuesta.respondidas,
      rechazadas: respuesta.rechazadas || 0,
      ultimoMotivo: ultimoMotivo ? ultimoMotivo.motivo : null,
      recientes,
    });
  });

  // ---------- Perfil: RF-03 ----------
  r.get('/perfil', requiere(), (req, res) => {
    res.json({ usuario: usuarioPublico(req.usuario) });
  });

  r.put('/perfil', requiere(), (req, res) => {
    const b = req.body || {};
    const u = req.usuario;
    const esProductor = u.rol === 'productor';
    const d = {
      nombre: texto(b.nombre, { campo: 'nombre', nombre: 'tu nombre', max: 80 }),
      celular: celular(b.celular),
      municipio: municipio(b.municipio),
      finca: esProductor ? texto(b.finca, { campo: 'finca', nombre: 'el nombre de la finca', max: 80, requerido: false }) : null,
      descripcion: esProductor ? texto(b.descripcion, { campo: 'descripcion', nombre: 'la descripción', max: 400, requerido: false }) : null,
      aviso: esProductor && b.aviso_whatsapp ? 1 : 0,
      foto: b.foto ? guardarFoto(b.foto, carpetaFotos) : u.foto,
      foto_finca: esProductor && b.foto_finca ? guardarFoto(b.foto_finca, carpetaFotos) : u.foto_finca,
    };
    sql(
      `UPDATE usuarios SET nombre = ?, celular = ?, municipio = ?, finca = ?, descripcion = ?, aviso_whatsapp = ?, foto = ?, foto_finca = ?
       WHERE id = ?`
    ).run(d.nombre, d.celular, d.municipio, d.finca, d.descripcion, d.aviso, d.foto, d.foto_finca, u.id);
    res.json({ usuario: usuarioPublico(sql('SELECT * FROM usuarios WHERE id = ?').get(u.id)) });
  });

  r.use((req, res) => falla(404, 'Ruta de la API no encontrada.'));
  return r;
}

module.exports = { crearApi, ErrorApi };
