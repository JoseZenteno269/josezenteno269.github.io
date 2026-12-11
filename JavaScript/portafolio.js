/* Simulador del recorrido del pedido. */
(function () {
  'use strict';

  var textos = /^en(?:-|$)/i.test(document.documentElement.lang) ? {
    pedidoInicial: 'Pick an outcome to see the flow.',
    progresoPedido: function (paso, total) { return 'Step ' + paso + ' of ' + total; },
    finExito: 'Done. The order was saved.',
    finFalla: function (paso) { return 'Stopped at step ' + paso + '. All changes were rolled back.'; },
    pedidoFallido: 'Nothing was saved: the customer, order and line items were rolled back. The system did not try to send the email.'
  } : {
    pedidoInicial: 'Elegí un resultado para ver el recorrido.',
    progresoPedido: function (paso, total) { return 'Paso ' + paso + ' de ' + total; },
    finExito: 'Terminado. El pedido quedó guardado.',
    finFalla: function (paso) { return 'Terminado en el paso ' + paso + '. Se deshizo todo.'; },
    pedidoFallido: 'No se guardó nada: se deshicieron cliente, pedido y detalle. El mail no se intentó.'
  };

  var reducido = window.matchMedia('(prefers-reduced-motion: reduce)');

  var controles = document.querySelector('[data-pedido-controles]');
  if (controles) {
    var pedido = controles.closest('.pedido');
    var botones = controles.querySelectorAll('[data-pedido]');
    var pasos = Array.from(pedido.querySelectorAll('.pedido__paso'));
    var progreso = pedido.querySelector('[data-pedido-progreso]');
    var resultado = pedido.querySelector('[data-pedido-estado]');
    var avisos = pedido.querySelectorAll('.pedido__aviso');
    var temporizador = null;
    var hayFalla = false;
    var pasoActual = 0;

    function mostrarPaso(numero) {
      pasoActual = numero;
      var transaccionFallida = hayFalla && numero === pasos.length - 1;
      pasos.forEach(function (paso, i) {
        var actual = i + 1 === numero;
        paso.classList.toggle('pedido__paso--hecho', i < numero);
        if (actual) paso.setAttribute('aria-current', 'step');
        else paso.removeAttribute('aria-current');
      });
      avisos.forEach(function (aviso) {
        aviso.hidden = !transaccionFallida;
        aviso.previousElementSibling.hidden = transaccionFallida;
      });
      pasos[3].classList.toggle('pedido__paso--falla', transaccionFallida);
      pasos[4].classList.toggle('pedido__paso--omitido', transaccionFallida);
    }

    function ultimoPaso() {
      return pasos.length - Number(hayFalla);
    }

    function terminarPedido() {
      temporizador = null;
      progreso.textContent = hayFalla ? textos.finFalla(pasoActual) : textos.finExito;
      resultado.textContent = hayFalla ? textos.pedidoFallido : resultado.dataset.exito;
    }

    function avanzarPedido() {
      mostrarPaso(pasoActual + 1);
      if (pasoActual === ultimoPaso()) terminarPedido();
      else {
        progreso.textContent = textos.progresoPedido(pasoActual, pasos.length);
        temporizador = setTimeout(avanzarPedido, 220);
      }
    }

    function mostrarFinal() {
      clearTimeout(temporizador);
      mostrarPaso(ultimoPaso());
      terminarPedido();
    }

    botones.forEach(function (boton) {
      boton.addEventListener('click', function () {
        clearTimeout(temporizador);
        hayFalla = boton.dataset.pedido === 'falla';
        botones.forEach(function (opcion) {
          opcion.setAttribute('aria-pressed', String(opcion === boton));
        });
        if (reducido.matches) {
          mostrarFinal();
        } else {
          resultado.textContent = '';
          mostrarPaso(0);
          progreso.textContent = textos.progresoPedido(0, pasos.length);
          temporizador = setTimeout(avanzarPedido, 220);
        }
      });
    });
    reducido.addEventListener('change', function () {
      if (reducido.matches && temporizador !== null) mostrarFinal();
    });

    progreso.textContent = textos.pedidoInicial;
    resultado.textContent = '';
    controles.hidden = false;
    progreso.hidden = false;
    resultado.hidden = false;
  }
})();
