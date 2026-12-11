// Búsqueda por nombre, categoría y municipio (RF-06, HU-03). Consulta la API en cada cambio.
(async () => {
  await AM.iniciar();
  const form = AM.$('[data-filtros]');
  const q = AM.$('#fq');
  const mun = AM.$('#fmun');
  const resultados = AM.$('[data-resultados]');
  const vacio = AM.$('[data-vacio]');
  const cuenta = AM.$('[data-result-count]');
  const mas = AM.$('[data-mas]');
  let cat = AM.params.get('cat') || '';
  q.value = AM.params.get('q') || '';
  mun.value = AM.params.get('mun') || '';
  let turno = 0;

  async function buscar() {
    const mio = ++turno;
    const p = new URLSearchParams();
    if (q.value.trim()) p.set('q', q.value.trim());
    if (cat) p.set('cat', cat);
    if (mun.value) p.set('mun', mun.value);
    history.replaceState(null, '', 'buscar.html' + (p.toString() ? '?' + p : ''));
    AM.$$('.chip', form).forEach((ch) => ch.setAttribute('aria-pressed', String(ch.dataset.cat === cat)));
    try {
      const { total, productos } = await AM.api('/productos?' + p);
      if (mio !== turno) return; // llegó una búsqueda más reciente
      resultados.innerHTML = productos.map(AM.tarjetaProducto).join('');
      resultados.classList.toggle('hidden', total === 0);
      vacio.classList.toggle('hidden', total > 0);
      cuenta.textContent = total === 1 ? '1 producto disponible' : `${total} productos disponibles`;
      mas.classList.toggle('hidden', total <= productos.length);
      mas.textContent = `Mostrando los ${productos.length} más recientes. Usa los filtros para encontrar el resto.`;
    } catch (e) {
      resultados.innerHTML = `<div class="alert alert-warning" role="alert">${AM.icono('alerta')}<p>${AM.esc(e.message)}</p></div>`;
    }
  }

  let espera;
  q.addEventListener('input', () => {
    clearTimeout(espera);
    espera = setTimeout(buscar, 250);
  });
  mun.addEventListener('change', buscar);
  AM.$$('.chip', form).forEach((ch) =>
    ch.addEventListener('click', () => {
      cat = ch.dataset.cat;
      buscar();
    })
  );
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    buscar();
  });
  AM.$('[data-quitar]').addEventListener('click', () => {
    cat = '';
    q.value = '';
    mun.value = '';
    buscar();
    q.focus();
  });
  buscar();
})();
