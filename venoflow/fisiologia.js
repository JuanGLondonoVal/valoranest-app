// ---------- Poiseuille ----------
const BASE = { r: .3, l: 50, mu: 1, p: 100 };
const poi = o => Math.PI * (o.p * PA) * (o.r / 1000) ** 4 / (8 * o.mu * 1e-3 * o.l / 1000) * M3;
const leeQ = () => ({ r: +$('qR').value, l: +$('qL').value, mu: +$('qM').value, p: +$('qP').value });
function pintarQ() {
  const o = leeQ(), k = poi(o) / poi(BASE), Q = poi(o), re = 4 * (Q / M3) * 1000 / (Math.PI * 2 * o.r / 1000 * o.mu * 1e-3);
  $('qRO').textContent = fmt(o.r, 2) + ' mm'; $('qLO').textContent = o.l + ' mm'; $('qMO').textContent = fmt(o.mu, 1) + ' veces el agua'; $('qPO').textContent = o.p + ' cmH₂O';
  $('qK').textContent = '× ' + (k < 10 ? fmt(k, 2) : fmt(k));
  const f = [['el radio', (o.r / BASE.r) ** 4], ['la longitud', BASE.l / o.l], ['la viscosidad', BASE.mu / o.mu], ['la presión', o.p / BASE.p]].sort((a, b) => Math.abs(Math.log(b[1])) - Math.abs(Math.log(a[1])))[0];
  $('qTxt').textContent = Math.abs(Math.log(f[1])) < .02 ? 'Este es el tubo de partida: 0,3 mm de radio y 50 mm de largo. Mueve un control a la vez.' : `Lo que más pesa ahora es ${f[0]}: por sí solo multiplica el flujo por ${fmt(f[1], 2)}.`;
  $('qRe').textContent = re > 2300 ? 'Flujo turbulento: la ley deja de cumplirse y el flujo real es menor que el calculado.' : 'Flujo laminar: las capas del centro van más rápido que las de la pared.'; repintar();
}
let qx = 0;
function dibujarQ(g, w, h, t, dt) {
  const o = leeQ(), k = poi(o) / poi(BASE), re = 4 * (poi(o) / M3) * 1000 / (Math.PI * 2 * o.r / 1000 * o.mu * 1e-3), L = mix(w * .3, w * .86, (o.l - 20) / 180), r = mix(12, h * .4, (o.r - .2) / .6), x0 = (w - L) / 2, cy = h / 2;
  const v = clamp(Math.sqrt(k / (o.r / BASE.r) ** 2) * 70, 6, 300); qx += v * dt;
  g.fillStyle = '#56101f'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8f7fb'; g.fillRect(x0, cy - r - 6, L, r * 2 + 12);
  g.fillStyle = mixCol(o.mu); g.fillRect(0, cy - r, w, r * 2);
  const turb = re > 2300; g.save(); g.beginPath(); g.rect(0, cy - r, w, r * 2); g.clip(); g.fillStyle = '#fff';
  for (let i = 0; i < 90; i++) { const y = azar(i) * 2 - 1, f = 1 - y * y, x = (azar(i + 31) * w + qx * 1.6 * (turb ? .7 : f)) % w; g.globalAlpha = .75; g.beginPath(); g.arc(x, cy + y * r + (turb ? Math.sin(t * 14 + i * 3) * r * .16 : 0), 2.8, 0, 7); g.fill(); }
  g.globalAlpha = 1; g.strokeStyle = '#06222a'; g.lineWidth = 2.5; g.beginPath(); for (let y = -1; y <= 1.001; y += .1) { const x = x0 + L * .3 + (turb ? 1 - y ** 8 : 1 - y * y) * Math.min(70, L * .3); y === -1 ? g.moveTo(x, cy + y * r) : g.lineTo(x, cy + y * r); } g.stroke(); g.restore();
}
const mixCol = mu => { const t = clamp((mu - .7) / 6, 0, 1); return `rgb(${mix(53, 176, t)},${mix(190, 25, t)},${mix(220, 62, t)})`; };

