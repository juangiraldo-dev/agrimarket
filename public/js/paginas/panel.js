// Panel del productor: "¿qué tengo que hacer hoy?" + resumen del mes calculado con datos reales.
(async () => {
  const { usuario } = await AM.iniciar({ rol: 'productor' });
  const { esc, icono } = AM;
  AM.$('[data-saludo]').textContent = `Hola, ${AM.primerNombre(usuario.nombre)}`;
  if (AM.params.get('bienvenida')) {
    AM.$('[data-bienvenida]').classList.remove('hidden');
    history.replaceState(null, '', 'panel.html');
  }
  const caja = AM.$('[data-panel]');

  const horas = (h) => {
    if (h == null) return '—';
    if (h < 1) return `${Math.max(1, Math.round(h * 60))} min`;
    const n = Math.round(h);
    return `${n} hora${n === 1 ? '' : 's'}`;
  };

  async function cargar() {
    let d;
    try {
      d = await AM.api('/panel');
    } catch (e) {
      caja.innerHTML = `<div class="alert alert-warning" role="alert">${icono('alerta')}<p>${esc(e.message)}</p></div>`;
      return;
    }
    const mes = AM.mesNombre(d.mes);
    const max = Math.max(1, ...d.porProducto.map((x) => x.n));
    const dif = d.aceptadas.mes - d.aceptadas.anterior;
    const comparacion =
      d.aceptadas.mes === 0 && d.aceptadas.anterior === 0
        ? 'Aún no hay pedidos aceptados'
        : dif > 0 ? `${dif} más que el mes pasado` : dif < 0 ? `${-dif} menos que el mes pasado` : 'Igual que el mes pasado';
    const detalleProductos = [
      d.productos.pausados ? `${d.productos.pausados} pausado${d.productos.pausados === 1 ? '' : 's'}` : '',
      d.productos.agotados ? `${d.productos.agotados} agotado${d.productos.agotados === 1 ? '' : 's'}` : '',
    ].filter(Boolean).join(' · ') || 'Todos visibles en las búsquedas';
    const barras = d.porProducto.length
      ? `<div class="bars" role="list">${d.porProducto
          .map((x) => `<div class="bar-row" role="listitem"><span>${esc(x.nombre.split(' ')[0])}</span><div class="bar" aria-hidden="true"><span style="width:${Math.round((x.n / max) * 100)}%"></span></div><strong>${x.n}</strong></div>`)
          .join('')}</div>`
      : '<p class="muted">Todavía no has recibido solicitudes este mes.</p>';

    caja.innerHTML = `
      <div class="grid grid-3" style="margin-bottom:var(--sp-5)">
        <a class="card kpi${d.pendientes ? ' alert' : ''}" href="solicitudes.html"><span class="row" style="gap:var(--sp-2)">${icono('campana')}<span class="label">Solicitudes por responder</span></span><span class="value" data-pending-count>${d.pendientes}</span><span>${d.pendientes ? 'Ver y responder →' : 'Estás al día →'}</span></a>
        <a class="card kpi" href="mis-productos.html"><span class="row" style="gap:var(--sp-2)">${icono('caja')}<span class="label">Productos publicados</span></span><span class="value">${d.productos.publicados}</span><span class="muted">${esc(detalleProductos)}</span></a>
        <div class="card kpi"><span class="row" style="gap:var(--sp-2)">${icono('check')}<span class="label">Pedidos aceptados en ${esc(mes)}</span></span><span class="value">${d.aceptadas.mes}</span><span class="muted">${esc(comparacion)}</span></div>
      </div>
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(340px,1fr));align-items:start">
        <section class="card" aria-labelledby="pend-title">
          <div class="card-title"><h2 id="pend-title" style="font-size:var(--fs-h3)">Solicitudes por responder</h2><a href="solicitudes.html">Ver todas</a></div>
          <div class="stack" data-recientes>${
            d.recientes.length
              ? d.recientes.map((s) => AM.tarjetaRecibida(s, usuario)).join('')
              : `<p class="muted" style="margin:0">No tienes solicitudes pendientes. Cuando un comprador te pida algo, aparecerá aquí.</p>`
          }</div>
        </section>
        <section class="card" aria-labelledby="rep-title">
          <div class="card-title"><h2 id="rep-title" style="font-size:var(--fs-h3)">Resumen de ${esc(mes)}</h2>${icono('grafica')}</div>
          <p class="legend">Solicitudes recibidas por producto</p>
          ${barras}
          <hr style="border:0;border-top:1px solid var(--c-border);margin:var(--sp-5) 0">
          <div class="grid grid-2" style="gap:var(--sp-4)">
            <div><p class="legend" style="margin:0">Tiempo de respuesta</p><p class="price" style="margin:0">${horas(d.tiempoRespuestaHoras)}</p><p class="muted" style="margin:0">Promedio del mes. Responder rápido da confianza</p></div>
            <div><p class="legend" style="margin:0">Pedidos rechazados</p><p class="price" style="margin:0">${d.rechazadas} de ${d.respondidas}</p><p class="muted" style="margin:0">${d.ultimoMotivo ? 'Último motivo: ' + esc(AM.minuscula(d.ultimoMotivo)) : 'Sin rechazos este mes'}</p></div>
          </div>
        </section>
      </div>`;
  }

  caja.addEventListener('click', (e) => {
    const a = e.target.closest('[data-aceptar]');
    const r = e.target.closest('[data-rechazar]');
    if (a) AM.responder(a, 'aceptar', cargar);
    if (r) AM.responder(r, 'rechazar', cargar);
  });
  cargar();
})();
