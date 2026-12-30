{
const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const cap = (id, l, h, o) => ({k:'chips', id, l, h, o});
const PASOS = [
 {t:'Paciente', p:'Usa iniciales o un código, no el nombre completo.', f:[{k:'text',id:'cod',l:'Iniciales o código',opc:1},{k:'seg',id:'sexo',l:'Sexo biológico',o:[['F','Femenino'],['M','Masculino']]},
  {k:'num',id:'edad',l:'Edad',u:'años',a:18,b:110,m:1},{k:'num',id:'peso',l:'Peso real',u:'kg',a:30,b:250,m:1},{k:'num',id:'talla',l:'Talla',u:'cm',a:130,b:220,m:1}]},
 {t:'Cirugía', f:[{k:'sel',id:'tipo',l:'Tipo de cirugía',o:TIPOS.map(t => [t[0], t[1]])},{k:'seg',id:'abor',l:'Abordaje',o:[['a','Abierto'],['l','Laparoscópico o robótico'],['m','Otro mínimamente invasivo']]},
  {k:'seg',id:'sev',l:'Severidad quirúrgica',o:[['1','Menor'],['2','Intermedia'],['3','Mayor'],['4','Mayor compleja']]},{k:'seg',id:'dur',l:'Duración prevista',o:[['1','≤ 45 min'],['2','46 min a 2 h'],['3','2 a 3 h'],['4','> 3 h']]},
  {k:'seg',id:'urg',l:'Urgencia',o:[['e','Electiva'],['x','Expedita, en días'],['u','Urgente, en horas'],['i','Inmediata, en minutos']]},{k:'seg',id:'opi',l:'¿Prevés opioides en el postoperatorio?',o:[['s','Sí'],['n','No']]}]},
 {t:'ASA y paraclínicos', p:'Escribe cada valor o marca «No disponible». Sin respuesta no se puede avanzar.', f:[{k:'seg',id:'asa',l:'Clasificación ASA',o:[['1','I. Sano'],['2','II. Enfermedad leve'],['3','III. Enfermedad grave'],['4','IV. Amenaza la vida'],['5','V. Moribundo']]},
  {k:'num',id:'hb',l:'Hemoglobina',u:'g/dL',a:3,b:24,m:1,nd:1},{k:'num',id:'cr',l:'Creatinina',u:'mg/dL',a:.2,b:20,m:1,nd:1},{k:'num',id:'spo2',l:'SpO₂ al aire',u:'%',a:60,b:100,m:1,nd:1},{k:'num',id:'bnp',l:'BNP o NT-proBNP',u:'pg/mL',a:0,b:99999,m:1,nd:1},{k:'seg',id:'bnpt',l:'¿Cuál péptido mediste?',o:[['bnp','BNP'],['nt','NT-proBNP']],si:s => num(s.bnp) !== null}]},
 {t:'Corazón y metabolismo', f:[cap('card','Marca lo que tenga','',[['isq','Cardiopatía isquémica'],['ic','Falla cardiaca'],['valv','Valvulopatía moderada o severa'],['fa','Fibrilación auricular'],['brad','Bradicardia o bloqueo AV sin marcapasos'],['acv','ACV o AIT previo'],['eap','Enfermedad arterial periférica'],['hta','Hipertensión'],['dmo','Diabetes con antidiabéticos no insulínicos'],['dmi','Diabetes con insulina'],['sint','Angina o disnea actual'],['sca','Síndrome coronario agudo, falla cardiaca descompensada o arritmia inestable'],['qt','QT prolongado']])]},
 {t:'Pulmón y sueño', f:[{k:'seg',id:'tab',l:'Tabaco',o:[['n','Nunca'],['ex','Exfumador'],['a','Activo']]},cap('pulm','Antecedentes respiratorios','',[['ira','Infección respiratoria en el último mes'],['epoc','EPOC'],['asma','Asma o hiperreactividad'],['sahos','Apnea del sueño diagnosticada']]),
  cap('sue','Tamizaje de apnea del sueño','',[['ronca','Ronca fuerte'],['cans','Cansancio o sueño diurno'],['apn','Le han visto dejar de respirar'],['cuello','Cuello > 40 cm']])]},
 {t:'Vía aérea', f:[{k:'seg',id:'va3',l:'Mallampati',o:[['0','I'],['1','II'],['2','III o IV']]},{k:'seg',id:'va1',l:'Apertura oral',o:[['0','≥ 4 cm'],['1','< 4 cm']]},{k:'seg',id:'va2',l:'Distancia tiromentoniana',o:[['0','> 6,5 cm'],['1','6 a 6,5 cm'],['2','< 6 cm']]},
  {k:'seg',id:'va4',l:'Movilidad del cuello',o:[['0','> 90°'],['1','80 a 90°'],['2','< 80°']]},{k:'seg',id:'va5',l:'¿Puede protruir la mandíbula?',o:[['0','Sí'],['1','No']]},{k:'seg',id:'va6',l:'Intubación difícil previa',o:[['0','No'],['1','Dudosa'],['2','Confirmada']]}]},
 {t:'Capacidad funcional', p:'Cuestionario DASI. Pregunta si puede hacerlo, aunque no lo haga a diario.', f:DASI.map(d => ({k:'yn',id:d[0],l:d[1]}))},
 {t:'Fragilidad', f:[{k:'yn',id:'f1',l:'¿Se sintió cansado la mayor parte del último mes?'},{k:'yn',id:'f2',l:'¿Tiene dificultad para subir un piso de escaleras solo?'},{k:'yn',id:'f3',l:'¿Tiene dificultad para caminar varias cuadras solo?'},{k:'yn',id:'f4',l:'¿Tiene 5 o más enfermedades crónicas?'},{k:'yn',id:'f5',l:'¿Perdió más de 5 % de su peso en el último año?'},
  {k:'sel',id:'cfs',l:'Escala clínica de fragilidad',h:'Cómo estaba hace dos semanas',si:s => num(s.edad) >= 65,o:[['1','1. Muy en forma'],['2','2. En forma'],['3','3. Se maneja bien'],['4','4. Fragilidad muy leve'],['5','5. Fragilidad leve, ayuda en tareas complejas'],['6','6. Fragilidad moderada, ayuda para bañarse'],['7','7. Fragilidad severa, dependiente'],['8','8. Fragilidad muy severa'],['9','9. Enfermedad terminal']]}]},
 {t:'Cerebro y cognición', f:[cap('neu','Marca lo que tenga','',[['demen','Demencia o deterioro cognitivo'],['delp','Delirium previo'],['sens','Déficit visual o auditivo'],['oh','Consumo excesivo de alcohol'],['depre','Depresión'],['esc','Menos de 8 años de escolaridad'],['epil','Epilepsia'],['park','Parkinson']]),
  {k:'seg',id:'mc1',l:'Mini-Cog: palabras recordadas',h:'Pide memorizar 3 palabras, dibujar un reloj y repetirlas',si:s => num(s.edad) >= 60,o:[['0','0'],['1','1'],['2','2'],['3','3'],['x','No realizado']]},{k:'seg',id:'mc2',l:'Mini-Cog: reloj',si:s => num(s.edad) >= 60 && s.mc1 !== 'x',o:[['2','Normal'],['0','Anormal']]}]},
 {t:'Riesgo de trombosis', f:[cap('tr1','Antecedentes','',[['cancer','Cáncer actual o previo'],['ctev','TVP o TEP previos'],['cfam','Familiar con TVP o TEP'],['ctro','Trombofilia conocida'],['chit','Trombocitopenia por heparina (HIT)'],['cvar','Várices'],['cede','Edema de piernas'],['ceii','Enfermedad inflamatoria intestinal']]),
  cap('tr2','En el último mes o ahora','',[['ccx','Otra cirugía mayor'],['ciam','Infarto agudo'],['cic','Falla cardiaca descompensada'],['cneu','Neumonía o enfermedad pulmonar grave'],['cacv','ACV'],['cfx','Fractura de cadera, pelvis o pierna'],['ctra','Trauma múltiple'],['clm','Lesión medular aguda'],['cyes','Yeso o inmovilizador'],['ccvc','Catéter venoso central'],['crep','Reposo en cama'],['crep72','En cama más de 72 h']]),
  {...cap('tr3','Factores hormonales y obstétricos','',[['caco','Anticonceptivos o terapia hormonal'],['cemb','Embarazo o posparto < 1 mes'],['cabo','Pérdidas gestacionales recurrentes']]),si:s => s.sexo === 'F'}]},
 {t:'Riñón, hígado y alertas', f:[cap('org','Órganos','',[['dial','Diálisis'],['cirr','Cirrosis'],['asci','Ascitis'],['sepsis','Sepsis'],['ulc','Úlcera o sangrado digestivo'],['nvpo','NVPO o cinetosis previas']]),
  cap('ale','Alertas para los medicamentos','',[['hm','Susceptible a hipertermia maligna'],['hiperk','Hiperpotasemia'],['denerv','Denervación, inmovilización prolongada, quemadura > 24 h o miopatía'],['nm','Miastenia u otra enfermedad neuromuscular'],['porf','Porfiria aguda'],['aine','Alergia a AINE o dipirona'],['peni','Reacción grave a betalactámicos']])]},
 {t:'Medicación crónica', f:[cap('med','Marca lo que toma','',MEDS)]}];
let S = {}, paso = 0, vista = 'esc', intento = false, conc = {}, dl = null, msg = '', filtro = '', reg = false, casos = [], temas = null, fmtP = 'pdf', inf = null, turno = 0;
try { conc = JSON.parse(localStorage.getItem('conc') || '{}') || {}; } catch {}
const leer = () => { try { const x = JSON.parse(localStorage.getItem('casos') || '[]'); casos = Array.isArray(x) ? x : []; } catch { casos = []; } };
const escribir = n => { try { localStorage.setItem('casos', JSON.stringify(n)); casos = n; return true; } catch { return false; } };
leer();
const vis = p => p.f.filter(f => !f.si || f.si(S));
const lleno = f => { const v = S[f.id]; if (f.nd && S['nd_' + f.id]) return true; if (f.k === 'chips') return !!S['no_' + f.id] || f.o.some(o => S[o[0]]); if (f.k === 'num' && v !== undefined && v !== '') { const n = num(v); return n !== null && /^\s*\d+([.,]\d+)?\s*$/.test(v) && n >= f.a && n <= f.b; } return f.opc || v !== undefined && v !== ''; };
const error = f => lleno(f) ? '' : f.k === 'num' ? (S[f.id] ? `Escribe un valor entre ${fmt(f.a)} y ${f.b}.` : f.nd ? 'Escribe el valor o marca «No disponible».' : 'Falta este dato.') : f.k === 'chips' ? 'Marca al menos una opción o «Ninguno».' : 'Falta responder.';
const guardar = () => { try { sessionStorage.setItem('caso', JSON.stringify({S, paso})); } catch {} };
const boton = (id, v, l, on) => `<button type="button" data-f="${id}" data-v="${v}" aria-pressed="${!!on}">${l}</button>`;
function campo(f) {
  const v = S[f.id], e = intento && error(f), er = e ? `<p class="err">${e}</p>` : '', h = f.h ? `<small>${f.h}</small>` : '', op = f.opc ? ' <small style="display:inline">(opcional)</small>' : '';
  if (f.k === 'num' || f.k === 'text') return `<div class="q"><label for="${f.id}">${f.l}${op}</label><div class="inp"><input id="${f.id}" data-i ${f.k === 'num' ? 'inputmode="decimal"' : 'maxlength="20"'} autocomplete="off" value="${esc(v ?? '')}">${f.u ? `<span>${f.u}</span>` : ''}</div>${f.nd ? `<div class="opts nd">${boton(f.id, 'nd', 'No disponible', S['nd_' + f.id])}</div>` : ''}<div id="e_${f.id}">${er}</div></div>`;
  if (f.k === 'sel') return `<div class="q"><label for="${f.id}">${f.l}${h}</label><div class="inp"><select id="${f.id}" data-i><option value="">Elegir</option>${f.o.map(o => `<option value="${o[0]}"${v === o[0] ? ' selected' : ''}>${o[1]}</option>`).join('')}</select></div>${er}</div>`;
  if (f.k === 'yn') return `<fieldset class="q yn"><div>${f.l}${er}</div><div class="opts" role="group" aria-label="${esc(f.l)}">${boton(f.id, 's', 'Sí', v === 's') + boton(f.id, 'n', 'No', v === 'n')}</div></fieldset>`;
  if (f.k === 'seg') return `<fieldset class="q"><legend>${f.l}${op}${h}</legend><div class="opts row">${f.o.map(o => boton(f.id, o[0], o[1], v === o[0])).join('')}</div>${er}</fieldset>`;
  return `<fieldset class="q"><legend>${f.l}</legend><div class="opts chips">${f.o.map(o => boton(f.id, o[0], o[1], S[o[0]])).join('') + boton(f.id, '', 'Ninguno', S['no_' + f.id])}</div>${er}</fieldset>`;
}
function resumen(c) {
  const t = TIPOS.find(x => x[0] === S.tipo)[1], op = (id, p) => p.f.find(f => f.id === id).o.find(o => o[0] === S[id])[1], q = PASOS[1], n1 = (x, u, d = 0) => x === null ? 'sin dato' : x.toFixed(d).replace('.', ',') + ' ' + u;
  const pares = [['Peso real', n1(c.tbw, 'kg', 1)],['IMC', n1(c.bmi, 'kg/m²', 1)],['Peso ideal', n1(c.pbw, 'kg', 1)],['Peso magro', n1(c.lbw, 'kg', 1)],['Peso ajustado', n1(c.abw, 'kg', 1)],['TFG CKD-EPI 2021', S.dial ? 'Diálisis' : n1(c.egfr, 'mL/min')],['CrCl Cockcroft-Gault', S.dial ? 'Diálisis' : n1(c.crcl, 'mL/min')],['Volumen corriente, 6 a 8 mL/kg', `${Math.round(6 * c.pbw)} a ${Math.round(8 * c.pbw)} mL`],['Volemia estimada', n1(c.vst, 'mL')],[`Pérdida permisible, Hb meta ${c.metaHb}`, c.hb === null ? 'sin dato' : c.psp ? n1(c.psp, 'mL') : 'Hb ya en meta o menor'],['CAM sevoflurano para la edad', n1(c.mac(1.8), '%', 1)],['CAM desflurano para la edad', n1(c.mac(6.6), '%', 1)],['CAM isoflurano para la edad', n1(c.mac(1.17), '%', 2)]];
  return {pares, datos:[`Cirugía: ${t}. ${op('abor', q)}, severidad ${op('sev', q).toLowerCase()}, duración ${op('dur', q)}, ${op('urg', q).toLowerCase()}.`, `Hemoglobina ${n1(c.hb, 'g/dL', 1)}, creatinina ${n1(c.cr, 'mg/dL', 2)}, SpO2 ${n1(c.spo2, '%')}, talla ${c.h} cm.`, pares.map(p => p.join(': ')).join('. ') + '.'],
    ant:PASOS.flatMap(p => vis(p).filter(f => f.k === 'chips' && f.id !== 'med').flatMap(f => f.o.filter(o => S[o[0]]).map(o => o[1]))).join(', ') || 'Ninguno.',
    dosis:c.reducir ? 'Se usó el rango reducido por edad ≥ 65, ASA ≥ IV o fragilidad en los medicamentos que lo requieren. Titular al efecto.' : 'Rangos para adulto. Titular al efecto.',
    aviso:'Herramienta de apoyo para personal de salud. No reemplaza el juicio clínico. Verifica cada dosis, concentración y rótulo de la ampolla, y el protocolo institucional, antes de administrar.'};
}
const calc = () => { const E = escalas(S); return {E, D:dosis(E.c, conc), M:medicacion(S), R:resumen(E.c)}; };
function escHTML({E, M, R}) {
  const alt = E.out.filter(o => o.r === 2), fal = E.out.filter(o => o.falta.length), gs = [...new Set(E.out.map(o => o.g))];
  return `<section class="sec"><h3>${alt.length ? `${alt.length} en rojo` : 'Ninguna escala en rojo'}</h3><ul class="top3">${alt.map(o => `<li><b>${o.n}:</b> ${o.v}. ${o.d}.</li>`).join('')}</ul>${fal.length ? `<p class="w">Faltan datos y el riesgo puede estar subestimado: ${fal.map(o => `${o.n} (${o.falta.join(', ')})`).join('; ')}.</p>` : ''}</section>`
  + gs.map(g => `<section class="sec"><h3>${g}</h3>${E.out.filter(o => o.g === g).map(o => `<div class="esc"><div class="h"><b>${o.n}</b><span class="num ${o.r === null ? 'rn' : 'r' + o.r}">${o.v}</span></div><p>${o.d}.</p>${o.det.length ? `<small>Suma: ${o.det.join(', ')}.</small>` : ''}${o.rec.length ? `<ul>${o.rec.map(r => `<li>${r}</li>`).join('')}</ul>` : ''}<div class="ref">${o.ref}</div></div>`).join('')}</section>`).join('')
  + `<section class="sec"><h3>Cálculos del paciente</h3><div class="facts">${R.pares.map(p => `<div>${p[0]}<b>${p[1]}</b></div>`).join('')}</div></section>`
  + `<section class="sec"><h3>Medicación crónica</h3>${M.length ? M.map(m => `<div class="esc"><b>${m[0]}</b><p>${m[1]}</p></div>`).join('') : '<p>No toma medicamentos de la lista.</p>'}</section><p class="note">${R.aviso}</p>`;
}
function dosHTML({D, R}) {
  return `<p class="note">${R.dosis} Cambia la concentración si tu institución usa otra: queda guardada en este celular.</p><div class="q"><label for="fil">Buscar medicamento</label><div class="inp"><input id="fil" type="search" autocomplete="off" value="${esc(filtro)}"></div></div>`
  + GRUPOS.map(g => `<section class="sec" data-g><h3>${g[1]}</h3>${D.filter(x => x.g === g[0]).map(x => `<article class="lab" data-n="${norm(x.n)}"><div class="t" style="background:${g[2]}"><b>${x.n}</b></div><div class="b">${x.x ? `<p class="x">No usar. ${x.x}</p>` : ''}${x.w ? `<p class="w">${x.w}</p>` : ''}${x.x ? '' : x.u.map(u => `<div class="use"><div class="l">${u.l}${u.ref ? `: ${u.ref}, peso ${u.peso}` : ''}${u.red ? ', rango reducido' : ''}${u.tope ? ', limitado por dosis máxima' : ''}</div><div class="v"><span>${u.total}</span>${u.vol ? `<span>${u.vol}${u.dil ? ' antes de diluir' : ''}</span>` : ''}</div></div>`).join('') + x.pr.map(p => `<div class="dil">${p.ed ? 'Concentración modificada por ti. Original: ' : ''}${p.t}${p.u === 'mL' ? '' : `<label>Concentración <input data-c="${esc(x.n)}|${p.i}" id="c_${norm(x.n).replace(/\W/g, '_')}_${p.i}" inputmode="decimal" value="${String(p.c).replace('.', ',')}"> ${p.u}/mL</label>`}</div>`).join('')}${x.nota ? `<p class="mu">${x.nota}</p>` : ''}</div></article>`).join('')}</section>`).join('') + `<p class="note">${R.aviso}</p>`;
}
const disp = E => TEMAS.filter(t => E.out.some(o => o.id === t.e)), elegidos = E => temas ? disp(E).filter(t => temas.includes(t.id)).map(t => t.id) : temasPorDefecto(E);
function pacHTML({E}) { const el = elegidos(E), f = E.out.filter(o => o.falta.length && TEMAS.some(t => t.e === o.id));
  return `<p class="note">Hoja para entregar al paciente. Revísala con él y completa a mano la indicación de cada medicina.</p>${f.length ? `<p class="w">Sin cifra por datos faltantes: ${f.map(o => o.n).join(', ')}.</p>` : ''}
  <fieldset class="q"><legend>Riesgos que se mostrarán<small>«Riesgo de morir» no se incluye a menos que lo marques</small></legend><div class="opts chips">${disp(E).map(t => `<button type="button" data-te="${t.id}" aria-pressed="${el.includes(t.id)}">${t.t}</button>`).join('')}</div></fieldset>
  <fieldset class="q"><legend>Formato</legend><div class="opts row">${[['pdf','PDF para imprimir'],['png','Imagen para enviar']].map(x => `<button type="button" data-fo="${x[0]}" aria-pressed="${fmtP === x[0]}">${x[1]}</button>`).join('')}</div></fieldset><div id="hojas"></div>`; }
async function dibujar(E) { const n = ++turno; inf = null; const x = await infografia(S, E, elegidos(E)); if (n !== turno || !$('hojas')) return; inf = x; [[x.c1, x.alt1],[x.c2, x.alt2]].forEach(([c, a]) => { c.setAttribute('role', 'img'); c.setAttribute('aria-label', a); $('hojas').append(c); }); }
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function filtrar() { const q = norm(filtro); document.querySelectorAll('[data-g]').forEach(s => { let n = 0; s.querySelectorAll('[data-n]').forEach(a => { a.hidden = !a.dataset.n.includes(q); n += !a.hidden; }); s.hidden = !n; }); }
// Barrera: no hay resultado ni PDF mientras falte una sola respuesta
const pendiente = () => PASOS.findIndex(p => !vis(p).every(lleno));
// Registro de casos: vive en este navegador; el Excel es la copia de respaldo
const actual = () => casos.find(k => k.id === S.idc), igual = k => k && JSON.stringify(k.S) === JSON.stringify(S);
function guardarCaso() { leer(); const k = actual(); S.idc ||= Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const E = Object.fromEntries(escalas(S).out.map(o => [o.id, [o.n, o.v, o.r, o.falta]])), n = {id:S.idc, ts:k ? k.ts : Date.now(), S:{...S}, E, exp:false};
  msg = escribir(k ? casos.map(x => x.id === n.id ? n : x) : [...casos, n]) ? '' : 'No se pudo guardar: este navegador bloquea el almacenamiento o está lleno. Descarga el PDF para no perder el caso.'; }
function regHTML() { const sin = casos.filter(k => !k.exp).length;
  return `<h2>Registro de casos</h2><p>${casos.length ? `${casos.length} ${casos.length === 1 ? 'caso guardado' : 'casos guardados'}, ${sin} sin descargar.` : 'Aún no hay casos. Termina una valoración y toca «Guardar en el registro».'}</p><p class="err" id="msg" role="status">${msg}</p><p class="note">Los casos se guardan solo en este celular y navegador. Si borras sus datos, se pierden: descarga el Excel con frecuencia.</p>`
  + [...casos].reverse().map(k => `<div class="esc"><div class="h"><b>${esc(k.S.cod || 'Sin código')}</b><span class="ref">${new Date(k.ts).toLocaleDateString('es-CO')}</span></div><p>${esc(k.S.edad)} años. ${TIPOS.find(t => t[0] === k.S.tipo)?.[1] ?? ''}. ${Object.values(k.E).filter(e => e[2] === 2).length} escalas en rojo.</p><div class="acc"><button type="button" class="btn" data-ab="${k.id}">Abrir</button><button type="button" class="btn" data-el="${k.id}">Eliminar</button></div></div>`).join(''); }
function pintar(arriba) {
  $('verreg').textContent = casos.length ? `Registro (${casos.length})` : 'Registro';
  if (reg) { $('m').innerHTML = regHTML(); $('prev').hidden = false; $('prev').textContent = 'Volver'; $('next').textContent = 'Descargar Excel'; $('next').disabled = !casos.length; if (arriba) scrollTo(0, 0); return; }
  $('next').disabled = false;
  if (paso >= PASOS.length && pendiente() >= 0) { paso = pendiente(); intento = true; arriba = 1; }
  const fin = paso >= PASOS.length, f = Math.min(paso, PASOS.length) / PASOS.length;
  $('liq').setAttribute('width', 217 * f); $('plu').style.transform = `translateX(${217 * f}px)`; $('syr').setAttribute('aria-label', fin ? 'Cuestionario completo' : `Paso ${paso + 1} de ${PASOS.length}`);
  if (fin) { const r = calc();
    $('m').innerHTML = `<h2>${S.cod ? esc(S.cod) : 'Resultado'}</h2><p>${esc(S.edad)} años, ${r.R.datos[0].slice(9)}</p><p class="gc"><button type="button" class="btn" id="gc"${igual(actual()) ? ' disabled' : ''}>${igual(actual()) ? 'Guardado en el registro' : actual() ? 'Actualizar en el registro' : 'Guardar en el registro'}</button></p><p class="err" id="msg" role="status">${msg}</p><div class="tabs">${[['esc','Riesgos'],['dos','Dosis'],['pac','Paciente']].map(t => `<button type="button" data-t="${t[0]}" aria-pressed="${vista === t[0]}">${t[1]}</button>`).join('')}</div>` + (vista === 'esc' ? escHTML(r) : vista === 'dos' ? dosHTML(r) : pacHTML(r)); if (vista === 'pac') dibujar(r.E);
    if (vista === 'dos') filtrar(); $('next').textContent = vista === 'pac' ? 'Descargar infografía' : 'Descargar PDF'; $('prev').textContent = 'Editar';
  } else { const p = PASOS[paso], fs = vis(p); let h = '';
    for (let i = 0; i < fs.length; i++) h += fs[i].m && fs[i + 1]?.m ? `<div class="two">${campo(fs[i]) + campo(fs[++i])}</div>` : campo(fs[i]);
    $('m').innerHTML = `<h2>${p.t}</h2><p>Paso ${paso + 1} de ${PASOS.length}. ${p.p || ''}</p>${h}`;
    $('next').textContent = paso === PASOS.length - 1 ? 'Ver resultado' : 'Siguiente'; $('prev').textContent = 'Atrás'; }
  $('prev').hidden = !paso; if (arriba) scrollTo(0, 0); guardar();
}
$('m').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.te || b.dataset.fo) { const y = scrollY, q = b.dataset.te ? `[data-te="${b.dataset.te}"]` : `[data-fo="${b.dataset.fo}"]`;
    if (b.dataset.fo) fmtP = b.dataset.fo; else { const el = elegidos(escalas(S)), i = b.dataset.te; if (el.length === 1 && el[0] === i) return; temas = el.includes(i) ? el.filter(x => x !== i) : [...el, i]; }
    pintar(); scrollTo(0, y); document.querySelector(q)?.focus({preventScroll:true}); return; }
  if (b.id === 'gc') { guardarCaso(); return pintar(); }
  if (b.dataset.ab) { const k = casos.find(x => x.id === b.dataset.ab), otro = Object.keys(S).length && !igual(actual()); if (otro && !b.dataset.ok) { b.dataset.ok = 1; b.textContent = 'Reemplazar caso sin guardar'; return; } S = {...k.S}; temas = null; reg = false; paso = PASOS.length; vista = 'esc'; msg = ''; return pintar(1); }
  if (b.dataset.el) { if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = '¿Eliminar?'; return; } leer(); if (!escribir(casos.filter(k => k.id !== b.dataset.el))) msg = 'No se pudo eliminar.'; return pintar(); }
  if (b.dataset.t) { vista = b.dataset.t; return pintar(1); }
  const id = b.dataset.f, v = b.dataset.v; if (!id) return; const f = PASOS[paso].f.find(x => x.id === id);
  if (f.k === 'num') { if (S['nd_' + id]) delete S['nd_' + id]; else { S['nd_' + id] = 1; delete S[id]; } }
  else if (f.k === 'chips') { if (!v) { S['no_' + id] = !S['no_' + id]; f.o.forEach(o => delete S[o[0]]); } else { S[v] ? delete S[v] : S[v] = 1; delete S['no_' + id]; } }
  else if (S[id] === v) delete S[id]; else S[id] = v;
  pintar(); document.querySelector(`[data-f="${id}"][data-v="${v}"]`)?.focus({preventScroll:true}); });
