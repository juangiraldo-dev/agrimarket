// Publicar o editar un producto en 3 pasos (RF-04, RF-05, HU-02): foto primero, unidad antes del precio.
(async () => {
  await AM.iniciar({ rol: 'productor' });
  const form = AM.$('[data-publicar]');
  const pasos = AM.$$('.stepper li');
  const vista = AM.$('[data-preview]');
  const editar = AM.params.get('editar');
  let fotoNueva = null;
  let fotoActual = null;

  function marcarPasos() {
    const hechos = [
      !!(fotoNueva || fotoActual),
      form.nombre.value.trim().length > 0,
      form.precio.value.trim() !== '' && form.cantidad.value !== '',
    ];
    const actual = hechos.indexOf(false);
    pasos.forEach((li, i) => {
      li.className = hechos[i] ? 'done' : i === actual ? 'current' : '';
      if (i === actual) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    });
  }
  function etiquetasUnidad() {
    const u = AM.unidad(form.unidad.value);
    AM.$('[data-unidad-singular]').textContent = u.singular;
    AM.$('[data-unidad-plural]').textContent = u.plural;
  }
  function mostrarFoto(src) {
    vista.src = src;
    vista.classList.remove('hidden');
    AM.$('[data-foto-texto]').textContent = 'Tocar aquí para cambiar la foto';
  }

  form.addEventListener('input', marcarPasos);
  form.addEventListener('change', (e) => {
    if (e.target.name === 'unidad') etiquetasUnidad();
    marcarPasos();
  });
  form.foto.addEventListener('change', async () => {
    const archivo = form.foto.files[0];
    if (!archivo) return;
    AM.limpiarErrores(form);
    try {
      fotoNueva = await AM.leerFoto(archivo);
      mostrarFoto(fotoNueva);
      marcarPasos();
    } catch (err) {
      AM.mostrarError(form, 'foto', err.message);
    }
  });

  if (editar) {
    document.title = 'Editar producto · AgriMarket';
    AM.$('[data-titulo]').textContent = 'Editar producto';
    AM.$('[data-subtitulo]').textContent = 'Cambia lo que necesites. Si se agotó, pon la cantidad en 0 o páusalo desde “Mis productos”.';
    AM.$('[data-enviar]').lastChild.textContent = 'Guardar cambios';
    try {
      const { producto: p } = await AM.api('/mis-productos/' + encodeURIComponent(editar));
      form.nombre.value = p.nombre;
      form.querySelector(`input[name="categoria"][value="${p.categoria}"]`).checked = true;
      form.querySelector(`input[name="unidad"][value="${p.unidad}"]`).checked = true;
      form.precio.value = Number(p.precio).toLocaleString('es-CO');
      form.cantidad.value = p.cantidad;
      form.cantidad.min = 0;
      form.cantidad.dataset.msg = 'Escribe cuánto tienes disponible (0 si se agotó)';
      form.descripcion.value = p.descripcion || '';
      fotoActual = p.foto;
      mostrarFoto(p.foto);
    } catch (err) {
      AM.errorPagina(err.message);
      form.classList.add('hidden');
      return;
    }
  }
  etiquetasUnidad();
  marcarPasos();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    let ok = AM.validar(form);
    if (!fotoNueva && !fotoActual) {
      AM.mostrarError(form, 'foto', 'Agrega una foto del producto: es lo primero que miran los compradores.', ok);
      ok = false;
    }
    if (!ok) return;
    const boton = AM.$('[data-enviar]');
    AM.ocupado(boton, true, editar ? 'Guardando…' : 'Publicando…');
    const datos = {
      nombre: form.nombre.value,
      categoria: form.categoria.value,
      unidad: form.unidad.value,
      precio: form.precio.value,
      cantidad: form.cantidad.value,
      descripcion: form.descripcion.value,
      foto: fotoNueva || undefined,
    };
    try {
      if (editar) await AM.api('/mis-productos/' + encodeURIComponent(editar), { metodo: 'PUT', datos });
      else await AM.api('/mis-productos', { metodo: 'POST', datos });
      location.href = 'mis-productos.html?guardado=' + (editar ? 'editado' : 'nuevo');
    } catch (err) {
      AM.ocupado(boton, false);
      AM.mostrarError(form, err.campo, err.message);
    }
  });
})();
