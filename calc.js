// Motor de cálculo: funciones puras sobre el estado S (respuestas del cuestionario).
const TIPOS = [
 // id, nombre, región ARISCAT (p/u/t), intraperitoneal, especialidad SORT de alto riesgo, RCRI alto riesgo, vascular
 ['sup','Superficial, mama, oftalmología o piel','p'],['cyc','Cabeza, cuello u ORL','p'],['neuro','Neurocirugía craneal','p'],
 ['col','Columna','p'],['tor','Torácica','t',0,1,1],['aor','Vascular mayor suprainguinal abierta','u',0,1,1,1],
 ['vper','Vascular periférica infrainguinal o carotídea','p',0,1,0,1],['endo','Endovascular','p',0,1,0,1],
 ['abs','Abdominal alta (vesícula, estómago, hígado, páncreas)','u',1,1,1],['abi','Abdominal baja o colorrectal','p',1,1,1],
 ['her','Hernia o pared abdominal','p',0,1,0],['gin','Ginecológica intraabdominal','p',1,0,1],['uro','Urológica mayor intraabdominal','p',1,0,1],
 ['ure','Urológica endoscópica o ginecológica menor','p'],['art','Reemplazo electivo de cadera o rodilla','p'],
 ['fcad','Fractura de cadera, pelvis o pierna','p'],['asc','Artroscopia','p'],['ort','Otra cirugía ortopédica','p']];
const tipo = S => { const t = TIPOS.find(x => x[0] === S.tipo) || []; return {n:t[1],reg:t[2],perit:!!t[3],sort:!!t[4],rcri:!!t[5],vasc:!!t[6]}; };
const DASI = [['d1','¿Puede cuidarse solo: comer, vestirse, bañarse, usar el baño?',2.75],['d2','¿Puede caminar dentro de la casa?',1.75],
 ['d3','¿Puede caminar una o dos cuadras en plano?',2.75],['d4','¿Puede subir un piso de escaleras o una loma?',5.5],['d5','¿Puede correr una distancia corta?',8],
 ['d6','¿Puede hacer oficio liviano, como sacudir o lavar platos?',2.7],['d7','¿Puede hacer oficio moderado, como aspirar, barrer o cargar mercado?',3.5],
 ['d8','¿Puede hacer oficio pesado, como trapear a fondo o mover muebles?',8],['d9','¿Puede hacer trabajo de jardín, como rastrillar o podar?',4.5],
 ['d10','¿Puede tener relaciones sexuales?',5.25],['d11','¿Puede hacer actividad recreativa moderada, como bailar o tenis de dobles?',6],
 ['d12','¿Puede hacer deporte intenso, como nadar, fútbol o tenis individual?',7.5]];
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };

function contexto(S) {
  const age = num(S.edad), tbw = num(S.peso), h = num(S.talla), F = S.sexo === 'F';
  const hb = num(S.hb), cr = num(S.cr), spo2 = num(S.spo2);
  const bmi = tbw / (h / 100) ** 2;
  const ibw0 = (F ? 45.5 : 50) + 0.906 * (h - 152.4);           // Devine
  const pbw = Math.max(ibw0, 30);
  const ibw = Math.min(pbw, tbw);                                // nunca mayor que el real
  const lbw = Math.min(9270 * tbw / ((F ? 8780 : 6680) + (F ? 244 : 216) * bmi), tbw); // Janmahasatian
  const abw = tbw > ibw ? ibw + 0.4 * (tbw - ibw) : tbw;
  const k = F ? .7 : .9, a = F ? -.241 : -.302;
  const egfr = cr ? 142 * Math.min(cr / k, 1) ** a * Math.max(cr / k, 1) ** -1.2 * .9938 ** age * (F ? 1.012 : 1) : null;
  const wcg = tbw > 1.2 * ibw ? abw : ibw;
  const crcl = cr ? (140 - age) * wcg / (72 * cr) * (F ? .85 : 1) : null;
  const hm = h / 100;
  const vst = 1000 * (F ? .3561 * hm ** 3 + .03308 * tbw + .1833 : .3669 * hm ** 3 + .03219 * tbw + .6041);
  const metaHb = S.isq || S.ic ? 8 : 7;
  const psp = hb && hb > metaHb ? vst * (hb - metaHb) / hb : null;
  const asa = +S.asa || 1, cfs = +S.cfs || 0;
  const frail = ['f1','f2','f3','f4','f5'].filter(i => S[i] === 's').length;
  const fragil = frail >= 3 || cfs >= 5;
  const reducir = age >= 65 || asa >= 4 || fragil;
  const mac = m => m * 10 ** (-.00269 * (age - 40));
  return {S,age,tbw,h,F,hb,cr,spo2,bmi,ibw,pbw,lbw,abw,egfr,crcl,vst,metaHb,psp,asa,cfs,frail,fragil,reducir,mac,
    asc:Math.sqrt(h * tbw / 3600), T:tipo(S), urg:S.urg !== 'e' , emer:S.urg === 'u' || S.urg === 'i', renalMal:crcl !== null && crcl < 30 || !!S.dial};
}

