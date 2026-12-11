// Inicio: productos recién cosechados desde la base de datos.
(async () => {
  const { usuario } = await AM.iniciar();
  if (usuario) AM.$('[data-solo-visitante]').classList.add('hidden');
  const caja = AM.$('[data-recientes]');
  try {
    const { productos } = await AM.api('/productos?limite=3');
    caja.innerHTML = productos.length
      ? productos.map(AM.tarjetaProducto).join('')
      : '<p class="muted">Todavía no hay productos publicados.</p>';
  } catch (e) {
    caja.innerHTML = `<p class="muted">${AM.esc(e.message)}</p>`;
  }
})();
