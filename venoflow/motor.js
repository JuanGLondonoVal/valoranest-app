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
  g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#e0425f'; g.beginPath(); g.ellipse(0, 0, r, r * .62, 0, 0, 7); g.fill();
  g.fillStyle = '#b3203f'; g.beginPath(); g.ellipse(0, 0, r * .45, r * .25, 0, 0, 7); g.fill(); g.restore();
}
