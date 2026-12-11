import { resolvePreset, MODE_FRAMES, paintFrame } from 'https://esm.sh/thinking-orbs@0.3.2/engine';

const bloque = document.querySelector('.statement');
const canvas = bloque?.querySelector('.statement__orbe');

if (bloque && canvas) {
  const ctx = canvas.getContext('2d');
  const pasos = Array.from(bloque.querySelectorAll('.statement__paso'));
  const { mode, speed, opts } = resolvePreset('solving', 64);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const parseColor = (valor) => {
    const hex = valor.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (hex) {
      let h = hex[1];
      if (h.length === 3) h = h.split('').map((c) => c + c).join('');
      const n = parseInt(h, 16);
      return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
    }
    const rgb = valor.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (rgb) return { r: +rgb[1], g: +rgb[2], b: +rgb[3] };
    return { r: 255, g: 122, b: 69 };
  };

  const leerTinte = () => {
    const acento = getComputedStyle(document.documentElement).getPropertyValue('--acento').trim();
    return parseColor(acento);
  };

  let tint = leerTinte();
  let indice = 0;
  let rafId = 0;
  let timerId = 0;
  let visible = false;

  const sincronizarCanvas = () => {
    const cssPx = Math.round(canvas.getBoundingClientRect().width) || 160;
    const px = Math.round(cssPx * Math.min(2, window.devicePixelRatio || 1));
    if (canvas.width !== px || canvas.height !== px) {
      canvas.width = canvas.height = px;
    }
  };

  const dibujar = (t) => {
    if (!ctx || !canvas.width) return;
    const k = canvas.width / 64;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, 64, 64);
    paintFrame(ctx, MODE_FRAMES[mode](64, t * speed, opts), true, tint);
  };

  const marcarPaso = (nuevo) => {
    indice = nuevo;
    pasos.forEach((el, i) => el.classList.toggle('is-activo', i === indice));
  };

  const cuadro = () => {
    dibujar(performance.now() / 1000);
    rafId = requestAnimationFrame(cuadro);
  };

  const iniciar = () => {
    if (reduceMotion.matches || !visible) return;
    tint = leerTinte();
    if (!rafId) rafId = requestAnimationFrame(cuadro);
    if (!timerId && pasos.length > 1) {
      timerId = window.setInterval(() => marcarPaso((indice + 1) % pasos.length), 2000);
    }
  };

  const detener = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (timerId) {
      clearInterval(timerId);
      timerId = 0;
    }
  };

  sincronizarCanvas();
  dibujar(0);

  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      sincronizarCanvas();
      if (!rafId) dibujar(0);
    }).observe(canvas);
  } else {
    window.addEventListener('resize', () => {
      sincronizarCanvas();
      if (!rafId) dibujar(0);
    });
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
      if (visible) iniciar();
      else detener();
    }, { threshold: 0.05 }).observe(bloque);
  } else {
    visible = true;
    iniciar();
  }

  reduceMotion.addEventListener('change', () => {
    if (reduceMotion.matches) {
      detener();
      marcarPaso(0);
      dibujar(0);
    } else if (visible) {
      iniciar();
    }
  });
}
