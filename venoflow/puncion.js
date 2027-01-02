// ---------- Punción periférica ----------
const nuevoP = (v = 'facil', y = 'g20', L = byId(y).L) => ({ v, y, L, torn: false, asep: false, trac: false, ang: 25, x: 14, z: 0, flash: false, trans: false, angIn: null, sucia: false, sinTorn: false, rodo: false, can: false, tornFuera: false, aguja: true, fin: false, bajo: false, msg: 'Coloca el torniquete y limpia la piel antes de puncionar.', mal: false });
let P = nuevoP();
const venaP = () => { const v = VENAS.find(x => x.id === P.v), r = v.r * (P.torn || P.tornFuera || P.can ? 1.3 : 1); return { ...v, r, c: v.c + (v.roll && !P.trac && P.z > v.c - v.r * 1.3 - .6 && !P.can ? 2.6 : 0) }; };
const enLuz = (z, v) => z > v.c - v.r && z < v.c + v.r;
const dirP = () => [Math.cos(P.ang * Math.PI / 180), Math.sin(P.ang * Math.PI / 180)];
function diceP(t, mal = false) { P.msg = t; P.mal = mal; }
function moverP(mm) {
  if (P.can) return diceP('La cánula ya está en la vena. Sigue con el torniquete y la aguja.');
  const d = dirP(), antes = P.z;
  if (mm > 0 && antes === 0) { P.sucia = !P.asep; P.sinTorn = !P.torn; }
  P.x += d[0] * mm; P.z += d[1] * mm;
  if (P.z <= 0.01) { P.z = 0; P.x = 14; P.trans = false; P.flash = false; P.rodo = false; return diceP('Aguja afuera. Revisa el ángulo y vuelve a intentar.'); }
  if (P.z > 18 || P.x > 52) { P.x -= d[0] * mm; P.z -= d[1] * mm; return diceP('Estás muy lejos del trayecto. Retira la aguja y replantea el ángulo.', true); }
  const v = venaP();
  if (v.roll && !P.trac && P.z > v.c - 2.6 - v.r - .6) { P.rodo = true; return diceP('La vena rodó bajo la aguja. Retira, tracciona la piel y repite.', true); }
  if (enLuz(P.z, v)) {
    if (!P.flash) P.angIn = P.ang; P.flash = true;
    const cz = P.z - d[1] * 2;
    diceP(enLuz(cz, v) ? 'La punta de la cánula también está en la luz. Baja el ángulo si aún no lo has hecho y deslízala.' : '¡Hay retorno de sangre! Solo la aguja está adentro: baja el ángulo y avanza 1 o 2 mm más.');
  } else if (P.z >= v.c + v.r) { P.trans = true; diceP('Atravesaste la pared posterior. Retira despacio hasta ver retorno otra vez.', true); }
  else diceP(v.c - v.r - P.z < 1 ? 'Estás sobre la pared de la vena. Avanza despacio.' : 'Avanzas por el tejido subcutáneo. Aún no hay retorno.');
}
function canularP() {
  const v = venaP(), d = dirP();
  if (P.can) return diceP('La cánula ya está deslizada.');
  if (!enLuz(P.z, v)) return diceP(P.z === 0 ? 'Primero punciona la vena.' : 'La aguja no está en la luz. Si deslizas ahora, la cánula queda en el tejido.', true);
  if (!enLuz(P.z - d[1] * 2, v)) return diceP('La cánula termina 2 mm detrás de la aguja y aún está fuera de la vena. Avanza un poco más.', true);
  P.bajo = P.ang < P.angIn; P.can = true; P.cDir = P.ang; diceP('Cánula dentro de la vena. Suelta el torniquete, comprime por encima de la punta y retira la aguja.');
}
function dentroP() { // porcentaje de la cánula dentro de la vena
  const v = venaP(), L = P.L; return clamp(1 - (v.c - v.r) / Math.sin((P.cDir ?? P.ang) * Math.PI / 180) / L, 0, 1);
}
function agujaP() {
  if (!P.can) return diceP('Todavía no has deslizado la cánula. Si retiras la aguja, pierdes el acceso.', true);
  if (!P.aguja) return;
  P.aguja = false; P.fin = true; P.conTorn = P.torn; P.torn = false;
  diceP(P.conTorn ? 'Sacaste la aguja con el torniquete puesto: la vena sangra por la cánula.' : 'Acceso listo. Conecta, lava con solución salina, fija y vigila que no haya edema.', P.conTorn);
}
function revisionP() {
  const v = venaP(), base = VENAS.find(x => x.id === P.v), rel = byId(P.y).od / (base.r * 2.6), den = dentroP();
  return [[!P.sucia, 'Antisepsia antes de puncionar'], [!P.sinTorn, 'Torniquete para llenar la vena'], [P.trac, 'Piel traccionada para fijar la vena'],
    [P.angIn >= v.min && P.angIn <= v.max, `Ángulo de entrada de ${v.min} a ${v.max}° (usaste ${P.angIn}°)`], [!P.trans, 'Pared posterior intacta'], [P.bajo, 'Ángulo bajado antes de deslizar la cánula'],
    [!P.conTorn, 'Torniquete suelto antes de retirar la aguja'], [rel <= .45, `Catéter de hasta 45% del diámetro de la vena (el tuyo ocupa ${fmt(rel * 100)}%)`], [den >= .5, `Al menos la mitad del catéter dentro de la vena (quedó ${fmt(den * 100)}%)`]];
}
function pintarP() {
  const v = VENAS.find(x => x.id === P.v);
  $('pVena').innerHTML = VENAS.map(x => `<button class="chip" data-v="${x.id}" aria-pressed="${x.id === P.v}">${x.n}</button>`).join('');
  $('pYel').innerHTML = LINEAS[F.linea].t.map(([G, L]) => `<button class="chip" data-d="g${G}" data-m="${L}" aria-pressed="${'g' + G === P.y && L === P.L}" style="--c:${byId('g' + G).color}"><i></i>${G}G, ${L} mm</button>`).join('');
  $('pTxt').textContent = v.txt; $('pAng').value = P.ang; $('pAngO').textContent = P.ang + '°'; $('pAng').disabled = P.can;
  for (const [id, on] of [['pTorn', P.torn], ['pAsep', P.asep], ['pTrac', P.trac]]) $(id).setAttribute('aria-pressed', on);
  $('pTorn').textContent = P.torn ? 'Soltar torniquete' : 'Poner torniquete';
  $('pMsg').textContent = P.msg; $('pMsg').className = 'aviso' + (P.mal ? ' mal' : '');
  fotoP(); const r = P.fin ? revisionP() : null, ok = r?.filter(x => x[0]).length;
  $('pRev').innerHTML = r ? `<h3>Resultado: ${ok} de ${r.length}</h3><ul class="check">${r.map(([o, t]) => `<li class="${o ? 'si' : 'no'}">${t}</li>`).join('')}</ul>` : '';
  repintar();
}
// Foto del brazo: la mano avanza con la aguja. 10 mm equivalen a 3% del ancho de la imagen
function fotoP() {
  const d = P.z > 0 ? P.z / Math.sin(P.ang * Math.PI / 180) : -14, fuera = P.fin;
  capas('pFoto', ['brazo', ...(P.torn ? ['brazo2', 'torn'] : []), ...(P.asep && !fuera ? ['asep'] : []), ...(P.can ? ['canula'] : ['mano1']), ...(P.can ? ['mano2'] : []), ...(fuera && !P.conTorn ? ['fijado'] : [])]);
  $('pMano').style.transform = `translateX(${d * .3}%)`; $('pMano2').style.transform = `translateX(${P.aguja ? 1.5 : -45}%)`; $('pMano2').style.opacity = P.can ? 1 : 0;
  ponHub('pFoto', +P.y.slice(1)); for (const e of $('pFoto').querySelectorAll('.h-canula')) e.style.opacity = P.can && !(fuera && !P.conTorn) ? 1 : 0; for (const e of $('pFoto').querySelectorAll('.h-fijado')) e.style.opacity = fuera && !P.conTorn ? 1 : 0;
}
function dibujarP(g, w, h, t) {
  const esc = Math.min(w / 56, h * .64 / 19), Y = h * (P.v === 'honda' ? .32 : .44), v = venaP(), X = x => x * esc, Z = z => Y + z * esc, d = dirP();
  const ci = g.createLinearGradient(0, 0, 0, Y); ci.addColorStop(0, '#bfe0e6'); ci.addColorStop(1, '#e9f6f8'); g.fillStyle = ci; g.fillRect(0, 0, w, Y); tejido(g, w, h, Y);
  if (P.asep) { g.fillStyle = 'rgba(120,215,235,.75)'; g.fillRect(X(4), Y - 2, X(22), 4); }
  const r = v.r * esc, vy = Z(v.c);
  venaAbierta(g, w, vy, r * 2);
  const vel = P.torn ? 5 : 26; for (let i = 0; i < 26; i++) celula(g, ((azar(i) * w + t * vel) % (w + 20)) - 10, vy + (azar(i + 4) * 1.5 - .75) * r, clamp(r * .26, 3, 9), i + t * (P.torn ? .2 : .9));
  if (P.torn) { pieza(g, w - 46, Y - 12, 28, 20, '#1d49b8', 5); etiqueta(g, 'Torniquete', w - 12, Y - 24, '#1d2a5e', 'right', 13); }
  const dev = byId(P.y), tx = X(P.x), tz = Z(P.z), od = Math.max(4, dev.od * esc);
  const atras = m => [tx - d[0] * m * esc, tz - d[1] * m * esc];
  if (P.trac) { g.strokeStyle = '#a3412e'; g.lineWidth = 3; const a = X(6); g.beginPath(); g.moveTo(a, Y - 12); g.lineTo(a - X(4), Y - 12); g.lineTo(a - X(4) + 7, Y - 18); g.moveTo(a - X(4), Y - 12); g.lineTo(a - X(4) + 7, Y - 6); g.stroke(); }
  let eje, ang = Math.atan2(d[1], d[0]);
  if (P.can) {
    const back = (P.z - v.c + v.r * .2) / d[1], e = [P.x - d[0] * back, v.c - v.r * .2], sale = e[1] / d[1] + 3, L = Math.max(4, P.L - e[1] / d[1]);
    eje = [X(e[0] - d[0] * sale), Z(e[1] - d[1] * sale)];
    cilindro(g, [eje, [X(e[0]), Z(e[1])], [Math.min(w - 8, X(e[0] + L)), Z(e[1])]], od, '#eef3f5', true, true);
  } else {
    const sale = Math.min(P.z / d[1] + 12, 40); eje = atras(sale);
    cilindro(g, [eje, atras(.6)], od * .6, '#aab4ba'); cilindro(g, [eje, atras(2)], od, '#eef3f5', false, true);
    const n = [-d[1], d[0]], q = od * .3, a = atras(.6); g.fillStyle = '#6f7a81'; g.beginPath(); g.moveTo(tx + n[0] * q, tz + n[1] * q); g.lineTo(a[0] + n[0] * q, a[1] + n[1] * q); g.lineTo(a[0] - n[0] * q, a[1] - n[1] * q); g.fill();
  }
  g.save(); g.translate(eje[0], eje[1]); g.rotate(ang);
  if (P.aguja) { pieza(g, -78, -8, 46, 16, '#cfdde2', 4, .8); if (P.flash) pieza(g, -74, -5, 40, 10, '#9c1030', 3); }
  conector(g, dev.color); g.restore();
  if (P.trans && !P.can) { g.fillStyle = 'rgba(110,10,50,.45)'; g.beginPath(); g.ellipse(tx, vy + r + 6, 26, 9, 0, 0, 7); g.fill(); }
  etiqueta(g, 'Vena', w - 10, vy + 5, '#ffd9e1', 'right', 13);
  g.fillStyle = 'rgba(40,5,15,.62)'; g.fillRect(0, h - 30, w, 30);
  etiqueta(g, P.can ? 'Cánula en la vena' : `Ángulo ${P.ang}°. Profundidad ${fmt(P.z, 1)} mm${P.trac ? '. Piel tensa' : ''}`, 10, h - 10, '#fff', 'left', 14);
}