// Cada escala: {id,g,n,v,r (0 bajo,1 medio,2 alto,null sin dato),d,det[],rec[],falta[],ref}
function escalas(S) {
  const c = contexto(S), {age, T} = c, out = [];
  const suma = items => { const on = items.filter(i => i[1]); return [on.reduce((a, i) => a + i[2], 0), on.map(i => `${i[0]} (${String(i[2]).replace('.', ',')})`)]; };
  const add = o => out.push({det:[],rec:[],falta:[],...o});

  // Capacidad funcional
  const dasi = DASI.reduce((a, d) => a + (S[d[0]] === 's' ? d[2] : 0), 0), mets = (.43 * dasi + 9.6) / 3.5;
  add({id:'dasi',g:'Capacidad funcional',n:'DASI',v:dasi.toFixed(1).replace('.', ',') + ' / 58,2',r:dasi <= 34 ? 2 : 0,
    d:(dasi <= 34 ? 'Capacidad funcional pobre (DASI ≤ 34)' : 'Capacidad funcional adecuada (DASI > 34)') + `, unos ${mets.toFixed(1).replace('.', ',')} METs estimados`,
    rec:dasi <= 34 ? ['Considerar prehabilitación si la cirugía da espera.'] : [],ref:'Hlatky 1989; AHA/ACC 2024'});

  // Fragilidad
  add({id:'frail',g:'Fragilidad',n:'FRAIL',v:c.frail + ' / 5',r:c.frail >= 3 ? 2 : c.frail ? 1 : 0,d:c.frail >= 3 ? 'Frágil' : c.frail ? 'Prefrágil' : 'Robusto',
    rec:c.frail >= 3 ? ['Valoración geriátrica, optimización nutricional y prehabilitación.','Discutir metas de cuidado.'] : [],ref:'Morley 2012'});
  if (age >= 65) add({id:'cfs',g:'Fragilidad',n:'Escala clínica de fragilidad (CFS)',v:c.cfs ? c.cfs + ' / 9' : 'Sin dato',r:c.cfs ? (c.cfs >= 5 ? 2 : c.cfs === 4 ? 1 : 0) : null,
    d:!c.cfs ? 'No se calificó' : c.cfs >= 5 ? 'Vive con fragilidad (CFS ≥ 5)' : c.cfs === 4 ? 'Fragilidad muy leve o vulnerable' : 'Sin fragilidad',falta:c.cfs ? [] : ['CFS'],ref:'Rockwood 2005, versión 2020'});

  // Global
  const asaB = {3:1.411,4:2.388,5:4.081}[c.asa] || 0, urB = {x:1.236,u:1.657,i:2.452}[S.urg] || 0;
  const lp = -7.366 + asaB + urB + (T.sort ? .712 : 0) + (S.sev === '4' ? .381 : 0) + (S.cancer ? .667 : 0) + (age >= 80 ? 1.591 : age >= 65 ? .777 : 0);
  const sort = 100 / (1 + Math.exp(-lp));
  add({id:'sort',pct:sort,g:'Riesgo global',n:'SORT, mortalidad a 30 días',v:sort < .1 ? '< 0,1 %' : sort.toFixed(sort < 10 ? 2 : 1).replace('.', ',') + ' %',r:sort >= 5 ? 2 : sort >= 1 ? 1 : 0,
    d:sort >= 5 ? 'Riesgo alto (≥ 5 %)' : sort >= 1 ? 'Riesgo intermedio (1 a 5 %)' : 'Riesgo bajo (< 1 %)',
    rec:sort >= 5 ? ['Definir cama de UCI o cuidado intermedio postoperatorio.'] : [],ref:'Protopapa 2014'});

  // Cardiovascular
  const alta = +S.sev >= 3 || T.rcri || S.tipo === 'fcad';
  let [r1, d1] = suma([['Cirugía de alto riesgo',T.rcri,1],['Cardiopatía isquémica',S.isq,1],['Falla cardiaca',S.ic,1],['ACV o AIT',S.acv,1],['Diabetes con insulina',S.dmi,1],['Creatinina > 2 mg/dL',c.cr > 2,1]]);
  add({id:'rcri',pct:[3.9,6,10.1][r1] || 15,g:'Cardiovascular',n:'RCRI (Lee)',v:r1 + ' / 6',r:r1 >= 2 ? 2 : r1,d:`Infarto, paro o muerte cardiaca a 30 días: ${['3,9','6,0','10,1'][r1] || '15,0'} %`,det:d1,falta:c.cr ? [] : ['creatinina'],ref:'Lee 1999; tasas CCS 2017'});
  const hc = S.isq || S.ic || S.fa || S.valv;
  let [r2, d2] = suma([['Enfermedad cardiaca',hc,1],['Angina o disnea',S.sint || S.sca,1],['Edad ≥ 75',age >= 75,1],['Hemoglobina < 12',c.hb !== null && c.hb < 12,1],['Cirugía vascular',T.vasc,1],['Cirugía de emergencia',c.emer,1]]);
  add({id:'aub',g:'Cardiovascular',n:'AUB-HAS2',v:r2 + ' / 6',r:r2 > 3 ? 2 : r2 >= 2 ? 1 : 0,d:'Riesgo ' + (r2 > 3 ? 'alto' : r2 >= 2 ? 'intermedio' : 'bajo') + ' de muerte, infarto o ACV a 30 días',det:d2,falta:c.hb ? [] : ['hemoglobina'],ref:'Dakik 2019'});
  const bnp = num(S.bnp), bAlto = bnp !== null && bnp >= (S.bnpt === 'nt' ? 300 : 92);
  let via, vr, vrec = [];
  if (S.urg === 'i') { via = 'Emergencia: proceder a cirugía con manejo y monitoría según el riesgo'; vr = 1; }
  else if (S.sca) { via = 'Síndrome coronario agudo o condición cardiaca inestable: evaluar y tratar antes de cirugía no emergente'; vr = 2; }
  else if (!alta) { via = 'Cirugía de bajo riesgo: proceder sin más estudio cardiaco'; vr = 0; }
  else if (dasi > 34) { via = 'Cirugía de riesgo elevado con buena capacidad funcional: proceder'; vr = 0; }
  else if (r1 === 0 && r2 < 2 && !hc && !S.sint) { via = 'Capacidad funcional pobre, sin otros predictores cardiacos: es razonable proceder'; vr = 1; }
  else { via = 'Riesgo elevado con capacidad funcional pobre: considerar biomarcadores, y prueba de estrés solo si cambia la conducta'; vr = 2;
    vrec.push(bnp === null ? 'Considerar BNP o NT-proBNP preoperatorio.' : bAlto ? 'Péptido natriurético elevado: vigilar troponina 24 a 72 h y considerar ecocardiograma.' : 'Péptido natriurético no elevado: es razonable proceder.'); }
  if (S.valv) vrec.push('Valvulopatía moderada o severa: ecocardiograma si no hay uno en el último año o si cambió la clínica.');
  if (S.sint) vrec.push('Disnea o angina: aclarar la causa antes de cirugía electiva.');
  add({id:'aha',g:'Cardiovascular',n:'Ruta de decisión cardiaca',v:['Proceder','Con precaución','Evaluar'][vr],r:vr,d:via,rec:vrec,ref:'Resumen de AHA/ACC 2024; puntos de corte de péptidos CCS 2017'});
  if (S.fa) { const [x, dx] = suma([['Falla cardiaca',S.ic,1],['Hipertensión',S.hta,1],['Edad ≥ 75',age >= 75,2],['Edad 65 a 74',age >= 65 && age < 75,1],['Diabetes',S.dmo || S.dmi,1],['ACV o AIT',S.acv,2],['Enfermedad vascular',S.isq || S.eap,1],['Sexo femenino',c.F,1]]);
    add({id:'cha',g:'Cardiovascular',n:'CHA₂DS₂-VASc',v:x + ' / 9',r:x >= 7 ? 2 : x >= 2 ? 1 : 0,d:'Riesgo embólico por fibrilación auricular' + (x >= 7 || S.acv ? '. Discutir terapia puente caso a caso' : '. En general, sin terapia puente'),det:dx,ref:'Lip 2010'}); }

  // Pulmonar
  let [r3, d3] = suma([['Edad 51 a 80',age > 50 && age <= 80,3],['Edad > 80',age > 80,16],['SpO₂ 91 a 95 %',c.spo2 > 90 && c.spo2 <= 95,8],['SpO₂ ≤ 90 %',c.spo2 !== null && c.spo2 <= 90,24],['Infección respiratoria en el último mes',S.ira,17],['Hemoglobina ≤ 10',c.hb !== null && c.hb <= 10,11],['Incisión abdominal alta',T.reg === 'u',15],['Incisión intratorácica',T.reg === 't',24],['Duración 2 a 3 h',S.dur === '3',16],['Duración > 3 h',S.dur === '4',23],['Emergencia',c.emer,8]]);
  add({id:'ari',pct:r3 >= 45 ? 42.1 : r3 >= 26 ? 13.3 : 1.6,g:'Pulmonar',n:'ARISCAT',v:r3 + ' puntos',r:r3 >= 45 ? 2 : r3 >= 26 ? 1 : 0,d:'Complicaciones pulmonares: riesgo ' + (r3 >= 45 ? 'alto, 42,1 %' : r3 >= 26 ? 'intermedio, 13,3 %' : 'bajo, 1,6 %'),det:d3,
    falta:[c.spo2 === null && 'SpO₂',c.hb === null && 'hemoglobina'].filter(Boolean),
    rec:[r3 >= 26 && `Ventilación protectora: 6 a 8 mL/kg de peso predicho (${Math.round(6 * c.pbw)} a ${Math.round(8 * c.pbw)} mL), PEEP individualizada y reversión guiada por TOF ≥ 0,9.`,S.ira && !c.urg && 'Infección respiratoria reciente: valorar aplazar la cirugía electiva.',S.tab === 'a' && 'Recomendar cesación de tabaco.'].filter(Boolean),ref:'Canet 2010'});
  let [r4, d4] = suma([['Ronquido fuerte',S.ronca,1],['Cansancio diurno',S.cans,1],['Apneas observadas',S.apn,1],['Hipertensión',S.hta,1],['IMC > 35',c.bmi > 35,1],['Edad > 50',age > 50,1],['Cuello > 40 cm',S.cuello,1],['Sexo masculino',!c.F,1]]);
  add({id:'stop',g:'Pulmonar',n:'STOP-Bang',v:r4 + ' / 8',r:S.sahos || r4 >= 5 ? 2 : r4 >= 3 ? 1 : 0,d:(S.sahos ? 'Apnea del sueño ya diagnosticada' : 'Riesgo ' + (r4 >= 5 ? 'alto' : r4 >= 3 ? 'intermedio' : 'bajo') + ' de apnea obstructiva del sueño'),det:d4,
    rec:S.sahos || r4 >= 5 ? ['Analgesia ahorradora de opioides, vigilancia con oximetría continua y CPAP propio si lo usa.'] : [],ref:'Chung 2008 y 2016'});

  // Vía aérea
  const eg = ['va1','va2','va3','va4','va5','va6'].map(i => +S[i] || 0);
  const pe = c.tbw > 110 ? 2 : c.tbw >= 90 ? 1 : 0, e = eg.reduce((a, b) => a + b, 0) + pe;
  add({id:'egri',g:'Vía aérea',n:'El-Ganzouri',v:e + ' / 12',r:e >= 4 ? 2 : e >= 2 ? 1 : 0,d:e >= 4 ? 'Predice laringoscopia difícil (≥ 4)' : 'No predice laringoscopia difícil (< 4)',
    rec:e >= 4 || S.va6 === '2' ? ['Videolaringoscopio de primera línea, plan escrito y carro de vía aérea difícil. Valorar intubación despierto.'] : [],ref:'El-Ganzouri 1996'});

  // Delirium y cognición: conteo de factores, no puntaje validado
  const mc = S.mc1 !== undefined && S.mc1 !== '' && S.mc1 !== 'x' && S.mc2 !== undefined && S.mc2 !== '' ? +S.mc1 + +S.mc2 : null, cog = S.demen || mc !== null && mc < 3;
  if (mc !== null) add({id:'mini',g:'Delirium y cognición',n:'Mini-Cog',v:mc + ' / 5',r:mc < 3 ? 2 : 0,d:mc < 3 ? 'Tamizaje positivo para deterioro cognitivo' : 'Tamizaje negativo',ref:'Borson 2000'});
  const fd = [['Edad ≥ 65',age >= 65],['Deterioro cognitivo',cog],['Delirium previo',S.delp],['Fragilidad',c.fragil],['ACV o AIT',S.acv],['Déficit visual o auditivo',S.sens],['Alcohol en exceso',S.oh],['Depresión',S.depre],['Benzodiacepinas crónicas',S.bzd],['Desnutrición o baja de peso',S.f5 === 's'],['Anemia',c.hb !== null && c.hb < (c.F ? 12 : 13)],['ASA ≥ III',c.asa >= 3],['Cirugía urgente',c.urg],['Cirugía mayor o > 3 h',+S.sev >= 3 || S.dur === '4'],['Fractura de cadera',S.tipo === 'fcad']].filter(x => x[1]).map(x => x[0]);
  const rd = cog || S.delp || age >= 65 && fd.length >= 4 ? 2 : fd.length >= 2 ? 1 : 0;
  add({id:'del',g:'Delirium y cognición',n:'Delirium postoperatorio',v:fd.length + (fd.length === 1 ? ' factor' : ' factores'),r:rd,d:'Riesgo estimado ' + ['bajo','intermedio','alto'][rd] + '. Conteo de factores de riesgo, no es un puntaje validado',det:fd,
    rec:rd ? ['Evitar benzodiacepinas, meperidina y anticolinérgicos centrales.','Profundidad anestésica guiada por EEG, analgesia multimodal; valorar dexmedetomidina.','Tamizar con CAM, 4AT o Nu-DESC desde recuperación. Devolver gafas y audífonos, cuidar el sueño.'] : [],ref:'Factores según guía ESAIC 2024'});
  const fc = [['Edad ≥ 60',age >= 60],['Edad ≥ 70',age >= 70],['Deterioro cognitivo previo',cog],['Baja escolaridad',S.esc],['ACV o AIT',S.acv],['Diabetes',S.dmo || S.dmi],['Fragilidad',c.fragil],['Alcohol en exceso',S.oh],['Riesgo alto de delirium',rd === 2],['Cirugía mayor o > 3 h',+S.sev >= 3 || S.dur === '4']].filter(x => x[1]).map(x => x[0]);
  const rc = cog || age >= 60 && fc.length >= 4 ? 2 : fc.length >= 2 ? 1 : 0;
  add({id:'pocd',g:'Delirium y cognición',n:'Déficit cognitivo postoperatorio',v:fc.length + (fc.length === 1 ? ' factor' : ' factores'),r:rc,d:'Riesgo estimado ' + ['bajo','intermedio','alto'][rc] + '. Conteo de factores de riesgo, no es un puntaje validado',det:fc,
    rec:rc ? ['Dejar registro cognitivo basal (Mini-Cog o MoCA) y repetir en el control.','Informar al paciente y la familia. Evitar hipotensión, hipotermia e hipoxemia.'] : [],ref:'Nomenclatura Evered 2018'});

  // Trombosis
  const lap = S.abor !== 'a', larga = S.dur !== '1', art = S.tipo === 'art';
  let [r5, d5] = suma([['Edad 41 a 60',age >= 41 && age <= 60,1],['Edad 61 a 74',age >= 61 && age <= 74,2],['Edad ≥ 75',age >= 75,3],['Artroplastia electiva',art,5],['Fractura de cadera, pelvis o pierna',S.tipo === 'fcad' || S.cfx,5],
    ['Cirugía artroscópica',S.tipo === 'asc',2],[lap ? 'Laparoscopia > 45 min' : 'Cirugía > 45 min',!art && S.tipo !== 'asc' && larga,2],['Cirugía menor',!art && S.tipo !== 'asc' && !larga,1],['IMC > 25',c.bmi > 25,1],
    ['Cirugía mayor hace < 1 mes',S.ccx,1],['Várices',S.cvar,1],['Edema de piernas',S.cede,1],['Enfermedad inflamatoria intestinal',S.ceii,1],['Infarto agudo',S.ciam,1],['Falla cardiaca hace < 1 mes',S.cic,1],['Sepsis hace < 1 mes',S.sepsis,1],['Neumonía o enfermedad pulmonar grave < 1 mes',S.cneu,1],['EPOC',S.epoc,1],['Reposo en cama actual',S.crep && !S.crep72,1],['Anticonceptivos o terapia hormonal',S.caco,1],['Pérdidas gestacionales recurrentes',S.cabo,1],['Embarazo o posparto',S.cemb,1],
    ['Cáncer',S.cancer,2],['Cama > 72 h',S.crep72,2],['Yeso o inmovilizador',S.cyes,2],['Catéter venoso central',S.ccvc,2],['TVP o TEP previos',S.ctev,3],['Historia familiar de TEV',S.cfam,3],['Trombofilia',S.ctro,3],['HIT',S.chit,3],['ACV hace < 1 mes',S.cacv,5],['Trauma múltiple < 1 mes',S.ctra,5],['Lesión medular < 1 mes',S.clm,5]]);
  add({id:'cap',pct:r5 >= 5 ? 6 : r5 >= 3 ? 3 : r5 >= 1 ? 1.5 : .4,g:'Trombosis',n:'Caprini 2005',v:r5 + ' puntos',r:r5 >= 5 ? 2 : r5 >= 3 ? 1 : 0,d:r5 >= 5 ? 'Riesgo alto, cerca de 6 % de TEV sin profilaxis' : r5 >= 3 ? 'Riesgo moderado, cerca de 3 % sin profilaxis' : r5 >= 1 ? 'Riesgo bajo, cerca de 1,5 % sin profilaxis' : 'Riesgo muy bajo, < 0,5 %',det:d5,
    rec:[r5 >= 5 ? 'Profilaxis farmacológica más compresión neumática. En cáncer abdominopélvico, valorar extender a 4 semanas.' : r5 >= 3 ? 'Profilaxis farmacológica o compresión neumática.' : r5 >= 1 ? 'Compresión neumática mecánica.' : 'Deambulación temprana.',r5 >= 3 && 'Si el riesgo de sangrado es alto, solo compresión neumática hasta que baje.',S.chit && 'HIT: no usar heparinas.'].filter(Boolean),ref:'Caprini 2005; bandas ACCP 2012'});

  // Renal
  const [r6, d6] = suma([['Edad ≥ 56',age >= 56,1],['Sexo masculino',!c.F,1],['Falla cardiaca activa',S.ic,1],['Ascitis',S.asci,1],['Hipertensión',S.hta,1],['Emergencia',c.emer,1],['Cirugía intraperitoneal',T.perit,1],['Creatinina > 1,2',c.cr > 1.2,1],['Diabetes en tratamiento',S.dmo || S.dmi,1]]);
  if (!S.dial) add({id:'aki',pct:r6 >= 6 ? 8.9 : [.2,.2,.2,.8,1.8,3.3][r6],g:'Renal',n:'Índice de lesión renal aguda (GSAKI)',v:r6 + ' / 9',r:r6 >= 5 ? 2 : r6 >= 3 ? 1 : 0,d:'Clase ' + (r6 >= 6 ? 'V, 8,9 %' : r6 === 5 ? 'IV, 3,3 %' : r6 === 4 ? 'III, 1,8 %' : r6 === 3 ? 'II, 0,8 %' : 'I, 0,2 %') + ' de lesión renal aguda',det:d6,falta:c.cr ? [] : ['creatinina'],rec:r6 >= 4 ? ['Evitar AINE y otros nefrotóxicos, mantener PAM ≥ 65 mmHg.'] : [],ref:'Kheterpal 2009'});

  // NVPO
  const [r7, d7] = suma([['Sexo femenino',c.F,1],['No fumador',S.tab !== 'a',1],['NVPO o cinetosis',S.nvpo,1],['Opioides postoperatorios',S.opi === 's',1]]);
  add({id:'apf',pct:[10,20,40,60,80][r7],g:'Náusea y vómito',n:'Apfel',v:r7 + ' / 4',r:r7 >= 3 ? 2 : r7 === 2 ? 1 : 0,d:`Probabilidad de NVPO cercana a ${[10,20,40,60,80][r7]} %`,det:d7,rec:[r7 >= 3 ? 'Profilaxis con 3 a 4 intervenciones: dexametasona, ondansetrón y otra clase, con TIVA.' : r7 >= 1 ? 'Profilaxis con 2 intervenciones.' : 'Profilaxis según criterio clínico.'],ref:'Apfel 1999; consenso 2020'});
  out.forEach(o => { if (o.v === '1 puntos') o.v = '1 punto'; });
  return {c,out};
}

