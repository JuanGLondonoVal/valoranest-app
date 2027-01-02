// Utilidades y modelo de flujo
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const fmt = (n, d = 0) => n.toLocaleString('es-CO', { maximumFractionDigits: d, minimumFractionDigits: d });

// Caída de presión = a·mu·Q (fricción laminar, Poiseuille) + b·Q² (energía cinética y turbulencia).
// "a" sale de la geometría; "b" se ajusta para que el modelo reproduzca el flujo publicado.
const PA = 98.07, M3 = 6e7; // cmH2O→Pa, m³/s→ml/min
function coef(l) {
  const q = l.Q / M3, p = l.cm * PA;
  const geo = 128e-3 * (l.L / 1000) / (Math.PI * (l.d / 1000) ** 4);
  const a = Math.min(geo * l.mu * q, .9 * p) / (l.mu * q);
  return { a, b: (p - a * l.mu * q) / q ** 2 };
}
// Equipo estándar: por sí solo deja pasar 150 ml/min a 100 cm (ajustado a tiempos medidos para 1 litro)
const EQ = (() => { const q = 150 / M3, p = 100 * PA; return { a: p / 2 / q, b: p / 2 / q ** 2 }; })();
function flujo(l, cm, mu, equipo) {
  const c = coef(l), a = (c.a + (equipo ? EQ.a : 0)) * mu, b = c.b + (equipo ? EQ.b : 0);
  return (-a + Math.sqrt(a * a + 4 * b * cm * PA)) / (2 * b) * M3;
}

// Escenas de canvas: solo se dibujan si están a la vista
const escenas = [];
let quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
function escena(id, alto, draw) {
  const c = $(id), s = { c, g: c.getContext('2d'), w: 0, h: 0, t: 0, draw, ver: true, sucio: true };
  s.fit = () => {
    const w = c.parentElement.clientWidth; if (!w) return;
    const h = Math.round(alto(w)), r = Math.min(devicePixelRatio || 1, 2);
    if (w !== s.w || h !== s.h) { s.w = w; s.h = h; c.width = w * r; c.height = h * r; c.style.height = h + 'px'; s.g.setTransform(r, 0, 0, r, 0, 0); }
    s.sucio = true;
  };
  const roFit = new ResizeObserver(s.fit); roFit.observe(c.parentElement);
  const ioVer = new IntersectionObserver(e => { s.ver = e[0].isIntersecting; }); ioVer.observe(c);
  escenas.push(s); return s;
}
const tics = [];
let ultimo = 0;
function bucle(t) {
  const dt = Math.min(.05, (t - ultimo) / 1000); ultimo = t;
  for (const f of tics) f(dt);
  for (const s of escenas) if (s.w && s.ver && s.c.offsetParent && (!quieto || s.sucio)) {
    const d = quieto ? 0 : dt; s.t += d; s.sucio = false; s.draw(s.g, s.w, s.h, s.t, d);
  }
  requestAnimationFrame(bucle);
}
const repintar = () => escenas.forEach(s => s.sucio = true);