// ---------- Ecografía y punción central ----------
const nuevoE = () => ({ lado: Math.random() < .5 ? -1 : 1, id: false, nx: 0, nz: 0, asp: null, post: false, art: false, msg: 'Comprime con el transductor, observa cuál vaso se colapsa y toca la vena en la imagen.', mal: false });
let E = nuevoE(), ruido;
function vasosE(t) {
  const p = +$('ePres').value / 100, tr = $('eTren').checked ? 1.25 : 1, baja = 1 - p * .2, pul = 1 + .07 * Math.max(0, Math.sin(t * 7));
  return { v: { x: .75 * E.lado, z: 1.55 * baja, rx: .72 * tr * (1 + p * .25), ry: Math.max(.03, .5 * tr * (1 - p * 1.15)) }, a: { x: -.62 * E.lado, z: 2.15 * baja, rx: .36 * pul, ry: .36 * pul * (1 - p * .06) } };
}
const enE = (o, x, z) => ((x - o.x) / o.rx) ** 2 + ((z - o.z) / o.ry) ** 2 < 1;
function diceE(t, mal = false) { E.msg = t; E.mal = mal; pintarE(); }
function tejidoE() { const { v, a } = vasosE(0); return enE(a, E.nx, E.nz) ? 'art' : enE(v, E.nx, E.nz) ? 'vena' : Math.abs(E.nx - v.x) < v.rx * .9 && E.nz > v.z ? 'post' : 'tej'; }
function pintarE() {
  $('eMsg').textContent = E.msg; $('eMsg').className = 'aviso' + (E.mal ? ' mal' : '');
  $('ePresO').textContent = $('ePres').value < 10 ? 'Apoyo suave' : $('ePres').value + '%';
  for (const i of ['eX', 'eZ', 'eAsp']) $(i).disabled = !E.id; capas('eFoto', [E.nz > 0 ? 'c1' : 'c_eco', ...($('eVas').checked ? ['anat'] : [])]);
  $('eXO').textContent = fmt(Math.abs(E.nx), 1) + ' cm ' + (E.nx < 0 ? 'a la izquierda' : E.nx > 0 ? 'a la derecha' : ''); $('eZO').textContent = fmt(E.nz, 1) + ' cm'; repintar();
}
function agujaE() {
  E.nx = +$('eX').value / 10; E.nz = +$('eZ').value / 10; E.asp = null;
  const q = tejidoE(); if (q === 'art') E.art = true; if (q === 'post') E.post = true;
  diceE({ art: 'La punta está en la carótida. Retira la aguja y comprime.', vena: 'La punta se ve dentro de la vena. Aspira para comprobar.', post: 'Pasaste la pared posterior. Retira lentamente mirando la punta.', tej: +$('ePres').value > 40 ? 'La vena está colapsada por el transductor. Reduce la presión.' : 'La punta está en el tejido. Alinéala con la vena y avanza.' }[q], q === 'art' || q === 'post');
}
function dibujarE(g, w, h, t) {
  const esc = Math.min(w / 4.4, h / 3.7), X = x => w / 2 + x * esc, Z = z => 14 + z * esc;
  if (!ruido) { // moteado ecográfico: grano fino alargado sobre manchas grandes
    const capa = (nx, ny, f) => { const c = document.createElement('canvas'); c.width = nx; c.height = ny; const q = c.getContext('2d'), im = q.createImageData(nx, ny); for (let i = 0; i < nx * ny; i++) { const k = f(Math.random(), Math.floor(i / nx) / ny); im.data.set([k, k * 1.02, k * 1.05, 255], i * 4); } q.putImageData(im, 0, 0); return c; };
    ruido = document.createElement('canvas'); ruido.width = 900; ruido.height = 680; const q = ruido.getContext('2d'); q.imageSmoothingQuality = 'high';
    q.drawImage(capa(150, 210, (x, z) => 18 + 150 * x ** 2.2 * (1 - z * .45)), 0, 0, 900, 680); q.globalAlpha = .5; q.drawImage(capa(260, 300, (x, z) => 200 * x ** 3 * (1 - z * .4)), 0, 0, 900, 680);
    q.globalAlpha = .42; q.drawImage(capa(9, 26, (x, z) => 130 * x * (1 - z * .5)), 0, 0, 900, 680); q.globalAlpha = 1;
  }
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.drawImage(ruido, 0, 14, w, h); const b = 1 - $('ePres').value / 500;
  g.fillStyle = 'rgba(215,220,225,.55)'; g.fillRect(0, 14, w, 5); g.fillStyle = 'rgba(200,205,210,.35)'; g.fillRect(0, Z(.42 * b), w, 4); g.fillRect(0, Z(.95 * b), w, 3);
  g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(X(.25 * E.lado), Z(.7 * b), 1.7 * esc, .16 * esc, 0, 0, 7); g.fill();
  for (let i = 0; i < 16; i++) { const fz = (.18 + azar(i) * .75) * b; g.strokeStyle = `rgba(225,230,235,${.10 + azar(i + 5) * .22})`; g.lineWidth = 1 + azar(i + 9) * 2; g.beginPath(); g.moveTo(azar(i + 2) * w * .7, Z(fz)); g.quadraticCurveTo(w * (.3 + azar(i) * .4), Z(fz) + 7 * (azar(i + 3) - .5), w * (.5 + azar(i + 7) * .5), Z(fz) + 5 * (azar(i + 1) - .5)); g.stroke(); }
  const o = vasosE(t), dop = $('eDop').checked;
  for (const [k, e] of Object.entries(o)) {
    if (e.ry > .1) { const re = g.createLinearGradient(0, Z(e.z + e.ry), 0, Z(e.z + e.ry + 1)); re.addColorStop(0, 'rgba(235,240,245,.045)'); re.addColorStop(1, 'rgba(235,240,245,0)'); g.fillStyle = re; for (let m = .95; m > .3; m -= .09) g.fillRect(X(e.x - e.rx * m), Z(e.z + e.ry * .5), e.rx * 2 * m * esc, esc); }
    g.beginPath(); g.ellipse(X(e.x), Z(e.z), e.rx * esc, Math.max(1.5, e.ry * esc), 0, 0, 7); g.fillStyle = '#060608'; g.fill(); g.strokeStyle = k === 'a' ? 'rgba(226,231,235,.85)' : 'rgba(170,176,182,.6)'; g.lineWidth = k === 'a' ? 4 : 1.8; g.stroke();
    if (dop && e.ry > .1) { const f = k === 'a' ? .25 + .75 * Math.max(0, Math.sin(t * 7)) : .6 + .12 * Math.sin(t * 1.4); g.save(); g.clip(); g.globalAlpha = f; g.fillStyle = k === 'a' ? '#e5321f' : '#2f6df0'; g.fillRect(X(e.x - e.rx), Z(e.z - e.ry), e.rx * 2 * esc, e.ry * 2 * esc); g.restore(); }
    if (E.id) { const abajo = Z(e.z + e.ry) + 20; etiqueta(g, k === 'a' ? 'Carótida' : 'Yugular interna', clamp(X(e.x), 58, w - 58), abajo, '#fff', 'center', 14); }
  }
  if (E.id) { g.strokeStyle = 'rgba(255,255,255,.35)'; g.setLineDash([4, 6]); g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(E.nx), 14); g.lineTo(X(E.nx), Z(E.nz)); g.stroke(); g.setLineDash([]); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(X(E.nx), Z(E.nz), 6, 3.5, 0, 0, 7); g.fill(); }
  etiqueta(g, 'Corte transversal. Profundidad 3,5 cm', 10, h - 10, '#dfe4e8', 'left', 13);
}

