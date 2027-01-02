// Escena del catéter dentro de la vena: cada gota equivale a 0.5 ml, en tiempo real
function crearVena(id, alto, get) {
  let gotas = [], deuda = [], total = 0, clave = '';
  const s = escena(id, alto, (g, w, h, t, dt) => {
    const { dev, qs, cm, presion, bolsa } = get();
    const k = dev.id + qs.map(q => q > 0).join();
    if (k !== clave) { clave = k; gotas = []; deuda = qs.map(() => .9); total = 0; }
    const piel = h * .4, vh = h * .36, vy = h * .76, esc = vh / dev.vena;
    // tejido
    const cielo = g.createLinearGradient(0, 0, 0, piel); cielo.addColorStop(0, '#123c49'); cielo.addColorStop(1, '#2f7c8c'); g.fillStyle = cielo; g.fillRect(0, 0, w, piel);
    tejido(g, w, h, piel); venaAbierta(g, w, vy, vh);
    for (let i = 0; i < 46; i++) {
      const fy = azar(i + 3) * 1.7 - .85, x = ((azar(i) * w + t * 46 * (1.15 - fy * fy)) % (w + 30)) - 15;
      celula(g, x, vy + fy * vh / 2, 7 + azar(i + 60) * 4, i + t * .9);
    }
    // trayecto del catéter
    const od = Math.max(4, dev.od * esc), hx = w * .15, hy = piel - 46;
    const tip = w * mix(.52, .74, clamp((dev.L - 19) / 180, 0, 1));
    const camino = [];
    const P = [[hx, hy], [hx + w * .13, vy - 4], [hx + w * .16, vy], [tip, vy]];
    for (let i = 0; i <= 40; i++) { const u = i / 40, v = 1 - u; camino.push([0, 1].map(j => v ** 3 * P[0][j] + 3 * v * v * u * P[1][j] + 3 * v * u * u * P[2][j] + u ** 3 * P[3][j])); }
    cilindro(g, camino, od, dev.fam === 'yelco' ? '#eef3f5' : dev.fam === 'cvc' ? '#eef2f5' : dev.color, true, true);
    const n = dev.luces.length, aw = od * .8 / n;
    const desv = i => (i - (n - 1) / 2) * od * .8 / n;
    const fin = i => dev.fam === 'cvc' ? [1, .9, .8][i] : dev.fam === 'hd' ? [1, .86][i] : 1;
    const punto = (u, i) => {
      const f = clamp(u, 0, 1) * 40, a = Math.min(39, Math.floor(f)), p = camino[a], q = camino[a + 1], r = f - a;
      const dx = q[0] - p[0], dy = q[1] - p[1], m = Math.hypot(dx, dy) || 1;
      return [mix(p[0], q[0], r) - dy / m * desv(i), mix(p[1], q[1], r) + dx / m * desv(i)];
    };
    dev.luces.forEach((l, i) => {
      const pts = []; for (let u = 0; u <= fin(i) + .001; u += .025) pts.push(punto(u, i));
      trazo(g, pts, Math.max(2, aw * .8), qs[i] > 0 ? 'rgba(120,214,238,.78)' : 'rgba(150,160,168,.6)');
      if (fin(i) < 1 || i) { const e = punto(fin(i), i); g.fillStyle = '#06222a'; g.beginPath(); g.ellipse(e[0], e[1], 5, Math.max(1.5, aw * .35), 0, 0, 7); g.fill(); }
    });
    // conector y bolsa
    if (bolsa) {
      const bw = Math.min(78, w * .17), bh = piel * .52, bx = w * .78, by = mix(piel * .36, 6, clamp((cm - 30) / 120, 0, 1));
      g.strokeStyle = '#cfeaf2'; g.lineWidth = 5; g.beginPath(); g.moveTo(bx + bw / 2, by + bh);
      g.bezierCurveTo(bx + bw / 2, piel - 2, w * .4, piel - 10, hx + 4, hy - 22); g.stroke();
      g.fillStyle = '#9fb3ba'; g.fillRect(bx + bw / 2 - 2, 0, 4, by + 4);
      const niv = 1 - (total % 1000) / 1000, lb = g.createLinearGradient(bx, 0, bx + bw, 0); lb.addColorStop(0, 'rgba(190,225,235,.95)'); lb.addColorStop(.3, 'rgba(250,255,255,.95)'); lb.addColorStop(1, 'rgba(150,195,210,.95)');
      g.fillStyle = lb; g.beginPath(); g.roundRect(bx, by, bw, bh, 10); g.fill();
      const ll = g.createLinearGradient(bx, 0, bx + bw, 0); ll.addColorStop(0, 'rgba(70,175,205,.85)'); ll.addColorStop(.3, 'rgba(170,230,245,.85)'); ll.addColorStop(1, 'rgba(50,150,185,.9)'); g.fillStyle = ll; g.beginPath(); g.roundRect(bx + 4, by + 4 + (bh - 8) * (1 - niv), bw - 8, (bh - 8) * niv, 7); g.fill();
      g.strokeStyle = 'rgba(20,70,90,.55)'; g.lineWidth = 1.5; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(bx + bw * .62, by + bh * i / 6); g.lineTo(bx + bw * .86, by + bh * i / 6); g.stroke(); }
      pieza(g, bx + bw / 2 - 5, by + bh - 2, 10, 12, '#c9dde4', 3);
      if (presion > 0) { g.strokeStyle = '#1e2b5c'; g.lineWidth = 4 + presion / 50; g.strokeRect(bx - 3, by + bh * .3, bw + 6, bh * .42); etiqueta(g, presion + ' mmHg', bx - 10, by + bh * .58, '#fff', 'right'); }
      else etiqueta(g, cm + ' cm', bx - 8, by + bh * .58, '#fff', 'right');
    }
    g.save(); g.translate(hx, hy); g.rotate(1.08);
    conector(g, dev.color); g.restore();
    // gotas
    qs.forEach((q, i) => {
      total += q / 60 * dt; deuda[i] += q / 30 * dt;
      while (deuda[i] >= 1) { deuda[i]--; gotas.push({ i, u: -Math.random() * .03, y: (Math.random() - .5) * .7, x: 0 }); }
    });
    if (quieto && !gotas.length) qs.forEach((q, i) => { const m = Math.round(q / 30 * 1.6); for (let j = 0; j < m; j++) gotas.push({ i, u: j / m, y: (azar(j) - .5) * .7, x: 0 }); });
    const rg = clamp(aw * .46, 3.6, 7.5);
    gotas = gotas.filter(p => {
      const q = qs[p.i], f = fin(p.i);
      if (p.u < f) { p.u += dt * (.35 + Math.sqrt(q) * .045); const e = punto(Math.min(p.u, f), p.i); p.px = e[0]; p.py = e[1]; }
      else { p.x += dt; p.px += dt * (50 + Math.sqrt(q) * 12 * Math.exp(-p.x * 1.5)); p.py += p.y * dt * vh * .8 * Math.exp(-p.x * .8); p.py = clamp(p.py, vy - vh * .46, vy + vh * .46); }
      g.globalAlpha = clamp(1 - p.x * .28, 0, 1); g.drawImage(gotaImg, p.px - rg, p.py - rg, rg * 2, rg * 2); g.globalAlpha = 1;
      return p.px < w + 10 && p.x < 3.6;
    });
    if (gotas.length > 400) gotas.splice(0, gotas.length - 400);
    etiqueta(g, 'Piel', w - 10, piel - 7, '#fff', 'right', 13);
    etiqueta(g, dev.vena > 10 ? 'Vena central' : 'Vena periférica', w - 10, vy + vh / 2 - 10, '#ffd9e1', 'right');
  });
  s.total = () => total;
  return s;
}

