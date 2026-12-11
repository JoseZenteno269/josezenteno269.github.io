(() => {
  const reducido = matchMedia('(prefers-reduced-motion: reduce)');
  const fino = matchMedia('(hover: hover) and (pointer: fine)');
  const piezas = [...document.querySelectorAll('[data-profundidad], .lab-vidrio__tarjeta, .lab-vidrio__ficha')].map(el => {
    const ficha = el.classList.contains('lab-vidrio__ficha');
    const escenario = el.matches('[data-vidrio-tarjeta]') ? el.closest('[data-vidrio-escenario]') : null;
    const zona = escenario || (ficha ? el.parentElement : el.closest('.profundidad-marco') || el);
    return {
      el,
      ficha,
      zona,
      escenario,
      rect: { x: 0, y: 0, ancho: 0, alto: 0 },
      objDx: 0,
      objDy: 0,
      objFuerza: 0,
      actDx: 0,
      actDy: 0,
      luzDx: 0,
      luzDy: 0,
      luzFuerza: 0,
      pendiente: false,
      ambiente: false,
      activa: false,
    };
  });

  const entradas = document.querySelectorAll('.profundidad-entrada');
  const entrada = new IntersectionObserver(cambios => {
    for (const { target, isIntersecting } of cambios) {
      if (!isIntersecting) continue;
      entrada.unobserve(target);
      target.classList.replace('profundidad--pendiente', 'profundidad--activa');
    }
  });
  if (!reducido.matches) {
    for (const el of entradas) {
      el.classList.add('profundidad--pendiente');
      entrada.observe(el);
    }
  }

  // La tarjeta del lab puede estar fuera de pantalla aunque el escenario asome.
  const porSuperficie = new Map(piezas.map(pieza => [pieza.escenario ? pieza.el : pieza.zona, pieza]));

  const visibles = new Set();
  const duracionAmbiente = 4200;
  const esperaAmbiente = 5500;
  const propsGiro = ['--rx', '--ry', '--sx', '--sy'];
  const propsLuz = ['--lx', '--ly', '--lo', '--bx', '--by'];
  let puntero;
  let cuadro = 0;
  let ultimoMs = 0;
  let destelloInicio = 0;
  let relojAmbiente = 0;
  let pestanaVisible = document.visibilityState === 'visible';

  const limitar = valor => Math.min(1, Math.max(-1, valor));
  const lerp = (a, b, t) => a + (b - a) * t;

  function hayAmbiente() {
    for (const pieza of visibles) {
      if (pieza.objFuerza < 1) return true;
    }
    return false;
  }

  function limpiarPieza(pieza) {
    pieza.actDx = 0;
    pieza.actDy = 0;
    pieza.luzDx = 0;
    pieza.luzDy = 0;
    pieza.luzFuerza = 0;
    pieza.objDx = 0;
    pieza.objDy = 0;
    pieza.objFuerza = 0;
    pieza.pendiente = false;
    pieza.ambiente = false;
    pieza.giraba = false;
    if (!pieza.activa) return;
    pieza.activa = false;
    for (const prop of propsGiro) pieza.el.style.removeProperty(prop);
    for (const prop of propsLuz) pieza.el.style.removeProperty(prop);
  }

  function medirPosiciones() {
    if (reducido.matches || !pestanaVisible || !visibles.size) return;
    const { scrollX: x, scrollY: y } = window;
    const anchoViewport = Math.max(1, window.innerWidth);
    for (const pieza of visibles) {
      // La zona de referencia queda fuera de la inclinación.
      const { zona, el } = pieza;
      const rect = zona.getBoundingClientRect();
      const base = { x: rect.left + x, y: rect.top + y, ancho: rect.width, alto: rect.height };
      const medida = pieza.escenario && el.offsetParent === zona ? {
        x: base.x + zona.clientLeft + el.offsetLeft,
        y: base.y + zona.clientTop + el.offsetTop,
        ancho: el.offsetWidth,
        alto: el.offsetHeight,
      } : base;
      if (pieza.activa && (medida.ancho !== pieza.rect.ancho || medida.alto !== pieza.rect.alto)) {
        pieza.pendiente = true;
        solicitar();
      }
      pieza.rect = medida;
      pieza.desfase = pieza.ficha ? Math.max(0, limitar(rect.left / anchoViewport)) * .18 : 0;
    }
    actualizarObjetivos();
  }

  function actualizarObjetivos() {
    if (reducido.matches || !pestanaVisible || !visibles.size) return;
    const { scrollX: x, scrollY: y } = window;
    for (const pieza of visibles) {
      const { ficha, rect: { x: izquierda, y: arriba, ancho, alto } } = pieza;
      let fuerza = 0;
      let dx = 0;
      let dy = 0;
      if (puntero && fino.matches && ancho && alto) {
        const px = puntero.x + x - izquierda;
        const py = puntero.y + y - arriba;
        const distancia = Math.hypot(Math.max(0, -px, px - ancho), Math.max(0, -py, py - alto));
        fuerza = ficha ? Math.max(0, 1 - distancia / 40) : Number(distancia === 0);
        dx = limitar(2 * px / ancho - 1) * fuerza;
        dy = limitar(2 * py / alto - 1) * fuerza;
      }
      if (dx === pieza.objDx && dy === pieza.objDy && fuerza === pieza.objFuerza) continue;
      pieza.objDx = dx;
      pieza.objDy = dy;
      pieza.objFuerza = fuerza;
      pieza.pendiente = true;
      solicitar();
    }
  }

  function programarAmbiente(demora = esperaAmbiente) {
    if (relojAmbiente || destelloInicio || reducido.matches || !pestanaVisible || !hayAmbiente()) return;
    relojAmbiente = setTimeout(() => {
      relojAmbiente = 0;
      if (reducido.matches || !pestanaVisible || !hayAmbiente()) return;
      destelloInicio = performance.now();
      solicitar();
    }, demora);
  }

  function pausarTodo() {
    if (cuadro) cancelAnimationFrame(cuadro);
    cuadro = 0;
    ultimoMs = 0;
    if (relojAmbiente) {
      clearTimeout(relojAmbiente);
      relojAmbiente = 0;
    }
    destelloInicio = 0;
  }

  function actualizar(ahora) {
    cuadro = 0;
    if (reducido.matches || !pestanaVisible || !visibles.size) {
      ultimoMs = 0;
      return;
    }

    const dt = ultimoMs ? (ahora - ultimoMs) / 1000 : 0.016;
    ultimoMs = ahora;
    const factorGiro = 1 - Math.exp(-11 * dt);
    const factorLuz = 1 - Math.exp(-6.5 * dt);
    const usarInclinacion = fino.matches;

    const faseGlobal = destelloInicio ? Math.max(0, (ahora - destelloInicio) / duracionAmbiente) : 1;
    const enDestello = faseGlobal < 1;
    if (!enDestello) destelloInicio = 0;

    let sigueMoviendo = false;
    for (const pieza of visibles) {
      const { el, ficha, objDx, objDy, objFuerza, rect: { ancho, alto } } = pieza;
      const fase = faseGlobal - pieza.desfase;
      const duracionRelativa = ficha ? .82 : 1;
      const ambiente = enDestello && fase < duracionRelativa && (objFuerza < 1 || pieza.luzFuerza < .998);
      sigueMoviendo ||= ambiente;
      if (!pieza.pendiente && !ambiente && !pieza.ambiente) continue;
      pieza.ambiente = ambiente;

      pieza.actDx = lerp(pieza.actDx, objDx, factorGiro);
      pieza.actDy = lerp(pieza.actDy, objDy, factorGiro);
      pieza.luzDx = lerp(pieza.luzDx, objDx, factorLuz);
      pieza.luzDy = lerp(pieza.luzDy, objDy, factorLuz);
      pieza.luzFuerza = lerp(pieza.luzFuerza, objFuerza, factorLuz);

      const inerciaActiva = usarInclinacion && Math.max(
        Math.abs(pieza.actDx - objDx),
        Math.abs(pieza.actDy - objDy),
        Math.abs(pieza.luzDx - objDx),
        Math.abs(pieza.luzDy - objDy),
        Math.abs(pieza.luzFuerza - objFuerza),
      ) > 0.002;

      if (!inerciaActiva) {
        pieza.actDx = objDx;
        pieza.actDy = objDy;
        pieza.luzDx = objDx;
        pieza.luzDy = objDy;
        pieza.luzFuerza = objFuerza;
      }
      sigueMoviendo ||= inerciaActiva;
      pieza.pendiente = inerciaActiva;

      let ondaAmbiente = 0;
      let ambDx = 0;
      let ambDy = 0;
      if (ambiente) {
        const u = Math.max(0, fase) / duracionRelativa;
        ondaAmbiente = Math.sin(Math.PI * u) ** 2;
        ambDx = u * 2 - 1;
        ambDy = ambDx * 0.55;
      }

      const tieneGiro = usarInclinacion && Math.max(Math.abs(pieza.actDx), Math.abs(pieza.actDy)) > .002;
      const tieneLuz = pieza.luzFuerza > 0.002 || ondaAmbiente > 0.002;

      if (!tieneGiro && !tieneLuz && !inerciaActiva && !ambiente) {
        limpiarPieza(pieza);
        continue;
      }

      pieza.activa = true;

      if (tieneGiro) {
        const grados = ficha ? 4 : 4.2;
        el.style.setProperty('--rx', `${(-pieza.actDy * grados).toFixed(3)}deg`);
        el.style.setProperty('--ry', `${(pieza.actDx * grados).toFixed(3)}deg`);
        el.style.setProperty('--sx', `${(-pieza.actDx * 14).toFixed(2)}px`);
        el.style.setProperty('--sy', `${((ficha ? 8 : 14) - pieza.actDy * 10).toFixed(2)}px`);
      }
      if (pieza.giraba && !tieneGiro) {
        for (const prop of propsGiro) el.style.removeProperty(prop);
      }
      pieza.giraba = tieneGiro;

      const alcanceX = ancho * .42;
      const alcanceY = alto * .4;
      const pesoAmbiente = 1 - pieza.luzFuerza;
      const brilloAmb = ondaAmbiente * pesoAmbiente;
      const totalLuz = pieza.luzFuerza + brilloAmb;
      const mezclarX = totalLuz > 0.001 ? (pieza.luzDx * pieza.luzFuerza + ambDx * brilloAmb) / totalLuz : 0;
      const mezclarY = totalLuz > 0.001 ? (pieza.luzDy * pieza.luzFuerza + ambDy * brilloAmb) / totalLuz : 0;
      const opacidad = pieza.luzFuerza * .9 + brilloAmb * .56;
      const bordeX = 50 + pieza.luzDx * 44 + ambDx * brilloAmb * 42;
      const bordeY = 50 + pieza.luzDy * 40 + ambDy * brilloAmb * 38;

      el.style.setProperty('--lx', `${(mezclarX * alcanceX).toFixed(2)}px`);
      el.style.setProperty('--ly', `${(mezclarY * alcanceY).toFixed(2)}px`);
      el.style.setProperty('--lo', opacidad.toFixed(3));
      el.style.setProperty('--bx', `${bordeX.toFixed(2)}%`);
      el.style.setProperty('--by', `${bordeY.toFixed(2)}%`);
    }

    if (sigueMoviendo) {
      solicitar();
    } else {
      ultimoMs = 0;
      destelloInicio = 0;
      programarAmbiente(esperaAmbiente);
    }
  }

  function solicitar() {
    if (!cuadro && !reducido.matches && pestanaVisible && visibles.size) {
      cuadro = requestAnimationFrame(actualizar);
    }
  }

  function soltar() {
    puntero = undefined;
    actualizarObjetivos();
  }

  document.addEventListener('pointermove', evento => {
    if (evento.pointerType === 'touch') {
      if (puntero) soltar();
      return;
    }
    if (!fino.matches || reducido.matches || !pestanaVisible) return;
    puntero = { x: evento.clientX, y: evento.clientY };
    actualizarObjetivos();
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', soltar);
  document.addEventListener('pointercancel', soltar);
  document.addEventListener('pointerdown', evento => {
    if (evento.pointerType === 'touch' && puntero) soltar();
  }, { passive: true });
  window.addEventListener('blur', soltar);
  window.addEventListener('scroll', () => {
    if (puntero) actualizarObjetivos();
  }, { passive: true });
  document.addEventListener('animationend', evento => {
    // Las fichas están dentro de la entrada en Z, que desplaza su rectángulo.
    if (evento.animationName === 'profundidad-entrada') medirPosiciones();
  });

  const observadorVisibilidad = new IntersectionObserver(cambios => {
    for (const { target, intersectionRatio } of cambios) {
      const pieza = porSuperficie.get(target);
      if (intersectionRatio >= .001) {
        visibles.add(pieza);
      } else {
        visibles.delete(pieza);
        limpiarPieza(pieza);
      }
    }
    if (visibles.size) {
      medirPosiciones();
      programarAmbiente(2000);
    } else {
      pausarTodo();
    }
  }, { threshold: .001 });

  const tamanos = new ResizeObserver(medirPosiciones);
  tamanos.observe(document.body);
  for (const superficie of porSuperficie.keys()) observadorVisibilidad.observe(superficie);
  for (const { el, zona, escenario } of piezas) {
    tamanos.observe(zona);
    if (escenario) {
      tamanos.observe(el);
      // WebGL puede mover la tarjeta después del resize sin cambiar su tamaño.
      new MutationObserver(medirPosiciones).observe(escenario, { attributeFilter: ['class', 'style'] });
    }
  }

  document.addEventListener('visibilitychange', () => {
    pestanaVisible = document.visibilityState === 'visible';
    if (!pestanaVisible) {
      pausarTodo();
      puntero = undefined;
      for (const pieza of visibles) limpiarPieza(pieza);
    } else if (visibles.size && !reducido.matches) {
      medirPosiciones();
      programarAmbiente(1500);
    }
  });

  function cambiarMovimiento() {
    if (reducido.matches) {
      pausarTodo();
      puntero = undefined;
      for (const pieza of piezas) limpiarPieza(pieza);
      entrada.disconnect();
      for (const el of entradas) el.classList.remove('profundidad--pendiente', 'profundidad--activa');
      return;
    }
    if (!fino.matches) {
      puntero = undefined;
      for (const pieza of visibles) limpiarPieza(pieza);
    }
    medirPosiciones();
    if (visibles.size) programarAmbiente(1500);
  }
  reducido.addEventListener('change', cambiarMovimiento);
  fino.addEventListener('change', cambiarMovimiento);
})();
