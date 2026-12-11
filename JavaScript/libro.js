(() => {
  const escritorio = matchMedia('(min-width: 1024px) and (min-height: 640px)');
  const reducir = matchMedia('(prefers-reduced-motion: reduce)');
  const limitar = (valor, min, max) => Math.min(max, Math.max(min, valor));

  function iniciar(libro) {
    const fijo = libro.querySelector('.libro-fijo');
    const escena = libro.querySelector('[data-libro-escena]');
    const paginas = [...libro.querySelectorAll('[data-libro-pagina]')];
    const cantos = [...libro.querySelectorAll('.libro-canto span')];
    const sombra = libro.querySelector('.libro-sombra');
    const sentido = libro.querySelector('[data-libro-sentido]');
    const anterior = libro.querySelector('[data-libro-anterior]');
    const siguiente = libro.querySelector('[data-libro-siguiente]');
    const indicador = libro.querySelector('[data-libro-indicador]');
    const ultimo = paginas.length - 1;
    const pausa = Number(getComputedStyle(libro).getPropertyValue('--libro-pausa'));
    const eventos = new AbortController();
    const { signal } = eventos;

    let tope;
    let tramo;
    let visible;
    let pasoVisible;
    let giro;
    let saliente;
    let gesto;
    let omitirClic = false;
    let cuadro = 0;
    let reposo = 0;
    let ultimoCuadro;
    let avance;
    let objetivo;
    let leerScroll = false;

    function mostrar(indice, fundido) {
      const paso = sentido?.value === 'inverso' ? ultimo - indice : indice;
      if (visible === indice && pasoVisible === paso) return;
      const anteriorVisible = paginas[visible];
      saliente?.classList.remove('libro-pagina--sale');
      if (anteriorVisible) {
        if (anteriorVisible.contains(document.activeElement)) escena.focus({ preventScroll: true });
        anteriorVisible.classList.remove('libro-pagina--activa');
        anteriorVisible.inert = true;
        if (fundido) {
          saliente = anteriorVisible;
          saliente.classList.add('libro-pagina--sale');
        }
      } else {
        paginas[0].classList.remove('libro-pagina--activa');
        paginas[0].inert = true;
      }

      visible = indice;
      pasoVisible = paso;
      const pagina = paginas[indice];
      pagina.classList.add('libro-pagina--activa');
      pagina.inert = false;
      cantos.forEach((canto, posicion) => { canto.hidden = posicion < paso; });
      anterior.setAttribute('aria-disabled', String(paso === 0));
      siguiente.setAttribute('aria-disabled', String(paso === ultimo));
      indicador.textContent = pagina.dataset.libroEtiqueta ?? (indice + ' / ' + (ultimo - 1));
    }

    function limpiarGiro() {
      if (!giro) return;
      giro.movil.classList.remove('libro-pagina--gira');
      giro.base.classList.remove('libro-pagina--debajo');
      escena.classList.remove('libro-escena--giro');
      giro.movil.removeAttribute('style');
      sombra.removeAttribute('style');
      giro = undefined;
    }

    function pintar(progreso, fundido = false) {
      const posicion = sentido?.value === 'inverso' ? ultimo - progreso : progreso;
      mostrar(Math.round(posicion), fundido);
      if (reducir.matches || Number.isInteger(posicion)) {
        limpiarGiro();
        return;
      }

      const indice = Math.floor(posicion);
      const vuelta = posicion - indice;
      if (giro?.indice !== indice) {
        limpiarGiro();
        giro = { indice, movil: paginas[indice], base: paginas[indice + 1] };
        giro.movil.classList.add('libro-pagina--gira');
        giro.base.classList.add('libro-pagina--debajo');
        escena.classList.add('libro-escena--giro');
      }

      const { movil } = giro;
      const elevacion = Math.sin(vuelta * Math.PI);
      movil.style.transform = 'rotateY(' + -180 * vuelta + 'deg)';
      movil.style.setProperty('--libro-reflejo', elevacion * .32);
      movil.style.setProperty('--libro-barrido', vuelta * 38 + '%');
      movil.style.setProperty('--libro-dorso', limitar((1 - vuelta) * 7, 0, 1));
      sombra.style.transform = 'scaleX(' + (.19 + elevacion * .78) + ')';
      sombra.style.opacity = elevacion * .68;
    }

    function posicionScroll() {
      return (tope - libro.getBoundingClientRect().top) / tramo;
    }

    function irA(paso, behavior = reducir.matches ? 'instant' : 'smooth') {
      const top = window.scrollY + (paso - posicionScroll()) * tramo;
      window.scrollTo({ top, behavior });
    }

    function solicitarCuadro() {
      if (!cuadro) cuadro = requestAnimationFrame(actualizar);
    }

    function actualizar(tiempo) {
      cuadro = 0;
      if (leerScroll) {
        leerScroll = false;
        // El redondeo del scroll a píxeles no debe iniciar un giro en una hoja entera.
        const posicion = limitar(posicionScroll(), 0, ultimo);
        const entero = Math.round(posicion);
        objetivo = Math.abs(posicion - entero) < .003 ? entero : posicion;
        clearTimeout(reposo);
        if (!reducir.matches && !gesto?.tomado && objetivo !== entero) {
          reposo = setTimeout(() => {
            // Asentar la hoja sin mover la página ni perder la posición del scroll.
            objetivo = entero;
            solicitarCuadro();
          }, 125);
        }
      }

      if (reducir.matches) {
        avance = Math.round(objetivo);
        pintar(avance, true);
        return;
      }

      const delta = ultimoCuadro === undefined ? 16 : Math.min(tiempo - ultimoCuadro, 50);
      avance += (objetivo - avance) * (1 - Math.exp(-delta / 35));
      if (Math.abs(objetivo - avance) < .003) avance = objetivo;
      pintar(avance);
      ultimoCuadro = avance === objetivo ? undefined : tiempo;
      if (avance !== objetivo) solicitarCuadro();
    }

    function seguirScroll() {
      leerScroll = true;
      solicitarCuadro();
    }

    function medir() {
      tope = parseFloat(getComputedStyle(fijo).top);
      tramo = Math.max(1, (libro.getBoundingClientRect().height - fijo.offsetHeight) / (ultimo + pausa));
    }

    function sincronizar() {
      clearTimeout(reposo);
      saliente?.classList.remove('libro-pagina--sale');
      objetivo = avance = Math.round(limitar(posicionScroll(), 0, ultimo));
      pintar(avance);
    }

    function navegar(paso) {
      const desde = sentido?.value === 'inverso' ? ultimo - visible : visible;
      const destino = desde + paso;
      if (destino >= 0 && destino <= ultimo) irA(destino);
    }

    anterior.addEventListener('click', () => navegar(-1), { signal });
    siguiente.addEventListener('click', () => navegar(1), { signal });
    libro.addEventListener('keydown', evento => {
      if (evento.target === sentido || evento.altKey || evento.ctrlKey || evento.metaKey) return;
      if (evento.key !== 'ArrowLeft' && evento.key !== 'ArrowRight') return;
      evento.preventDefault();
      navegar(evento.key === 'ArrowLeft' ? -1 : 1);
    }, { signal });
    sentido?.addEventListener('change', () => {
      irA(0, 'instant');
      sincronizar();
    }, { signal });

    escena.addEventListener('pointerdown', evento => {
      if (!evento.isPrimary || evento.button !== 0) return;
      omitirClic = false;
      const { pointerId: id, clientX: x, clientY: y, timeStamp: tiempo } = evento;
      gesto = { id, x, y, tiempo, ultimoX: x, velocidad: 0 };
    }, { signal });

    escena.addEventListener('pointermove', evento => {
      if (gesto?.id !== evento.pointerId) return;
      const dx = evento.clientX - gesto.x;
      if (!gesto.tomado) {
        const dy = Math.abs(evento.clientY - gesto.y);
        if (Math.max(Math.abs(dx), dy) < 8) return;
        const paso = -Math.sign(dx);
        const desde = Math.round(limitar(posicionScroll(), 0, ultimo));
        if (Math.abs(dx) < dy * 1.25 || desde + paso < 0 || desde + paso > ultimo) {
          gesto = undefined;
          return;
        }
        clearTimeout(reposo);
        Object.assign(gesto, { tomado: true, paso, desde, ancho: escena.clientWidth });
        omitirClic = true;
        escena.setPointerCapture(evento.pointerId);
        escena.classList.add('libro-escena--arrastre');
      }
      const tiempo = evento.timeStamp - gesto.tiempo;
      if (tiempo > 0) gesto.velocidad = (evento.clientX - gesto.ultimoX) / tiempo;
      gesto.ultimoX = evento.clientX;
      gesto.tiempo = evento.timeStamp;
      gesto.progreso = limitar(-dx * gesto.paso / (gesto.ancho * .82), 0, 1);
      if (!reducir.matches) irA(gesto.desde + gesto.paso * gesto.progreso, 'instant');
    }, { signal });

    function soltar(evento, cancelado) {
      if (gesto?.id !== evento.pointerId) return;
      const { tomado, desde, paso, progreso, velocidad, tiempo } = gesto;
      gesto = undefined;
      if (!tomado) return;
      escena.classList.remove('libro-escena--arrastre');
      if (escena.hasPointerCapture(evento.pointerId)) escena.releasePointerCapture(evento.pointerId);
      const impulso = evento.timeStamp - tiempo < 100 && -velocidad * paso >= .45;
      const avanzar = !cancelado && (progreso >= .32 || (progreso >= .08 && impulso));
      irA(desde + (avanzar ? paso : 0));
    }

    escena.addEventListener('pointerup', evento => soltar(evento, false), { signal });
    escena.addEventListener('pointercancel', evento => soltar(evento, true), { signal });
    escena.addEventListener('lostpointercapture', evento => {
      if (evento.target === escena) soltar(evento, true);
    }, { signal });
    escena.addEventListener('dragstart', evento => evento.preventDefault(), { signal });
    escena.addEventListener('click', evento => {
      if (!omitirClic || evento.detail === 0) return;
      evento.preventDefault();
      evento.stopPropagation();
      omitirClic = false;
    }, { capture: true, signal });
    escena.addEventListener('animationend', evento => {
      if (evento.animationName === 'libro-fundido') evento.target.classList.remove('libro-pagina--sale');
    }, { signal });

    medir();
    sincronizar();
    const tamanos = new ResizeObserver(() => {
      medir();
      seguirScroll();
    });
    tamanos.observe(libro);
    window.addEventListener('scroll', seguirScroll, { passive: true, signal });
    reducir.addEventListener('change', sincronizar, { signal });

    return () => {
      eventos.abort();
      tamanos.disconnect();
      cancelAnimationFrame(cuadro);
      clearTimeout(reposo);
      limpiarGiro();
      saliente?.classList.remove('libro-pagina--sale');
      escena.classList.remove('libro-escena--arrastre');
      paginas[visible].classList.remove('libro-pagina--activa');
      paginas[visible].inert = true;
    };
  }

  function activar(libro) {
    if (!libro.hasAttribute('data-libro-portafolio')) {
      iniciar(libro);
      return;
    }

    let detener;
    function actualizarVista() {
      if (escritorio.matches) {
        detener?.();
        detener = undefined;
      } else if (!detener) {
        detener = iniciar(libro);
      }
    }
    escritorio.addEventListener('change', actualizarVista);
    actualizarVista();
  }

  async function incrustar(espacio) {
    try {
      const respuesta = await fetch(espacio.dataset.libroOrigen);
      if (!respuesta.ok) throw new Error('HTTP ' + respuesta.status);
      const documento = new DOMParser().parseFromString(await respuesta.text(), 'text/html');
      const libro = documento.querySelector('[data-libro]');
      if (!libro) throw new Error('No se encontró el libro.');
      libro.querySelectorAll('h2').forEach(titulo => {
        const subtitulo = documento.createElement('h3');
        if (titulo.id) subtitulo.id = titulo.id;
        subtitulo.textContent = titulo.textContent;
        titulo.replaceWith(subtitulo);
      });
      espacio.replaceChildren(libro);
      activar(libro);
      // La inserción cambia la altura del lab después de que el navegador resuelve el ancla.
      if (location.hash === '#libro') espacio.closest('#libro').scrollIntoView({ behavior: 'instant' });
    } catch {
      espacio.textContent = 'No se pudo cargar la vista integrada.';
    }
  }

  document.querySelectorAll('[data-libro]').forEach(activar);
  document.querySelectorAll('[data-libro-origen]').forEach(incrustar);
})();
