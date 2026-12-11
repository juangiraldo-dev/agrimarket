// Gestión del catálogo (RF-05, HU-08): editar, pausar/activar y eliminar con confirmación.
(async () => {
  await AM.iniciar({ rol: 'productor' });
  const { esc, icono } = AM;
  const caja = AM.$('[data-tabla]');
  const guardado = AM.params.get('guardado');
  if (guardado) {
    const a = AM.$('[data-guardado]');
    a.querySelector('p').innerHTML =
      guardado === 'nuevo'
        ? '<strong>¡Listo! Tu producto ya está publicado.</strong> Los compradores ya lo pueden encontrar en las búsquedas.'
        : '<strong>Cambios guardados.</strong> Los compradores ya ven la información actualizada.';
    a.classList.remove('hidden');
    a.focus();
    history.replaceState(null, '', 'mis-productos.html');
  }

  function fila(p) {
    const estado = AM.estadoProducto(p);
    const nombre = esc(p.nombre);
    const pend = p.pendientes
      ? `<br><a href="solicitudes.html">${p.pendientes} solicitud${p.pendientes === 1 ? '' : 'es'} pendiente${p.pendientes === 1 ? '' : 's'}</a>`
      : '';
    const alternar =
      p.estado === 'pausado'
        ? `<button class="btn btn-ghost" data-activar aria-label="Activar ${nombre}">${icono('play')}Activar</button>`
        : `<button class="btn btn-ghost" data-pausar aria-label="Pausar ${nombre}">${icono('pausa')}Pausar</button>`;
    return `<tr data-id="${p.id}" data-nombre="${nombre}">
      <td data-label="Producto"><span class="row" style="flex-wrap:nowrap"><span class="thumb"><img src="${esc(p.foto)}" alt=""></span><span><strong>${nombre}</strong>${pend}</span></span></td>
      <td data-label="Precio">${AM.pesos(p.precio)} / ${esc(AM.unidad(p.unidad).corta)}</td>
      <td data-label="Disponible">${esc(AM.cantidad(p.cantidad, p.unidad))}</td>
      <td data-label="Estado">${AM.insignia(estado, p.estado === 'pausado' && p.cantidad === 0 ? 'Pausado (agotado)' : null)}</td>
      <td data-label="Acciones" class="actions"><span class="row" style="gap:var(--sp-2)">
        <a class="btn btn-ghost" href="publicar.html?editar=${p.id}" aria-label="Editar ${nombre}">${icono('editar')}Editar</a>
        ${alternar}
        <button class="btn btn-danger" data-eliminar aria-label="Eliminar ${nombre}">${icono('basura')}Eliminar</button>
      </span></td>
    </tr>`;
  }

  async function cargar() {
    try {
      const { productos } = await AM.api('/mis-productos');
      caja.innerHTML = productos.length
        ? `<div class="card" style="padding:0;overflow:hidden"><table class="table">
            <caption class="sr-only">Tus productos publicados</caption>
            <thead><tr><th scope="col">Producto</th><th scope="col">Precio</th><th scope="col">Disponible</th><th scope="col">Estado</th><th scope="col">Acciones</th></tr></thead>
            <tbody>${productos.map(fila).join('')}</tbody></table></div>`
        : `<div class="card empty">${icono('caja')}<h2 style="font-size:var(--fs-h4)">Aún no has publicado productos</h2>
            <p class="muted">Toma una foto de lo que cosechaste, ponle precio y listo. Tardas menos de 3 minutos.</p>
            <a class="btn btn-primary btn-lg" href="publicar.html">${icono('mas')}Publicar mi primer producto</a></div>`;
    } catch (e) {
      caja.innerHTML = `<div class="alert alert-warning" role="alert">${icono('alerta')}<p>${esc(e.message)}</p></div>`;
    }
  }

  caja.addEventListener('click', async (e) => {
    const boton = e.target.closest('[data-pausar], [data-activar], [data-eliminar]');
    if (!boton) return;
    const fila = boton.closest('tr');
    const { id, nombre } = fila.dataset;
    try {
      if (boton.matches('[data-eliminar]')) {
        const ok = await AM.confirmar({
          titulo: `¿Eliminar ${nombre}?`,
          texto: 'Dejará de aparecer en AgriMarket. Esta acción no se puede deshacer. Si solo se agotó, mejor páusalo.',
          ok: 'Sí, eliminar',
          peligro: true,
        });
        if (!ok) return;
        AM.ocupado(boton, true, 'Eliminando…');
        await AM.api('/mis-productos/' + id, { metodo: 'DELETE' });
        AM.aviso(`Eliminaste ${nombre}.`, 'info');
      } else {
        const pausar = boton.matches('[data-pausar]');
        AM.ocupado(boton, true, pausar ? 'Pausando…' : 'Activando…');
        await AM.api(`/mis-productos/${id}/estado`, { metodo: 'PATCH', datos: { estado: pausar ? 'pausado' : 'publicado' } });
        AM.aviso(pausar ? `Pausaste ${nombre}. Ya no aparece en las búsquedas.` : `${nombre} volvió a aparecer en las búsquedas.`);
      }
      await cargar();
    } catch (err) {
      AM.ocupado(boton, false);
      AM.aviso(err.message, 'warning');
    }
  });
  cargar();
})();
