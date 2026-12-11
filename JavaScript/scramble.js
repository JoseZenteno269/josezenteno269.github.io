{
  const movimientoReducido = matchMedia('(prefers-reduced-motion: reduce)');
  const caracteresCodigo = '{}<>/;=_#$*[]01';
  const variantes = {
    "hero-portafolio": { duracion: 1100, caracteres: caracteresCodigo, espera: 15000 },
    hero: { duracion: 900, caracteres: caracteresCodigo },
    binario: { duracion: 1600, caracteres: '01' },
    palabra: { duracion: 480, caracteres: caracteresCodigo },
  };

  function prepararScramble(control) {
    const visual = control.querySelector('[data-scramble-texto]');
    const { duracion, caracteres, espera = 0 } = variantes[control.dataset.scramble];
    const contenido = document.createDocumentFragment();
    const simbolos = [];

    // Cada letra final conserva su espacio, y los saltos ocurren entre palabras.
    for (const parte of visual.textContent.split(/(\s+)/)) {
      if (!parte.trim()) {
        contenido.append(parte);
        continue;
      }

      const palabra = document.createElement('span');
      palabra.className = 'lab-palabra';
      for (const caracter of parte) {
        const letra = document.createElement('span');
        letra.className = 'lab-letra';
        const final = document.createElement('span');
        final.className = 'lab-letra__final';
        final.textContent = caracter;
        const simbolo = document.createElement('span');
        simbolo.className = 'lab-letra__simbolo';
        simbolo.hidden = true;
        letra.append(final, simbolo);
        palabra.append(letra);
        simbolos.push(simbolo);
      }
      contenido.append(palabra);
    }
    visual.replaceChildren(contenido);

    let cuadro = 0;
    let ultimaReproduccion = -Infinity;

    function mostrarFinal() {
      cancelAnimationFrame(cuadro);
      simbolos.forEach((simbolo) => {
        simbolo.hidden = true;
        simbolo.textContent = '';
      });
    }

    function reproducir() {
      const inicio = performance.now();
      if (movimientoReducido.matches || inicio - ultimaReproduccion < espera) return;
      ultimaReproduccion = inicio;
      mostrarFinal();
      let ultimoCambio = -Infinity;

      function animar(ahora) {
        const transcurrido = ahora - inicio;
        if (transcurrido >= duracion) {
          mostrarFinal();
          return;
        }

        if (ahora - ultimoCambio >= 38) {
          const fijas = Math.floor(transcurrido / duracion * simbolos.length);
          simbolos.forEach((simbolo, indice) => {
            simbolo.hidden = indice < fijas;
            if (!simbolo.hidden) {
              simbolo.textContent = caracteres[Math.floor(Math.random() * caracteres.length)];
            }
          });
          ultimoCambio = ahora;
        }

        cuadro = requestAnimationFrame(animar);
      }

      animar(inicio);
    }

    control.addEventListener('pointerenter', (evento) => {
      if (evento.pointerType === 'mouse') reproducir();
    });
    control.addEventListener('focus', reproducir);
    if (control instanceof HTMLButtonElement) control.addEventListener('click', reproducir);
    movimientoReducido.addEventListener('change', mostrarFinal);
    return reproducir;
  }

  document.querySelectorAll('[data-scramble]').forEach((control) => {
    const reproducir = prepararScramble(control);
    if (control.dataset.scramble.startsWith('hero')) reproducir();
    if (control.dataset.scramble === 'hero') document.querySelector('#repetir').addEventListener('click', reproducir);
  });
}
