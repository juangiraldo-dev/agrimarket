// Perfil público del productor ("Quién lo cultiva" / "Ver cómo me ven"). HU-08: los pausados siguen visibles aquí.
(async () => {
  const { usuario } = await AM.iniciar();
  const { esc, icono } = AM;
  const caja = AM.$('[data-productor]');
  const volver = `<a class="back" href="buscar.html">${icono('volver')}Volver a los productos</a>`;
  let datos;
  try {
    datos = await AM.api('/productores/' + encodeURIComponent(AM.params.get('id') || '0'));
  } catch (e) {
    caja.innerHTML = `${volver}<div class="card empty" style="margin-top:var(--sp-4)">${icono('buscar')}<h1 style="font-size:var(--fs-h3)">${esc(e.message)}</h1>
      <a class="btn btn-primary" href="buscar.html">Buscar productos</a></div>`;
    return;
  }
  const { productor: pr, productos } = datos;
  document.title = `${pr.nombre} · AgriMarket`;
  const esYo = usuario && usuario.id === pr.id;
  const disponibles = productos.filter((p) => p.estado === 'publicado' && p.cantidad > 0);
  const otros = productos.filter((p) => !(p.estado === 'publicado' && p.cantidad > 0));
  const desde = AM.fecha(pr.creado_en).toLocaleDateString('es-CO', { month: 'long', year: 'numeric', timeZone: 'America/Bogota' });
  const textoWa = `Hola ${AM.primerNombre(pr.nombre)}, vi tus productos en AgriMarket y me interesa hacerte un pedido.`;

  caja.innerHTML = `${esYo ? `<a class="back" href="perfil.html">${icono('volver')}Volver a editar mi perfil</a>
      <div class="alert alert-info" style="margin-top:var(--sp-3)">${icono('ojo')}<p><strong>Vista previa:</strong> así ven los compradores tu perfil y tus productos.</p></div>` : volver}
    <div class="card" style="margin-top:var(--sp-4)">
      <div class="grid grid-2" style="align-items:center">
        <div class="stack">
          <div class="producer">${AM.avatar(pr, 'avatar lg')}
            <div><h1 style="font-size:var(--fs-h2);margin:0">${esc(pr.nombre)}</h1>
              ${pr.finca ? `<div class="meta">${icono('finca', 'icon-sm')}${esc(pr.finca)}</div>` : ''}
              <div class="meta">${icono('ubicacion', 'icon-sm')}${esc(pr.municipio)}</div>
              <div class="meta">${icono('calendario', 'icon-sm')}En AgriMarket desde ${esc(desde)}</div></div></div>
          ${pr.descripcion ? `<p style="margin:0">${esc(pr.descripcion)}</p>` : ''}
          ${esYo ? '' : `<a class="btn btn-whatsapp btn-lg" href="${AM.whatsapp(pr.celular, textoWa)}" target="_blank" rel="noopener">${icono('whatsapp')}Escribir por WhatsApp</a>`}
        </div>
        <div class="media" style="aspect-ratio:16/10"><img src="${esc(pr.foto_finca || 'img/finca.svg')}" alt="Vista de ${esc(pr.finca || 'la finca')}"></div>
      </div>
    </div>
    <section class="section" aria-labelledby="disp-title">
      <div class="section-head"><h2 id="disp-title">Productos disponibles (${disponibles.length})</h2></div>
      ${disponibles.length ? `<div class="grid grid-3">${disponibles.map(AM.tarjetaProducto).join('')}</div>` : '<p class="muted">Este productor no tiene productos disponibles en este momento.</p>'}
    </section>
    ${otros.length ? `<section class="section" aria-labelledby="otros-title"><div class="section-head"><h2 id="otros-title">No disponibles por ahora</h2></div>
      <div class="grid grid-3">${otros.map(AM.tarjetaProducto).join('')}</div></section>` : ''}`;
})();