const MEDS = [['mbb','Betabloqueador'],['mest','Estatina'],['mieca','IECA o ARA II'],['mdiu','Diurético'],['masa','Ácido acetilsalicílico'],['mclo','Clopidogrel'],['mtic','Ticagrelor'],['mpra','Prasugrel'],
 ['mwar','Warfarina'],['mxa','Apixabán o rivaroxabán'],['mdab','Dabigatrán'],['mhbp','Heparina de bajo peso molecular'],['msglt','iSGLT2 (dapagliflozina, empagliflozina)'],['mglp','GLP-1 (semaglutida, liraglutida, tirzepatida)'],['mmet','Metformina'],['mins','Insulina'],
 ['mcor','Corticoide crónico'],['misrs','ISRS, IRSN o linezolid'],['mimao','IMAO'],['mopi','Opioide crónico'],['bzd','Benzodiacepina crónica']];
function medicacion(S) {
  const c = contexto(S), cr = c.crcl, R = {
  mbb:'Continuar, incluso el día de la cirugía. No iniciarlo el mismo día.',mest:'Continuar sin interrupción.',
  mieca:'Omitir 24 h antes si la cirugía es de riesgo elevado y la presión está controlada. En falla cardiaca con FE reducida es razonable continuar. Reiniciar pronto.',
  mdiu:'Omitir la mañana de cirugía, salvo sobrecarga de volumen. Revisar potasio.',
  masa:'Continuar si tiene stent coronario o prevención secundaria y el riesgo de sangrado lo permite. En prevención primaria, suspender 7 días. No contraindica el neuroeje por sí solo.',
  mclo:'Suspender 5 a 7 días antes. Neuroeje: 5 a 7 días. Con stent reciente, no suspender sin cardiología.',mtic:'Suspender 3 a 5 días antes. Neuroeje: 5 a 7 días. Con stent reciente, no suspender sin cardiología.',mpra:'Suspender 7 a 10 días antes, igual para neuroeje. Con stent reciente, no suspender sin cardiología.',
  mwar:'Suspender 5 días antes y verificar INR el día previo. Neuroeje: INR normal. Terapia puente solo si el riesgo trombótico es muy alto, como válvula mecánica mitral.',
  mxa:'Suspender 1 día antes si el riesgo de sangrado es bajo o 2 días si es alto. Neuroeje: 72 h en dosis terapéutica; en dosis baja, 36 h apixabán y 24 h rivaroxabán.' + (cr !== null && cr < 30 ? ' Con CrCl < 30, prolongar el intervalo y considerar nivel anti-Xa.' : ''),
  mdab:(cr === null ? 'Sin creatinina no se puede definir el intervalo. ' : cr >= 50 ? 'Suspender 1 día antes si el riesgo de sangrado es bajo o 2 días si es alto. ' : 'Con CrCl < 50, suspender 2 días antes si el riesgo es bajo o 4 días si es alto. ') + 'Neuroeje: 72 h con CrCl ≥ 80, 96 h entre 50 y 79, 120 h entre 30 y 49; evitar si es < 30.',
  mhbp:'Neuroeje: 12 h desde dosis profiláctica, 24 h desde dosis terapéutica.' + (c.renalMal ? ' Con falla renal severa, prolongar el intervalo.' : ''),
  msglt:'Suspender 3 días antes (4 si es ertugliflozina). Si la cirugía es urgente, vigilar cetonas y gases: puede haber cetoacidosis con glucemia normal.',
  mglp:'Individualizar: con síntomas gastrointestinales, fase de escalamiento o dosis altas, dieta líquida 24 h y ecografía gástrica o inducción de secuencia rápida. Si se decide suspender: una semana en los semanales, el mismo día en los diarios.',
  mmet:'Omitir el día de la cirugía. Suspender si hay contraste con TFG < 30 o riesgo de lesión renal.',mins:'Basal: 75 a 80 % de la dosis. Omitir la prandial en ayuno. Glucometría cada 1 a 2 h, meta 100 a 180 mg/dL.',
  mcor:'Continuar la dosis habitual. Con ≥ 5 mg de prednisona al día por más de 3 semanas, valorar hidrocortisona de estrés.',misrs:'Continuar ISRS e IRSN. Evitar meperidina, tramadol y azul de metileno por síndrome serotoninérgico.',
  mimao:'Discutir con psiquiatría. Contraindicadas meperidina y tramadol; usar vasopresores directos en dosis bajas.',mopi:'Continuar la dosis basal, incluso el día de cirugía. Analgesia multimodal y regional.',bzd:'No suspender de forma abrupta por riesgo de abstinencia. No agregar dosis nuevas en el adulto mayor.'};
  const r = MEDS.filter(m => S[m[0]]).map(m => [m[1], R[m[0]]]);
  if (r.length && c.urg) r.unshift(['Cirugía no electiva', 'Los tiempos de suspensión pueden no ser aplicables: individualizar, medir efecto residual si se puede y considerar reversión.']);
  return r;
}
if (typeof module !== 'undefined') module.exports = {TIPOS,DASI,MEDS,num,contexto,escalas,medicacion,tipo};