$('m').addEventListener('input', e => { const t = e.target; if (t.id === 'fil') { filtro = t.value; return filtrar(); } if (t.dataset.i !== undefined) { S[t.id] = t.value; if (S['nd_' + t.id]) { delete S['nd_' + t.id]; document.querySelector(`[data-f="${t.id}"]`)?.setAttribute('aria-pressed', 'false'); } guardar(); } });
$('m').addEventListener('change', e => { const t = e.target;
  if (t.dataset.c) { const k = t.dataset.c, [n, i] = k.split('|'), v = num(t.value), o = DROGAS.find(d => d.n === n).p[i][0]; if (v > 0 && v !== o) conc[k] = v; else delete conc[k]; try { localStorage.setItem('conc', JSON.stringify(conc)); } catch {} pintar(); }
  else if (t.id === 'bnp') pintar();
  else if ($('e_' + t.id)) { const f = PASOS[paso].f.find(x => x.id === t.id), m = S[t.id] ? error(f) : ''; $('e_' + t.id).innerHTML = m ? `<p class="err">${m}</p>` : ''; } });
$('verreg').onclick = () => { leer(); reg = true; msg = ''; pintar(1); cargarExcel().catch(() => {}); };
$('prev').onclick = () => { if (reg) { reg = false; msg = ''; return pintar(1); } intento = false; msg = ''; paso = paso >= PASOS.length ? 0 : paso - 1; pintar(1); };
$('next').onclick = async () => {
  if (!reg && paso < PASOS.length) { if (!vis(PASOS[paso]).every(lleno)) { intento = true; pintar(); document.querySelector('.err')?.scrollIntoView({block:'center'}); return; } intento = false; paso++; vista = 'esc'; return pintar(1); }
  const di = t => { msg = t; if ($('msg')) { $('msg').textContent = t; if (t) $('msg').scrollIntoView({block:'center'}); } };
  if (!reg && !window.jspdf?.jsPDF.API.autoTable) return di('El generador de PDF no cargó. Revisa la conexión y vuelve a abrir la página.');
  if (!dl) return di('La descarga no está disponible en esta vista. Abre la app con tu sesión de Claude iniciada.');
  try { const h = new Date(), f = [h.getFullYear(), h.getMonth() + 1, h.getDate()].map(x => String(x).padStart(2, '0')).join('-');
    if (reg) { const ids = new Set(casos.map(k => k.id)), copia = [...casos]; di('Preparando el Excel…'); await dl.save({filename:`valoranest-registro-${f}.xlsx`, data:await hacerExcel(copia, PASOS)}); leer(); escribir(casos.map(k => ids.has(k.id) ? {...k, exp:true} : k)); msg = ''; return pintar(); }
    if (vista === 'pac') { if (!inf) return di('La infografía se está preparando. Inténtalo en un momento.'); await dl.save({filename:`infografia-${norm(S.cod || 'paciente').replace(/[^a-z0-9]+/g, '-')}-${f}.${fmtP}`, data:fmtP === 'pdf' ? pacientePDF(inf) : await pacienteImagen(inf)}); return di(''); }
    const r = calc(); await dl.save({filename:`valoranest-${norm(S.cod || 'paciente').replace(/[^a-z0-9]+/g, '-')}-${f}.pdf`, data:hacerPDF(S, r.E, r.D, r.M, r.R).output('blob')}); di('');
  } catch (e) { di(e?.code === 'declined' ? 'Descarga cancelada.' : e?.code === 'rate_limited' ? 'Ya hay una descarga pendiente. Espera un momento.' : e?.code === 'host_unavailable' ? 'Esta app no puede guardar archivos. Abre el enlace en el navegador del celular.' : 'No se pudo generar o guardar el archivo. Revisa la conexión e inténtalo de nuevo.'); }
};
let conf = 0; $('reset').onclick = () => { if (!conf && Object.keys(S).length && !igual(actual())) { conf = setTimeout(() => { conf = 0; $('reset').textContent = 'Nuevo'; }, 4000); $('reset').textContent = '¿Borrar datos?'; return; } clearTimeout(conf); conf = 0; $('reset').textContent = 'Nuevo'; reg = false; temas = null; S = {}; paso = 0; intento = false; msg = ''; filtro = ''; pintar(1); };
$('tic').innerHTML = PASOS.map((_, i) => { const x = 36 + 217 * (i + 1) / PASOS.length; return `<path d="M${x} 14v8"/>`; }).join('');
const arrancar = d => { let g = d?.S ? d : null; if (!g) try { g = JSON.parse(sessionStorage.getItem('caso')); } catch {} if (g?.S) { S = g.S; paso = Math.min(g.paso | 0, PASOS.length); vista = g.vista || 'esc'; reg = !!g.reg; temas = g.temas || null; fmtP = g.fmtP || 'pdf'; } pintar(); };
window.claude?.hot?.snapshot(() => ({S, paso, vista, reg, temas, fmtP}));
if (window.claude?.hot?.ready) window.claude.hot.ready(arrancar); else arrancar(window.claude?.hot?.data);
window.claude?.use?.('downloads').then(x => { dl = x; }).catch(() => {});
// Fuera de Claude (por ejemplo, GitHub Pages) se usa la descarga normal del navegador
if (!window.claude) dl = {save:async ({filename, data}) => { const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])), l = document.createElement('a'); l.href = u; l.download = filename; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4); }};
}
