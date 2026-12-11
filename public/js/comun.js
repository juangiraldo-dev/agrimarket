// AgriMarket — utilidades compartidas por todas las páginas.
// Conecta el frontend con la API (fetch), pinta la barra de navegación según el rol
// y ofrece componentes del UI Kit en JavaScript (tarjetas, insignias, diálogos, avisos).
'use strict';

const AM = (() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const params = new URLSearchParams(location.search);

  // ---------- Íconos (mismo trazo que el UI Kit de Figma) ----------
  const TRAZOS = {
    buscar: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    usuario: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    ubicacion: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    caja: '<path d="M3 7l9-4 9 4-9 4-9-4z"/><path d="M3 7v10l9 4 9-4V7M12 11v10"/>',
    reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<path d="m5 12 5 5 9-10"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    whatsapp: '<path d="M4 20l1.5-4A8 8 0 1 1 8 18.5L4 20z"/><path d="M9 10c0 2.5 2.5 5 5 5l1.2-1.2-1.8-1-1 .8c-.8-.4-1.6-1.2-2-2l.8-1-1-1.8L9 10z"/>',
    bandeja: '<path d="M3 13h5l2 3h4l2-3h5"/><path d="M5 5h14l2 8v6H3v-6l2-8z"/>',
    salir: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11"/>',
    casa: '<path d="M3 11l9-7 9 7v9h-6v-6H9v6H3z"/>',
    mas: '<path d="M12 5v14M5 12h14"/>',
    finca: '<path d="M3 10l2-6h14l2 6M4 10v10h16V10M9 20v-6h6v6"/>',
    editar: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="m14 6 4 4"/>',
    pausa: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
    play: '<path d="M7 5v14l12-7z"/>',
    basura: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    calendario: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    volver: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    escudo: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    camara: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    campana: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4l2-2zM10 21h4"/>',
    grafica: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    ojo: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    alerta: '<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17v.5"/>',
  };
  const icono = (nombre, clase = 'icon') =>
    `<svg class="${clase}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRAZOS[nombre] || ''}</svg>`;

  // ---------- Formato ----------
  const esc = (v) =>
    String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const pesos = (n) => '$' + Math.round(Number(n) || 0).toLocaleString('es-CO');
  let CAT = { categorias: [], unidades: [], municipios: [], motivosRechazo: [] };
  const unidad = (id) => CAT.unidades.find((u) => u.id === id) || { id, singular: id, plural: id, corta: id };
  const categoria = (id) => (CAT.categorias.find((c) => c.id === id) || { nombre: id }).nombre;
  // "40 kg", "25 libras", "1 docena"
  const cantidad = (n, uId) => {
    const u = unidad(uId);
    return uId === 'kg' ? `${n} kg` : `${n} ${Number(n) === 1 ? u.singular : u.plural}`;
  };
  const fecha = (s) => (s ? new Date(String(s).replace(' ', 'T') + 'Z') : null);
  const ZONA = { timeZone: 'America/Bogota' };
  function hace(s) {
    const d = fecha(s);
    if (!d) return '';
    const min = Math.round((Date.now() - d.getTime()) / 60000);
    if (min < 1) return 'Hace un momento';
    if (min < 60) return `Hace ${min} min`;
    const h = Math.round(min / 60);
    if (h < 24) return `Hace ${h} hora${h === 1 ? '' : 's'}`;
    const dias = Math.round(h / 24);
    if (dias === 1) return 'Ayer, ' + d.toLocaleTimeString('es-CO', { ...ZONA, hour: 'numeric', minute: '2-digit' });
    if (dias < 7) return `Hace ${dias} días`;
    return 'El ' + d.toLocaleDateString('es-CO', { ...ZONA, day: 'numeric', month: 'long' });
  }
  const mesNombre = (yyyyMm) => {
    const [y, m] = String(yyyyMm).split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString('es-CO', { month: 'long', timeZone: 'UTC' });
  };
  const iniciales = (nombre) =>
    String(nombre || '?')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join('');
  const whatsapp = (celular, texto) => `https://wa.me/57${encodeURIComponent(celular)}?text=${encodeURIComponent(texto)}`;

  // ---------- Conexión con la API (frontend ↔ backend) ----------
  function irALogin() {
    const destino = location.pathname.split('/').pop() + location.search;
    location.href = 'login.html?next=' + encodeURIComponent(destino);
  }

  async function api(ruta, { metodo = 'GET', datos } = {}) {
    let r;
    try {
      r = await fetch('/api' + ruta, {
        method: metodo,
        headers: datos !== undefined ? { 'Content-Type': 'application/json' } : {},
        body: datos !== undefined ? JSON.stringify(datos) : undefined,
        credentials: 'same-origin',
      });
    } catch (e) {
      throw Object.assign(new Error('No hay conexión con AgriMarket. Revisa tu internet e intenta de nuevo.'), { estado: 0 });
    }
    const cuerpo = await r.json().catch(() => ({}));
    if (!r.ok) {
      if (r.status === 401 && !ruta.startsWith('/auth')) irALogin();
      throw Object.assign(new Error(cuerpo.error || 'Ocurrió un problema. Intenta de nuevo.'), { estado: r.status, campo: cuerpo.campo });
    }
    return cuerpo;
  }

  // ---------- Barra de navegación según el tipo de usuario ----------
  const NAV = {
    visitante: [
      ['buscar.html', 'buscar', 'Buscar productos'],
      ['login.html', 'usuario', 'Ingresar'],
      ['registro.html', null, 'Registrarme', 'btn btn-primary'],
    ],
    comprador: [
      ['buscar.html', 'buscar', 'Buscar'],
      ['mis-solicitudes.html', 'bandeja', 'Mis solicitudes'],
      ['perfil.html', 'usuario', 'Mi perfil'],
      ['#salir', 'salir', 'Salir'],
    ],
    productor: [
      ['panel.html', 'casa', 'Panel'],
      ['mis-productos.html', 'caja', 'Mis productos'],
      ['publicar.html', 'mas', 'Publicar'],
      ['solicitudes.html', 'bandeja', 'Solicitudes', 'contador'],
      ['perfil.html', 'usuario', 'Mi perfil'],
      ['#salir', 'salir', 'Salir'],
    ],
  };

  function pintarNav(usuario, pendientes) {
    const rol = usuario ? usuario.rol : 'visitante';
    const pagina = location.pathname.split('/').pop() || 'index.html';
    const menu = $('#menu');
    if (menu) {
      menu.innerHTML = NAV[rol]
        .map(([href, ic, texto, extra]) => {
          const actual = href === pagina ? ' aria-current="page"' : '';
          const clase = extra && extra !== 'contador' ? ` class="${extra}"` : '';
          const contador =
            extra === 'contador'
              ? ` <span class="nav-count${pendientes ? '' : ' hidden'}" data-pending-count aria-label="${pendientes} pendientes">${pendientes}</span>`
              : '';
          return `<li><a href="${href}"${clase}${actual}${href === '#salir' ? ' data-salir' : ''}>${ic ? icono(ic) : ''}${texto}${contador}</a></li>`;
        })
        .join('');
    }
    // En celular el menú está plegado: el botón "Menú" también muestra las solicitudes pendientes
    const boton = $('[data-nav-toggle]');
    if (boton && rol === 'productor' && !boton.querySelector('.nav-count')) {
      boton.insertAdjacentHTML('beforeend', ` <span class="nav-count${pendientes ? '' : ' hidden'}" data-pending-count aria-label="${pendientes} pendientes">${pendientes}</span>`);
    }
    const etiqueta = $('[data-rol]');
    if (etiqueta) etiqueta.textContent = usuario ? (rol === 'productor' ? 'Productor' : 'Comprador') : '';
    const marca = $('.brand');
    if (marca) marca.href = rol === 'productor' ? 'panel.html' : 'index.html';
  }

  function actualizarPendientes(n) {
    $$('[data-pending-count]').forEach((el) => {
      el.textContent = n;
      if (el.classList.contains('nav-count')) {
        el.classList.toggle('hidden', !n);
        el.setAttribute('aria-label', `${n} pendientes`);
      }
    });
  }

  document.addEventListener('click', async (e) => {
    if (!e.target.closest('[data-salir]')) return;
    e.preventDefault();
    await api('/auth/salida', { metodo: 'POST' }).catch(() => {});
    location.href = 'index.html';
  });

  function llenarMunicipios() {
    $$('select[data-municipios]').forEach((sel) => {
      const valor = sel.dataset.valor || sel.value;
      sel.innerHTML =
        `<option value="">${esc(sel.dataset.municipios || 'Todos los municipios')}</option>` +
        CAT.municipios.map((m) => `<option${m === valor ? ' selected' : ''}>${esc(m)}</option>`).join('');
    });
  }

  // Inicio de cada página: sesión + catálogos. "rol" protege las páginas privadas.
  async function iniciar({ rol } = {}) {
    if (location.protocol === 'file:') {
      errorPagina(
        'AgriMarket ahora tiene servidor y base de datos. Ejecuta "npm start" en la carpeta del proyecto y abre http://localhost:3000 en el navegador.'
      );
      return new Promise(() => {});
    }
    let sesion;
    try {
      [sesion, CAT] = await Promise.all([api('/auth/sesion'), api('/catalogos')]);
    } catch (e) {
      errorPagina(e.message);
      return new Promise(() => {});
    }
    const u = sesion.usuario;
    if (rol) {
      if (!u) {
        irALogin();
        return new Promise(() => {});
      }
      if (rol !== 'cualquiera' && u.rol !== rol) {
        location.replace(u.rol === 'productor' ? 'panel.html' : 'buscar.html');
        return new Promise(() => {});
      }
    }
    pintarNav(u, sesion.pendientes);
    llenarMunicipios();
    return { usuario: u, pendientes: sesion.pendientes };
  }

  function errorPagina(mensaje) {
    const main = $('main') || document.body;
    main.insertAdjacentHTML(
      'afterbegin',
      `<div class="container" style="padding-top:var(--sp-5)"><div class="alert alert-warning" role="alert">${icono('alerta')}<p>${esc(mensaje)}</p></div></div>`
    );
  }

  // ---------- Componentes ----------
  const INSIGNIAS = {
    pendiente: ['badge-pending', 'reloj', 'Pendiente'],
    aceptada: ['badge-accepted', 'check', 'Aceptada'],
    rechazada: ['badge-rejected', 'x', 'Rechazada'],
    publicado: ['badge-live', 'check', 'Publicado'],
    pausado: ['badge-paused', 'pausa', 'Pausado'],
    agotado: ['badge-paused', 'caja', 'Agotado'],
  };
  const insignia = (clave, texto) => {
    const [c, i, t] = INSIGNIAS[clave];
    return `<span class="badge ${c}">${icono(i, 'icon-sm')}${esc(texto || t)}</span>`;
  };
  // Estado visible de un producto para su dueño
  const estadoProducto = (p) =>
    p.estado === 'pausado' ? 'pausado' : Number(p.cantidad) === 0 ? 'agotado' : 'publicado';

  function tarjetaProducto(p) {
    const disponible = p.estado === 'publicado' && Number(p.cantidad) > 0;
    const existencias = disponible
      ? `<div class="meta">${icono('caja', 'icon-sm')}Disponible: ${esc(cantidad(p.cantidad, p.unidad))}</div>`
      : `<div>${insignia(p.estado === 'pausado' ? 'pausado' : 'agotado', p.estado === 'pausado' ? 'Pausado por el productor' : 'Agotado')}</div>`;
    return `<article class="card product-card">
      <div class="media${disponible ? '' : ' apagada'}"><img src="${esc(p.foto)}" alt="${esc(p.nombre)}" loading="lazy"></div>
      <div class="body">
        <span class="muted">${esc(categoria(p.categoria))}</span>
        <h3>${esc(p.nombre)}</h3>
        <div class="price">${pesos(p.precio)} <small>/ ${esc(unidad(p.unidad).corta)}</small></div>
        <div class="meta">${icono('usuario', 'icon-sm')}${esc(p.productor_nombre)}${p.productor_finca ? ' · ' + esc(p.productor_finca) : ''}</div>
        <div class="meta">${icono('ubicacion', 'icon-sm')}${esc(p.municipio)}</div>
        ${existencias}
        <a class="btn btn-secondary btn-block" href="producto.html?id=${p.id}">Ver producto</a>
      </div>
    </article>`;
  }

  // ---------- Solicitudes recibidas por el productor (panel y bandeja): HU-06 ----------
  const primerNombre = (n) => String(n || '').split(' ')[0];
  const minuscula = (t) => (t ? t.charAt(0).toLowerCase() + t.slice(1) : '');

  function tarjetaRecibida(s, productor) {
    const pide = cantidad(s.cantidad, s.unidad);
    let acciones = '';
    if (s.estado === 'pendiente') {
      acciones = `<button class="btn btn-primary" data-aceptar>${icono('check')}Aceptar</button>
        <button class="btn btn-danger" data-rechazar>${icono('x')}Rechazar</button>`;
    } else if (s.estado === 'aceptada' && s.comprador_celular) {
      const texto = `Hola ${primerNombre(s.comprador)}, soy ${productor.nombre} de AgriMarket. Acepté tu pedido de ${pide} de ${minuscula(s.producto)}. ¿Cómo acordamos la entrega?`;
      acciones = `<a class="btn btn-whatsapp" href="${whatsapp(s.comprador_celular, texto)}" target="_blank" rel="noopener">${icono('whatsapp')}Escribir a ${esc(primerNombre(s.comprador))} por WhatsApp</a>`;
    }
    return `<article class="card request" data-solicitud="${s.id}" data-comprador="${esc(s.comprador)}">
      <div class="thumb"><img src="${esc(s.foto)}" alt=""></div>
      <div>
        <h3>${esc(s.comprador)} pide ${esc(pide)} de ${esc(minuscula(s.producto))}</h3>
        <div class="meta">${icono('reloj', 'icon-sm')}${esc(hace(s.creado_en))}${s.comprador_municipio ? ' · ' + esc(s.comprador_municipio) : ''}</div>
        ${s.mensaje ? `<p class="quote">“${esc(s.mensaje)}”</p>` : ''}
        ${s.estado === 'rechazada' && s.motivo_rechazo ? `<p class="muted" style="margin:var(--sp-2) 0 0">Motivo: ${esc(s.motivo_rechazo)}</p>` : ''}
      </div>
      ${insignia(s.estado)}
      ${acciones ? `<div class="actions">${acciones}</div>` : ''}
    </article>`;
  }

  async function responder(boton, accion, alResponder) {
    const tarjeta = boton.closest('[data-solicitud]');
    const quien = tarjeta.dataset.comprador;
    let motivo = null;
    if (accion === 'rechazar') {
      const r = await confirmar({
        titulo: `¿Rechazar el pedido de ${quien}?`,
        texto: 'El comprador verá que no puedes atenderlo y podrá buscar otro productor.',
        ok: 'Sí, rechazar',
        peligro: true,
        motivos: CAT.motivosRechazo,
      });
      if (!r) return;
      motivo = r.motivo || null;
    }
    ocupado(boton, true, accion === 'aceptar' ? 'Aceptando…' : 'Rechazando…');
    try {
      const res = await api(`/solicitudes-recibidas/${tarjeta.dataset.solicitud}`, { metodo: 'PATCH', datos: { accion, motivo } });
      actualizarPendientes(res.pendientes);
      aviso(
        accion === 'aceptar'
          ? `Aceptaste el pedido de ${quien}. Escríbele por WhatsApp para acordar la entrega.`
          : `Rechazaste el pedido de ${quien}. Le avisamos en su lista de solicitudes.`,
        accion === 'aceptar' ? 'success' : 'info'
      );
      if (alResponder) await alResponder(res);
    } catch (e) {
      ocupado(boton, false);
      aviso(e.message, 'warning');
    }
  }

  const avatar = (u, clase = 'avatar') =>
    u && u.foto
      ? `<div class="${clase}"><img src="${esc(u.foto)}" alt=""></div>`
      : `<div class="${clase}" aria-hidden="true">${esc(iniciales(u && u.nombre))}</div>`;

  // Aviso temporal (toast) con texto + ícono, nunca solo color
  function aviso(texto, tipo = 'success') {
    let t = $('[data-toast]');
    if (!t) {
      t = document.createElement('div');
      t.setAttribute('data-toast', '');
      t.setAttribute('role', 'status');
      document.body.appendChild(t);
    }
    t.className = `alert alert-${tipo} toast`;
    t.innerHTML = `${icono(tipo === 'success' ? 'check' : 'info')}<p>${esc(texto)}</p>`;
    t.classList.remove('hidden');
    clearTimeout(aviso.t);
    aviso.t = setTimeout(() => t.classList.add('hidden'), 5000);
  }

  // Diálogo de confirmación (prevención de errores: rechazar, eliminar)
  function confirmar({ titulo, texto, ok = 'Confirmar', peligro = false, motivos = null }) {
    return new Promise((resolve) => {
      const d = document.createElement('dialog');
      d.className = 'dialogo';
      d.setAttribute('aria-labelledby', 'dlg-titulo');
      d.innerHTML = `<form method="dialog" class="stack">
        <h2 id="dlg-titulo">${esc(titulo)}</h2>
        <p style="margin:0">${esc(texto)}</p>
        ${
          motivos
            ? `<fieldset><legend class="legend" style="margin-bottom:var(--sp-2)">Motivo para el comprador <span class="muted">(opcional)</span></legend>
                <div class="stack" style="--gap:8px">${motivos
                  .map((m) => `<label class="check"><input type="radio" name="motivo" value="${esc(m)}"> <span>${esc(m)}</span></label>`)
                  .join('')}<label class="check"><input type="radio" name="motivo" value="" checked> <span>Prefiero no decirlo</span></label></div></fieldset>`
            : ''
        }
        <div class="row"><button class="btn ${peligro ? 'btn-danger' : 'btn-primary'}" value="ok">${esc(ok)}</button>
        <button class="btn btn-ghost" value="cancelar" autofocus>Cancelar</button></div>
      </form>`;
      document.body.appendChild(d);
      d.addEventListener('close', () => {
        const elegido = d.querySelector('input[name="motivo"]:checked');
        resolve(d.returnValue === 'ok' ? { motivo: elegido ? elegido.value : null } : null);
        d.remove();
      });
      d.showModal();
    });
  }

  // Reduce la foto en el navegador (máx. 1200 px) para que cargue rápido con señal débil
  function leerFoto(archivo, max = 1200) {
    return new Promise((resolve, reject) => {
      if (!archivo || !/^image\//.test(archivo.type)) return reject(new Error('Elige un archivo de imagen (JPG o PNG).'));
      const url = URL.createObjectURL(archivo);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('No pudimos leer esa foto. Prueba con otra.'));
      img.src = url;
    });
  }

  // ---------- Errores de formulario junto al campo, con ícono y lenguaje claro ----------
  function limpiarErrores(form) {
    $$('.field.has-error', form).forEach((f) => f.classList.remove('has-error'));
    $$('[data-error-gen]', form).forEach((e) => e.remove());
    $$('[aria-invalid]', form).forEach((i) => {
      i.removeAttribute('aria-invalid');
      if (i.dataset.describe) i.setAttribute('aria-describedby', i.dataset.describe);
      else i.removeAttribute('aria-describedby');
    });
  }

  function mostrarError(form, campo, mensaje, enfocar = true) {
    const input = campo ? form.querySelector(`[name="${campo}"]`) : null;
    const field = input && input.closest('.field');
    if (field) {
      field.classList.add('has-error');
      const p = document.createElement('p');
      p.className = 'error';
      p.dataset.errorGen = '';
      p.id = 'error-' + campo;
      p.innerHTML = icono('info', 'icon-sm') + '<span>' + esc(mensaje) + '</span>';
      field.appendChild(p);
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', p.id);
      if (enfocar) input.focus();
      return;
    }
    const a = document.createElement('div');
    a.className = 'alert alert-warning';
    a.dataset.errorGen = '';
    a.setAttribute('role', 'alert');
    a.innerHTML = icono('alerta') + '<p>' + esc(mensaje) + '</p>';
    a.tabIndex = -1;
    const boton = form.querySelector('button[type="submit"]');
    let ancla = form.lastElementChild;
    if (boton) ancla = boton.parentElement === form ? boton : boton.closest('.row') || boton;
    ancla.before(a);
    if (enfocar) (input || a).focus();
  }

  // Validación en el navegador antes de enviar (el servidor vuelve a validar)
  function validar(form) {
    limpiarErrores(form);
    let primero = true;
    for (const input of $$('input, select, textarea', form)) {
      if (!input.name || input.disabled || input.closest('.hidden')) continue;
      const valido = input.type === 'checkbox' ? !input.required || input.checked : input.checkValidity();
      if (!valido) {
        mostrarError(form, input.name, input.dataset.msg || input.validationMessage, primero);
        primero = false;
      }
    }
    return primero;
  }

  function ocupado(boton, si, texto = 'Guardando…') {
    if (!boton) return;
    if (si) {
      boton.dataset.texto = boton.innerHTML;
      boton.disabled = true;
      boton.setAttribute('aria-busy', 'true');
      boton.textContent = texto;
    } else {
      boton.disabled = false;
      boton.removeAttribute('aria-busy');
      if (boton.dataset.texto) boton.innerHTML = boton.dataset.texto;
    }
  }

  // ---------- Comportamientos generales (vienen de la maquetación de la Actividad 2) ----------
  if (params.get('wf') === '1') document.documentElement.classList.add('wf'); // modo wireframe
  document.addEventListener('click', (e) => {
    const toggle = e.target.closest('[data-nav-toggle]');
    if (!toggle) return;
    const abierto = $('#menu').classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(abierto));
  });
  document.addEventListener('change', (e) => {
    const cb = e.target.closest('[data-show-pass]');
    if (cb) $('#' + cb.dataset.showPass).type = cb.checked ? 'text' : 'password';
  });
  // Al corregir un campo, su mensaje de error desaparece
  const quitarErrorCampo = (e) => {
    const field = e.target.closest && e.target.closest('.field.has-error');
    if (!field) return;
    field.classList.remove('has-error');
    $$('[data-error-gen]', field).forEach((p) => p.remove());
    e.target.removeAttribute('aria-invalid');
    if (e.target.dataset.describe) e.target.setAttribute('aria-describedby', e.target.dataset.describe);
    else e.target.removeAttribute('aria-describedby');
  };
  document.addEventListener('input', quitarErrorCampo);
  document.addEventListener('change', quitarErrorCampo);

  return {
    $, $$, params, icono, esc, pesos, unidad, categoria, cantidad, fecha, hace, mesNombre, iniciales, whatsapp,
    api, iniciar, irALogin, pintarNav, actualizarPendientes, errorPagina, insignia, estadoProducto, tarjetaProducto,
    tarjetaRecibida, responder, primerNombre, minuscula,
    avatar, aviso, confirmar, leerFoto, limpiarErrores, mostrarError, validar, ocupado,
    get catalogos() { return CAT; },
  };
})();
