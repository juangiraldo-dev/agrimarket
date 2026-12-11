// Seguimiento de solicitudes del comprador (RF-09): estado con texto, ícono y color.
(async () => {
  const { usuario } = await AM.iniciar({ rol: 'comprador' });
  const { esc, icono } = AM;
  const lista = AM.$('[data-lista]');
  let solicitudes;
  try {
    ({ solicitudes } = await AM.api('/mis-solicitudes'));
  } catch (e) {
    lista.innerHTML = `<div class="alert alert-warning" role="alert">${icono('alerta')}<p>${esc(e.message)}</p></div>`;
    return;
  }

  // Confirmación justo después de enviar (mejora de la prueba de usabilidad de la Actividad 2)
  const enviada = Number(AM.params.get('enviada'));
  const s0 = solicitudes.find((s) => s.id === enviada);
  if (s0) {
    const alerta = AM.$('[data-alerta-enviada]');
    alerta.querySelector('p').innerHTML = `<strong>¡Listo! Tu solicitud fue enviada.</strong> ${esc(s0.productor)} la verá en su panel.
      Aquí verás su respuesta; normalmente tarda menos de un día.`;
    alerta.classList.remove('hidden');
    alerta.focus();
    history.replaceState(null, '', 'mis-solicitudes.html');
  }

  if (!solicitudes.length) {
    lista.innerHTML = `<div class="card empty">${icono('bandeja')}<h2 style="font-size:var(--fs-h4)">Aún no has enviado solicitudes</h2>
      <p class="muted">Busca un producto y pídeselo directamente a quien lo cultiva.</p><a class="btn btn-primary" href="buscar.html">Buscar productos</a></div>`;
    return;
  }

  lista.innerHTML = solicitudes
    .map((s) => {
      const pide = AM.cantidad(s.cantidad, s.unidad);
      const productor = AM.primerNombre(s.productor);
      let cuando, acciones;
      if (s.estado === 'pendiente') {
        cuando = 'Enviada ' + AM.minuscula(AM.hace(s.creado_en));
        const texto = `Hola ${productor}, soy ${usuario.nombre}. Te envié por AgriMarket un pedido de ${pide} de ${AM.minuscula(s.producto)}.`;
        acciones = `<p class="muted" style="margin:0;flex-basis:100%">El productor responderá pronto. Puedes escribirle si es urgente.</p>
          <a class="btn btn-ghost" href="${AM.whatsapp(s.celular, texto)}" target="_blank" rel="noopener">${icono('whatsapp')}Escribirle por WhatsApp</a>`;
      } else if (s.estado === 'aceptada') {
        cuando = 'Aceptada ' + AM.minuscula(AM.hace(s.respondido_en));
        const texto = `Hola ${productor}, soy ${usuario.nombre}. Aceptaste mi pedido de ${pide} de ${AM.minuscula(s.producto)} en AgriMarket. ¿Cómo acordamos la entrega?`;
        acciones = `<p style="margin:0;flex-basis:100%">${esc(productor)} aceptó tu pedido. Escríbele para acordar la entrega y el pago.</p>
          <a class="btn btn-whatsapp" href="${AM.whatsapp(s.celular, texto)}" target="_blank" rel="noopener">${icono('whatsapp')}Acordar entrega por WhatsApp</a>`;
      } else {
        cuando = 'Rechazada ' + AM.minuscula(AM.hace(s.respondido_en));
        const palabra = s.producto.split(' ')[0];
        acciones = `<p class="muted" style="margin:0;flex-basis:100%">${s.motivo_rechazo ? `Motivo: “${esc(s.motivo_rechazo)}”.` : 'El productor no indicó el motivo.'}</p>
          <a class="btn btn-secondary" href="buscar.html?q=${encodeURIComponent(palabra)}">Buscar otro productor de ${esc(palabra.toLowerCase())}</a>`;
      }
      return `<article class="card request">
        <div class="thumb"><img src="${esc(s.foto)}" alt=""></div>
        <div>
          <h3><a href="producto.html?id=${s.producto_id}" style="color:inherit">${esc(s.producto)}</a></h3>
          <div class="meta">${icono('usuario', 'icon-sm')}${esc(s.productor)} · ${esc(s.municipio)}</div>
          <p style="margin:var(--sp-2) 0 0"><strong>${esc(pide)} · ${esc(cuando)}</strong></p>
          ${s.mensaje ? `<p class="quote">“${esc(s.mensaje)}”</p>` : ''}
        </div>
        ${AM.insignia(s.estado)}
        <div class="actions">${acciones}</div>
      </article>`;
    })
    .join('');
})();
