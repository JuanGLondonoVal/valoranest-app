/* FisioEstesio — Circulación coronaria */
(function () {
  const { h, sv, num, p: P, ul: UL, txt, slider, anim, vive, escala, mets } = FE;
  const M = FE.motor;

  // R en mmHg·min/mL; flujo en mL/min
  const RMIN = 0.10, RBAS = 0.24, QBAS = 250;
  const B = { hr: 70, rsvr: 1.05, pla: 6, emax: 2.6, beta: 0.030, est: 0, dem: 1, dil: 0 };

  const ESC = [
    ['Basal', {}, 'Flujo coronario izquierdo ~250 mL/min, con el 80 % en diástole. La reserva coronaria permite multiplicar el flujo por cuatro.'],
    ['Taquicardia 130', { hr: 130, dem: 1.9, rsvr: 0.9 }, 'Doble castigo: más demanda y menos tiempo diastólico. El subendocardio es el primero en quedarse sin reserva.'],
    ['Estenosis 70 %', { est: 70 }, 'La autorregulación dilata las arteriolas para mantener el flujo en reposo: la estenosis no duele todavía, pero la reserva ya está gastada. Es el paciente que se isquemia al taquicardizar.'],
    ['Estenosis 90 %', { est: 90 }, 'La resistencia fija domina: ni con máxima vasodilatación se mantiene el flujo basal. Isquemia subendocárdica en reposo.'],
    ['Hipotensión diastólica', { rsvr: 0.62, hr: 95, dem: 1.2 }, 'Vasoplejía o anestesia profunda: la presión que empuja sangre al miocardio en diástole cae. Con estenosis, cada mmHg de PAD cuenta.'],
    ['Estenosis aórtica con HVI', { emax: 3.6, beta: 0.05, pla: 16, rsvr: 1.3, dem: 1.6 }, 'Masa aumentada (más demanda), presión intramiocárdica alta y PTDVI elevada que estrangula el subendocardio desde dentro. Se isquemia sin coronarias enfermas.'],
    ['Insuficiencia aórtica', { rsvr: 0.72, pla: 12, hr: 88, dem: 1.3 }, 'La presión diastólica baja reduce la presión de perfusión justo cuando el ventrículo dilatado necesita más flujo.'],
    ['Demanda alta (dolor, despertar)', { hr: 110, rsvr: 1.25, dem: 2.2 }, 'Descarga simpática: sube frecuencia, presión y contractilidad. Es el momento de mayor riesgo de isquemia perioperatoria junto con la extubación.'],
    ['Vasodilatador (robo coronario)', { est: 80, dil: 1 }, 'Un vasodilatador arteriolar (adenosina, nitroprusiato, dipiridamol) dilata el lecho sano, que ya roba el flujo del territorio con estenosis, porque este último ya estaba dilatado al máximo. Ese es el principio de la prueba de estrés farmacológico… y del robo en el quirófano.'],
    ['Bradicardia con β-bloqueo', { hr: 52, dem: 0.75, emax: 2.0 }, 'Más diástole y menos demanda: la mejor maniobra antiisquémica disponible en el quirófano, siempre que el gasto lo permita.']
  ];

  // presiones medias de empuje por capa, a partir del simulador cardiaco
  function kappas(p) {
    const s = M.simular({ hr: p.hr, rsvr: p.rsvr, pla: p.pla, emax: p.emax, beta: p.beta });
    const r = s.reg, n = r.t.length, fEndo = 1.0, fEpi = 0.22;
    const dp = (i, f) => Math.max(0, r.pao[i] - Math.max(f * r.plv[i], 4 * f));
    let kEndo = 0, kEpi = 0;
    for (let i = 0; i < n; i++) { kEndo += dp(i, fEndo); kEpi += dp(i, fEpi); }
    return { s, r, n, kEndo: kEndo / n, kEpi: kEpi / n, dp, fEndo, fEpi };
  }

  // resistencia de la estenosis, calibrada para que 70 % deje la reserva en ~2× y 90 % la agote
  const QOBJ = QBAS / 2;              // flujo objetivo por capa
  const REF = kappas(B);
  const R_ARTERIOLAR = REF.kEndo / (QOBJ * 1.12);   // resistencia arteriolar en reposo
  const R_MIN = R_ARTERIOLAR / 4;                   // reserva basal de 4×
  const rEstDe = est => R_ARTERIOLAR * 0.028 * (Math.pow(1 / Math.max(0.05, 1 - est / 100), 2) - 1);

  function calc(p) {
    const k = kappas(p), r = k.r, n = k.n;
    const rEst = rEstDe(p.est);
    const dEndo = p.dem * 1.12, dEpi = p.dem * 0.92;
    const piso = rEst + R_MIN;
    const rTotEndo = p.dil ? piso : Math.max(piso, k.kEndo / (QOBJ * dEndo));
    const rTotEpi = p.dil ? piso : Math.max(piso, k.kEpi / (QOBJ * dEpi));
    const qEndo = k.kEndo / rTotEndo, qEpi = k.kEpi / rTotEpi, q = qEndo + qEpi;
    const qMax = k.kEndo / piso + k.kEpi / piso;
    const cfr = (k.kEndo / piso) / Math.max(1, qEndo);   // reserva del subendocardio
    const pa = k.s.m.map;
    const grad = k.kEndo * rEst / rTotEndo;                    // caída de presión en reposo
    const ffr = Math.max(0.05, (pa - k.kEndo * rEst / piso) / pa);  // con vasodilatación máxima
    const arr = [];
    let diasFlujo = 0, total = 0;
    for (let i = 0; i < n; i++) {
      const e = k.dp(i, k.fEndo) / rTotEndo, p2 = k.dp(i, k.fEpi) / rTotEpi;
      arr.push({ endo: e, epi: p2 });
      total += e + p2;
      if (r.qa[i] === 0 && r.plv[i] < 20) diasFlujo += e + p2;
    }
    return {
      s: k.s, arr, q, qEndo, qEpi, cfr, grad, ffr, rEst, rTot: rTotEndo,
      endoEpi: (qEndo / Math.max(1, qEpi)) / 1.22,
      pctDias: 100 * diasFlujo / Math.max(1, total),
      map: k.s.m.map, dbp: k.s.m.dbp, edp: k.s.m.edp, ppc: k.s.m.ppc, tdias: k.s.m.tdias,
      dem: p.dem, rpp: k.s.m.rpp, est: p.est,
      agotada: rTotEndo <= piso + 1e-9
    };
  }

  /* ---- trazados: presiones y flujo coronario fásico ---- */
  function trazos() {
    const W = 740, H = 400, x0 = 56, x1 = 726;
    const g = sv('svg', { class: 'fig', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Presiones y flujo coronario fásico' });
    const mk = (t, a, pa) => { const e = sv(t, a); (pa || g).append(e); return e; };
    const yP = escala(0, 160, 200, 26), yQ = escala(0, 700, 368, 236);
    [[26, 200, 'Presión (mmHg)'], [236, 368, 'Flujo coronario izquierdo (mL/min)']].forEach(([a, b, t]) => {
      mk('line', { x1: x0, y1: b, x2: x1, y2: b, stroke: 'var(--line)' });
      mk('text', { x: x0, y: a - 6, fill: 'var(--mut)', 'font-size': 12.5 }).append(document.createTextNode(t));
    });
    [40, 80, 120].forEach(v => {
      mk('line', { x1: x0, y1: yP(v), x2: x1, y2: yP(v), stroke: 'var(--line)', opacity: .3 });
      mk('text', { x: x0 - 6, y: yP(v) + 4, fill: 'var(--mut)', 'font-size': 11, 'text-anchor': 'end' }).append(document.createTextNode(v));
    });
    [200, 400, 600].forEach(v => {
      mk('line', { x1: x0, y1: yQ(v), x2: x1, y2: yQ(v), stroke: 'var(--line)', opacity: .3 });
      mk('text', { x: x0 - 6, y: yQ(v) + 4, fill: 'var(--mut)', 'font-size': 11, 'text-anchor': 'end' }).append(document.createTextNode(v));
    });
    const cPao = mk('path', { fill: 'none', stroke: 'var(--art)', 'stroke-width': 2.2 });
    const cPlv = mk('path', { fill: 'none', stroke: 'var(--warn)', 'stroke-width': 2.2 });
    const cEndo = mk('path', { fill: 'none', stroke: 'var(--ven)', 'stroke-width': 2.8 });
    const cEpi = mk('path', { fill: 'none', stroke: 'var(--vol)', 'stroke-width': 2.2 });
    const gS = mk('g', {});
    const cur = mk('line', { y1: 26, y2: 368, stroke: 'var(--ink)', 'stroke-width': 1.5, opacity: .8 });
    mk('text', { x: x1, y: 390, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'end' }).append(document.createTextNode('dos latidos'));

    g.pinta = c => {
      const r = c.s.reg, n = r.t.length, T = c.s.T, x = escala(0, 2 * T, x0, x1);
      const lin = (f, y) => { let d = ''; for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) d += (d ? 'L' : 'M') + x(k * T + r.t[i]).toFixed(1) + ' ' + y(f(i)).toFixed(1); return d; };
      cPao.setAttribute('d', lin(i => r.pao[i], yP));
      cPlv.setAttribute('d', lin(i => r.plv[i], yP));
      cEndo.setAttribute('d', lin(i => c.arr[i].endo, yQ));
      cEpi.setAttribute('d', lin(i => c.arr[i].epi, yQ));
      // sombrea la sístole
      gS.textContent = '';
      let ini = -1;
      for (let i = 0; i < n; i++) {
        if (r.qa[i] > 0 && ini < 0) ini = i;
        if ((r.qa[i] === 0 || i === n - 1) && ini >= 0) {
          for (let k = 0; k < 2; k++) mk('rect', {
            x: x(k * T + r.t[ini]), y: 26, width: Math.max(1, x(r.t[i]) - x(r.t[ini])), height: 342,
            fill: 'var(--art)', opacity: .07
          }, gS);
          mk('text', { x: x(r.t[ini]) + 4, y: 40, fill: 'var(--art)', 'font-size': 11 }, gS).append(document.createTextNode('sístole'));
          ini = -1;
        }
      }
      g.mueve = t => { const q = x(t % (2 * T)); cur.setAttribute('x1', q); cur.setAttribute('x2', q); };
      g.mueve(0);
    };
    return g;
  }

  /* ---- corazón con árbol coronario y capas ---- */
  function arbol() {
    const g = sv('svg', { class: 'fig', viewBox: '0 0 320 300', role: 'img', 'aria-label': 'Árbol coronario y capas del miocardio' });
    const mk = (t, a) => { const e = sv(t, a); g.append(e); return e; };
    mk('path', { d: 'M160 44 C104 44 74 84 80 132 C86 190 118 252 160 286 C202 252 234 190 240 132 C246 84 216 44 160 44 Z', fill: 'var(--pan2)', stroke: 'var(--line)', 'stroke-width': 2 });
    const epi = mk('ellipse', { cx: 160, cy: 168, rx: 62, ry: 76, fill: 'var(--vol)', opacity: .18 });
    const endo = mk('ellipse', { cx: 160, cy: 168, rx: 34, ry: 46, fill: 'var(--ven)', opacity: .3 });
    const lad = mk('path', { d: 'M160 48 L160 96 C150 140 146 200 150 258', fill: 'none', stroke: 'var(--art)', 'stroke-width': 5, 'stroke-linecap': 'round' });
    const cx2 = mk('path', { d: 'M160 56 C206 62 228 96 230 140', fill: 'none', stroke: 'var(--art)', 'stroke-width': 5, 'stroke-linecap': 'round' });
    const rca = mk('path', { d: 'M158 52 C112 60 90 96 88 142 C86 180 104 206 124 222', fill: 'none', stroke: 'var(--art)', 'stroke-width': 5, 'stroke-linecap': 'round' });
    const est = mk('circle', { cx: 160, cy: 104, r: 0, fill: 'none', stroke: 'var(--art)', 'stroke-width': 3 });
    mk('text', { x: 14, y: 150, fill: 'var(--ven)', 'font-size': 11 }).append(document.createTextNode('subendocardio'));
    mk('line', { x1: 14, y1: 156, x2: 126, y2: 168, stroke: 'var(--ven)', 'stroke-width': 1, opacity: .5 });
    mk('text', { x: 14, y: 252, fill: 'var(--vol)', 'font-size': 11 }).append(document.createTextNode('subepicardio'));
    mk('line', { x1: 14, y1: 258, x2: 112, y2: 222, stroke: 'var(--vol)', 'stroke-width': 1, opacity: .5 });
    const lEndo = h('p', { class: 'fn', style: 'text-align:center;margin-top:4px' });
    g.pie = lEndo;
    mk('text', { x: 246, y: 152, fill: 'var(--art)', 'font-size': 11 }).append(document.createTextNode('Cx'));
    mk('text', { x: 140, y: 276, fill: 'var(--art)', 'font-size': 11, 'text-anchor': 'end' }).append(document.createTextNode('DA'));
    mk('text', { x: 78, y: 160, fill: 'var(--art)', 'font-size': 11, 'text-anchor': 'end' }).append(document.createTextNode('CD'));

    g.pinta = (c, i) => {
      const qe = c.arr[i].endo, qp = c.arr[i].epi, esc = Math.min(1, qe / 520);
      lad.setAttribute('stroke-width', 3 + 6 * esc); cx2.setAttribute('stroke-width', 3 + 6 * esc);
      rca.setAttribute('stroke-width', 4 + 3 * Math.min(1, qp / 400));
      [lad, cx2, rca].forEach(p0 => p0.setAttribute('opacity', (0.45 + 0.55 * esc).toFixed(2)));
      endo.setAttribute('opacity', (0.14 + 0.5 * Math.min(1, c.qEndo / 180)).toFixed(3));
      epi.setAttribute('opacity', (0.1 + 0.35 * Math.min(1, c.qEpi / 180)).toFixed(3));
      est.setAttribute('r', c.est > 5 ? 9 : 0);
      est.setAttribute('stroke-dasharray', c.est > 5 ? '2 3' : '');
      lEndo.textContent = 'Reparto subendocardio/subepicardio: ' + num(c.endoEpi, 2) + ' × lo normal'
        + (c.endoEpi < 0.85 ? ' — el subendocardio se queda corto' : '');
      lEndo.style.color = c.endoEpi < 0.85 ? 'var(--art)' : 'var(--mut)';
    };
    return g;
  }

  function render(v) {
    let par = Object.assign({}, B), c = calc(par), t = 0, vel = 0.3;
    const tr = trazos(), ar = arbol();
    const met = mets([
      { l: 'Flujo coronario izquierdo', u: 'mL/min', f: x => x.q, dec: 0 },
      { l: 'Flujo en diástole', u: '%', f: x => x.pctDias, dec: 0 },
      { l: 'Reparto subendo/subepi', u: '× normal', f: x => x.endoEpi, dec: 2 },
      { l: 'Reserva subendocárdica', u: '×', f: x => x.cfr, dec: 1 },
      { l: 'Presión de perfusión', u: 'mmHg', f: x => x.ppc, dec: 0 },
      { l: 'Tiempo diastólico', u: 's/min', f: x => x.tdias, dec: 0 },
      { l: 'Gradiente en la estenosis', u: 'mmHg', f: x => x.grad, dec: 0 },
      { l: 'FFR estimado', u: '', f: x => x.ffr, dec: 2 },
      { l: 'Demanda', u: '× basal', f: x => x.dem, dec: 2 },
      { l: 'Doble producto', u: '×1000', f: x => x.rpp, dec: 1 }
    ]);
    const nota = h('div', { class: 'note' }), alerta = h('div', { class: 'note' });

    const fp = FE.panelFormulas(
      ['PAD − PTDVI', '*presión de perfusión*', '÷ resistencia (estenosis + arteriolas)', 'flujo', '× tiempo diastólico', 'aporte'],
      [
        { n: 'Flujo coronario', f: 'Q = (PAD − P intramiocárdica) / R coronaria',
          d: [['P intramiocárdica', '≈ presión del VI en el subendocardio, ~20 % en el subepicardio']],
          v: x => 'Q ' + num(x.q, 0) + ' mL/min · ' + num(x.pctDias, 0) + ' % en diástole',
          nota: 'El VI se perfunde casi solo en diástole porque en sístole la pared se comprime a sí misma. El VD, con presiones bajas, se perfunde en todo el ciclo.' },
        { n: 'Resistencia de una estenosis (Poiseuille)', f: 'R ∝ L / r⁴',
          d: [['r', 'radio de la luz residual']],
          v: x => 'estenosis ' + num(x.est, 0) + ' % → gradiente ' + num(x.grad, 0) + ' mmHg',
          nota: 'La cuarta potencia explica por qué del 50 % al 75 % de estenosis casi no cambia nada y del 75 % al 90 % lo cambia todo.' },
        { n: 'Autorregulación', f: 'R total = R estenosis + R arteriolar (ajustable)',
          d: [['rango', 'PAM 60-140 mmHg con flujo constante']],
          v: x => x.agotada ? 'reserva agotada: las arteriolas ya están al máximo' : 'arteriolas con margen de dilatación',
          nota: 'La arteriola compensa la estenosis hasta que se queda sin margen; a partir de ahí el flujo sigue a la presión de forma lineal.' },
        { n: 'Reserva de flujo coronario', f: 'CFR = Q máximo / Q en reposo (subendocardio)',
          d: [['normal', '> 3-4'], ['anormal', '< 2']],
          v: x => num(x.cfr, 1) + ' ×',
          nota: 'Una CFR baja con coronarias sanas indica enfermedad microvascular o hipertrofia.' },
        { n: 'Reserva fraccional de flujo', f: 'FFR = P distal / P aórtica (con vasodilatación máxima)',
          d: [['significativa', 'FFR ≤ 0,80']],
          v: x => num(x.ffr, 2) },
        { n: 'Extracción de O₂ miocárdica', f: 'DO₂ = Q × CaO₂   ·   extracción basal 70-80 %',
          nota: 'Sin margen de extracción, todo aumento de demanda debe cubrirse con flujo: por eso la anemia y la taquicardia son tan mal toleradas.' },
        { n: 'Perfusión del ventrículo derecho', f: 'Q_VD ∝ PAM − presión del VD (en sístole y diástole)',
          nota: 'Cuando la presión del VD sube (hipertensión pulmonar, TEP), su perfusión sistólica desaparece y entra en isquemia.' }
      ],
      'El flujo se calcula latido a latido sobre las presiones del simulador.');

    function recal() {
      c = calc(par); tr.pinta(c); met.pinta(c); fp.pinta(c); ar.pinta(c, 0);
      const e = c.endoEpi < 0.8 || c.cfr < 1.6
        ? ['var(--art)', '*Isquemia subendocárdica.* La relación subendo/subepi cayó a ' + num(c.endoEpi, 2) + ' con reserva ' + num(c.cfr, 1) + '×: el territorio más vulnerable ya no recibe lo que consume. Baja la frecuencia, sube la presión diastólica y reduce la PTDVI.']
        : c.cfr < 2.5 ? ['var(--warn)', '*Reserva reducida (' + num(c.cfr, 1) + '×).* En reposo se compensa, pero no queda margen para taquicardia, anemia o hipotensión.']
          : ['var(--vol)', 'Aporte y reserva coronaria conservados (' + num(c.cfr, 1) + '× de reserva).'];
      alerta.style.borderColor = e[0]; alerta.innerHTML = txt(e[1]);
    }
    const a = vive(anim(dt => {
      t = (t + dt * vel) % (2 * c.s.T);
      tr.mueve(t);
      ar.pinta(c, Math.min(c.arr.length - 1, Math.floor((t % c.s.T) / 0.002)));
    }));
    const play = h('button', { class: 'btn p', type: 'button', onclick: () => { a.alt(); play.textContent = a.on ? '⏸ Pausar' : '▶ Animar'; } }, a.lento ? '▶ Animar' : '⏸ Pausar');

    const sl = {};
    const ctr = [
      ['hr', 'Frecuencia cardiaca', 'lpm', 40, 160, 1, 0],
      ['est', 'Estenosis coronaria', '%', 0, 95, 5, 0],
      ['dem', 'Demanda miocárdica', '× basal', 0.6, 2.5, 0.05, 2],
      ['rsvr', 'Resistencia vascular sistémica', 'mmHg·s/mL', 0.4, 1.8, 0.05, 2],
      ['pla', 'Precarga (presión auricular izquierda)', 'mmHg', 2, 22, 0.5, 1],
      ['beta', 'Rigidez diastólica del VI', '1/mL', 0.015, 0.06, 0.002, 3]
    ].map(([k, l, u, min, max, step, d]) => sl[k] = slider({
      id: 'co-' + k, l, u, min, max, step, val: B[k], d, on: z => { par[k] = z; recal(); }
    }));

    const esel = h('div', { class: 'esc' });
    const bs = ESC.map((e, i) => {
      const b = h('button', {
        type: 'button', 'aria-pressed': i === 0, onclick: () => {
          bs.forEach((z, j) => z.setAttribute('aria-pressed', i === j));
          par = Object.assign({}, B, e[1]);
          for (const k in sl) sl[k].set(par[k]);
          nota.innerHTML = txt('*' + e[0] + '.* ' + e[2]); recal();
        }
      }, e[0]);
      esel.append(b); return b;
    });
    nota.innerHTML = txt('*Basal.* ' + ESC[0][2]);

    v.append(fp);
    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Escenarios'), esel, nota,
      h('div', { class: 'row', style: 'margin-top:12px' }, play,
        h('button', {
          class: 'btn', type: 'button', onclick: () => {
            par = Object.assign({}, B); bs.forEach((z, j) => z.setAttribute('aria-pressed', j === 0));
            for (const k in sl) sl[k].set(par[k]); nota.innerHTML = txt('*Basal.* ' + ESC[0][2]); recal();
          }
        }, 'Volver a basal'))));

    v.append(h('div', { class: 'grid c2' },
      h('div', { class: 'pan' }, tr,
        h('div', { class: 'key' },
          h('span', {}, h('i', { style: 'background:var(--art)' }), 'Presión aórtica'),
          h('span', {}, h('i', { style: 'background:var(--warn)' }), 'Presión del VI'),
          h('span', {}, h('i', { style: 'background:var(--ven)' }), 'Flujo subendocárdico'),
          h('span', {}, h('i', { style: 'background:var(--vol)' }), 'Flujo subepicárdico'))),
      h('div', { class: 'pan' }, ar, ar.pie, alerta)));

    v.append(h('div', { class: 'grid c2' },
      h('div', { class: 'pan' }, h('h3', {}, 'Palancas'), h('div', { class: 'ctr' }, ctr)),
      h('div', { class: 'pan' }, h('h3', {}, 'Resultado'), met)));

    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Por qué el subendocardio siempre pierde'),
      UL([
        '*Comprime más*: la presión intramiocárdica sistólica en la capa interna iguala a la del ventrículo; en la externa es apenas un 20 %. El flujo interno se detiene, e incluso se invierte, durante la sístole.',
        '*Consume más*: acortamiento y tensión son mayores en la capa interna.',
        '*Arranca con menos margen*: en reposo ya está más dilatado, así que su reserva es menor.',
        '*Se queda sin tiempo*: cualquier taquicardia recorta la única ventana en la que se perfunde.',
        'Por eso la isquemia empieza siempre como lesión subendocárdica (descenso del ST) y solo se hace transmural (elevación del ST) cuando la oclusión es completa.'
      ]),
      h('div', { class: 'cl' }, h('h4', {}, 'Para el quirófano'),
        UL([
          'Tres números a la vez: *frecuencia baja, PAD alta y PTDVI baja*. Es literalmente la fórmula del flujo.',
          'La hipotensión intraoperatoria relevante es la diastólica sostenida, no un pico aislado de sistólica.',
          'En estenosis crítica, el vasodilatador arteriolar puede *robar* flujo del territorio enfermo; prefiere nitroglicerina (venodilatación y colaterales epicárdicas) a nitroprusiato.',
          'La hipertrofia ventricular reduce la reserva aunque las coronarias estén sanas: trátala como enfermedad coronaria funcional.',
          'Taquicardia + anemia + hipotensión diastólica es el perfil de la lesión miocárdica perioperatoria, casi siempre sin dolor.'
        ])),
      h('p', { class: 'ref', html: txt('Modelo docente: flujo por capas calculado sobre las presiones del simulador cardiaco, con autorregulación arteriolar y resistencia de estenosis tipo Poiseuille. Referencias: Hoffman JIE, _Circulation_ (perfusión subendocárdica); Duncker & Bache, _Physiol Rev_ 2008; Pijls, _Circulation_ (FFR).') })
    ));

    recal();
    if (!a.lento) a.play();
  }

  FE.subtema('cardiaca', {
    id: 'coronaria', titulo: 'Circulación coronaria',
    intro: 'El flujo coronario latido a latido: por qué se perfunde en diástole, qué pasa capa por capa y cómo la estenosis consume la reserva antes de dar síntomas.',
    render
  }, 6);
})();
