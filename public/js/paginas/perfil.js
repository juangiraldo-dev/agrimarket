// Mi perfil (RF-03): datos de contacto, finca y fotos. Los compradores ven esta información.
(async () => {
  const { usuario } = await AM.iniciar({ rol: 'cualquiera' });
  const form = AM.$('[data-perfil]');
  const esProductor = usuario.rol === 'productor';
  const fotos = {};
  AM.$$('[data-only="productor"]', form).forEach((el) => el.classList.toggle('hidden', !esProductor));
  if (esProductor) {
    const ver = AM.$('[data-ver-como]');
    ver.href = 'productor.html?id=' + usuario.id;
    ver.classList.remove('hidden');
    AM.$('[data-perfil-ayuda]').textContent = 'Así te ven los compradores. Una foto real de ti y de tu finca genera confianza.';
  }
  const formatoCelular = (c) => String(c || '').replace(/^(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3');

  function pintar(u) {
    form.nombre.value = u.nombre;
    form.celular.value = formatoCelular(u.celular);
    form.municipio.value = u.municipio;
    AM.$('[data-avatar]').innerHTML = AM.avatar(u, 'avatar lg');
    AM.$('[data-correo]').textContent = `Ingresas con el correo ${u.correo}. El correo no se muestra a otros usuarios.`;
    if (esProductor) {
      form.finca.value = u.finca || '';
      form.descripcion.value = u.descripcion || '';
      form.aviso_whatsapp.checked = u.aviso_whatsapp;
      AM.$('[data-foto-finca]').src = u.foto_finca || 'img/finca.svg';
    }
  }
  pintar(usuario);
  form.classList.remove('hidden');
  AM.$('[data-cargando]').remove();

  for (const campo of ['foto', 'foto_finca']) {
    form[campo].addEventListener('change', async () => {
      const archivo = form[campo].files[0];
      if (!archivo) return;
      try {
        fotos[campo] = await AM.leerFoto(archivo, campo === 'foto' ? 600 : 1200);
        if (campo === 'foto') AM.$('[data-avatar]').innerHTML = `<div class="avatar lg"><img src="${fotos.foto}" alt=""></div>`;
        else AM.$('[data-foto-finca]').src = fotos.foto_finca;
        AM.aviso('Foto lista. Presiona “Guardar cambios” para conservarla.', 'info');
      } catch (err) {
        AM.aviso(err.message, 'warning');
      }
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!AM.validar(form)) return;
    const boton = form.querySelector('[type="submit"]');
    AM.ocupado(boton, true);
    try {
      const r = await AM.api('/perfil', {
        metodo: 'PUT',
        datos: {
          nombre: form.nombre.value,
          celular: form.celular.value,
          municipio: form.municipio.value,
          finca: esProductor ? form.finca.value : null,
          descripcion: esProductor ? form.descripcion.value : null,
          aviso_whatsapp: esProductor && form.aviso_whatsapp.checked,
          ...fotos,
        },
      });
      delete fotos.foto;
      delete fotos.foto_finca;
      pintar(r.usuario);
      AM.aviso('Guardamos tus cambios.');
    } catch (err) {
      AM.mostrarError(form, err.campo, err.message);
    } finally {
      AM.ocupado(boton, false);
    }
  });
})();
