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
  const ayuda = detalle.textContent;
  const amplia = window.matchMedia('(min-width: 640px)');
  const diaMs = 86400000;
  const semanaMs = 7 * diaMs;
  const formatoMes = new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', month: 'short' });
  const formatoDia = new Intl.DateTimeFormat('es-AR', {
    timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric'
  });
  const formatoNumero = new Intl.NumberFormat('es-AR');
  const endpoint = 'https://github-contributions-api.jogruber.de/v4/JoseZenteno269?y=last';
  let visibles = new Map();
  let consultado;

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

  function cantidadTexto(cantidad) {
    return formatoNumero.format(cantidad) + (cantidad === 1 ? ' contribución' : ' contribuciones');
  }

  function consultar(dia) {
    const entrada = visibles.get(dia);
    if (!entrada) return;
    consultado?.removeAttribute('data-consultado');
    consultado = entrada.celda;
    consultado.setAttribute('data-consultado', '');
    detalle.textContent = formatoDia.format(entrada.fechaUtc) + ' · ' + cantidadTexto(entrada.cantidad);
  }

  function dibujar({ dias, totalAnual }) {
    const esAnual = amplia.matches;
    const datos = periodo(dias, esAnual ? 53 : 26);
    const columnas = document.createDocumentFragment();
    const celdas = document.createDocumentFragment();
    consultado = undefined;
    visibles = new Map();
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
      celda.style.gridRow = dia.fechaUtc.getUTCDay() + 1;
      celdas.append(celda);
      visibles.set(dia.fecha, { fechaUtc: dia.fechaUtc, cantidad: dia.cantidad, celda });
      total += dia.cantidad;
      if (dia.cantidad > 0) activos++;
    });

    mapa.style.setProperty('--semanas', datos.semanas);
    meses.replaceChildren(columnas);
    grilla.replaceChildren(celdas);
    const totalMostrado = esAnual ? totalAnual : total;
    const unidad = totalMostrado === 1 ? 'contribución' : 'contribuciones';
    totalMapa.textContent = formatoNumero.format(totalMostrado);
    periodoMapa.textContent = unidad + (esAnual ? ' en el último año' : ' en los últimos 6 meses');
    activosMapa.textContent = formatoNumero.format(activos);
    diasMapa.textContent = activos === 1 ? 'día activo' : 'días activos';
    detalle.textContent = ayuda;
    franja.classList.add('actividad--lista');
    mapa.hidden = false;
  }

  async function cargar() {
    franja.classList.add('actividad--cargando');
    const control = new AbortController();
    const tiempo = setTimeout(() => control.abort(), 6000);
    try {
      const respuesta = await fetch(endpoint, { signal: control.signal });
      if (!respuesta.ok) {
        console.warn('[mapa-github] Respuesta HTTP no exitosa:', respuesta.status);
        return;
      }
      const datos = validar(await respuesta.json());
      if (!datos) {
        console.warn('[mapa-github] Datos de contribuciones inválidos.');
        return;
      }
      dibujar(datos);
      const cambiarPeriodo = () => dibujar(datos);
      if (amplia.addEventListener) amplia.addEventListener('change', cambiarPeriodo);
      else amplia.addListener(cambiarPeriodo);
    } catch (error) {
      const motivo = error?.name === 'AbortError'
        ? 'Se agotó el tiempo de espera de la consulta.'
        : 'Error al cargar el mapa de contribuciones.';
      console.warn('[mapa-github] ' + motivo, error);
      mapa.hidden = true;
    } finally {
      clearTimeout(tiempo);
      franja.classList.remove('actividad--cargando');
    }
  }

  grilla.addEventListener('pointerover', evento => {
    if (evento.pointerType !== 'touch') consultar(evento.target.dataset.fecha);
  });
  grilla.addEventListener('click', evento => {
    consultar(evento.target.dataset.fecha);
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
