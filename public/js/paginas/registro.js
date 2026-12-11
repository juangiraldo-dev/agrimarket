// Registro (RF-01, HU-01): dos opciones grandes para el tipo de usuario y solo seis campos.
(async () => {
  const { usuario } = await AM.iniciar();
  if (usuario) return location.replace(usuario.rol === 'productor' ? 'panel.html' : 'buscar.html');
  const form = AM.$('[data-registro]');
  const next = AM.params.get('next');
  const destino = next && /^[a-z0-9-]+\.html(\?[^#]*)?$/i.test(next) ? next : null;
  if (destino) AM.$('[data-link-ingreso]').href = 'login.html?next=' + encodeURIComponent(destino);
  if (AM.params.get('rol') === 'comprador') form.querySelector('input[value="comprador"]').checked = true;

  const sincronizar = () => {
    const rol = form.rol.value;
    AM.$$('[data-only="productor"]', form).forEach((el) => el.classList.toggle('hidden', rol !== 'productor'));
  };
  form.addEventListener('change', (e) => {
    if (e.target.name === 'rol') sincronizar();
  });
  sincronizar();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!AM.validar(form)) return;
    const boton = form.querySelector('[type="submit"]');
    AM.ocupado(boton, true, 'Creando tu cuenta…');
    const rol = form.rol.value;
    try {
      await AM.api('/auth/registro', {
        metodo: 'POST',
        datos: {
          rol,
          nombre: form.nombre.value,
          celular: form.celular.value,
          correo: form.correo.value,
          clave: form.clave.value,
          municipio: form.municipio.value,
          finca: rol === 'productor' ? form.finca.value : null,
          aviso_whatsapp: rol === 'productor' && form.aviso_whatsapp.checked,
          autoriza_datos: form.autoriza.checked,
        },
      });
      location.replace(rol === 'productor' ? 'panel.html?bienvenida=1' : destino || 'buscar.html');
    } catch (err) {
      AM.ocupado(boton, false);
      AM.mostrarError(form, err.campo, err.message);
      if (err.estado === 409 && err.campo === 'correo') {
        AM.$('#error-correo span').insertAdjacentHTML('beforeend', ' <a href="login.html">Ingresa aquí</a>');
      }
    }
  });
})();
