/* Navegación, comparador y carrusel de capturas. */
(function () {
  'use strict';

  var reducido = window.matchMedia('(prefers-reduced-motion: reduce)');
  function comportamiento() { return reducido.matches ? 'auto' : 'smooth'; }

  /* ---------- Menú ---------- */
  var textosMenu = /^en(?:-|$)/i.test(document.documentElement.lang)
    ? { abierto: 'Close menu', cerrado: 'Menu' }
    : { abierto: 'Cerrar menú', cerrado: 'Menú' };
  var barra = document.querySelector('.nav');
  var toggle = barra && barra.querySelector('.nav__toggle');
  var menu = document.getElementById('menu');
  var enlaces = document.getElementById('menu-enlaces');
  var acciones = barra && barra.querySelector('.nav__acciones');
  var idiomas = barra && barra.querySelector('.nav__idiomas');
  var cta = barra && barra.querySelector('.nav__cta');

  function abrirMenu(abrir, devolverFoco) {
    if (!toggle || !menu) return;
    toggle.setAttribute('aria-expanded', abrir ? 'true' : 'false');
    toggle.setAttribute('aria-label', abrir ? textosMenu.abierto : textosMenu.cerrado);
    menu.classList.toggle('is-open', abrir);
    if (!abrir && devolverFoco) toggle.focus();
  }

  if (toggle && menu && enlaces) {
    function esParteDelMenu(elemento) {
      return toggle.contains(elemento) || enlaces.contains(elemento);
    }

    toggle.addEventListener('click', function () {
      abrirMenu(toggle.getAttribute('aria-expanded') !== 'true');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.classList.contains('is-open')) abrirMenu(false, true);
    });
    menu.addEventListener('click', function (e) {
      var link = e.target.closest('a');
      if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !menu.classList.contains('is-open')) return;
      var hash = link.getAttribute('href');
      var destino = hash.startsWith('#') && document.getElementById(hash.slice(1));
      abrirMenu(false, !destino && link.target === '_blank');
      if (destino) {
        destino.setAttribute('tabindex', '-1');
        destino.focus({ preventScroll: true });
      }
    });

    document.addEventListener('click', function (e) {
      if (menu.classList.contains('is-open') && !esParteDelMenu(e.target)) {
        abrirMenu(false, enlaces.contains(document.activeElement));
      }
    });
    barra.addEventListener('focusout', function (e) {
      if (menu.classList.contains('is-open') && e.relatedTarget && !esParteDelMenu(e.relatedTarget) && e.relatedTarget !== cta) {
        abrirMenu(false, false);
      }
    });

    var escritorio = window.matchMedia('(min-width: 1180px)');
    function ordenarMenu() {
      var fila = toggle.parentElement;
      var foco = document.activeElement;
      abrirMenu(false, false);
      // El panel va después de los controles de la barra en el orden de Tab móvil.
      if (acciones) {
        if (escritorio.matches) {
          fila.insertBefore(menu, acciones);
          acciones.prepend(idiomas);
        } else {
          fila.insertBefore(idiomas, toggle);
          fila.append(menu);
        }
      } else if (escritorio.matches) {
        menu.append(cta);
      } else {
        menu.prepend(cta);
      }
      if (!escritorio.matches && enlaces.contains(foco)) toggle.focus();
      else if (escritorio.matches && (foco === toggle || foco.classList.contains('nav__cta--compacta'))) {
        barra.querySelector('.nav__logo').focus();
      } else if (barra.contains(foco) && document.activeElement !== foco) {
        foco.focus({ preventScroll: true });
      }
    }
    escritorio.addEventListener('change', ordenarMenu);
    ordenarMenu();
    barra.classList.add('nav--lista');

    /* La sección activa se mide debajo de la barra, también al volver con Atrás. */
    var secciones = Array.from(menu.querySelectorAll('a[href^="#"]')).map(function (link) {
      return { link: link, seccion: document.getElementById(link.hash.slice(1)) };
    }).filter(function (item) { return item.seccion; });
    var pendienteNav = false;
    function actualizarSeccion() {
      pendienteNav = false;
      var linea = barra.getBoundingClientRect().bottom + 16;
      var finPagina = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      var borde = finPagina ? window.innerHeight - 1 : linea;
      var seccionActiva = null;
      var ultimaPosicion = -Infinity;
      secciones.forEach(function (item) {
        var limites = item.seccion.getBoundingClientRect();
        if (limites.top > borde || limites.bottom <= linea || limites.top < ultimaPosicion) return;
        ultimaPosicion = limites.top;
        seccionActiva = item.seccion;
      });
      secciones.forEach(function (item) {
        if (item.seccion === seccionActiva) item.link.setAttribute('aria-current', 'location');
        else item.link.removeAttribute('aria-current');
      });
    }
    function pedirSeccion() {
      if (pendienteNav) return;
      pendienteNav = true;
      requestAnimationFrame(actualizarSeccion);
    }
    window.addEventListener('scroll', pedirSeccion, { passive: true });
    window.addEventListener('resize', pedirSeccion);
    window.addEventListener('pageshow', pedirSeccion);
    pedirSeccion();
  }

  /* ---------- Comparador ---------- */
  document.querySelectorAll('[data-comparador]').forEach(function (comparador) {
    var controles = comparador.querySelector('[data-comparador-controles]');
    var botones = controles.querySelectorAll('button');
    function mostrar(activo) {
      botones.forEach(function (boton) {
        var elegido = boton === activo;
        boton.setAttribute('aria-pressed', String(elegido));
        document.getElementById(boton.getAttribute('aria-controls')).hidden = !elegido;
      });
    }
    botones.forEach(function (boton) {
      boton.addEventListener('click', function () { mostrar(boton); });
    });
    mostrar(botones[0]);
    comparador.classList.add('comparador--listo');
    controles.hidden = false;
  });

  /* ---------- Carrusel ---------- */
  document.querySelectorAll('[data-carrusel]').forEach(function (car) {
    var pista = car.querySelector('.carrusel__pista');
    var prev = car.querySelector('[data-carrusel-prev]');
    var next = car.querySelector('[data-carrusel-next]');
    if (!pista) return;

    function anchoSlide() {
      var s = pista.querySelector('.carrusel__slide');
      if (!s) return pista.clientWidth;
      var gap = parseFloat(getComputedStyle(pista).columnGap) || 0;
      return s.getBoundingClientRect().width + gap;
    }
    function mover(dir) {
      pista.scrollBy({ left: dir * anchoSlide(), behavior: comportamiento() });
    }
    function actualizar() {
      var max = pista.scrollWidth - pista.clientWidth;
      if (prev) prev.disabled = pista.scrollLeft <= 1;
      if (next) next.disabled = pista.scrollLeft >= max - 1;
    }
    var pendiente = false;
    pista.addEventListener('scroll', function () {
      if (pendiente) return;
      pendiente = true;
      requestAnimationFrame(function () { pendiente = false; actualizar(); });
    }, { passive: true });
    window.addEventListener('resize', actualizar);

    if (prev) {
      prev.addEventListener('click', function () { mover(-1); });
      prev.hidden = false;
    }
    if (next) {
      next.addEventListener('click', function () { mover(1); });
      next.hidden = false;
    }
    car.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); mover(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); mover(1); }
    });
    pista.querySelectorAll('img').forEach(function (i) { i.addEventListener('load', actualizar); });
    car.classList.add('carrusel--listo');
    actualizar();
  });
})();
