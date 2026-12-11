// Ingreso (RF-02). Si la persona venía de otra página (p. ej. pedir un producto), vuelve allí.
(async () => {
  const { usuario } = await AM.iniciar();
  const next = AM.params.get('next');
  const destino = next && /^[a-z0-9-]+\.html(\?[^#]*)?$/i.test(next) ? next : null;
  const ir = (u) => location.replace(destino || (u.rol === 'productor' ? 'panel.html' : 'buscar.html'));
  if (usuario) return ir(usuario);
  if (destino) AM.$('[data-link-registro]').href = 'registro.html?rol=comprador&next=' + encodeURIComponent(destino);

  const form = AM.$('[data-ingreso]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!AM.validar(form)) return;
    const boton = form.querySelector('[type="submit"]');
    AM.ocupado(boton, true, 'Ingresando…');
    try {
      const r = await AM.api('/auth/ingreso', { metodo: 'POST', datos: { correo: form.correo.value, clave: form.clave.value } });
      ir(r.usuario);
    } catch (err) {
      AM.ocupado(boton, false);
      AM.mostrarError(form, null, err.message);
    }
  });

  // Cuentas de demostración para las pruebas de usabilidad y el video
  AM.$$('[data-demo]').forEach((b) =>
    b.addEventListener('click', () => {
      form.correo.value = b.dataset.demo;
      form.clave.value = 'campo123';
      form.requestSubmit();
    })
  );
})();
