function prepararCarpeta(carpeta) {
  const escena = carpeta.querySelector('.lab-carpeta__escena');
  const trasera = carpeta.querySelector('.lab-carpeta__trasera');
  const hojas = [...carpeta.querySelectorAll('.lab-carpeta__hoja')];
  const hojasMovil = hojas.filter((hoja) => !hoja.classList.contains('lab-carpeta__solo-escritorio'));
  const titulosMovil = hojasMovil.map((hoja) => hoja.querySelector('h3').textContent);
  const moldePestana = carpeta.querySelector('.lab-carpeta__molde-pestana');
  const tapa = carpeta.querySelector('.lab-carpeta__tapa');
  const conjunto = tapa.closest('.lab-carpeta__conjunto');
  trasera.append(moldePestana.content.firstElementChild.cloneNode(true));
  const piezas = hojas.map((hoja, indice) => {
    const pieza = moldePestana.content.cloneNode(true);
    const pestana = pieza.lastElementChild;
    pestana.textContent = hoja.querySelector('h3').textContent;
    const borde = pieza.firstElementChild.cloneNode(true);
    borde.classList.add('lab-carpeta__borde-curvo');
    hoja.prepend(pieza);
    hoja.append(borde);
    hoja.style.setProperty('--indice-hoja', indice);

    return { pestana, borde };
  });
  const indicador = carpeta.querySelector('.lab-carpeta__indicador');
  const cierre = carpeta.querySelector('.lab-carpeta__cierre');
  const lugarCierre = cierre.parentElement;
  const movimientoReducido = matchMedia('(prefers-reduced-motion: reduce)');
  const animacionMovil = carpeta.hasAttribute('data-carpeta-movil');
  const pantallaBaja = matchMedia('(max-height: 500px)');
  const pantallaMovil = matchMedia('(width < 1024px)');
  const pantallaEscritorio = matchMedia('(min-width: 1024px) and (min-height: 640px)');
  const cargaLenis = document.querySelector('#lenis');
  const comienzos = hojas.map((_, indice) => .07 + indice * .15);
  const duracionGiro = .12;
  const duracionRebote = 240;
  const intervaloCuadro = 1000 / 60;
  const altos = [];
  const limitar = (valor) => Math.max(0, Math.min(1, valor));
  const suavizar = (valor) => {
    const t = limitar(valor);
    return t * t * (3 - 2 * t);
  };

  let animada = false;
  let escritorio = false;
  let cuadro = 0;
  let progresoAnterior;
  let inicioRecorrido = 0;
  let recorrido = 1;
  let ultimoCuadro;
  let lenis;
  let relojLenis = 0;
  let rebote;

  function dibujarContorno(pieza, x, plano, altoPestana, radio) {
    const derecha = pieza.clientWidth - .5;
    const abajo = pieza.clientHeight - .5;
    const techo = altoPestana + .5;
    const finPlano = x + plano;
    const curva = `Q ${x} .5 ${x + 7.5} .5 H ${finPlano}
      C ${finPlano + 18} .5 ${finPlano + 16.5} ${techo} ${finPlano + 36} ${techo}`;
    const [contorno, acento] = pieza.firstElementChild.children;
    contorno.setAttribute('d', `M .5 ${techo} H ${x} V 8 ${curva}
      H ${derecha - radio} Q ${derecha} ${techo} ${derecha} ${techo + radio}
      V ${abajo - radio} Q ${derecha} ${abajo} ${derecha - radio} ${abajo}
      H ${.5 + radio} Q .5 ${abajo} .5 ${abajo - radio} Z`);
    acento.setAttribute('d', `M ${x} 8 ${curva}`);
  }

  function ajustarContornos() {
    const estilos = getComputedStyle(carpeta);
    const altoPestana = parseFloat(estilos.getPropertyValue('--alto-pestana'));
    const perspectiva = parseFloat(estilos.getPropertyValue('--perspectiva-carpeta'));
    const angulo = parseFloat(estilos.getPropertyValue('--angulo-tapa')) * Math.PI / 180;
    const franja = parseFloat(estilos.getPropertyValue('--franja-tapa'));
    const margen = parseFloat(getComputedStyle(hojas[0].parentElement).bottom);
    const anchoBajadaVisible = 27;
    const reservaDerecha = 42;
    const anchosTexto = piezas.map(({ pestana }) => pestana.offsetWidth);
    const anchoDisponible = hojas[0].clientWidth - reservaDerecha - (hojas.length - 1) * anchoBajadaVisible;
    const espacioPorPestana = (anchoDisponible - anchosTexto.reduce((suma, ancho) => suma + ancho, 0)) / hojas.length;
    const relleno = Math.max(0, Math.min(12, espacioPorPestana / 2));
    const extra = Math.max(0, Math.min(42, espacioPorPestana - 2 * relleno));
    // Deshacer la proyección vertical para que el montón entre en la franja visible de la tapa.
    const alcanceMonton = franja - 20;
    const largoMonton = alcanceMonton / (-Math.cos(angulo) - alcanceMonton * Math.sin(angulo) / perspectiva);
    let x = .5;

    dibujarContorno(trasera, x, 224, altoPestana, 32);
    carpeta.style.setProperty('--relleno-pestana', `${relleno}px`);
    hojas.forEach((hoja, indice) => {
      const { borde } = piezas[indice];
      const plano = anchosTexto[indice] + 2 * relleno + extra;
      hoja.style.setProperty('--posicion-pestana', `${x}px`);
      hoja.style.setProperty('--proporcion-proyeccion', (hoja.offsetHeight + margen) / perspectiva);
      hoja.style.setProperty('--largo-guardado', largoMonton / (hoja.offsetHeight + margen));
      dibujarContorno(hoja, x, plano, altoPestana, 18);
      [...borde.children].forEach((trazo, i) => {
        trazo.setAttribute('d', hoja.firstElementChild.children[i].getAttribute('d'));
      });
      x += plano + anchoBajadaVisible;
    });
  }

  function indicar(indice) {
    let texto = '';
    if (indice >= 0) {
      texto = `${indice + 1} / ${escritorio ? hojas.length : hojasMovil.length}`;
      if (!escritorio) texto += ` · ${titulosMovil[indice]}`;
    }
    if (indicador.textContent !== texto) indicador.textContent = texto;
  }

  function actualizarEscritorio(progreso, tiempo, enMovimiento) {
    const inicioCierre = .83;
    const tramos = comienzos.map((inicio) => limitar((progreso - inicio) / duracionGiro));
    const entradas = tramos.map(suavizar);
    const giroTapa = limitar((progreso - inicioCierre) / .10);
    const plegado = 1 - (1 - giroTapa) ** 3;
    const ctaVisible = suavizar((progreso - .91) / .075);
    const levantada = entradas.findLastIndex((entrada) => entrada > .5);
    const activa = progreso < inicioCierre ? levantada : -1;
    const girando = tramos.findIndex((tramo) => tramo > 0 && tramo < 1);
    const asentada = tramos.lastIndexOf(1);
    if (asentada >= 0 && progresoAnterior < comienzos[asentada] + duracionGiro) {
      rebote = { indice: asentada, inicio: tiempo };
    }
    if (rebote && (girando >= 0 || asentada !== rebote.indice ||
        giroTapa > 0 || tiempo - rebote.inicio >= duracionRebote)) {
      rebote = undefined;
    }
    const fase = rebote ? (tiempo - rebote.inicio) / duracionRebote : 0;
    const anguloRebote = 2.75 * Math.sin(Math.PI * fase) * (1 - fase);
    const sombra = girando >= 0 ? Math.sin(Math.PI * tramos[girando]) : 0;

    hojas.forEach((hoja, indice) => {
      const entrada = entradas[indice];
      const entrando = indice === girando;
      const asentando = indice === rebote?.indice;
      hoja.style.setProperty('--entrada-hoja', entrada);
      hoja.style.setProperty('--curva-hoja', `${entrando ? -7 * sombra : 0}deg`);
      hoja.style.setProperty('--rebote-hoja', `${asentando ? anguloRebote : 0}deg`);
      hoja.style.setProperty('--luz-hoja', entrando ? Math.sin(Math.PI * entrada) : 0);
      hoja.style.setProperty('--sombra-hoja', indice === girando - 1 ? sombra : 0);
      hoja.classList.toggle('lab-carpeta__hoja--acostada', entrada === 0);
      hoja.classList.toggle('lab-carpeta__hoja--entrando', entrando);
      hoja.classList.toggle('lab-carpeta__hoja--girando', (entrando && enMovimiento) || asentando);
      hoja.classList.toggle('lab-carpeta__hoja--asentada', entrada === 1 && !asentando);
      hoja.inert = indice !== activa;
    });

    indicar(plegado === 1 ? -1 : Math.max(0, levantada));
    trasera.style.setProperty('--sombra-hoja', girando === 0 ? sombra : 0);
    carpeta.style.setProperty('--descenso-monton', `${1.5 * entradas.reduce((total, entrada) => total + entrada, 0)}px`);
    tapa.classList.toggle('lab-carpeta__tapa--cerrando', plegado > 0);
    tapa.classList.toggle('lab-carpeta__tapa--girando', enMovimiento && giroTapa > 0 && giroTapa < 1);
    carpeta.style.setProperty('--cierre-carpeta', plegado);
    carpeta.style.setProperty('--cta-visible', ctaVisible);
    cierre.inert = ctaVisible < .98;
  }

  function actualizar(tiempo) {
    if (!animada) {
      cuadro = 0;
      return;
    }

    if (escritorio) {
      const delta = ultimoCuadro === undefined ? intervaloCuadro : tiempo - ultimoCuadro;
      // El reloj de Lenis se pausa cuando no quedan cuadros pendientes.
      lenis?.raf(relojLenis += Math.min(delta, 50));
      const objetivo = limitar((window.scrollY - inicioRecorrido) / recorrido);
      const anterior = progresoAnterior ?? objetivo;
      const interpolado = anterior + (objetivo - anterior) * (1 - .88 ** (delta / intervaloCuadro));
      const progreso = Math.abs(objetivo - interpolado) < .0001 ? objetivo : interpolado;
      const enMovimiento = progreso !== objetivo || lenis?.isScrolling === 'smooth';
      if (progreso !== progresoAnterior || rebote || (!enMovimiento && ultimoCuadro !== undefined)) {
        actualizarEscritorio(progreso, tiempo, enMovimiento);
      }
      progresoAnterior = progreso;
      cuadro = 0;
      ultimoCuadro = enMovimiento || rebote ? tiempo : undefined;
      if (ultimoCuadro !== undefined) solicitarCuadro();
      return;
    }

    cuadro = 0;
    const progreso = limitar((window.scrollY - inicioRecorrido) / recorrido);
    if (progreso === progresoAnterior) return;
    progresoAnterior = progreso;

    const comienzo = .03;
    const final = .81;
    const paso = (progreso - comienzo) / (final - comienzo) * hojasMovil.length;
    const plegado = suavizar((progreso - final) / .055);
    const ctaVisible = suavizar((progreso - .865) / .03);
    let visible = -1;

    hojasMovil.forEach((hoja, indice) => {
      const tramo = paso - indice;
      const salida = suavizar(Math.min(tramo / .18, (1 - tramo) / .09));
      const contenido = suavizar((salida - .4) / .5);
      hoja.style.setProperty('--salida', salida);
      hoja.style.setProperty('--contenido-visible', contenido);
      hoja.inert = salida < .9;
      if (!hoja.inert) visible = indice;
    });

    indicar(visible);
    carpeta.style.setProperty('--indicador-visible', Number(visible >= 0));
    if (visible >= 0) carpeta.style.setProperty('--mitad-hoja-visible', `${altos[visible] / 2}px`);
    carpeta.style.setProperty('--escena-abierta', suavizar(progreso / .06));
    carpeta.style.setProperty('--cierre-carpeta', plegado);
    carpeta.style.setProperty('--cta-visible', ctaVisible);
    cierre.inert = ctaVisible < .98;
  }

  function solicitarCuadro() {
    if (animada && !cuadro) cuadro = requestAnimationFrame(actualizar);
  }

  function ajustarLenis() {
    if (!escritorio) {
      lenis?.destroy();
      lenis = undefined;
    } else if (!lenis && typeof window.Lenis === 'function') {
      lenis = new window.Lenis({ autoRaf: false, lerp: .18 });
      lenis.on('virtual-scroll', solicitarCuadro);
    }
  }

  function medirRecorrido() {
    if (!animada) return;
    const rect = carpeta.getBoundingClientRect();
    inicioRecorrido = rect.top + window.scrollY;
    recorrido = Math.max(1, carpeta.offsetHeight - escena.offsetHeight);
    solicitarCuadro();
  }

  function ajustarEscena() {
    if (cuadro) cancelAnimationFrame(cuadro);
    cuadro = 0;
    ultimoCuadro = undefined;
    rebote = undefined;
    escritorio = !movimientoReducido.matches && pantallaEscritorio.matches;
    animada = escritorio || (animacionMovil && !movimientoReducido.matches && pantallaMovil.matches && !pantallaBaja.matches);
    carpeta.classList.toggle('lab-carpeta--animada', animada && !escritorio);
    carpeta.classList.toggle('lab-carpeta--escritorio', escritorio);
    const destinoCierre = escritorio ? tapa : lugarCierre;
    if (cierre.parentElement !== destinoCierre) destinoCierre.append(cierre);
    ajustarLenis();

    if (!animada) {
      carpeta.style.removeProperty('--alto-hoja');
      hojas.forEach((hoja) => { hoja.inert = false; });
      cierre.inert = false;
      indicar(-1);
      return;
    }

    progresoAnterior = undefined;
    if (escritorio) {
      carpeta.style.setProperty('--alto-hoja', `${conjunto.clientHeight}px`);
      ajustarContornos();
      medirRecorrido();
      return;
    }

    const centro = escena.offsetHeight * Number(getComputedStyle(carpeta).getPropertyValue('--centro-hoja'));
    const margenSuperior = indicador.offsetTop + indicador.offsetHeight + 8;
    // La perspectiva deja el canto de la tapa abierta por debajo de la trasera.
    const margenInferior = trasera.offsetTop + trasera.offsetHeight * .17 - 8;
    const altoDisponible = 2 * Math.min(centro - margenSuperior, margenInferior - centro);
    carpeta.style.setProperty('--alto-hoja', `${altoDisponible}px`);

    hojasMovil.forEach((hoja, indice) => {
      const ancho = trasera.offsetWidth - 22 - indice * 8;
      const alto = trasera.offsetHeight - 16;
      altos[indice] = hoja.offsetHeight;
      hoja.style.setProperty('--escala-guardada', Math.min(ancho / hoja.offsetWidth, alto / altos[indice]));
    });

    medirRecorrido();
  }

  window.addEventListener('scroll', solicitarCuadro, { passive: true });
  window.addEventListener('resize', ajustarEscena);
  movimientoReducido.addEventListener('change', ajustarEscena);
  cargaLenis?.addEventListener('load', ajustarLenis, { once: true });
  const tamanos = new ResizeObserver(medirRecorrido);
  tamanos.observe(document.body);
  tamanos.observe(carpeta);
  tamanos.observe(escena);
  document.fonts?.ready.then(ajustarEscena);
  ajustarEscena();
}

const carpetaProyectos = document.querySelector('.lab-carpeta');
if (carpetaProyectos) prepararCarpeta(carpetaProyectos);
