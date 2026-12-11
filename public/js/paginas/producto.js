// Detalle del producto (RF-07, HU-04), solicitud de compra (RF-08, HU-05) y WhatsApp (RF-10, HU-07).
(async () => {
  const { usuario } = await AM.iniciar();
  const { esc, icono } = AM;
  const caja = AM.$('[data-detalle]');
  const ref = document.referrer ? new URL(document.referrer) : null;
  const volverA = ref && ref.origin === location.origin && /buscar\.html$/.test(ref.pathname) ? ref.pathname + ref.search : 'buscar.html';
  const volver = `<a class="back" href="${esc(volverA)}">${icono('volver')}Volver a los resultados</a>`;

  let datos;
  try {
    datos = await AM.api('/productos/' + encodeURIComponent(AM.params.get('id') || '0'));
  } catch (e) {
    caja.innerHTML = `${volver}<div class="card empty" style="margin-top:var(--sp-4)">${icono('buscar')}
      <h1 style="font-size:var(--fs-h3)">${esc(e.message)}</h1>
      <p class="muted">Puede que el productor lo haya retirado. Hay más productos frescos esperándote.</p>
      <a class="btn btn-primary" href="buscar.html">Buscar productos</a></div>`;
    return;
  }

  const { producto: p, productor: pr } = datos;
  document.title = `${p.nombre} · AgriMarket`;
  const u = AM.unidad(p.unidad);
  const disponible = p.estado === 'publicado' && p.cantidad > 0;
  const esDueno = usuario && usuario.id === p.productor_id;
  const desde = AM.fecha(pr.creado_en).toLocaleDateString('es-CO', { month: 'long', year: 'numeric', timeZone: 'America/Bogota' });
  const textoWa = `Hola ${AM.primerNombre(pr.nombre)}, vi tu ${p.nombre} (${AM.pesos(p.precio)} / ${u.corta}) en AgriMarket y me interesa.`;
  const destino = encodeURIComponent(`producto.html?id=${p.id}`);

  let pedido;
  if (!disponible) {
    pedido = `<div class="alert alert-warning">${icono('info')}<p><strong>Este producto no está disponible por ahora.</strong>
      ${p.estado === 'pausado' ? 'El productor lo pausó.' : 'Se agotó.'} Mira otros productos de ${esc(AM.primerNombre(pr.nombre))} o busca otro productor.</p></div>`;
  } else if (esDueno) {
    pedido = `<div class="alert alert-info">${icono('ojo')}<p><strong>Así ven los compradores tu producto.</strong>
      <a href="publicar.html?editar=${p.id}">Editar producto</a></p></div>`;
  } else if (usuario && usuario.rol === 'productor') {
    pedido = `<div class="alert alert-info">${icono('info')}<p>Estás en tu cuenta de productor. Para hacer pedidos, ingresa con una cuenta de comprador.</p></div>`;
  } else if (!usuario) {
    pedido = `<div class="card stack">
      <h2 style="font-size:var(--fs-h4);margin:0">Pedir este producto</h2>
      <p style="margin:0">Para enviar una solicitud necesitas una cuenta de comprador. Es gratis y tardas menos de 2 minutos.</p>
      <div class="row"><a class="btn btn-primary btn-lg" href="login.html?next=${destino}">Ingresar y pedir</a>
      <a class="btn btn-secondary btn-lg" href="registro.html?rol=comprador&next=${destino}">Crear cuenta</a></div></div>`;
  } else {
    const max = p.cantidad;
    pedido = `<form class="card stack" data-pedido novalidate>
      <h2 style="font-size:var(--fs-h4);margin:0">Pedir este producto</h2>
      <div class="field">
        <label for="cantidad">Cantidad (${esc(u.plural)})</label>
        <input class="input" id="cantidad" name="cantidad" type="number" inputmode="numeric" min="1" max="${max}" step="1" value="1" required
          data-msg="La cantidad debe estar entre 1 y ${max} ${max === 1 ? esc(u.singular) : esc(u.plural)}" aria-describedby="cantidad-ayuda" data-describe="cantidad-ayuda">
        <p class="hint" id="cantidad-ayuda">Máximo ${esc(AM.cantidad(max, p.unidad))}, que es lo que hay disponible</p>
      </div>
      <div class="field">
        <label for="mensaje">Mensaje para el productor <span class="muted">(opcional)</span></label>
        <textarea class="textarea" id="mensaje" name="mensaje" maxlength="300" placeholder="Ej.: ¿Me lo puede dejar el sábado en Dosquebradas?"></textarea>
      </div>
      <p class="muted" style="margin:0" data-total></p>
      <button class="btn btn-primary btn-lg btn-block" type="submit">Enviar solicitud</button>
      <p class="muted" style="margin:0">El productor recibirá tu pedido y te responderá. No pagas nada hasta acordar la entrega.</p>
    </form>`;
  }

  const insigniaEstado = disponible
    ? `<span class="badge badge-live">${icono('check', 'icon-sm')}Disponible</span>`
    : AM.insignia(p.estado === 'pausado' ? 'pausado' : 'agotado');

  caja.innerHTML = `${volver}
    <div class="grid grid-2" style="margin-top:var(--sp-4);align-items:start">
      <div class="stack">
        <div class="media${disponible ? '' : ' apagada'}" style="border-radius:var(--r-md)"><img src="${esc(p.foto)}" alt="${esc(p.nombre)}"></div>
        <div class="card">
          <h2 style="font-size:var(--fs-h4)">Quién lo cultiva</h2>
          <div class="producer">
            ${AM.avatar(pr, 'avatar lg')}
            <div>
              <strong style="font-size:var(--fs-lead)">${esc(pr.nombre)}</strong>
              ${pr.finca ? `<div class="meta">${icono('finca', 'icon-sm')}${esc(pr.finca)}</div>` : ''}
              <div class="meta">${icono('ubicacion', 'icon-sm')}${esc(pr.municipio)}</div>
              <div class="meta">${icono('calendario', 'icon-sm')}En AgriMarket desde ${esc(desde)}</div>
            </div>
          </div>
          ${pr.foto_finca ? `<div class="media" style="margin-top:var(--sp-4);aspect-ratio:16/7"><img src="${esc(pr.foto_finca)}" alt="Vista de ${esc(pr.finca || 'la finca')}"></div>` : ''}
          ${pr.descripcion ? `<p style="margin:var(--sp-3) 0 0">${esc(pr.descripcion)}</p>` : ''}
          <p style="margin:var(--sp-3) 0 0"><a href="productor.html?id=${pr.id}">Ver todos los productos de ${esc(AM.primerNombre(pr.nombre))}</a></p>
        </div>
      </div>
      <div class="stack">
        <div>${insigniaEstado}</div>
        <h1 style="font-size:var(--fs-h1);margin:0">${esc(p.nombre)}</h1>
        <div class="price" style="font-size:var(--fs-h2)">${AM.pesos(p.precio)} <small>/ ${esc(u.corta)}</small></div>
        <div class="meta">${icono('caja', 'icon-sm')}${disponible ? `Disponible: ${esc(AM.cantidad(p.cantidad, p.unidad))} · ` : ''}Categoría: ${esc(AM.categoria(p.categoria))}</div>
        ${p.descripcion ? `<p>${esc(p.descripcion)}</p>` : ''}
        ${pedido}
        ${esDueno ? '' : `<a class="btn btn-whatsapp btn-lg btn-block" href="${AM.whatsapp(pr.celular, textoWa)}" target="_blank" rel="noopener">${icono('whatsapp')}Escribir por WhatsApp</a>`}
      </div>
    </div>`;

  const form = AM.$('[data-pedido]');
  if (!form) return;
  const total = AM.$('[data-total]');
  const calcular = () => {
    const n = Number(form.cantidad.value);
    total.textContent = n >= 1 && n <= p.cantidad ? `Total aproximado: ${AM.pesos(n * p.precio)}` : '';
  };
  form.cantidad.addEventListener('input', calcular);
  calcular();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!AM.validar(form)) return;
    const boton = form.querySelector('[type="submit"]');
    AM.ocupado(boton, true, 'Enviando…');
    try {
      const r = await AM.api('/solicitudes', {
        metodo: 'POST',
        datos: { producto_id: p.id, cantidad: form.cantidad.value, mensaje: form.mensaje.value },
      });
      location.href = 'mis-solicitudes.html?enviada=' + r.solicitud.id;
    } catch (err) {
      AM.ocupado(boton, false);
      AM.mostrarError(form, err.campo, err.message);
    }
  });
})();
