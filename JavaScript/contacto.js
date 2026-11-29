/* Prepara una consulta en el navegador y la abre en WhatsApp. */
(function () {
  'use strict';

  const formulario = document.querySelector('[data-consulta]');
  if (!formulario) return;

  const campos = ['nombre', 'negocio', 'detalle'].map(nombre => formulario.elements.namedItem(nombre));
  const respuesta = document.querySelector('[data-consulta-respuesta]');
  const estado = respuesta.querySelector('[data-consulta-estado]');
  const enlace = respuesta.querySelector('[data-consulta-link]');
  const destino = enlace.href;
  const whatsappDirecto = document.querySelector('[data-whatsapp-directo]');

  campos.forEach(campo => {
    campo.addEventListener('input', () => {
      campo.setCustomValidity('');
      respuesta.hidden = true;
    });
  });

  formulario.addEventListener('submit', evento => {
    evento.preventDefault();
    const valores = campos.map(campo => campo.value.trim());
    campos.forEach((campo, i) => {
      campo.setCustomValidity(valores[i] ? '' : 'Completá este campo.');
    });
    if (!formulario.reportValidity()) return;

    const [nombre, negocio, detalle] = valores;
    const mensaje = 'Hola José, soy ' + nombre + '.\nMi negocio: ' + negocio + '\nNecesito: ' + detalle;
    const url = destino + '?text=' + encodeURIComponent(mensaje);
    enlace.href = url;
    respuesta.hidden = false;

    // La pestaña en blanco permite detectar un bloqueo antes de navegar.
    const pestana = window.open('about:blank', '_blank');
    if (pestana) {
      pestana.opener = null;
      pestana.location.replace(url);
      estado.textContent = 'Abrimos WhatsApp con tu mensaje listo. Solo te falta tocar enviar.';
    } else {
      estado.textContent = 'Tu mensaje está listo. Abrí WhatsApp para enviarlo.';
    }
    estado.focus();
  });

  formulario.hidden = false;
  if (whatsappDirecto) whatsappDirecto.hidden = true;
})();
