// Bandeja de solicitudes recibidas (RF-09, HU-06): aceptar o rechazar con confirmación y motivo.
(async () => {
  const { usuario } = await AM.iniciar({ rol: 'productor' });
  const { esc, icono } = AM;
  const lista = AM.$('[data-lista]');
  let pestana = ['pendiente', 'aceptada', 'rechazada'].includes(AM.params.get('estado')) ? AM.params.get('estado') : 'pendiente';
  const VACIO = {
    pendiente: 'No tienes solicitudes por responder. ¡Estás al día!',
    aceptada: 'Todavía no has aceptado pedidos.',
    rechazada: 'No has rechazado ningún pedido.',
  };

  async function cargar() {
    AM.$$('[data-tab]').forEach((t) => {
      const activa = t.dataset.tab === pestana;
      t.setAttribute('aria-selected', String(activa));
      t.tabIndex = activa ? 0 : -1;
    });
    try {
      const { solicitudes, conteo } = await AM.api('/solicitudes-recibidas?estado=' + pestana);
      Object.entries(conteo).forEach(([k, n]) => (AM.$(`[data-conteo="${k}"]`).textContent = n));
      lista.innerHTML = solicitudes.length
        ? solicitudes.map((s) => AM.tarjetaRecibida(s, usuario)).join('')
        : `<div class="card empty">${icono('bandeja')}<p class="muted" style="margin:0">${VACIO[pestana]}</p></div>`;
    } catch (e) {
      lista.innerHTML = `<div class="alert alert-warning" role="alert">${icono('alerta')}<p>${esc(e.message)}</p></div>`;
    }
  }

  const tabs = AM.$$('[data-tab]');
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => {
      pestana = t.dataset.tab;
      history.replaceState(null, '', 'solicitudes.html' + (pestana === 'pendiente' ? '' : '?estado=' + pestana));
      cargar();
    });
    // Flechas izquierda/derecha entre pestañas (patrón ARIA de pestañas)
    t.addEventListener('keydown', (e) => {
      if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
      const sig = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      sig.focus();
      sig.click();
    });
  });
  lista.addEventListener('click', (e) => {
    const a = e.target.closest('[data-aceptar]');
    const r = e.target.closest('[data-rechazar]');
    if (a) AM.responder(a, 'aceptar', cargar);
    if (r) AM.responder(r, 'rechazar', cargar);
  });
  cargar();
})();