function etiqueta(g, txt, x, y, color = '#fff', al = 'left', tam = 14) {
  g.font = `600 ${tam}px Barlow, system-ui, sans-serif`; g.textAlign = al; g.fillStyle = color; g.fillText(txt, x, y);
}
const azar = s => { const x = Math.sin(s * 127.1) * 43758.5453; return x - Math.floor(x); };
function trazo(g, pts, ancho, color) {
  g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]));
  g.lineWidth = ancho; g.strokeStyle = color; g.lineCap = 'butt'; g.lineJoin = 'round'; g.stroke();
}
function celula(g, x, y, r, a) {
  const im = IMG['r' + (Math.floor(Math.abs(a) * 1.6) % 8)], R = r * 1.25; if (lista(im)) g.drawImage(im, x - R, y - R, R * 2, R * 2);
}
// ---------- Texturas renderizadas ----------
const IMG = {}; for (const n of ['tejido', 'vena', ...Array.from({ length: 8 }, (_, i) => 'r' + i)]) { IMG[n] = new Image(); IMG[n].onload = () => repintar(); IMG[n].src = `img/${n}.webp`; }
const lista = im => im.complete && im.naturalWidth > 0;
// tejido con la piel en y = Y
function tejido(g, w, h, Y) {
  g.fillStyle = '#e9b36b'; g.fillRect(0, Y, w, h - Y); const im = IMG.tejido; if (!lista(im)) return;
  const k = Math.max((h - Y) / (im.naturalHeight * .956), w / im.naturalWidth); g.drawImage(im, 0, Y - im.naturalHeight * .044 * k, im.naturalWidth * k, im.naturalHeight * k);
}
// vena abierta a lo largo: luz centrada en y con diametro d
function venaAbierta(g, w, y, d) {
  const im = IMG.vena, H = d / .85, W = lista(im) ? im.naturalWidth / im.naturalHeight * H : 0; g.fillStyle = '#7a1228'; g.fillRect(0, y - d / 2, w, d);
  if (W) for (let i = 0, x = 0; x < w; i++, x += W) { g.save(); if (i % 2) { g.translate(x + W, 0); g.scale(-1, 1); } else g.translate(x, 0); g.drawImage(im, 0, y - H / 2, W + .5, H); g.restore(); }
}
// cilindro con volumen: borde oscuro, cuerpo y brillo
const tono = (c, f) => { const n = parseInt(c.slice(1), 16), v = [n >> 16, n >> 8 & 255, n & 255].map(x => Math.round(f < 1 ? x * f : mix(x, 255, f - 1))); return `rgb(${v})`; };
function cilindro(g, pts, an, c, sombra = true, mate = false) {
  const des = (k) => pts.map(p => [p[0], p[1] + an * k]);
  if (sombra) { g.globalAlpha = .28; trazo(g, pts.map(p => [p[0] + 2, p[1] + an * .35 + 4]), an, '#200008'); g.globalAlpha = 1; }
  trazo(g, pts, an, tono(c, mate ? .74 : .5)); trazo(g, des(-.05), an * .82, tono(c, mate ? .9 : .8)); trazo(g, des(-.1), an * .6, c); trazo(g, des(-.17), an * .32, tono(c, 1.35)); trazo(g, des(-.24), Math.max(1, an * .1), tono(c, 1.85));
}
function pieza(g, x, y, w, h, c, r = 4, a = 1) {
  const l = g.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, tono(c, 1.15)); l.addColorStop(.25, tono(c, 1.6)); l.addColorStop(.5, c); l.addColorStop(1, tono(c, .5)); g.globalAlpha = a; g.fillStyle = l; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); g.globalAlpha = 1;
}
function conector(g, c) { // conector del yelco, punta hacia +x
  pieza(g, -30, -9, 22, 18, c, 3); const l = g.createLinearGradient(0, -9, 0, 9); l.addColorStop(0, tono(c, 1.2)); l.addColorStop(.3, tono(c, 1.6)); l.addColorStop(.55, c); l.addColorStop(1, tono(c, .5)); g.fillStyle = l; g.beginPath(); g.moveTo(-9, -8); g.lineTo(12, -4); g.lineTo(12, 4); g.lineTo(-9, 8); g.fill(); pieza(g, -24, -15, 15, 7, c, 2); pieza(g, -33, -11, 4, 22, c, 2);
}
const gotaImg = (() => { const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d'), l = g.createRadialGradient(18, 16, 2, 24, 24, 23); l.addColorStop(0, '#fff'); l.addColorStop(.25, '#bff3ff'); l.addColorStop(.7, '#35c6e8'); l.addColorStop(1, '#0c86ad'); g.fillStyle = l; g.beginPath(); g.arc(24, 24, 22, 0, 7); g.fill(); return c; })();
// Capas de fotos: muestra solo las nombradas
function capas(id, vis) { for (const e of $(id).querySelectorAll('[data-c]')) e.style.opacity = vis.includes(e.dataset.c) ? 1 : 0; }

function ponHub(id, G) {
  for (const e of $(id).querySelectorAll('.hub')) { const n = e.dataset.h, u = `img/hub_${n}_${G}.webp`, [x, y, w, h] = HUB[n]; if (e.getAttribute('src') !== u) e.src = u; Object.assign(e.style, { left: x + '%', top: y + '%', width: w + '%', height: h + '%' }); }
}