// ---------- Compartimentos ----------
let sol = 0;
function pintarC() {
  const s = SOL[sol], base = [3000, 11000, 28000], nom = ['Plasma', 'Intersticio', 'Dentro de la célula'];
  $('kSol').innerHTML = SOL.map((x, i) => `<button class="chip" data-i="${i}" aria-pressed="${i === sol}">${x.n}</button>`).join('');
  $('kTan').innerHTML = s.v.map((v, i) => `<div class="tanque" style="flex-grow:${[1.3, 1.7, 2.3][i]}"><div class="agua t${i}"><span class="nuevo" style="height:${v / 1000 * 62}%"></span></div><b>+${fmt(v)} ml</b><span>${nom[i]}</span><small>Normal: ${fmt(base[i] / 1000)} l</small></div>`).join('');
  $('kTxt').innerHTML = `<p><b>${s.c}</b></p><p>${s.t}</p>`;
}
// ---------- Capilar ----------
function jv() { const pc = +$('sPc').value, on = +$('sOn').value, gl = +$('sGl').value / 100, sig = mix(.3, .95, gl); return { pc, on, gl, j: (pc + 2 - sig * (on - mix(on * .8, on * .3, gl))) * mix(2.2, 1, gl) }; }
function pintarJ() {
  const o = jv(); $('sPcO').textContent = o.pc + ' mmHg'; $('sOnO').textContent = o.on + ' mmHg'; $('sGlO').textContent = fmt(o.gl * 100) + '%';
  $('jVal').textContent = o.j < 1 ? 'Casi nula' : o.j < 9 ? 'Baja' : o.j < 22 ? 'Aumentada' : 'Muy alta';
  $('jTxt').textContent = o.gl < .5 ? 'Con el glicocálix dañado (sepsis, trauma, cirugía mayor) la barrera pierde selectividad. La albúmina escapa y subir la presión oncótica ayuda poco.' : o.pc > 28 ? 'La presión capilar manda: un bolo grande y rápido empuja líquido al intersticio aunque la barrera esté sana.' : 'Con la barrera sana, la filtración es pequeña y los linfáticos la devuelven a la circulación.'; repintar();
}
let fugas = [], jd = 0;
function dibujarJ(g, w, h, t, dt) {
  const o = jv(), cy = h * .34, r = h * .2; g.fillStyle = '#fbe0d3'; g.fillRect(0, 0, w, h); g.fillStyle = '#8a1a3c'; g.fillRect(0, cy - r, w, r * 2);
  for (let i = 0; i < 16; i++) celula(g, ((azar(i) * w + t * (20 + o.pc)) % (w + 20)) - 10, cy + (azar(i + 4) * 1.2 - .6) * r, 8, i);
  for (const s of [-1, 1]) { const y = cy + s * r; const n = Math.ceil(w / 62); for (let i = 0; i < n; i++) { g.fillStyle = '#e59a86'; g.beginPath(); g.roundRect(i * 62 + 3, y - (s < 0 ? 12 : 0), 56, 12, 6); g.fill(); }
    g.strokeStyle = '#ffd35c'; g.lineWidth = 2; for (let x = 4; x < w; x += 7) if (azar(x) < o.gl) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(t * 2 + x) * 2, y - s * 9); g.stroke(); } }
  jd += Math.max(0, o.j) * dt * .8; while (jd > 1) { jd--; fugas.push({ x: Math.round(Math.random() * w / 62) * 62, y: cy + r, v: 18 + Math.random() * 26, d: Math.random() - .5, alb: Math.random() > o.gl + .12 }); }
  fugas = fugas.filter(p => { p.y += p.v * dt; p.x += p.d * 14 * dt; g.fillStyle = p.alb ? '#c98500' : '#169fc0'; g.beginPath(); g.arc(p.x, p.y, p.alb ? 6 : 4, 0, 7); g.fill(); return p.y < h + 8; });
  etiqueta(g, 'Capilar', 10, cy + 5, '#fff'); etiqueta(g, 'Glicocálix', w - 10, cy + r - 16, '#ffe08a', 'right', 13); etiqueta(g, 'Intersticio', 10, h - 12, '#6d1030');
}
// ---------- Frank-Starling ----------
const volS = (x, c) => 100 * c * (1 - Math.exp(-x / 26));
function pintarV() {
  const x = +$('vPre').value, c = $('vFal').checked ? .55 : 1, a = volS(x, c), b = volS(x + 12, c), d = (b - a) / a * 100;
  $('vPreO').textContent = x < 30 ? 'Baja' : x < 60 ? 'Intermedia' : 'Alta'; $('vVal').textContent = '+' + fmt(d) + '%';
  $('vTxt').textContent = d >= 10 ? 'Responde a volumen: el bolo sube el volumen sistólico 10% o más.' : 'No responde a volumen: el bolo casi no aumenta el gasto y sí puede causar edema.';
  const w = Math.max(280, $('vSvg').clientWidth), h = 270, X = v => 44 + v / 110 * (w - 60), Y = v => h - 38 - v / 105 * (h - 60), cur = (k) => Array.from({ length: 56 }, (_, i) => `${i ? 'L' : 'M'}${X(i * 2)} ${Y(volS(i * 2, k))}`).join('');
  $('vSvg').innerHTML = `<svg viewBox="0 0 ${w} ${h}" height="${h}" width="100%" role="img" aria-label="Curva de Frank-Starling"><path d="M44 10V${h - 38}H${w - 10}" class="eje"/><path d="${cur(1)}" class="${c === 1 ? 'cur' : 'cur2'}"/><path d="${cur(.55)}" class="${c < 1 ? 'cur' : 'cur2'}"/><path d="M${X(x)} ${Y(a)}H${X(x + 12)}V${Y(b)}" class="sub"/><circle cx="${X(x)}" cy="${Y(a)}" r="7" class="pa"/><circle cx="${X(x + 12)}" cy="${Y(b)}" r="7" class="pb"/><text x="${w - 12}" y="${Y(99) - 8}" text-anchor="end">Corazón normal</text><text x="${w - 12}" y="${Y(55) + 22}" text-anchor="end">Falla cardíaca</text><text x="${w - 12}" y="${h - 14}" text-anchor="end">Precarga</text><text transform="translate(24 ${h / 2 + 30}) rotate(-90)">Volumen sistólico</text></svg>`;
}
function montarFisio() {
  escena('qCv', w => clamp(w * .42, 200, 300), dibujarQ); escena('jCv', w => clamp(w * .55, 240, 340), dibujarJ);
  for (const i of ['qR', 'qL', 'qM', 'qP']) $(i).oninput = pintarQ; $('qRei').onclick = () => { $('qR').value = .3; $('qL').value = 50; $('qM').value = 1; $('qP').value = 100; pintarQ(); };
  $('kSol').onclick = e => { const b = e.target.closest('button'); if (b) { sol = +b.dataset.i; pintarC(); $('kSol').children[sol].focus(); } };
  for (const i of ['sPc', 'sOn', 'sGl']) $(i).oninput = pintarJ; $('vPre').oninput = pintarV; $('vFal').onchange = pintarV;
  const roV = new ResizeObserver(() => $('vSvg').clientWidth && pintarV()); roV.observe($('vSvg').parentElement);
  pintarQ(); pintarC(); pintarJ(); pintarV();
}