// ---------- Seldinger ----------
let S = { i: 0, el: null, err: 0, falla: false };
const orden = i => [0, 1, 2].map(k => [azar(i * 7 + k * 3 + 1), k]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
function pintarS() {
  const fin = S.i >= SELD.length, p = SELD[Math.min(S.i, SELD.length - 1)];
  $('sPasos').innerHTML = SELD.map((x, i) => `<li class="${i < S.i || (i === S.i && S.el === 0) ? 'ok' : i === S.i ? 'va' : ''}">${x.t}</li>`).join('');
  $('sQ').textContent = fin ? (S.err ? `Procedimiento completo, con ${S.err} ${S.err === 1 ? 'paso corregido' : 'pasos corregidos'} en el camino.` : 'Procedimiento completo sin errores.') : p.q;
  $('sOp').innerHTML = fin ? '' : orden(S.i).map(k => `<button class="op ${S.el === k ? (k ? 'mal' : 'bien') : ''}" data-k="${k}" ${S.el === 0 ? 'disabled' : ''}>${p.o[k][0]}</button>`).join('');
  $('sMsg').textContent = fin || S.el === null ? '' : p.o[S.el][1]; $('sMsg').className = 'aviso' + (S.el ? ' mal' : ''); $('sMsg').hidden = fin || S.el === null;
  capas('sFoto', [['c0', 'c0', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c7'][Math.min(9, S.i + (S.el === 0 ? 1 : 0))]]);
  $('sSig').hidden = !(S.el === 0 || fin); $('sSig').textContent = fin ? 'Practicar de nuevo' : S.i === SELD.length - 1 ? 'Terminar' : 'Siguiente paso'; repintar();
}
let sAnim = 0;
function dibujarS(g, w, h, t, dt) {
  const k = Math.min(SELD.length, S.i + (S.el === 0 ? 1 : 0)); // pasos completados
  sAnim = quieto ? k : sAnim + clamp(k - sAnim, -dt * 9, dt * 1.1);
  const a = n => clamp(sAnim - n, 0, 1), Y = h * .36, vy = h * .72, vh = h * .26;
  const ci = g.createLinearGradient(0, 0, 0, Y); ci.addColorStop(0, '#bfe0e6'); ci.addColorStop(1, '#e9f6f8'); g.fillStyle = ci; g.fillRect(0, 0, w, Y); tejido(g, w, h, Y);
  if (a(0) > 0) { g.fillStyle = `rgba(40,110,160,${a(0) * .85})`; g.fillRect(0, Y - 7, w * .16, 7); g.fillRect(w * .44, Y - 7, w, 7); }
  venaAbierta(g, w, vy, vh);
  for (let i = 0; i < 22; i++) celula(g, ((azar(i) * w + t * 38) % (w + 20)) - 10, vy + (azar(i + 4) * 1.5 - .75) * vh / 2, 8.5, i + t * .8);
  const en = [w * .3, Y], pv = [w * .43, vy - vh * .12], dx = pv[0] - en[0], dy = pv[1] - en[1], m = Math.hypot(dx, dy), ux = dx / m, uy = dy / m, ang = Math.atan2(uy, ux);
  const pt = s => [en[0] + ux * s, en[1] + uy * s];
  const ruta = (ini, largo) => { const r = [pt(ini), pv]; for (let x = 0; x <= largo; x += 8) r.push([pv[0] + 10 + x, pv[1] + vh * .12 * Math.min(1, x / 60)]); return r; };
  // guía
  const guia = a(2) * (1 - a(7)), sale = -Math.min(Y * .8, 120);
  const dibGuia = () => { if (guia > .02) { const r = ruta(sale, w * .42 * guia); cilindro(g, r, 3.4, '#9aa5ab'); const e = r.at(-1); if (guia > .6) { g.beginPath(); g.arc(e[0], e[1] - 7, 7, Math.PI / 2, -Math.PI * .7, true); g.strokeStyle = '#8b969c'; g.lineWidth = 3; g.stroke(); } } };
  const cat = a(6); if (cat > 0) { const r = ruta(-26, w * .36 * cat); cilindro(g, r, 13, '#eef1f5', true, true); }
  dibGuia();
  if (cat > 0) { const c = pt(-34); g.save(); g.translate(...c); g.rotate(ang); pieza(g, -16, -12, 26, 24, '#2f5cc4', 5); g.restore(); ['#b98250', '#8b9096', '#3d62c9'].forEach((col, i) => { const f = [c[0] - 46 + i * 22, c[1] - 44 + i * -4]; trazo(g, [c, f], 4, '#cfeaf2'); g.fillStyle = col; g.beginPath(); g.arc(f[0], f[1], 6, 0, 7); g.fill(); }); }
  if (a(4) > 0 && a(5) < .1) { g.globalAlpha = a(4); g.fillStyle = '#39434a'; g.beginPath(); g.roundRect(w * .56, Y - 62, 46, 58, 8); g.fill(); g.fillStyle = 'rgba(57,195,222,.28)'; g.beginPath(); g.moveTo(w * .56 + 4, Y); g.lineTo(w * .56 + 42, Y); g.lineTo(w * .56 + 62, vy + vh / 2); g.lineTo(w * .56 - 16, vy + vh / 2); g.fill(); etiqueta(g, 'Guía vista en vena', w * .56 + 56, Y - 26, '#06222a', 'left', 13); g.globalAlpha = 1; }
  const dil = a(5) * (1 - a(6) * 3); if (dil > 0) { const f = pt(-60 + dil * (m + 60)); cilindro(g, [pt(-90 + dil * 50), f], 14, '#e9963b', true, true); }
  const ag = a(1) * (1 - a(3)); if (ag > 0) { const f = pt(-70 + ag * (m + 70)), b = [f[0] - ux * (m + 46), f[1] - uy * (m + 46)]; cilindro(g, [b, f], 6, '#aab4ba'); g.save(); g.translate(...b); g.rotate(ang); pieza(g, -10, -8, 15, 16, '#e0407c', 3); if (a(2) < .1) { pieza(g, -74, -13, 64, 26, '#cfdde2', 4, .85); pieza(g, -12 - 30 * ag, -10, 30 * ag, 20, '#8a0f2c', 2); } g.restore(); }
  etiqueta(g, 'Vena yugular interna', 10, vy + vh / 2 - 8, '#ffd9e1', 'left', 13);
  etiqueta(g, 'Hacia el corazón', w - 10, vy + vh / 2 - 8, '#ffd9e1', 'right', 13);
}

function sitio(k) {
  const [n, a, b] = SITIOS[k]; document.querySelectorAll('[data-s]').forEach(e => e.setAttribute('aria-pressed', e.dataset.s === k));
  $('zTxt').innerHTML = `<h3>${n}</h3><p><b>A favor.</b> ${a}</p><p><b>En contra.</b> ${b}</p>`; S.sitio = k;
}

function montarPuncion() {
  escena('pCv', w => clamp(w * .5, 215, 400), dibujarP); escena('eCv', w => clamp(w * .72, 270, 460), dibujarE); escena('sCv', w => clamp(w * .55, 270, 420), dibujarS);
  const act = f => () => { f(); pintarP(); };
  $('pVena').onclick = e => { const b = e.target.closest('button'); if (b) { P = nuevoP(b.dataset.v, P.y, P.L); pintarP(); } };
  $('pYel').onclick = e => { const b = e.target.closest('button'); if (b) { P = nuevoP(P.v, b.dataset.d, +b.dataset.m); pintarP(); } };
  $('pTorn').onclick = act(() => { P.torn = !P.torn; if (P.can && !P.torn) P.tornFuera = true; diceP(P.torn ? 'La vena se llena y se distiende.' : P.can ? 'Torniquete suelto. Ahora comprime y retira la aguja.' : 'Torniquete suelto. La vena pierde calibre.'); });
  $('pAsep').onclick = act(() => { P.asep = true; diceP('Clorhexidina aplicada. Déjala secar y no vuelvas a palpar el sitio.'); });
  $('pTrac').onclick = act(() => { P.trac = !P.trac; P.rodo = false; diceP(P.trac ? 'Piel tensa: la vena queda fija.' : 'Soltaste la tracción.'); });
  $('pAng').oninput = act(() => { P.ang = +$('pAng').value; if (P.z > 0 && enLuz(P.z, venaP())) diceP('Cambiaste el ángulo con la punta en la luz. Avanza 1 o 2 mm para meter la cánula.'); });
  $('pMas').onclick = act(() => moverP(1)); $('pMenos').onclick = act(() => moverP(-1));
  $('pCan').onclick = act(canularP); $('pAgu').onclick = act(agujaP); $('pRei').onclick = act(() => { P = nuevoP(P.v, P.y, P.L); });
  $('eCv').onclick = e => {
    if (E.id) return; const r = $('eCv').getBoundingClientRect(), esc = Math.min(r.width / 4.4, r.height / 3.7), x = (e.clientX - r.left - r.width / 2) / esc, z = (e.clientY - r.top - 14) / esc; elegir(x, z);
  };
  const elegir = (x, z) => {
    const o = vasosE(0), cerca = k => ((x - k.x) / (k.rx + .12)) ** 2 + ((z - k.z) / (k.ry + .2)) ** 2 < 1;
    if (cerca(o.v)) { E.id = true; diceE('Correcto. La vena es más grande, ovalada, de pared fina y se colapsa al comprimir. Suelta la presión y avanza la aguja.'); }
    else if (cerca(o.a)) diceE('Esa es la carótida: redonda, pulsátil, de pared gruesa y no se colapsa.', true); else diceE('Ahí solo hay tejido. Busca los dos círculos oscuros.', true);
  };
  const lado = s => { const o = vasosE(0), k = Object.values(o).find(v => Math.sign(v.x) === s); elegir(k.x, k.z); };
  $('eIzq').onclick = () => !E.id && lado(-1); $('eDer').onclick = () => !E.id && lado(1);
  $('ePres').oninput = $('eDop').onchange = $('eTren').onchange = $('eVas').onchange = pintarE; $('eX').oninput = $('eZ').oninput = agujaE;
  $('eAsp').onclick = () => { const q = tejidoE(); diceE({ vena: 'Aspiras sangre venosa. Aun así, confirma la guía dentro de la vena antes de dilatar. Continúa con la técnica de Seldinger.', art: 'Sangre a presión: es la carótida. Retira la aguja, comprime y reevalúa.', post: 'No aspiras. Estás detrás de la vena: retira poco a poco mientras aspiras.', tej: 'No aspiras nada. La punta sigue en el tejido.' }[q], q !== 'vena'); };
  $('eRei').onclick = () => { E = nuevoE(); $('eX').value = 0; $('eZ').value = 0; $('ePres').value = 0; $('eDop').checked = false; pintarE(); };
  $('sOp').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.el = +b.dataset.k; if (S.el && !S.falla) { S.err++; S.falla = true; } pintarS(); if (!S.el) $('sSig').focus({ preventScroll: true }); };
  $('sSig').onclick = () => { S = S.i >= SELD.length ? { i: 0, el: null, err: 0, falla: false, sitio: S.sitio } : { ...S, i: S.i + 1, el: null, falla: false }; pintarS(); };
  $('sitios').onclick = e => { const b = e.target.closest('[data-s]'); if (b) sitio(b.dataset.s); };
  pintarP(); pintarE(); pintarS(); sitio(S.sitio || 'yug');
}
