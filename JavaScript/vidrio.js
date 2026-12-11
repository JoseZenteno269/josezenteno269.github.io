/* Escenas fotoelásticas en WebGL: escuadra del lab y modo campo para tecnologías. */
document.querySelectorAll('[data-vidrio-escenario]').forEach((escenario) => {
  const canvas = escenario.querySelector('.lab-vidrio__canvas');
  if (!canvas) return;

  const modoCampo = escenario.dataset.vidrio === 'campo';
  const tarjeta = modoCampo ? null : escenario.querySelector('[data-vidrio-tarjeta]');
  const movimientoReducido = matchMedia('(prefers-reduced-motion: reduce)');
  const punteroFino = matchMedia('(hover: hover) and (pointer: fine)');
  const escritorio = matchMedia('(min-width: 768px)');
  const exterior = [[-0.61, -0.46], [0.62, -0.18], [-0.16, 0.46]];
  const interior = [[-0.26, -0.22], [0.19, -0.11], [-0.12, 0.21]];
  const verticeGLSL = ([x, y]) => `vec2(${x.toFixed(3)}, ${y.toFixed(3)})`;
  let rectEscena;
  let puntero;
  let ultimoScroll = window.scrollY;

  const estado = {
    enPantalla: false,
    pestanaVisible: document.visibilityState === 'visible',
    objetivoX: 0.36,
    objetivoY: 0.46,
    actualX: 0.36,
    actualY: 0.46,
    fuerzaObjetivo: 0,
    fuerzaActual: 0,
    cuadroId: 0,
    tiempo: 0,
    ultimoMs: 0,
  };

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  // Inicialización de WebGL con respaldo CSS si no está disponible.
  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'low-power',
  });

  if (!gl) {
    escenario.classList.add('lab-vidrio__escenario--sin-webgl');
    return;
  }

  const vsFuente = `
    attribute vec2 a_pos;
    void main() {
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  function fuenteFragmento() {
    const estilos = getComputedStyle(escenario);
    const colorGLSL = (token) => {
      const hex = estilos.getPropertyValue(token).trim().slice(1);
      const canales = hex.match(/../g).map((canal) => (parseInt(canal, 16) / 255).toFixed(6));
      return `vec3(${canales.join(', ')})`;
    };

    return `
      precision highp float;

      uniform vec2 u_res;
      uniform vec2 u_centro;
      uniform vec2 u_escala;
      uniform vec2 u_puntero;
      uniform float u_tiempo;
      uniform float u_fuerza;
      uniform float u_campo;

      // Distancia con signo a un triángulo 2D (negativa en el interior).
      float sdTriangulo(vec2 p, vec2 p0, vec2 p1, vec2 p2) {
        vec2 e0 = p1 - p0;
        vec2 e1 = p2 - p1;
        vec2 e2 = p0 - p2;
        vec2 v0 = p - p0;
        vec2 v1 = p - p1;
        vec2 v2 = p - p2;
        vec2 pq0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0.0, 1.0);
        vec2 pq1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0.0, 1.0);
        vec2 pq2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0.0, 1.0);
        float s = sign(e0.x * e2.y - e0.y * e2.x);
        vec2 d = min(
          min(vec2(dot(pq0, pq0), s * (v0.x * e0.y - v0.y * e0.x)),
              vec2(dot(pq1, pq1), s * (v1.x * e1.y - v1.y * e1.x))),
          vec2(dot(pq2, pq2), s * (v2.x * e2.y - v2.y * e2.x))
        );
        return -sqrt(d.x) * sign(d.y);
      }

      float tensionEsquina(vec2 p, vec2 v, float giro) {
        vec2 delta = p - v;
        float r = length(delta);
        float angulo = atan(delta.y, delta.x);
        return exp(-r * 10.0) * (0.50 + 0.48 * cos(2.0 * angulo + giro));
      }

      vec3 paletaEspectral(float fase, float compresion) {
        float x = fract(fase);
        vec3 fondo = ${colorGLSL('--fondo')};
        vec3 oscuro = ${colorGLSL('--borde')};
        vec3 verdeOscuro = ${colorGLSL('--verde-medio')};
        vec3 verde = ${colorGLSL('--verde')};
        vec3 morado = mix(${colorGLSL('--morado-medio')}, ${colorGLSL('--morado')}, compresion);
        vec3 verdeClaro = ${colorGLSL('--verde-claro')};
        vec3 cian = ${colorGLSL('--cian')};
        vec3 cresta = mix(verdeClaro, cian, 0.45 + 0.55 * compresion);
        if (x < 0.16) return mix(fondo, oscuro, smoothstep(0.00, 0.16, x));
        if (x < 0.31) return mix(oscuro, verdeOscuro, smoothstep(0.16, 0.31, x));
        if (x < 0.54) return mix(verdeOscuro, verde, smoothstep(0.31, 0.54, x));
        if (x < 0.66) return mix(verde, morado, smoothstep(0.54, 0.66, x));
        if (x < 0.78) return mix(morado, cresta, smoothstep(0.66, 0.78, x));
        return mix(cresta, fondo, smoothstep(0.78, 1.00, x));
      }

      void main() {
        vec2 uv = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y) / u_res;
        vec3 fondo = ${colorGLSL('--fondo')};

        if (u_campo > 0.5) {
          float aspecto = u_res.x / max(u_res.y, 1.0);
          vec2 q = (uv - 0.5) * vec2(aspecto, 1.0);
          vec2 pCampo = (u_puntero - 0.5) * vec2(aspecto, 1.0);
          vec2 delta = q - pCampo;
          float dist = length(delta);
          float presionCampo = exp(-dist * 3.4) * u_fuerza;
          vec2 dir = dist > 0.0001 ? delta / dist : vec2(0.0);
          q += dir * (0.085 * presionCampo) + vec2(0.03, -0.025) * presionCampo;

          float ondaA = sin(q.x * 4.4 + q.y * 3.2 + u_tiempo * 0.24) * 0.34
                      + cos(q.x * 2.9 - q.y * 4.8 - u_tiempo * 0.19) * 0.28;
          float ondaB = sin(length(q - vec2(-0.42, 0.16)) * 7.8 - u_tiempo * 0.21) * 0.22
                      + cos(length(q - vec2(0.45, -0.18)) * 6.4 + u_tiempo * 0.16) * 0.19;
          float faseCampo = (ondaA + ondaB + presionCampo * 0.55) * 3.1;
          float compCampo = clamp(0.28 + 0.52 * presionCampo + 0.20 * sin(q.x * 5.2 - q.y * 3.8 + u_tiempo * 0.14), 0.0, 1.0);

          vec3 espectro = paletaEspectral(faseCampo, compCampo);
          float franjaFina = pow(0.5 + 0.5 * sin((faseCampo - 0.35) * 6.2831853), 2.2);
          vec3 colorCampo = mix(fondo, espectro, (0.12 + 0.22 * franjaFina) * (1.0 + 0.55 * presionCampo));
          gl_FragColor = vec4(colorCampo, 1.0);
          return;
        }

        vec2 p = (uv - u_centro) / u_escala;
        vec2 puntero = (u_puntero - u_centro) / u_escala;

        vec2 a = ${verticeGLSL(exterior[0])};
        vec2 b = ${verticeGLSL(exterior[1])};
        vec2 c = ${verticeGLSL(exterior[2])};
        vec2 a2 = ${verticeGLSL(interior[0])};
        vec2 b2 = ${verticeGLSL(interior[1])};
        vec2 c2 = ${verticeGLSL(interior[2])};

        // El puntero desplaza la fase; el contorno y su grabado quedan fijos.
        float dExt = sdTriangulo(p, a, b, c);
        float dInt = sdTriangulo(p, a2, b2, c2);
        float d = max(dExt, -dInt);
        float borde = abs(d);
        float presion = exp(-length(p - puntero) * 8.0) * u_fuerza;
        vec2 q = p + vec2(0.015, -0.012) * presion;

        float exteriorT = exp(-abs(dExt) * 34.0)
                        * (0.24 + 0.10 * sin(q.x * 10.0 - q.y * 16.0));
        float interiorT = exp(-abs(dInt) * 28.0)
                        * (0.24 + 0.12 * sin(q.x * 17.0 + q.y * 13.0 + 0.4));
        float esquinas = 0.32 * tensionEsquina(q, a, 0.6)
                       + 0.42 * tensionEsquina(q, b, -0.7)
                       + 0.29 * tensionEsquina(q, c, 1.5)
                       + 0.39 * tensionEsquina(q, a2, -0.8)
                       + 0.36 * tensionEsquina(q, b2, 0.9)
                       + 0.39 * tensionEsquina(q, c2, -1.4);

        // La cáustica amplia deja descansar los brazos entre los cambios de fase.
        float ambiente = 0.050 * sin(q.x * 4.4 + q.y * 7.0 + 1.4)
                       + 0.042 * cos(q.x * 8.0 - q.y * 5.0)
                       + 0.010 * sin(q.x * 7.0 + u_tiempo * 0.38);
        float fase = (exteriorT + interiorT + esquinas + ambiente + presion * 0.39) * 10.2;
        float compresion = clamp(0.76 * exp(-borde * 39.0) + esquinas * 3.5 + presion, 0.0, 1.0);
        vec3 acrilico = paletaEspectral(fase, compresion);
        float relieve = 0.79 + 0.21 * sin(5.5 * q.x - 9.0 * q.y + 1.2);
        acrilico *= relieve;
        acrilico += ${colorGLSL('--cian')} * 0.52 * exp(-borde * 340.0);
        acrilico += ${colorGLSL('--verde')} * 0.22 * exp(-borde * 94.0);

        float pixel = 1.0 / (u_escala.y * u_res.y);
        float mascara = 1.0 - smoothstep(-pixel * 0.65, pixel * 0.65, d);
        fondo += ${colorGLSL('--borde')} * 0.34 * exp(-max(d, 0.0) * 19.0);
        vec3 finalColor = mix(fondo, acrilico, mascara);
        gl_FragColor = vec4(finalColor, 1.0);
      }
    `;
  }

  let programa = null;

  function compilarShader(tipo, fuente) {
    const shader = gl.createShader(tipo);
    gl.shaderSource(shader, fuente);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  const vs = compilarShader(gl.VERTEX_SHADER, vsFuente);
  const fs = compilarShader(gl.FRAGMENT_SHADER, fuenteFragmento());
  if (vs && fs) {
    programa = gl.createProgram();
    gl.attachShader(programa, vs);
    gl.attachShader(programa, fs);
    gl.linkProgram(programa);
    if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) {
      gl.deleteProgram(programa);
      programa = null;
    }
  }

  if (vs) gl.deleteShader(vs);
  if (fs) gl.deleteShader(fs);

  if (!programa) {
    escenario.classList.add('lab-vidrio__escenario--sin-webgl');
    return;
  }

  gl.useProgram(programa);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
    -1, -1,
     1, -1,
    -1,  1,
     1,  1,
  ]), gl.STATIC_DRAW);

  const locPos = gl.getAttribLocation(programa, 'a_pos');
  gl.enableVertexAttribArray(locPos);
  gl.vertexAttribPointer(locPos, 2, gl.FLOAT, false, 0, 0);

  const locRes = gl.getUniformLocation(programa, 'u_res');
  const locCentro = gl.getUniformLocation(programa, 'u_centro');
  const locEscala = gl.getUniformLocation(programa, 'u_escala');
  const locPuntero = gl.getUniformLocation(programa, 'u_puntero');
  const locTiempo = gl.getUniformLocation(programa, 'u_tiempo');
  const locFuerza = gl.getUniformLocation(programa, 'u_fuerza');
  const locCampo = gl.getUniformLocation(programa, 'u_campo');

  function redimensionarEscena() {
    const anchoEscena = escenario.clientWidth;
    const altoEscena = escenario.clientHeight;
    if (!anchoEscena || !altoEscena) return;

    const densidad = Math.min(window.devicePixelRatio || 1, 1.5,
      Math.sqrt((modoCampo ? 500000 : 950000) / (anchoEscena * altoEscena)));
    const ancho = Math.max(1, Math.round(anchoEscena * densidad));
    const alto = Math.max(1, Math.round(altoEscena * densidad));
    if (canvas.width !== ancho || canvas.height !== alto) {
      canvas.width = ancho;
      canvas.height = alto;
    }
    gl.viewport(0, 0, ancho, alto);

    if (modoCampo || !tarjeta) {
      gl.uniform2f(locCentro, 0.5, 0.5);
      gl.uniform2f(locEscala, 1.0, 1.0);
      return;
    }

    const [a, b, c] = exterior;
    const anchoPieza = b[0] - a[0];
    const altoPieza = c[1] - a[1];
    let centroX = anchoEscena / 2;
    let centroY = altoEscena / 2;
    let escalaX;
    let escalaY;

    if (escritorio.matches) {
      const margen = 28;
      const anchoTarjeta = tarjeta.offsetWidth;
      const altoTarjeta = tarjeta.offsetHeight;
      escalaX = escalaY = Math.min((altoEscena - 2 * margen) / altoPieza,
                                  (anchoEscena - 2 * margen - 0.70 * anchoTarjeta) / anchoPieza);
      const centroTarjeta = 0.05;
      const bordeDerecho = lerp(b[0], c[0], (centroTarjeta - b[1]) / (c[1] - b[1]));
      // En el centro de la tarjeta, el canto cruza el 30 % de su ancho.
      const izquierdaTarjeta = bordeDerecho * escalaX - 0.30 * anchoTarjeta;
      const limiteDerecho = Math.max(b[0] * escalaX, izquierdaTarjeta + anchoTarjeta);
      centroX -= (a[0] * escalaX + limiteDerecho) / 2;
      escenario.style.setProperty('--tarjeta-x', `${centroX + izquierdaTarjeta}px`);
      escenario.style.setProperty('--tarjeta-y', `${centroY + centroTarjeta * escalaY - altoTarjeta / 2}px`);
    } else {
      const altoDisponible = tarjeta.offsetTop - 24;
      escalaX = escalaY = Math.min((anchoEscena - 36) / anchoPieza, altoDisponible / altoPieza);
      centroY = 18 + altoDisponible / 2;
    }

    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const largo = Math.hypot(dx, dy);
    const sangria = Math.min(4, escalaX * 0.014);
    escenario.style.setProperty('--regla-x', `${centroX + escalaX * lerp(a[0], b[0], 0.075) - sangria * dy / largo}px`);
    escenario.style.setProperty('--regla-y', `${centroY + escalaY * lerp(a[1], b[1], 0.075) + sangria * dx / largo}px`);
    escenario.style.setProperty('--regla-largo', `${largo * escalaX * 0.85}px`);
    escenario.style.setProperty('--regla-angulo', `${Math.atan2(dy, dx)}rad`);
    escenario.classList.add('lab-vidrio__escenario--lista');

    gl.uniform2f(locCentro, centroX / anchoEscena, centroY / altoEscena);
    gl.uniform2f(locEscala, escalaX / anchoEscena, escalaY / altoEscena);
  }

  gl.uniform1f(locCampo, Number(modoCampo));

  function dibujar() {
    gl.uniform2f(locRes, canvas.width, canvas.height);
    gl.uniform2f(locPuntero, estado.actualX, estado.actualY);
    gl.uniform1f(locTiempo, estado.tiempo);
    gl.uniform1f(locFuerza, estado.fuerzaActual);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function actualizarObjetivoPuntero() {
    estado.fuerzaObjetivo = 0;
    if (!puntero || !rectEscena?.width || !rectEscena.height || !punteroFino.matches) return;
    const x = (puntero.clientX + window.scrollX - rectEscena.x) / rectEscena.width;
    const y = (puntero.clientY + window.scrollY - rectEscena.y) / rectEscena.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    estado.fuerzaObjetivo = 1;
    estado.objetivoX = x;
    estado.objetivoY = y;
  }

  function cuadro(ahora) {
    estado.cuadroId = 0;

    const dt = estado.ultimoMs ? Math.min((ahora - estado.ultimoMs) / 1000, 0.05) : 0.016;
    estado.ultimoMs = ahora;
    const scroll = window.scrollY;
    if (modoCampo) estado.tiempo += Math.min(Math.abs(scroll - ultimoScroll), 180) * .002;
    ultimoScroll = scroll;
    // El modo campo fluye solo (también en celular); el puntero suma la presión encima.
    if (modoCampo || estado.fuerzaObjetivo || estado.fuerzaActual) estado.tiempo += dt;

    // Suavizado con lerp para la posición y la intensidad de presión del puntero.
    const factor = 1 - Math.exp(-8 * dt);
    estado.actualX = lerp(estado.actualX, estado.objetivoX, factor);
    estado.actualY = lerp(estado.actualY, estado.objetivoY, factor);
    estado.fuerzaActual = lerp(estado.fuerzaActual, estado.fuerzaObjetivo, factor);

    const cambiaPuntero = Math.max(
      Math.abs(estado.actualX - estado.objetivoX),
      Math.abs(estado.actualY - estado.objetivoY),
      Math.abs(estado.fuerzaActual - estado.fuerzaObjetivo),
    ) > .003;
    if (!cambiaPuntero) {
      estado.actualX = estado.objetivoX;
      estado.actualY = estado.objetivoY;
      estado.fuerzaActual = estado.fuerzaObjetivo;
    }

    if (cambiaPuntero || modoCampo) {
      solicitarCuadro();
    } else {
      estado.ultimoMs = 0;
    }
    dibujar();
  }

  function solicitarCuadro() {
    if (!estado.cuadroId && estado.enPantalla && estado.pestanaVisible && !movimientoReducido.matches) {
      estado.cuadroId = requestAnimationFrame(cuadro);
    }
  }

  escenario.addEventListener('pointermove', evento => {
    if (movimientoReducido.matches || !punteroFino.matches || evento.pointerType === 'touch') return;
    puntero = evento;
    actualizarObjetivoPuntero();
    solicitarCuadro();
  }, { passive: true });

  escenario.addEventListener('pointerleave', () => {
    if (!puntero) return;
    puntero = undefined;
    actualizarObjetivoPuntero();
    solicitarCuadro();
  });

  function ajustarEscena() {
    const rect = escenario.getBoundingClientRect();
    rectEscena = { x: rect.left + window.scrollX, y: rect.top + window.scrollY, width: rect.width, height: rect.height };
    redimensionarEscena();
    actualizarObjetivoPuntero();
    if (estado.enPantalla) dibujar();
    if (puntero) solicitarCuadro();
  }

  function pausar() {
    cancelAnimationFrame(estado.cuadroId);
    estado.cuadroId = 0;
    estado.ultimoMs = 0;
    puntero = undefined;
    estado.fuerzaObjetivo = 0;
    estado.fuerzaActual = 0;
    if (estado.enPantalla && estado.pestanaVisible) dibujar();
  }

  const cambiosDeTamano = new ResizeObserver(ajustarEscena);
  cambiosDeTamano.observe(document.body);
  cambiosDeTamano.observe(escenario);
  if (tarjeta) cambiosDeTamano.observe(tarjeta);

  window.addEventListener('scroll', () => {
    if (!estado.enPantalla) return;
    actualizarObjetivoPuntero();
    if (modoCampo || puntero || estado.fuerzaActual) solicitarCuadro();
  }, { passive: true });

  const observador = new IntersectionObserver(([entrada]) => {
    estado.enPantalla = entrada.isIntersecting;
    ultimoScroll = window.scrollY;
    if (estado.enPantalla) { dibujar(); if (modoCampo) solicitarCuadro(); }
    else pausar();
  });
  observador.observe(escenario);

  document.addEventListener('visibilitychange', () => {
    estado.pestanaVisible = document.visibilityState === 'visible';
    ultimoScroll = window.scrollY;
    if (!estado.pestanaVisible) pausar();
    else if (estado.enPantalla) { dibujar(); if (modoCampo) solicitarCuadro(); }
  });

  movimientoReducido.addEventListener('change', pausar);
  punteroFino.addEventListener('change', pausar);
  ajustarEscena();
});
