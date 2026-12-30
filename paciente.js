// Infografía para el paciente: dos hojas carta dibujadas en canvas (riesgos y preparación).
// Los riesgos con cifra salen de la escala (pct). Delirium y memoria no tienen cifra validada: van como bajo, medio o alto.
const P_W = 1240, P_H = 1605, P_K = 1.6, AZUL = '#0b57a4', NEG = '#15161a', GRIS = '#d5d8de', AMA = '#ffe100', SUA = '#5a5d66';
const TEMAS = [
 {id:'nau', e:'apf', t:'Náuseas o vómito', q:'tienen náuseas o vómito el primer día', h:() => 'Hay medicinas para prevenirlo. Avise apenas sienta malestar.'},
 {id:'pul', e:'ari', t:'Problemas en los pulmones', q:'tienen problemas para respirar, como una neumonía', h:S => S.tab === 'a' ? 'Dejar de fumar desde hoy le ayuda. Respire profundo y levántese pronto.' : 'Respire profundo varias veces al día y levántese pronto.'},
 {id:'cor', e:'rcri', t:'Problemas del corazón', q:'tienen un problema serio, como un infarto, en los siguientes 30 días', h:() => 'Avise de inmediato si siente dolor en el pecho o le falta el aire.'},
 {id:'coa', e:'cap', t:'Coágulos en la sangre', q:'forman un coágulo en las piernas o los pulmones si no se usa prevención', h:() => 'La prevención baja este riesgo. Mueva las piernas y camine cuando le autoricen.'},
 {id:'rin', e:'aki', t:'Daño de los riñones', q:'tienen un daño grave de los riñones', h:() => 'No tome medicinas para el dolor sin preguntar antes.'},
 {id:'con', e:'del', t:'Confusión después de la cirugía', n:['bajo','medio','alto'], q:'Puede estar desorientado unos días. Casi siempre mejora.', h:() => 'Traiga sus gafas y audífonos. Ayuda estar con un familiar.'},
 {id:'mem', e:'pocd', t:'Olvidos y falta de concentración', n:['bajo','medio','alto'], q:'Algunas personas lo notan por semanas o meses.', h:() => 'Duerma bien, manténgase activo y cuéntelo en su control.'},
 {id:'mor', e:'sort', t:'Riesgo de morir', q:'mueren en los 30 días siguientes a la cirugía', h:() => 'Hable con su equipo de lo que es importante para usted.'}];
const NOMBRE = {mbb:'Corazón o presión: betabloqueador',mest:'Colesterol: estatina',mieca:'Presión: IECA o ARA II',mdiu:'Presión o hinchazón: diurético',masa:'Aspirina',mclo:'Para evitar coágulos: clopidogrel',mtic:'Para evitar coágulos: ticagrelor',mpra:'Para evitar coágulos: prasugrel',mwar:'Anticoagulante: warfarina',mxa:'Anticoagulante: apixabán o rivaroxabán',mdab:'Anticoagulante: dabigatrán',mhbp:'Anticoagulante inyectado: heparina',msglt:'Diabetes o corazón: dapagliflozina, empagliflozina',mglp:'Diabetes o peso: semaglutida, liraglutida',mmet:'Diabetes: metformina',mins:'Diabetes: insulina',mcor:'Corticoide',misrs:'Ánimo o antibiótico: ISRS, IRSN, linezolid',mimao:'Ánimo o Parkinson: IMAO',mopi:'Dolor: opioide',bzd:'Sueño o ansiedad: benzodiacepina'};
const temasPorDefecto = E => TEMAS.filter(t => { const o = E.out.find(x => x.id === t.e); return o && t.id !== 'mor' && !(t.n && o.r === 0 && E.c.age < 60); }).map(t => t.id);
const ICO = {
 cor:'M50 88C20 64 8 48 8 31 8 17 18 9 29 9c9 0 17 5 21 13C54 14 62 9 71 9c11 0 21 8 21 22 0 17-12 33-42 57z',
 pul:'M46 6h8v32h-8zM42 34C28 30 12 52 10 78c0 11 8 11 16 8 10-3 16-7 16-15zM58 34C72 30 88 52 90 78c0 11-8 11-16 8-10-3-16-7-16-15z',
 coa:'M50 5C71 35 81 49 81 63a31 31 0 0 1-62 0C19 49 29 35 50 5z',
 rin:'M42 20C22 10 8 28 9 52c1 24 17 38 30 29 9-6 1-15 1-27S50 26 42 20zM58 20C78 10 92 28 91 52c-1 24-17 38-30 29-9-6-1-15-1-27S50 26 58 20z',
 cab:'M48 6C24 6 12 24 14 45c1 14 9 20 9 31v18h36V82h9c8 0 11-4 11-12V59l9-4-9-17C78 17 67 6 48 6z'};