const F = { dev: 'g14', abiertas: [true], inicio: 'g18', linea: 'intro', largo: {} };
ponLinea(F.linea, F.largo);
const byId = id => DEV.find(d => d.id === id) || DEV.find(d => d.id === 'g18');
function condiciones() {
  const mm = +$('fPres').value, cm = +$('fAlt').value;
  return { mm, alt: cm, cm: mm > 0 ? mm * 1.36 : cm, mu: +$('fVis').value, eq: $('fEq').checked };
}
const ref = c => c.mm === 0 && c.alt === 100 && c.mu === 1 && !c.eq;
function caudales(dev, c, abiertas) { return dev.luces.map((l, i) => !abiertas || abiertas[i] ? flujo(l, c.cm, c.mu, c.eq) : 0); }
const abre = d => d.fam === 'hd' ? [true, false] : d.luces.map(() => true);
const redon = (d, q) => fmt(d.est ? Math.round(q / 10) * 10 : q);
const suma = a => a.reduce((x, y) => x + y, 0);
const tiempo = q => { const m = 1000 / q; return m < 10 ? fmt(m, 1) + ' min' : m < 90 ? fmt(m) + ' min' : fmt(m / 60, 1) + ' h'; };
const chip = (d, on) => `<button class="chip" data-d="${d.id}" aria-pressed="${on}" style="--c:${d.color}"><i></i>${d.corto}</button>`;

