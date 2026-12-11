(() => {
  "use strict";

  const PASO_X = 72;
  const PASO_Y = 56;
  const COLS = 8;
  const FILAS = 8;
  const SEMILLA = 0x4a6f7365;

  // Tokens por lenguaje de trabajo y signos de sintaxis
  const TOKENS = [
    { texto: "var", lang: "cs" },
    { texto: "=>", lang: "cs" },
    { texto: "async Task", lang: "cs" },
    { texto: "await", lang: "cs" },
    { texto: "List<T>", lang: "cs" },
    { texto: "IActionResult", lang: "cs" },
    { texto: "[HttpGet]", lang: "cs" },
    { texto: "LINQ", lang: "cs" },
    { texto: "DbContext", lang: "cs" },
    { texto: "using", lang: "cs" },
    { texto: "namespace", lang: "cs" },
    { texto: ".Where()", lang: "cs" },
    { texto: "@Override", lang: "java" },
    { texto: "@RestController", lang: "java" },
    { texto: "@Autowired", lang: "java" },
    { texto: "@GetMapping", lang: "java" },
    { texto: "@Entity", lang: "java" },
    { texto: "public class", lang: "java" },
    { texto: "Optional<T>", lang: "java" },
    { texto: "ResponseEntity", lang: "java" },
    { texto: "void", lang: "java" },
    { texto: "new", lang: "java" },
    { texto: "SELECT", lang: "sql" },
    { texto: "JOIN", lang: "sql" },
    { texto: "GROUP BY", lang: "sql" },
    { texto: "WHERE", lang: "sql" },
    { texto: "INSERT", lang: "sql" },
    { texto: "UPDATE", lang: "sql" },
    { texto: "PRIMARY KEY", lang: "sql" },
    { texto: "COMMIT", lang: "sql" },
    { texto: "ROLLBACK", lang: "sql" },
    { texto: "COUNT(*)", lang: "sql" },
    { texto: "#include", lang: "cpp" },
    { texto: "std::vector", lang: "cpp" },
    { texto: "cout <<", lang: "cpp" },
    { texto: "::", lang: "cpp" },
    { texto: "def", lang: "py" },
    { texto: "import", lang: "py" },
    { texto: "lambda", lang: "py" },
    { texto: "self", lang: "py" },
    { texto: "print()", lang: "py" },
    { texto: "fetch()", lang: "web" },
    { texto: "const", lang: "web" },
    { texto: "<div>", lang: "web" },
    { texto: "addEventListener", lang: "web" },
    { texto: "FROM", lang: "web" },
    { texto: "RUN", lang: "web" },
    { texto: "EXPOSE", lang: "web" },
    { texto: "git commit", lang: "web" },
    { texto: "git push", lang: "web" },
    { texto: "docker", lang: "web" },
    { texto: "{}", lang: "sym" },
    { texto: "();", lang: "sym" },
    { texto: "=>", lang: "sym" },
    { texto: "//", lang: "sym" },
    { texto: "!=", lang: "sym" },
    { texto: "[]", lang: "sym" },
    { texto: "==", lang: "sym" }
  ];

  function crearPrng(semilla) {
    let estado = semilla >>> 0;
    return () => {
      estado = (estado + 0x6d2b79f5) | 0;
      let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function escaparXml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  const VACIO = { texto: "", lang: "sym" };

  function generarGrillaTokens() {
    const rand = crearPrng(SEMILLA);
    const celdas = [];

    for (let fila = 0; fila < FILAS; fila++) {
      for (let col = 0; col < COLS; col++) {
        const arriba = fila > 0 ? celdas[(fila - 1) * COLS + col].token : null;
        const izquierda = col > 0 ? celdas[fila * COLS + (col - 1)].token : null;

        let elegido = TOKENS[Math.floor(rand() * TOKENS.length)];
        // Evita repetir el mismo token en celdas vecinas inmediatas
        for (let intento = 0; intento < 4; intento++) {
          if (elegido !== arriba && elegido !== izquierda) break;
          elegido = TOKENS[Math.floor(rand() * TOKENS.length)];
        }

        // Una palabra larga ocupa también la celda siguiente, así no se pisan.
        if (izquierda && izquierda.texto.length > 6) elegido = VACIO;

        celdas.push({
          x: col * PASO_X + PASO_X / 2,
          y: fila * PASO_Y + PASO_Y / 2,
          token: elegido
        });
      }
    }

    return celdas;
  }

  function leerPaleta() {
    const estilos = getComputedStyle(document.documentElement);
    const leer = (nombre) => estilos.getPropertyValue(nombre).trim();
    return {
      texto: leer("--texto"),
      suave: leer("--texto-suave"),
      cian: leer("--cian"),
      verde: leer("--verde"),
      verdeClaro: leer("--verde-claro"),
      verdeMedio: leer("--verde-medio")
    };
  }

  function construirSvgDataUrl(celdas, resolverColor) {
    const ancho = COLS * PASO_X;
    const alto = FILAS * PASO_Y;
    const nodos = celdas
      .map(({ x, y, token }) => {
        const fill = resolverColor(token.lang);
        return `<text x="${x}" y="${y}" fill="${fill}">${escaparXml(token.texto)}</text>`;
      })
      .join("");

    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}" viewBox="0 0 ${ancho} ${alto}">` +
      `<g font-family="'IBM Plex Mono', ui-monospace, 'Cascadia Code', Consolas, monospace" font-size="11.5" font-weight="500" text-anchor="middle" dominant-baseline="central">` +
      nodos +
      `</g></svg>`;

    return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;
  }

  const CELDAS = generarGrillaTokens();
  function aplicarPatrones() {
    const paleta = leerPaleta();
    const rootStyle = document.documentElement.style;
    const mapaColores = {
      cs: paleta.verde,
      java: paleta.texto,
      sql: paleta.verdeClaro,
      cpp: paleta.suave,
      web: paleta.verde,
      py: paleta.verdeMedio,
      sym: paleta.suave
    };

    rootStyle.setProperty("--fondo-codigo-size", `${COLS * PASO_X}px ${FILAS * PASO_Y}px`);
    rootStyle.setProperty("--fondo-codigo-base", construirSvgDataUrl(CELDAS, () => paleta.suave));
    rootStyle.setProperty("--fondo-codigo-color", construirSvgDataUrl(CELDAS, (lang) => mapaColores[lang] || paleta.suave));
  }

  const RADIO = 200;
  const RADIO_LUZ = 220;
  const MAX_DESPLAZAMIENTO = 24;
  const MAX_ELEVACION = 15;
  const FUENTE =
    "500 11.5px 'IBM Plex Mono', ui-monospace, 'Cascadia Code', Consolas, monospace";

  function parsearColor(hex) {
    return {
      r: parseInt(hex.slice(1, 3), 16),
      g: parseInt(hex.slice(3, 5), 16),
      b: parseInt(hex.slice(5, 7), 16)
    };
  }

  function suavizado(t) {
    return t * t * (3 - 2 * t);
  }

  const fino = matchMedia('(hover: hover) and (pointer: fine)');
  const reducido = matchMedia('(prefers-reduced-motion: reduce)');
  const capas = new Map();
  const pendientes = new Set();
  let cuadro = 0;
  let tiempoAnterior;
  let puntero;

  function programar(capa) {
    if (reducido.matches || !capa.visible) return;
    pendientes.add(capa);
    if (!cuadro) cuadro = requestAnimationFrame(actualizar);
  }

  function actualizar(tiempo) {
    cuadro = 0;
    const avance = 1 - Math.exp(-(tiempo - (tiempoAnterior ?? tiempo - 16)) / 42);
    for (const capa of pendientes) {
      if (!capa.visible || !capa.paso(avance)) pendientes.delete(capa);
    }
    tiempoAnterior = pendientes.size ? tiempo : undefined;
    if (pendientes.size) cuadro = requestAnimationFrame(actualizar);
  }

  function conectarMagnetico(capa) {
    const fijo = capa.classList.contains("fondo-codigo--fijo");
    const canvas = document.createElement("canvas");
    canvas.className = "fondo-codigo__canvas";
    canvas.setAttribute("aria-hidden", "true");
    capa.appendChild(canvas);

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const ALTO_TILE = FILAS * PASO_Y;
    let ancho = 0;
    let alto = 0;
    let dpr = 1;
    let tokens = [];
    let rect;
    let patron;
    let activo = false;
    let pointerX = 0;
    let pointerY = 0;
    let luzActual = 0;
    let scrollDesp = 0;

    const actualizarDesplazamiento = () => {
      // El fondo fijo acompaña el scroll al 90 % para dar profundidad sin agotar el lienzo.
      scrollDesp = fijo && fino.matches && !reducido.matches ? (window.scrollY * 0.9) % ALTO_TILE : 0;
    };

    const paleta = leerPaleta();
    const suaveRgb = parsearColor(paleta.suave);
    const cianRgb = parsearColor(paleta.cian);
    const verdeClaroRgb = parsearColor(paleta.verdeClaro);

    const precalcularTokens = () => {
      tokens = [];
      if (ancho <= 0 || alto <= 0) return;

      const colsTotal = Math.ceil(ancho / PASO_X) + 1;
      const filasTotal = Math.ceil(alto / PASO_Y) + (fijo ? FILAS : 0) + 1;

      for (let fila = 0; fila < filasTotal; fila++) {
        const y = fila * PASO_Y + PASO_Y / 2;
        const filaTile = (fila % FILAS) * COLS;
        for (let col = 0; col < colsTotal; col++) {
          const x = col * PASO_X + PASO_X / 2;
          const celda = CELDAS[filaTile + (col % COLS)];
          if (!celda.token.texto) continue;
          tokens.push({
            baseX: x,
            baseY: y,
            ox: 0,
            oy: 0,
            f: 0,
            texto: celda.token.texto
          });
        }
      }
    };

    const redimensionar = () => {
      if (!fijo) {
        const limites = capa.getBoundingClientRect();
        rect = { x: limites.left + window.scrollX, y: limites.top + window.scrollY };
      }
      const nuevoAncho = capa.clientWidth;
      const nuevoAlto = capa.clientHeight;
      const nuevoDpr = Math.min(window.devicePixelRatio || 1, 2);

      if (nuevoAncho === ancho && nuevoAlto === alto && nuevoDpr === dpr) return;

      ancho = nuevoAncho;
      alto = nuevoAlto;
      dpr = nuevoDpr;

      canvas.width = Math.max(1, Math.round(ancho * dpr));
      canvas.height = Math.max(1, Math.round(alto * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      precalcularTokens();
      actualizarDesplazamiento();
      if (escena.visible) dibujar();
    };

    const crearPatron = () => {
      const tile = document.createElement('canvas');
      tile.width = COLS * PASO_X;
      tile.height = ALTO_TILE;
      const grilla = tile.getContext('2d');
      grilla.font = FUENTE;
      grilla.textAlign = 'center';
      grilla.textBaseline = 'middle';
      grilla.fillStyle = `rgba(${suaveRgb.r}, ${suaveRgb.g}, ${suaveRgb.b}, 0.08)`;
      for (const { x, y, token } of CELDAS) grilla.fillText(token.texto, x, y);
      patron = ctx.createPattern(tile, 'repeat');
    };

    const dibujar = () => {
      if (ancho <= 0 || alto <= 0) return;

      ctx.clearRect(0, 0, ancho, alto);

      if (!luzActual) {
        ctx.save();
        ctx.translate(0, -scrollDesp);
        ctx.fillStyle = patron;
        ctx.fillRect(0, scrollDesp, ancho, alto);
        ctx.restore();
        return;
      }

      // Luz alrededor del cursor
      if (luzActual > 0.005) {
        const grad = ctx.createRadialGradient(
          pointerX,
          pointerY,
          0,
          pointerX,
          pointerY,
          RADIO_LUZ
        );
        grad.addColorStop(
          0,
          `rgba(${cianRgb.r}, ${cianRgb.g}, ${cianRgb.b}, ${0.2 * luzActual})`
        );
        grad.addColorStop(
          0.45,
          `rgba(${cianRgb.r}, ${cianRgb.g}, ${cianRgb.b}, ${0.08 * luzActual})`
        );
        grad.addColorStop(1, `rgba(${cianRgb.r}, ${cianRgb.g}, ${cianRgb.b}, 0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(pointerX - RADIO_LUZ, pointerY - RADIO_LUZ, 2 * RADIO_LUZ, 2 * RADIO_LUZ);
      }

      ctx.font = FUENTE;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      // Pasada base: tokens en reposo sin sombra ni escala
      ctx.fillStyle = `rgba(${suaveRgb.r}, ${suaveRgb.g}, ${suaveRgb.b}, 0.08)`;
      for (let i = 0; i < tokens.length; i++) {
        const tok = tokens[i];
        if (tok.f <= 0.001 && tok.baseY - scrollDesp > -PASO_Y && tok.baseY - scrollDesp < alto + PASO_Y) {
          ctx.fillText(tok.texto, tok.baseX + tok.ox, tok.baseY - scrollDesp + tok.oy);
        }
      }

      // Pasada elevada: tokens dentro del radio con magnetismo, escala, verde claro y sombra
      for (let i = 0; i < tokens.length; i++) {
        const tok = tokens[i];
        if (tok.f <= 0.001) continue;

        const f = tok.f;
        const escala = 1 + 0.58 * f;
        const alpha = 0.08 + 0.88 * f;
        const color = Math.sqrt(f);
        const r = Math.round(suaveRgb.r + (verdeClaroRgb.r - suaveRgb.r) * color);
        const g = Math.round(suaveRgb.g + (verdeClaroRgb.g - suaveRgb.g) * color);
        const b = Math.round(suaveRgb.b + (verdeClaroRgb.b - suaveRgb.b) * color);

        ctx.save();
        ctx.translate(tok.baseX + tok.ox, tok.baseY - scrollDesp + tok.oy);
        ctx.scale(escala, escala);
        // Brillo cian alrededor de la palabra elevada, como sombra de luz.
        ctx.shadowColor = `rgba(${cianRgb.r}, ${cianRgb.g}, ${cianRgb.b}, ${0.95 * color})`;
        ctx.shadowOffsetY = 2 * f * dpr;
        ctx.shadowBlur = 8 * color * dpr;
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        ctx.fillText(tok.texto, 0, 0);
        ctx.restore();
      }
    };

    const paso = (avance) => {
      actualizarDesplazamiento();
      let hayMovimiento = false;
      const targetLuz = activo ? 1 : 0;
      const diffLuz = targetLuz - luzActual;
      if (Math.abs(diffLuz) > 0.002) {
        luzActual += diffLuz * avance;
        hayMovimiento = true;
      } else {
        luzActual = targetLuz;
      }

      for (let i = 0; i < tokens.length; i++) {
        const tok = tokens[i];
        let targetOx = 0;
        let targetOy = 0;
        let targetF = 0;

        if (activo) {
          const dx = pointerX - tok.baseX;
          const dy = pointerY - (tok.baseY - scrollDesp);
          const d = Math.hypot(dx, dy);
          if (d < RADIO) {
            targetF = suavizado(1 - d / RADIO);
            if (d > 0.001) {
              const desp = Math.min(d, MAX_DESPLAZAMIENTO * targetF);
              targetOx = (dx / d) * desp;
              targetOy = (dy / d) * desp;
            }
            targetOy -= MAX_ELEVACION * targetF;
          }
        }

        const diffX = targetOx - tok.ox;
        const diffY = targetOy - tok.oy;
        const diffF = targetF - tok.f;

        if (
          Math.abs(diffX) > 0.02 ||
          Math.abs(diffY) > 0.02 ||
          Math.abs(diffF) > 0.002
        ) {
          tok.ox += diffX * avance;
          tok.oy += diffY * avance;
          tok.f += diffF * avance;
          hayMovimiento = true;
        } else {
          tok.ox = targetOx;
          tok.oy = targetOy;
          tok.f = targetF;
        }
      }

      dibujar();

      return hayMovimiento;
    };

    const escena = {
      visible: fijo,
      paso,
      redimensionar,
      dibujar,
      crearPatron,
      mover() {
        const x = puntero ? puntero.clientX - (fijo ? 0 : rect.x - window.scrollX) : -1;
        const y = puntero ? puntero.clientY - (fijo ? 0 : rect.y - window.scrollY) : -1;
        activo = fino.matches && x >= 0 && y >= 0 && x < ancho && y < alto;
        if (activo) {
          pointerX = x;
          pointerY = y;
        }
        if ((fijo && fino.matches) || activo || luzActual) programar(escena);
      },
      reiniciar() {
        activo = false;
        luzActual = 0;
        actualizarDesplazamiento();
        precalcularTokens();
        dibujar();
      }
    };
    capas.set(capa, escena);
    crearPatron();
    redimensionar();
  }

  function iniciar() {
    if (document.querySelector('[data-fondo-codigo="grilla"], [data-fondo-codigo="color"]')) aplicarPatrones();
    document.querySelectorAll('.fondo-codigo[data-fondo-codigo="linterna"]').forEach(conectarMagnetico);
    if (!capas.size) return;

    const mover = () => {
      for (const capa of capas.values()) if (capa.visible) capa.mover();
    };
    const soltar = () => {
      puntero = undefined;
      mover();
    };

    document.addEventListener('pointermove', evento => {
      if (!fino.matches || reducido.matches || evento.pointerType === 'touch') return;
      puntero = evento;
      mover();
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', soltar);
    window.addEventListener('blur', soltar);
    window.addEventListener('scroll', mover, { passive: true });

    const medir = () => {
      for (const capa of capas.values()) capa.redimensionar();
    };
    const tamanos = new ResizeObserver(medir);
    tamanos.observe(document.body);
    const visibilidad = new IntersectionObserver(entradas => {
      for (const { target, isIntersecting } of entradas) {
        const capa = capas.get(target);
        capa.visible = isIntersecting;
        if (isIntersecting) {
          capa.dibujar();
          capa.mover();
        } else {
          pendientes.delete(capa);
          capa.reiniciar();
        }
      }
    });
    for (const el of capas.keys()) {
      tamanos.observe(el);
      visibilidad.observe(el);
    }
    const reiniciar = () => {
      cancelAnimationFrame(cuadro);
      cuadro = 0;
      tiempoAnterior = undefined;
      pendientes.clear();
      puntero = undefined;
      for (const capa of capas.values()) capa.reiniciar();
    };
    reducido.addEventListener('change', reiniciar);
    fino.addEventListener('change', reiniciar);
    document.fonts?.ready.then(() => {
      for (const capa of capas.values()) {
        capa.crearPatron();
        if (capa.visible) capa.dibujar();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar, { once: true });
  } else {
    iniciar();
  }
})();