async function infografia(S, E, sel) {
  try { await Promise.all(['700 60px "Barlow Semi Condensed"','400 26px Barlow','600 26px Barlow'].map(f => document.fonts.load(f))); } catch {}
  const tit = '"Barlow Semi Condensed",Barlow,Arial,sans-serif', cue = 'Barlow,Arial,sans-serif';
  const hoja = () => { const c = document.createElement('canvas'); c.width = P_W * P_K; c.height = P_H * P_K; const g = c.getContext('2d'); g.scale(P_K, P_K); g.fillStyle = '#fff'; g.fillRect(0, 0, P_W, P_H); g.textBaseline = 'alphabetic'; return [c, g]; };
  const lineas = (g, t, w) => { const out = []; let l = ''; for (const p of t.split(' ')) { const n = l ? l + ' ' + p : p; if (g.measureText(n).width > w && l) { out.push(l); l = p; } else l = n; } return [...out, l]; };
  // escribe con salto de línea y devuelve la siguiente línea base
  const txt = (g, t, x, y, w, s, o = {}) => { g.font = `${o.b || 400} ${s}px ${o.f || cue}`; g.fillStyle = o.c || NEG; const ls = lineas(g, t, w); ls.forEach((l, i) => g.fillText(l, x, y + i * s * 1.24)); return y + ls.length * s * 1.24; };
  const cab = (g, t, s) => { g.fillStyle = AMA; g.fillRect(0, 0, P_W, 190); txt(g, t, 60, 96, 1120, 64, {b:700, f:tit}); txt(g, s, 60, 148, 1120, 27); };
  const pie = (g, n) => { g.fillStyle = GRIS; g.fillRect(60, P_H - 66, 1120, 2); txt(g, 'Valoranest App. Diseñado por LOMO soluciones en anestesia', 60, P_H - 30, 900, 20, {c:SUA}); g.textAlign = 'right'; txt(g, `Hoja ${n} de 2`, 1180, P_H - 30, 300, 20, {c:SUA}); g.textAlign = 'left'; };
  const icono = (g, id, x, y, s) => { g.save(); g.translate(x, y); g.scale(s / 100, s / 100); g.fillStyle = NEG; g.strokeStyle = NEG;
    const letra = t => { g.fillStyle = '#fff'; g.font = `700 44px ${tit}`; g.textAlign = 'center'; g.fillText(t, 47, 58); };
    if (id === 'nau') { g.beginPath(); g.arc(50, 50, 42, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineCap = 'round'; g.stroke(new Path2D('M28 34l10 8M72 34l-10 8M28 68q7-10 14 0t14 0 14 0')); }
    else if (id === 'mor') { g.lineWidth = 7; g.strokeRect(12, 18, 76, 70); g.fillRect(12, 18, 76, 20); g.fillRect(28, 6, 8, 18); g.fillRect(64, 6, 8, 18); g.font = `700 40px ${tit}`; g.textAlign = 'center'; g.fillText('30', 50, 78); }
    else { g.fill(new Path2D(ICO[id] || ICO.cab)); if (id === 'con') letra('?'); if (id === 'mem') { g.fillStyle = '#fff'; [30, 46, 62].forEach(q => { g.beginPath(); g.arc(q, 44, 6, 0, 7); g.fill(); }); } }
    g.restore(); };
  const cien = (g, n, x, y, cw, ch) => { for (let i = 0; i < 100; i++) { const px = x + (i % 20) * cw + cw / 2, py = y + Math.floor(i / 20) * ch; g.fillStyle = i < n ? AZUL : GRIS; g.beginPath(); g.arc(px, py + ch * .2, ch * .15, 0, 7); g.fill(); g.beginPath(); g.roundRect(px - cw * .28, py + ch * .4, cw * .56, ch * .48, [cw * .26, cw * .26, 2, 2]); g.fill(); } };

  // Hoja 1: riesgos
  const [c1, g] = hoja(), ts = TEMAS.filter(t => sel.includes(t.id) && E.out.some(o => o.id === t.e)), cx = TIPOS.find(t => t[0] === S.tipo)[1];
  cab(g, 'Los riesgos de su cirugía', `Cirugía: ${cx}. ${S.cod ? 'Paciente: ' + S.cod + '. ' : ''}${new Date().toLocaleDateString('es-CO')}`);
  let y = txt(g, 'Cada figura es una persona. Las azules son las que tendrían el problema, de 100 personas con un riesgo parecido al suyo. Nadie puede saber con certeza qué le pasará a usted.', 60, 238, 1120, 26) + 2;
  const uno = q => q.replace(/^tienen/, 'tiene').replace(/^forman/, 'forma').replace(/^mueren/, 'muere'), textos = [];
  const fs = ts.map(t => { const o = E.out.find(x => x.id === t.e), falta = o.falta.length > 0 && !t.n, n = Math.round(o.pct);
    const frase = t.n ? `Su riesgo es ${t.n[o.r]}. ${t.q}` : falta ? 'Falta un examen para calcular bien este riesgo. Pregunte a su equipo.' : o.pct < 1 ? `Menos de 1 de cada 100 personas ${uno(t.q)}.` : `Cerca de ${n} de cada 100 personas ${n === 1 ? uno(t.q) : t.q}. A ${100 - n} no les pasa.`;
    textos.push(`${t.t}. ${frase} ${t.h(S)}`); return {t, o, falta, n, frase, tip:t.h(S)}; });
  // cada fila mide lo que ocupa su texto; la letra baja solo si no cabe todo en la hoja
  const mide = (t, s, b, f) => { g.font = `${b} ${s}px ${f}`; return lineas(g, t, 590).length * s * 1.24; };
  let e = 1.12, hs, libre; do { e -= .02; hs = fs.map(f => Math.max(116, mide(f.t.t, 32 * e, 700, tit) + mide(f.frase, 24 * e, 400, cue) + mide(f.tip, 24 * e, 600, cue)) + 24); libre = P_H - 84 - y - hs.reduce((a, b) => a + b, 0); } while (libre < 0 && e > .6);
  const aire = Math.min(libre / Math.max(fs.length, 1), 60);
  fs.forEach((f, i) => { const {t, o, n} = f, al = hs[i] + aire, m = y + 12 + aire / 2; g.fillStyle = GRIS; g.fillRect(60, y, 1120, 2);
    icono(g, t.id, 60, m + 4, 88);
    let q = txt(g, t.t, 172, m + 26 * e, 590, 32 * e, {b:700, f:tit}); q = txt(g, f.frase, 172, q - 6 * e, 590, 24 * e); txt(g, f.tip, 172, q, 590, 24 * e, {b:600, c:AZUL});
    if (t.n) ['Bajo','Medio','Alto'].forEach((l, j) => { const x = 790 + j * 131, on = j === o.r; g.fillStyle = on ? AZUL : GRIS; g.beginPath(); g.roundRect(x, m + 24, 125, 50, 8); g.fill(); g.textAlign = 'center'; txt(g, l, x + 62, m + 57, 120, 24, {b:600, c:on ? '#fff' : NEG}); g.textAlign = 'left'; });
    else if (!f.falta) cien(g, o.pct < 1 ? 0 : n, 790, m, 19.5, 23);
    y += al; });
  pie(g, 1);

  // Hoja 2: preparación
  const [c2, k] = hoja(), sec = (t, x, yy, w) => txt(k, t, x, yy, w, 37, {b:700, f:tit}) + 4;
  const lista = (a, x, yy, w) => { a.forEach(t => { k.fillStyle = AZUL; k.beginPath(); k.arc(x + 8, yy - 8, 7, 0, 7); k.fill(); yy = txt(k, t, x + 30, yy, w - 30, 25) + 9; }); return yy; };
  cab(k, 'Cómo prepararse', 'Las indicaciones de su equipo están por encima de esta hoja.');
  const pr = c => S.urg === 'e' || S.urg === 'x' ? c : null;
  const antes = [pr(S.tab === 'a' && 'Deje de fumar. Cada día sin cigarrillo ayuda.'), pr('Camine todos los días lo que pueda, si no se lo han prohibido.'), 'Cuente sus alergias y problemas con anestesias anteriores.', 'Traiga la lista de todas sus medicinas, también las naturales.', S.sahos && 'Traiga su equipo CPAP si lo usa.', E.c.age >= 60 && 'Traiga sus gafas, audífonos y prótesis.', 'Venga con un acompañante adulto.'].filter(Boolean);
  let a = lista(antes, 60, sec('Antes de la cirugía', 60, 254, 540), 540);
  let b = sec('Ayuno', 660, 254, 520);
  if (S.urg === 'u' || S.urg === 'i') b = txt(k, 'No coma ni beba nada más, salvo que su equipo le indique otra cosa.', 660, b, 520, 25, {b:600});
  else { [['8 horas','sin comida grasosa o pesada'],['6 horas','sin comida liviana ni leche'],['2 horas','sin agua ni líquidos claros']].forEach(([q, r]) => { k.fillStyle = AMA; k.beginPath(); k.roundRect(660, b - 30, 160, 52, 8); k.fill(); k.textAlign = 'center'; txt(k, q, 740, b + 6, 160, 28, {b:700, f:tit}); k.textAlign = 'left'; txt(k, r, 838, b + 5, 345, 24); b += 66; });
    b = txt(k, S.mglp ? 'Usted toma una medicina que vacía más lento el estómago. Pregunte si necesita un ayuno distinto.' : 'Confirme el horario con su equipo.', 660, b + 4, 520, 24, {b:600, c:AZUL}); }
  let z = Math.max(a, b) + 34;
  const ms = MEDS.filter(m => S[m[0]]).map(m => NOMBRE[m[0]] || m[1]); z = sec('Sus medicinas', 60, z, 1120);
  z = txt(k, 'No suspenda ni cambie ninguna por su cuenta. Su equipo escribirá aquí qué hacer con cada una.', 60, z, 1120, 25);
  const filas = ms.length > 10 ? [...ms.slice(0, 9), 'Otras: ' + ms.slice(9).join(', ')] : [...ms, ...Array(Math.max(0, 3 - ms.length)).fill('')];
  const preg = filas.length <= 6, fh = Math.min(54, (P_H - 110 - 330 - (preg ? 130 : 0) - z) / filas.length);
  z += 6; filas.forEach(f => { txt(k, f || 'Medicina:', 60, z + fh * .66 - (f.length > 46 ? 9 : 0), 540, f.length > 46 ? 17 : 22, {b:600, c:f ? NEG : SUA}); txt(k, 'Indicación:', 620, z + fh * .66, 200, 21, {c:SUA}); k.fillStyle = GRIS; k.fillRect(60, z + fh, 1120, 2); z += fh; });
  z += 40; const hU = 268; k.fillStyle = NEG; k.beginPath(); k.roundRect(60, z - 6, 1120, hU, 12); k.fill();
  txt(k, 'Después de la cirugía, busque urgencias si tiene:', 88, z + 40, 1060, 37, {b:700, f:tit, c:'#fff'});
  ['Dolor en el pecho','Falta de aire','Una pierna hinchada o con dolor','Sangrado que no para','Fiebre de 38 °C o más','Confusión o mucho sueño','Vómito que no le deja beber','Orina muy poca o ninguna'].forEach((t, i) => txt(k, t, 88 + (i % 2) * 540, z + 84 + Math.floor(i / 2) * 36, 520, 26, {c:'#fff'}));
  txt(k, 'En Colombia, llame al 123.', 88, z + 238, 1060, 30, {b:700, f:tit, c:AMA});
  z += hU + 42; if (preg) { z = txt(k, 'Mis preguntas para el anestesiólogo', 60, z, 1120, 32, {b:700, f:tit}) - 10; while (z + 44 < P_H - 112) { z += 44; k.fillStyle = GRIS; k.fillRect(60, z, 1120, 2); } }
  txt(k, 'Esta hoja le ayuda a conversar con su equipo. No reemplaza la consulta ni el consentimiento informado.', 60, P_H - 78, 1120, 21, {c:SUA}); pie(k, 2);
  return {c1, c2, alt1:textos.join(' '), alt2:'Preparación: ' + antes.join(' ') + ' Ayuno, tabla de medicinas para completar y signos de alarma.'};
}
const aBlob = c => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('png')), 'image/png'));
function pacientePDF({c1, c2}) { const d = new window.jspdf.jsPDF({unit:'mm', format:'letter', compress:true}); [c1, c2].forEach((c, i) => { if (i) d.addPage(); d.addImage(c.toDataURL('image/jpeg', .93), 'JPEG', 0, 0, 215.9, 279.4); }); return d.output('blob'); }
function pacienteImagen({c1, c2}) { const c = document.createElement('canvas'); c.width = c1.width; c.height = c1.height * 2; const g = c.getContext('2d'); g.drawImage(c1, 0, 0); g.drawImage(c2, 0, c1.height); return aBlob(c); }
