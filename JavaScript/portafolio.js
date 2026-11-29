/* portafolio.js: copiar mail, carrusel de proyectos y recorrido del pedido. */
(function () {
  'use strict';

  var reducido = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- Copiar mail ---------- */
  function copiarFallback(texto) {
    var ta = document.createElement('textarea');
    ta.value = texto;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, texto.length);
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function copiar(texto) {
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      return navigator.clipboard.writeText(texto).then(function () { return true; }, function () { return copiarFallback(texto); });
    }
    return Promise.resolve(copiarFallback(texto));
  }

  var estado = document.querySelector('[data-copiar-estado]');
  document.querySelectorAll('[data-copiar-mail]').forEach(function (btn) {
    btn.hidden = false;
    var original = btn.textContent;
    var timer = null;
    btn.addEventListener('click', function () {
      copiar(btn.getAttribute('data-copiar-mail')).then(function (ok) {
        btn.textContent = ok ? 'Copiado ✓' : 'No se pudo copiar';
        if (estado) estado.textContent = ok ? 'Mail copiado al portapapeles' : 'No se pudo copiar el mail';
        clearTimeout(timer);
        timer = setTimeout(function () {
          btn.textContent = original;
          if (estado) estado.textContent = '';
        }, 2000);
      });
    });
  });

  /* ---------- Carrusel de proyectos (celular) ---------- */
  var pista = document.querySelector('[data-proy-pista]');
  var prev = document.querySelector('[data-proy-prev]');
  var next = document.querySelector('[data-proy-next]');
  if (pista) {
    var paso = function () {
      var li = pista.querySelector('li');
      if (!li) return pista.clientWidth;
      var gap = parseFloat(getComputedStyle(pista).columnGap) || 0;
      return li.getBoundingClientRect().width + gap;
    };
    var mover = function (dir) {
      pista.scrollBy({ left: dir * paso(), behavior: reducido.matches ? 'auto' : 'smooth' });
    };
    var actualizar = function () {
      var max = pista.scrollWidth - pista.clientWidth;
      if (prev) prev.disabled = pista.scrollLeft <= 1;
      if (next) next.disabled = pista.scrollLeft >= max - 1;
    };
    var pendiente = false;
    pista.addEventListener('scroll', function () {
      if (pendiente) return;
      pendiente = true;
      requestAnimationFrame(function () { pendiente = false; actualizar(); });
    }, { passive: true });
    window.addEventListener('resize', actualizar);
    if (prev) prev.addEventListener('click', function () { mover(-1); });
    if (next) next.addEventListener('click', function () { mover(1); });
    pista.addEventListener('keydown', function (e) {
      if (e.target !== pista) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); mover(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); mover(1); }
    });
    var controlesCarrusel = document.querySelector('[data-proy-controles]');
    pista.classList.add('practica__pista--lista');
    if (controlesCarrusel) controlesCarrusel.hidden = false;
    actualizar();
  }

  /* ---------- Recorrido del pedido ---------- */
  var controles = document.querySelector('[data-pedido-controles]');
  if (controles) {
    var pedido = controles.closest('.pedido');
    var botones = controles.querySelectorAll('[data-pedido]');
    var numeros = Array.from(pedido.querySelectorAll('.pedido__numero'));
    var transaccion = numeros[3].closest('.pedido__paso');
    var mail = numeros[4].closest('.pedido__paso');
    var avisoFalla = transaccion.querySelector('.pedido__aviso');
    var avisoMail = mail.querySelector('.pedido__aviso');
    var estadoPedido = pedido.querySelector('[data-pedido-estado]');
    var exito = estadoPedido.textContent;
    var animaciones = [];
    var entradaPedido;

    function detenerEntrada() {
      if (!entradaPedido) return;
      entradaPedido.disconnect();
      entradaPedido = null;
    }

    function cancelarAnimaciones() {
      animaciones.forEach(function (animacion) { animacion.cancel(); });
      animaciones = [];
    }

    function animarPedido() {
      if (reducido.matches || !numeros[0].animate) return;
      var estilos = getComputedStyle(pedido);
      var plata = estilos.getPropertyValue('--acento').trim();
      var oro = estilos.getPropertyValue('--oro').trim();
      animaciones = numeros.map(function (numero, i) {
        return numero.animate([
          { backgroundColor: plata, borderColor: plata, transform: 'scale(1)' },
          { backgroundColor: oro, borderColor: oro, transform: 'scale(1.13)' },
          { backgroundColor: oro, borderColor: oro, transform: 'scale(1)' }
        ], { duration: 250, delay: i * 250, easing: 'ease-out', fill: 'backwards' });
      });
    }

    function mostrarPedido(activo) {
      cancelarAnimaciones();
      var falla = activo.dataset.pedido === 'falla';
      botones.forEach(function (boton) {
        boton.setAttribute('aria-pressed', String(boton === activo));
      });
      transaccion.classList.toggle('pedido__paso--falla', falla);
      mail.classList.toggle('pedido__paso--omitido', falla);
      avisoFalla.hidden = !falla;
      avisoMail.hidden = !falla;
      var estado = falla
        ? 'Se deshace todo: no queda un cliente ni un pedido a medias, y no sale el mail.'
        : exito;
      if (estadoPedido.textContent !== estado) estadoPedido.textContent = estado;
      if (!falla) animarPedido();
    }

    botones.forEach(function (boton) {
      boton.addEventListener('click', function () {
        detenerEntrada();
        mostrarPedido(boton);
      });
    });
    if (reducido.addEventListener) reducido.addEventListener('change', cancelarAnimaciones);
    else reducido.addListener(cancelarAnimaciones);

    controles.hidden = false;
    if ('IntersectionObserver' in window && !reducido.matches) {
      entradaPedido = new IntersectionObserver(function (entradas) {
        if (!entradaPedido || !entradas.some(function (entrada) { return entrada.isIntersecting; })) return;
        detenerEntrada();
        animarPedido();
      }, { threshold: 0.5 });
      entradaPedido.observe(numeros[0]);
    }
  }
})();
