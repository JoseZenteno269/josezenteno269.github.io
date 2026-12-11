/* Actividad pública de GitHub, agrupada por semanas en UTC. */
(function () {
  'use strict';

  const franja = document.getElementById('actividad');
  if (!franja) return;

  const mapa = franja.querySelector('[data-mapa-github]');
  const meses = mapa.querySelector('[data-mapa-meses]');
  const grilla = mapa.querySelector('[data-mapa-grilla]');
  const totalMapa = mapa.querySelector('[data-mapa-total]');
  const periodoMapa = mapa.querySelector('[data-mapa-periodo]');
  const activosMapa = mapa.querySelector('[data-mapa-activos]');
  const diasMapa = mapa.querySelector('[data-mapa-dias]');
  const detalle = mapa.querySelector('[data-mapa-detalle]');
  const grafico = grilla.parentElement;
  const descripcion = mapa.querySelector('#actividad-descripcion');
  const amplia = window.matchMedia('(min-width: 640px)');
  const diaMs = 86400000;
  const semanaMs = 7 * diaMs;
  const ingles = /^en(?:-|$)/i.test(document.documentElement.lang);
  const locale = ingles ? 'en-US' : 'es-AR';
  const textos = ingles ? {
    nombreMapa: 'Contribution map', ayuda: 'Use the arrow keys, hover over or tap a day.',
    contribucion: 'contribution', contribuciones: 'contributions',
    anio: ' in the past year', semestre: ' in the past 6 months',
    diaActivo: 'active day', diasActivos: 'active days',
    errorHttp: 'Unsuccessful HTTP response:', datosInvalidos: 'Invalid contribution data.',
    esperaAgotada: 'The request timed out.', errorCarga: 'Could not load the contribution map.'
  } : {
    nombreMapa: 'Mapa de contribuciones', ayuda: 'Usá las flechas, pasá el mouse o tocá un día.',
    contribucion: 'contribución', contribuciones: 'contribuciones',
    anio: ' en el último año', semestre: ' en los últimos 6 meses',
    diaActivo: 'día activo', diasActivos: 'días activos',
    errorHttp: 'Respuesta HTTP no exitosa:', datosInvalidos: 'Datos de contribuciones inválidos.',
    esperaAgotada: 'Se agotó el tiempo de espera de la consulta.', errorCarga: 'Error al cargar el mapa de contribuciones.'
  };
  const formatoMes = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: 'short' });
  const formatoDia = new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric'
  });
  const formatoNumero = new Intl.NumberFormat(locale);
  const endpoint = 'https://github-contributions-api.jogruber.de/v4/JoseZenteno269?y=last';
  let visibles = new Map();
  let diasVisibles = [];
  let parada;
  let consultado;

  grafico.removeAttribute('role');
  grafico.removeAttribute('aria-label');
  grafico.removeAttribute('aria-describedby');
  grilla.removeAttribute('aria-hidden');
  grilla.setAttribute('role', 'grid');
  grilla.setAttribute('aria-label', textos.nombreMapa);
  if (descripcion) {
    descripcion.textContent += ' ' + textos.ayuda;
    descripcion.hidden = true;
    grilla.setAttribute('aria-describedby', descripcion.id);
  }
  detalle.setAttribute('aria-live', 'polite');
  detalle.setAttribute('aria-atomic', 'true');

  function validar(datos) {
    const lista = datos?.contributions;
    if (!Array.isArray(lista) || lista.length > 1000) return null;

    const diasPorFecha = new Map();
    for (const entrada of lista) {
      if (typeof entrada?.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(entrada.date) ||
        !Number.isSafeInteger(entrada.count) || entrada.count < 0 ||
        !Number.isInteger(entrada.level) || entrada.level < 0 || entrada.level > 4) continue;
      const fechaUtc = new Date(entrada.date + 'T00:00:00Z');
      if (!Number.isFinite(fechaUtc.getTime()) || fechaUtc.toISOString().slice(0, 10) !== entrada.date) continue;
      diasPorFecha.set(entrada.date, { fecha: entrada.date, fechaUtc, cantidad: entrada.count, nivel: entrada.level });
    }
    const dias = [...diasPorFecha.values()].sort((a, b) => a.fechaUtc - b.fechaUtc).slice(-371);
    if (!dias.length) return null;

    const totalInformado = datos.total?.lastYear;
    const totalAnual = Number.isSafeInteger(totalInformado) && totalInformado >= 0
      ? totalInformado
      : dias.reduce((suma, dia) => suma + dia.cantidad, 0);
    return { dias, totalAnual };
  }

  function domingo(fechaUtc) {
    return fechaUtc.getTime() - fechaUtc.getUTCDay() * diaMs;
  }

  function periodo(dias, limite) {
    const ultimaSemana = domingo(dias[dias.length - 1].fechaUtc);
    const comienzo = Math.max(domingo(dias[0].fechaUtc), ultimaSemana - (limite - 1) * semanaMs);
    return {
      comienzo,
      semanas: (ultimaSemana - comienzo) / semanaMs + 1,
      dias: dias.filter(dia => dia.fechaUtc.getTime() >= comienzo)
    };
  }

  function unidadContribucion(cantidad) {
    return cantidad === 1 ? textos.contribucion : textos.contribuciones;
  }

  function consultar(celda) {
    if (!celda?.matches('[role="gridcell"]') || celda === consultado) return;
    consultado?.removeAttribute('data-consultado');
    consultado = celda;
    consultado.setAttribute('data-consultado', '');
    detalle.textContent = celda.getAttribute('aria-label');
  }

  function asignarParada(celda) {
    if (celda === parada) return;
    if (parada) parada.tabIndex = -1;
    parada = celda;
    parada.tabIndex = 0;
  }

  function activarDia(evento) {
    const celda = evento.target;
    if (!celda.matches('[role="gridcell"]')) return;
    asignarParada(celda);
    consultar(celda);
  }

  function dibujar({ dias, totalAnual }) {
    const esAnual = amplia.matches;
    const datos = periodo(dias, esAnual ? 53 : 26);
    const columnas = document.createDocumentFragment();
    const teniaFoco = grilla.contains(document.activeElement);
    const fechaParada = parada?.dataset.fecha;
    const fechaConsultada = consultado?.dataset.fecha;
    const filas = Array.from({ length: 7 }, () => {
      const fila = document.createElement('div');
      fila.setAttribute('role', 'row');
      return fila;
    });
    consultado = undefined;
    visibles = new Map();
    diasVisibles = datos.dias;
    let total = 0;
    let activos = 0;
    const mesSiguiente = datos.dias.find((dia, i) => i > 0 && dia.fechaUtc.getUTCDate() === 1);
    const mostrarPrimerMes = !mesSiguiente || domingo(mesSiguiente.fechaUtc) - datos.comienzo >= 3 * semanaMs;
    datos.dias.forEach((dia, i) => {
      const semana = (domingo(dia.fechaUtc) - datos.comienzo) / semanaMs;
      if (dia.fechaUtc.getUTCDate() === 1 || (i === 0 && mostrarPrimerMes)) {
        const mes = document.createElement('span');
        mes.textContent = formatoMes.format(dia.fechaUtc);
        mes.style.gridColumn = semana + 1;
        if (semana >= datos.semanas - 2) mes.style.justifySelf = 'end';
        columnas.append(mes);
      }

      const celda = document.createElement('span');
      celda.className = 'actividad__dia';
      celda.dataset.nivel = dia.nivel;
      celda.dataset.fecha = dia.fecha;
      celda.style.gridColumn = semana + 1;
      celda.tabIndex = -1;
      celda.setAttribute('role', 'gridcell');
      celda.setAttribute('aria-colindex', semana + 1);
      celda.setAttribute('aria-label', formatoDia.format(dia.fechaUtc) + ', ' +
        formatoNumero.format(dia.cantidad) + ' ' + unidadContribucion(dia.cantidad));
      filas[dia.fechaUtc.getUTCDay()].append(celda);
      visibles.set(dia.fecha, { celda, indice: i });
      total += dia.cantidad;
      if (dia.cantidad > 0) activos++;
    });

    mapa.style.setProperty('--semanas', datos.semanas);
    meses.replaceChildren(columnas);
    grilla.setAttribute('aria-colcount', datos.semanas);
    grilla.replaceChildren(...filas);
    asignarParada(visibles.get(fechaParada)?.celda ?? visibles.get(diasVisibles[diasVisibles.length - 1].fecha).celda);
    const totalMostrado = esAnual ? totalAnual : total;
    totalMapa.textContent = formatoNumero.format(totalMostrado);
    periodoMapa.textContent = unidadContribucion(totalMostrado) + (esAnual ? textos.anio : textos.semestre);
    activosMapa.textContent = formatoNumero.format(activos);
    diasMapa.textContent = activos === 1 ? textos.diaActivo : textos.diasActivos;
    franja.classList.add('actividad--lista');
    mapa.hidden = false;
    if (teniaFoco) parada.focus({ preventScroll: true });
    else if (visibles.has(fechaConsultada)) consultar(visibles.get(fechaConsultada).celda);
    else detalle.textContent = textos.ayuda;
  }

  async function cargar() {
    franja.classList.add('actividad--cargando');
    const control = new AbortController();
    const tiempo = setTimeout(() => control.abort(), 6000);
    try {
      const respuesta = await fetch(endpoint, { signal: control.signal });
      if (!respuesta.ok) {
        console.warn('[mapa-github] ' + textos.errorHttp, respuesta.status);
        return;
      }
      const datos = validar(await respuesta.json());
      if (!datos) {
        console.warn('[mapa-github] ' + textos.datosInvalidos);
        return;
      }
      dibujar(datos);
      const cambiarPeriodo = () => dibujar(datos);
      if (amplia.addEventListener) amplia.addEventListener('change', cambiarPeriodo);
      else amplia.addListener(cambiarPeriodo);
    } catch (error) {
      const motivo = error?.name === 'AbortError' ? textos.esperaAgotada : textos.errorCarga;
      console.warn('[mapa-github] ' + motivo, error);
      mapa.hidden = true;
    } finally {
      clearTimeout(tiempo);
      franja.classList.remove('actividad--cargando');
    }
  }

  grilla.addEventListener('pointerover', evento => {
    if (evento.pointerType !== 'touch' && !parada?.matches(':focus-visible')) consultar(evento.target);
  });
  grilla.addEventListener('click', activarDia);
  grilla.addEventListener('focusin', activarDia);
  grilla.addEventListener('keydown', evento => {
    const entrada = visibles.get(evento.target.dataset.fecha);
    if (!entrada || evento.altKey || evento.metaKey) return;

    const dia = diasVisibles[entrada.indice];
    let destino;
    switch (evento.key) {
      case 'ArrowLeft':
      case 'ArrowRight': {
        const siguiente = diasVisibles[entrada.indice + (evento.key === 'ArrowLeft' ? -1 : 1)];
        destino = visibles.get(siguiente?.fecha)?.celda;
        break;
      }
      case 'ArrowUp':
      case 'ArrowDown': {
        const arriba = evento.key === 'ArrowUp';
        const fila = dia.fechaUtc.getUTCDay() + (arriba ? -1 : 1);
        if (fila < 0 || fila > 6) break;
        const fecha = new Date(dia.fechaUtc.getTime() + (arriba ? -diaMs : diaMs));
        destino = visibles.get(fecha.toISOString().slice(0, 10))?.celda;
        break;
      }
      case 'Home':
      case 'End': {
        const inicio = evento.key === 'Home';
        if (evento.ctrlKey) {
          const extremo = diasVisibles[inicio ? 0 : diasVisibles.length - 1];
          destino = visibles.get(extremo.fecha).celda;
        } else {
          const fila = entrada.celda.parentElement;
          destino = inicio ? fila.firstElementChild : fila.lastElementChild;
        }
        break;
      }
      default:
        return;
    }
    evento.preventDefault();
    destino?.focus();
  });

  if ('IntersectionObserver' in window) {
    const observador = new IntersectionObserver(entradas => {
      if (!entradas.some(entrada => entrada.isIntersecting)) return;
      observador.disconnect();
      cargar();
    }, { rootMargin: '300px 0px' });
    observador.observe(franja);
  } else {
    cargar();
  }
})();