let carrera = null;
function filasFlujo() {
  return DEV.flatMap(d => d.fam === 'cvc' ? d.luces.map(l => ({ d, l, n: 'CVC ' + l.n })) : [{ d, l: d.luces[0], n: d.corto + (d.fam === 'hd' ? ', una luz' : '') }]);
}
function pintarCarrera() {
  const c = condiciones(), fs = filasFlujo().map(f => ({ ...f, q: flujo(f.l, c.cm, c.mu, c.eq) })), mx = Math.max(...fs.map(f => f.q));
  $('carrera').innerHTML = fs.map(f => `<li style="--c:${f.d.color}"><span class="nom">${f.n}</span><span class="sil" title="${f.d.L} mm de largo"><i style="width:${f.d.L / 2}%;height:${f.d.od * 4}px"></i></span><span class="pista"><i style="width:${f.q / mx * 100}%"></i></span><b>${f.d.est && ref(c) ? '≈ ' : ''}${redon(f.d, f.q)} ml/min</b></li>`).join('');
  $('cNota').textContent = ref(c) ? 'Bolsa a 100 cm, cristaloide y sin equipo que limite. ≈ indica un valor estimado.' : 'Estimado con las condiciones que elegiste arriba.';
  return fs;
}
function iniciarCarrera() {
  const fs = pintarCarrera(), li = [...$('carrera').children]; carrera = { t: 0, fs, li };
  $('cIni').textContent = 'Reiniciar carrera';
}
tics.push(dt => {
  if (!carrera) return; const k = carrera; k.t += dt; let fin = true;
  k.fs.forEach((f, i) => {
    const min = k.t, ml = Math.min(1000, f.q * min), b = k.li[i];
    b.children[2].firstChild.style.width = ml / 10 + '%';
    b.children[3].textContent = ml >= 1000 ? tiempo(f.q) : fmt(ml) + ' ml'; b.classList.toggle('lleg', ml >= 1000);
    if (ml < 1000) fin = false;
  });
  $('cNota').textContent = fin ? 'Terminó la carrera: este es el tiempo que tarda cada uno en pasar 1 litro.' : `Minuto ${fmt(k.t, 1)}. Cada segundo de animación equivale a un minuto real.`;
  if (fin) carrera = null;
});

function pintarFlujo() {
  const d = byId(F.dev), c = condiciones(), q = caudales(d, c, F.abiertas), Q = suma(q); foto('fFoto', d);
  $('fVal').textContent = (d.est || !ref(c) ? '≈ ' : '') + redon(d, Q);
  $('fTiempo').textContent = Q > 0 ? tiempo(Q) : 'Sin flujo';
  $('fTipo').textContent = !ref(c) ? 'Estimado por el modelo con tus condiciones' : d.est ? 'Estimado a 100 cm de altura' : d.fam === 'intro' ? 'Dato del fabricante' : d.G ? 'Dato de B. Braun, ' + LINEAS[F.linea].n : 'Dato de B. Braun, Certofix Trio';
  $('fNom').textContent = d.n;
  $('fFicha').innerHTML = [['Flujo de referencia', d.dato], ['Detalle', d.rango], ['Medición', d.cond], ['Largo y grosor', `${d.L} mm × ${fmt(d.od, 1)} mm`], ['Úsalo para', d.uso], ['Fuente', d.src]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  $('fLuces').innerHTML = d.luces.length < 2 ? '' : d.luces.map((l, i) => `<button class="chip" data-l="${i}" aria-pressed="${F.abiertas[i]}" style="--c:${d.color}"><i></i>${l.n}: ${fmt(flujo(l, c.cm, c.mu, c.eq))}</button>`).join('');
  $('fLinea').innerHTML = Object.entries(LINEAS).map(([k, x]) => `<button class="chip" data-k="${k}" aria-pressed="${k === F.linea}">${x.n}</button>`).join('');
  const op = d.G ? largos(F.linea, d.G) : [];
  $('fLargo').innerHTML = op.length < 2 ? '' : op.map(f => `<button class="chip" data-m="${f[1]}" aria-pressed="${f[1] === d.L}">${f[1]} mm</button>`).join('');
  $('fDev').innerHTML = DEV.map(x => chip(x, x.id === F.dev)).join('');
  $('fAltO').textContent = c.mm ? 'Sin efecto con presurizador' : c.alt + ' cm'; $('fAlt').disabled = c.mm > 0;
  $('fPresO').textContent = c.mm ? c.mm + ' mmHg' : 'Apagado'; $('fVisO').textContent = fmt(c.mu, 1) + ' veces el agua';
  document.querySelectorAll('#fLiq button').forEach((b, i) => b.setAttribute('aria-pressed', LIQ[i][1] === c.mu));
  carrera = null; $('cIni').textContent = 'Iniciar carrera'; pintarCarrera(); repintar();
}
// La foto cambia de brazo a cuello según el catéter
function foto(id, d) { const br = d.vena < 10; capas(id, br ? ['brazo', 'fijado', 'hub'] : ['cuello']); $(id).setAttribute('aria-label', br ? 'Antebrazo con el catéter fijado' : 'Cuello con campo quirúrgico y catéter central'); ponHub(id, d.G ? d.G : 20); }
function pintarInicio() {
  const d = byId(F.inicio); foto('iFoto', d); $('iDev').innerHTML = DEV.map(x => chip(x, x.id === F.inicio)).join('');
  const Q = suma(caudales(d, { cm: 100, mu: 1 }, abre(d)));
  $('iVal').textContent = (d.est ? '≈ ' : '') + redon(d, Q); $('iTxt').textContent = `${d.n}. Un litro en ${tiempo(Q)} por gravedad${d.fam === 'cvc' ? ', con las tres luces abiertas' : d.fam === 'hd' ? ', por una sola luz' : ''}.`;
  repintar();
}
function montarFlujo() {
  crearVena('iCv', w => clamp(w * .46, 270, 420), () => { const d = byId(F.inicio); return { dev: d, qs: caudales(d, { cm: 100, mu: 1 }, abre(d)), cm: 100, presion: 0, bolsa: true }; });
  const s = crearVena('fCv', w => clamp(w * .52, 280, 430), () => { const d = byId(F.dev), c = condiciones(); return { dev: d, qs: caudales(d, c, F.abiertas), cm: c.alt, presion: c.mm, bolsa: true }; });
  tics.push(() => { const v = fmt(s.total()) + ' ml'; if ($('fTot').textContent !== v) $('fTot').textContent = v; });
  $('iDev').onclick = e => { const b = e.target.closest('button'); if (b) { F.inicio = b.dataset.d; pintarInicio(); enfocar('iDev', b.dataset.d); } };
  $('fDev').onclick = e => { const b = e.target.closest('button'); if (b) { F.dev = b.dataset.d; F.abiertas = abre(byId(F.dev)); pintarFlujo(); enfocar('fDev', b.dataset.d); } };
  $('fLuces').onclick = e => { const b = e.target.closest('button'); if (b) { const i = b.dataset.l; F.abiertas[i] = !F.abiertas[i]; pintarFlujo(); $('fLuces').children[i].focus(); } };
  const relinea = () => { ponLinea(F.linea, F.largo); F.dev = byId(F.dev).id; F.inicio = byId(F.inicio).id; pintarInicio(); pintarFlujo(); pintarP(); };
  $('fLinea').onclick = e => { const k = e.target.dataset.k; if (k) { F.linea = k; P = nuevoP(P.v); relinea(); $('fLinea').querySelector(`[data-k=${k}]`).focus(); } };
  $('fLargo').onclick = e => { const m = +e.target.dataset.m; if (m) { F.largo[byId(F.dev).G] = m; relinea(); $('fLargo').querySelector(`[data-m="${m}"]`).focus(); } };
  const filas = [...new Set(Object.values(LINEAS).flatMap(l => l.t.map(f => f[0] * 100 + (f[1] === 33 ? 32 : f[1]))))].sort((a, b) => b - a);
  $('bTab').innerHTML = filas.map(k => { const G = Math.floor(k / 100), L = k % 100; return `<tr><th scope="row">${G}G, ${L === 32 && G > 17 ? '32 o 33' : L} mm</th>${Object.values(LINEAS).map(l => { const f = l.t.find(f => f[0] === G && (f[1] === L || (L === 32 && f[1] === 33))); return `<td>${f ? f[2] : 'Sin dato'}</td>`; }).join('')}</tr>`; }).join('');
  $('fLiq').innerHTML = LIQ.map(l => `<button class="chip">${l[0]}</button>`).join('');
  $('fLiq').onclick = e => { const i = [...$('fLiq').children].indexOf(e.target); if (i >= 0) { $('fVis').value = LIQ[i][1]; pintarFlujo(); } };
  for (const i of ['fAlt', 'fPres', 'fVis', 'fEq']) $(i).oninput = pintarFlujo;
  $('fRef').onclick = () => { $('fAlt').value = 100; $('fPres').value = 0; $('fVis').value = 1; $('fEq').checked = false; pintarFlujo(); };
  $('cIni').onclick = iniciarCarrera;
  pintarInicio(); pintarFlujo();
}
const enfocar = (c, d) => $(c).querySelector(`[data-d="${d}"]`)?.focus();
