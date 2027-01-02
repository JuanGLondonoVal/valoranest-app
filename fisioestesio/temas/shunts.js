/* FisioEstesio — Cortocircuitos y congénitas del adulto
   Modelo biventricular de circulación cerrada con una comunicación
   (auricular, ventricular o arterial) y balance de oxígeno por Fick. */
(function () {
  const { h, sv, num, p: P, ul: UL, txt, slider, anim, vive, escala, mets } = FE;
  const DT = 0.0004, DUR = 22, VENT = 2.5, MUESTRA = 0.004;

  const B = {
    hr: 75, emaxL: 2.7, emaxR: 0.55, v0L: 10, v0R: 14, betaL: 0.036, betaR: 0.020,
    cas: 1.6, v0as: 610, cvs: 90, v0vs: 3260, cpa: 4.3, v0pa: 90, cpv: 8.4, v0pv: 490,
    cra: 11, v0ra: 20, cla: 9, v0la: 20, zc: 0.03,
    rsys: 1.05, rpul: 0.085, rvs: 0.020, rpv: 0.010,
    rmi: 0.006, rtr: 0.004, rao: 0.028, rpp: 0.018,
    vtot: 5200, ppl: -4,
    tipo: 'ninguno', tam: 30,       // tamaño del defecto en % (se convierte en resistencia)
    spv: 0.98, vo2: 250, hb: 14
  };
  const TIPOS = { ninguno: 'sin comunicación', cia: 'auricular', civ: 'ventricular', duc: 'arterial (ductus)' };

  const sist = T => Math.min(0.42 * T, 0.16 + 0.2 * T);
  function act(t, T) {
    const d = 0.04, Ts = sist(T); let x = t - d; if (x < 0) x += T;
    if (x >= Ts) return 0;
    const Tc = Ts * 0.62;
    return x < Tc ? 0.5 * (1 - Math.cos(Math.PI * x / Tc)) : 0.5 * (1 + Math.cos(Math.PI * (x - Tc) / (Ts - Tc)));
  }
  function actA(t, T) {
    const Ta = 0.11, ini = T - 0.15;
    if (t < ini || t > ini + Ta) return 0;
    return 0.5 * (1 - Math.cos(2 * Math.PI * (t - ini) / Ta));
  }
  const pasv = (V, v0, b) => 0.25 * (Math.exp(b * Math.max(0, V - v0)) - 1);

  // tamaño del defecto (%) -> resistencia del orificio (mmHg·s/mL)
  const rDe = tam => 43.8 * Math.pow(Math.max(1, Math.min(100, tam)), -1.67);

  function simular(ent) {
    const p = Object.assign({}, B, ent || {});
    p.rsh = rDe(p.tam);
    const T = 60 / p.hr;
    let Vlv = 120, Vrv = 130, Vla = 55, Vra = 60, Vas = 760, Vpa = 160, Vpv = 560;
    let Vvs = p.vtot - (Vlv + Vrv + Vla + Vra + Vas + Vpa + Vpv);
    const n = Math.round(DUR / DT), reg = [];
    let sig = 0, iQs = 0, iQp = 0, iSh = 0, nInt = 0;
    for (let i = 0; i < n; i++) {
      const t = i * DT, tc = t % T;
      const e = act(tc, T), eA = actA(tc, T), ppl = p.ppl;
      const plv = e * p.emaxL * (Vlv - p.v0L) + pasv(Vlv, p.v0L, p.betaL) + ppl;
      const prv = e * p.emaxR * (Vrv - p.v0R) + pasv(Vrv, p.v0R, p.betaR) + ppl;
      const pla = (Vla - p.v0la) / p.cla + eA * 0.22 * Math.max(0, Vla - p.v0la) + ppl;
      const pra = (Vra - p.v0ra) / p.cra + eA * 0.18 * Math.max(0, Vra - p.v0ra) + ppl;
      const paA = (Vas - p.v0as) / p.cas;
      const ppa = (Vpa - p.v0pa) / p.cpa + ppl;
      const ppv = (Vpv - p.v0pv) / p.cpv + ppl;
      const pvs = (Vvs - p.v0vs) / p.cvs;
      // cortocircuito (positivo = de izquierda a derecha)
      let qsh = 0;
      if (p.tipo === 'cia') qsh = (pla - pra) / p.rsh;
      else if (p.tipo === 'civ') qsh = (plv - prv) / p.rsh;
      else if (p.tipo === 'duc') qsh = (paA - ppa) / p.rsh;
      const qao = plv > paA ? (plv - paA) / p.rao : 0;
      const qpp = prv > ppa ? (prv - ppa) / p.rpp : 0;
      const qmi = pla > plv ? (pla - plv) / p.rmi : 0;
      const qtr = pra > prv ? (pra - prv) / p.rtr : 0;
      const qsys = (paA - pvs) / p.rsys, qvr = (pvs - pra) / p.rvs;
      const qpul = (ppa - ppv) / p.rpul, qla = (ppv - pla) / p.rpv;
      let dLv = qmi - qao, dRv = qtr - qpp, dLa = qla - qmi, dRa = qvr - qtr;
      let dAs = qao - qsys, dPa = qpp - qpul;
      if (p.tipo === 'cia') { dLa -= qsh; dRa += qsh; }
      else if (p.tipo === 'civ') { dLv -= qsh; dRv += qsh; }
      else if (p.tipo === 'duc') { dAs -= qsh; dPa += qsh; }
      Vlv += dLv * DT; Vrv += dRv * DT; Vla += dLa * DT; Vra += dRa * DT;
      Vas += dAs * DT; Vvs += (qsys - qvr) * DT; Vpa += dPa * DT; Vpv += (qpul - qla) * DT;
      if (t > DUR - VENT) {
        iQs += qsys * DT; iQp += qpul * DT; iSh += qsh * DT; nInt += DT;
        if (t >= sig) {
          sig = Math.max(sig + MUESTRA, DUR - VENT);
          reg.push({ t: t - (DUR - VENT), plv, prv, pla, pra, paA: paA + qao * p.zc, ppa, ppv, pvs, Vlv, Vrv, qsh, qao, qpp });
        }
      }
    }
    const qs = iQs / nInt * 60 / 1000, qp = iQp / nInt * 60 / 1000, qsh = iSh / nInt * 60 / 1000;
    // saturaciones: Fick + mezcla según el nivel del defecto
    const cap = 13.4 * p.hb;                       // mL O2 por litro y por fracción de saturación
    const spv = p.spv;
    let sa, sv, sra, srv, spa;
    const qsC = Math.max(0.5, qs);
    if (qsh >= 0) {                                 // izquierda a derecha
      sa = spv;
      sv = Math.max(0.15, sa - p.vo2 / (qsC * cap));
      const mez = (qsC * sv + qsh * spv) / (qsC + qsh);
      sra = p.tipo === 'cia' ? mez : sv;
      srv = (p.tipo === 'cia' || p.tipo === 'civ') ? mez : sv;
      spa = p.tipo === 'ninguno' ? sv : mez;
    } else {                                        // derecha a izquierda
      const qd = -qsh;
      // resolver: sa depende de sv y sv de sa (Fick) -> iteración corta
      sv = 0.65;
      for (let k = 0; k < 40; k++) {
        sa = (Math.max(0.2, qp) * spv + qd * sv) / (Math.max(0.2, qp) + qd);
        sv = Math.max(0.15, sa - p.vo2 / (qsC * cap));
      }
      sra = sv; srv = sv; spa = sv;
    }
    const med = a => reg.reduce((x, y) => x + a(y), 0) / reg.length;
    const sysP = [], diaP = [];
    for (let i = 1; i < reg.length - 1; i++) {
      if (reg[i].paA > reg[i - 1].paA && reg[i].paA >= reg[i + 1].paA) sysP.push(reg[i].paA);
      if (reg[i].paA < reg[i - 1].paA && reg[i].paA <= reg[i + 1].paA) diaP.push(reg[i].paA);
    }
    const papm = med(x => x.ppa), pcp = med(x => x.ppv);
    return {
      p, reg, T,
      m: {
        qs, qp, qsh, qpqs: qp / Math.max(0.1, qs),
        sa, sv, sra, srv, spa, spv,
        qpqsOx: (sa - sv) / Math.max(0.02, spv - spa),
        sbp: Math.max(...sysP), dbp: Math.min(...diaP), map: med(x => x.paA),
        paps: Math.max(...reg.map(x => x.ppa)), papd: Math.min(...reg.map(x => x.ppa)), papm,
        pcp, pra: med(x => x.pra), pla: med(x => x.pla),
        prvs: Math.max(...reg.map(x => x.prv)),
        rvp: (papm - pcp) / Math.max(0.1, qp) * 80, rvs: (med(x => x.paA) - med(x => x.pra)) / Math.max(0.1, qs) * 80,
        edvR: Math.max(...reg.map(x => x.Vrv)), edvL: Math.max(...reg.map(x => x.Vlv)),
        tipo: p.tipo, tam: p.tam
      }
    };
  }

  const ESC = [
    ['Sin comunicación', { tipo: 'ninguno' }, 'Referencia: el flujo pulmonar iguala al sistémico (Qp/Qs = 1) y la saturación solo sube un escalón al pasar por el pulmón.'],
    ['CIA pequeña', { tipo: 'cia', tam: 14 }, 'Cortocircuito izquierda-derecha modesto. El salto oximétrico aparece ya en la *aurícula* derecha. Con Qp/Qs por debajo de 1,5 suele tolerarse bien, pero el riesgo de embolia paradójica existe igual.'],
    ['CIA grande', { tipo: 'cia', tam: 100 }, 'Qp/Qs alto con sobrecarga de *volumen* del ventrículo derecho, que se dilata. Observa que la presión pulmonar apenas sube: en la CIA el problema es el volumen, no la presión.'],
    ['CIV restrictiva', { tipo: 'civ', tam: 5 }, 'El defecto es pequeño y *él mismo* limita el flujo: gradiente alto entre ventrículos, soplo fuerte y poca repercusión hemodinámica. El salto oximétrico está en el ventrículo derecho.'],
    ['CIV no restrictiva', { tipo: 'civ', tam: 30 }, 'Los dos ventrículos comparten presión: el flujo lo decide la *relación entre resistencias*, no el defecto. Sube la presión pulmonar y cae el gasto sistémico.'],
    ['Ductus arterioso', { tipo: 'duc', tam: 9 }, 'Comunicación entre aorta y arteria pulmonar: el salto oximétrico aparece en la *arteria pulmonar* y la presión de pulso se amplía por la fuga diastólica (mira la diastólica sistémica).'],
    ['Síndrome de Eisenmenger', { tipo: 'civ', tam: 34, rpul: 1.6 }, 'Años de hiperaflujo han elevado la resistencia pulmonar por encima de la sistémica: el cortocircuito *se invierte*. El paciente está cianótico y cerrar el defecto ya no es una opción: esa comunicación es su válvula de escape.'],
    ['Eisenmenger + caída de la RVS', { tipo: 'civ', tam: 34, rpul: 1.6, rsys: 0.62 }, 'Lo que hace la inducción anestésica: al bajar la resistencia sistémica aumenta el paso de derecha a izquierda y *cae la saturación arterial*. El tratamiento es subir la resistencia sistémica (fenilefrina, noradrenalina), no dar más oxígeno.'],
    ['Foramen oval y embolia pulmonar', { tipo: 'cia', tam: 72, rpul: 0.9, emaxR: 0.4 }, 'Un foramen oval permeable (lo tiene una de cada cuatro personas) se abre de derecha a izquierda cuando sube la presión derecha: embolia pulmonar, PEEP alta, neumoperitoneo, Valsalva. Aparecen hipoxemia *refractaria al oxígeno* y riesgo de embolia paradójica.']
  ];

  /* ---- diagrama de las dos circulaciones ---- */
  function diagrama() {
    const g = sv('svg', { class: 'fig', viewBox: '0 0 740 340', role: 'img', 'aria-label': 'Circulación con cortocircuito' });
    const mk = (t, a, pa) => { const e = sv(t, a); (pa || g).append(e); return e; };
    const sat = s => {
      const c = Math.max(0, Math.min(1, (s - 0.55) / 0.45));
      return `rgb(${Math.round(70 + 160 * c)},${Math.round(120 + 40 * (1 - c))},${Math.round(190 - 60 * c)})`;
    };
    const caja = (x, y, w, hh, t) => {
      const r = mk('rect', { x, y, width: w, height: hh, rx: 10, fill: 'var(--pan2)', stroke: 'var(--line)', 'stroke-width': 1.5 });
      mk('text', { x: x + w / 2, y: y + 17, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'middle' }).append(document.createTextNode(t));
      const lab = mk('text', { x: x + w / 2, y: y + hh - 9, fill: 'var(--ink)', 'font-size': 12.5, 'text-anchor': 'middle' });
      return { r, lab };
    };
    mk('text', { x: 370, y: 16, fill: 'var(--mut)', 'font-size': 12, 'text-anchor': 'middle' }).append(document.createTextNode('Saturación por cámara: el salto señala dónde está la comunicación'));
    const pul = mk('rect', { x: 300, y: 36, width: 140, height: 34, rx: 10, fill: 'var(--vol)', 'fill-opacity': .18, stroke: 'var(--vol)' });
    mk('text', { x: 370, y: 58, fill: 'var(--vol)', 'font-size': 12.5, 'text-anchor': 'middle' }).append(document.createTextNode('Pulmón'));
    const cVCS = caja(40, 150, 110, 52, 'Venas sistémicas');
    const cAD = caja(180, 150, 100, 52, 'Aurícula der.');
    const cVD = caja(180, 232, 100, 52, 'Ventrículo der.');
    const cAP = caja(310, 232, 120, 52, 'Arteria pulmonar');
    const cVP = caja(460, 150, 110, 52, 'Venas pulm.');
    const cAI = caja(460, 84, 110, 52, 'Aurícula izq.');
    const cVI = caja(600, 150, 110, 52, 'Ventrículo izq.');
    const cAO = caja(600, 232, 110, 52, 'Aorta');
    const flecha = (d, c) => mk('path', { d, fill: 'none', stroke: c || 'var(--line)', 'stroke-width': 2.5, 'stroke-linecap': 'round' });
    flecha('M150 176 L180 176'); flecha('M230 202 L230 232'); flecha('M280 258 L310 258');
    flecha('M370 232 L370 70'); flecha('M440 54 L520 54 L520 84');
    flecha('M515 136 L515 150'); flecha('M570 176 L600 176'); flecha('M655 202 L655 232');
    flecha('M710 258 L726 258 L726 300 L24 300 L24 176 L40 176');
    const sh = mk('path', { fill: 'none', stroke: 'var(--art)', 'stroke-width': 4, 'stroke-linecap': 'round', opacity: 0 });
    const shL = mk('text', { fill: 'var(--art)', 'font-size': 12, 'text-anchor': 'middle' });
    g.pinta = m => {
      const pon = (c, s) => {
        c.r.setAttribute('fill', sat(s)); c.r.setAttribute('fill-opacity', .30);
        c.r.setAttribute('stroke', sat(s));
        c.lab.textContent = num(s * 100, 0) + ' %';
        c.lab.setAttribute('fill', 'var(--ink)');
      };
      pon(cVCS, m.sv); pon(cAD, m.sra); pon(cVD, m.srv); pon(cAP, m.spa);
      pon(cVP, m.spv); pon(cAI, m.spv); pon(cVI, m.sa); pon(cAO, m.sa);
      const q = Math.abs(m.qsh), op = Math.min(1, q / 3.5);
      if (m.tipo === 'ninguno' || q < 0.05) { sh.setAttribute('opacity', 0); shL.textContent = ''; return; }
      const izq = m.qsh > 0;
      const rutas = {
        cia: izq ? 'M460 110 L300 140 L280 150' : 'M280 150 L300 140 L460 110',
        civ: izq ? 'M598 186 L580 216 L300 216 L282 250' : 'M282 250 L300 216 L580 216 L598 186',
        duc: izq ? 'M598 258 L432 258' : 'M432 258 L598 258'
      };
      sh.setAttribute('d', rutas[m.tipo]);
      sh.setAttribute('opacity', (0.35 + 0.6 * op).toFixed(2));
      sh.setAttribute('stroke-width', (2 + 5 * op).toFixed(1));
      sh.setAttribute('stroke', izq ? 'var(--art)' : 'var(--warn)');
      shL.setAttribute('x', m.tipo === 'cia' ? 380 : m.tipo === 'civ' ? 440 : 515);
      shL.setAttribute('y', m.tipo === 'cia' ? 120 : m.tipo === 'civ' ? 208 : 248);
      shL.setAttribute('fill', izq ? 'var(--art)' : 'var(--warn)');
      shL.textContent = (izq ? 'izquierda → derecha ' : 'derecha → izquierda ') + num(q, 1) + ' L/min';
    };
    return g;
  }

  /* ---- Qp/Qs frente a la relación de resistencias ---- */
  function curvaR() {
    const g = sv('svg', { class: 'fig', viewBox: '0 0 340 250', role: 'img', 'aria-label': 'Relación entre resistencias y cortocircuito' });
    const mk = (t, a) => { const e = sv(t, a); g.append(e); return e; };
    const x = escala(0, 1.5, 48, 322), y = escala(0, 4, 208, 22);
    mk('line', { x1: 48, y1: 208, x2: 322, y2: 208, stroke: 'var(--line)' });
    mk('line', { x1: 48, y1: 208, x2: 48, y2: 22, stroke: 'var(--line)' });
    [0, 0.5, 1].forEach(v => mk('text', { x: x(v), y: 226, fill: 'var(--mut)', 'font-size': 11, 'text-anchor': 'middle' }).append(document.createTextNode(num(v, 1))));
    [1, 2, 3, 4].forEach(v => mk('text', { x: 42, y: y(v) + 4, fill: 'var(--mut)', 'font-size': 11, 'text-anchor': 'end' }).append(document.createTextNode(v)));
    mk('text', { x: 185, y: 243, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'middle' }).append(document.createTextNode('Resistencia pulmonar / resistencia sistémica'));
    mk('text', { x: 14, y: 115, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'middle', transform: 'rotate(-90 14 115)' }).append(document.createTextNode('Qp / Qs'));
    mk('line', { x1: 48, y1: y(1), x2: 322, y2: y(1), stroke: 'var(--line)', 'stroke-dasharray': '4 4', opacity: .7 });
    const c = mk('path', { fill: 'none', stroke: 'var(--vol)', 'stroke-width': 2.4 });
    const pt = mk('circle', { r: 6, fill: 'var(--ink)', stroke: 'var(--bg)', 'stroke-width': 2 });
    const lab = mk('text', { fill: 'var(--ink)', 'font-size': 11.5, 'text-anchor': 'middle' });
    let d = '';
    for (let rr = 0.25; rr <= 1.5; rr += 0.01) d += (d ? 'L' : 'M') + x(rr).toFixed(1) + ' ' + y(1 / rr).toFixed(1);
    c.setAttribute('d', d);
    mk('text', { x: 322, y: 36, fill: 'var(--vol)', 'font-size': 10.5, 'text-anchor': 'end' }).append(document.createTextNode('defecto no restrictivo:'));
    mk('text', { x: 322, y: 50, fill: 'var(--vol)', 'font-size': 10.5, 'text-anchor': 'end' }).append(document.createTextNode('Qp/Qs = RVS / RVP'));
    g.pinta = m => {
      const rr = Math.max(0.03, Math.min(1.49, m.rvp / Math.max(1, m.rvs)));
      pt.setAttribute('cx', x(rr)); pt.setAttribute('cy', y(Math.min(4, Math.max(0.05, m.qpqs))));
      lab.setAttribute('x', Math.min(290, Math.max(82, x(rr) + 36))); lab.setAttribute('y', Math.max(18, y(Math.min(4, m.qpqs)) - 12));
      lab.textContent = 'Qp/Qs ' + num(m.qpqs, 2);
    };
    return g;
  }

  function render(v) {
    let par = Object.assign({}, B), s = simular(par);
    const dia = diagrama(), cr = curvaR();
    const met = mets([
      { l: 'Flujo pulmonar (Qp)', u: 'L/min', f: x => x.qp, dec: 1 },
      { l: 'Flujo sistémico (Qs)', u: 'L/min', f: x => x.qs, dec: 1 },
      { l: 'Qp/Qs por flujos', u: '', f: x => x.qpqs, dec: 2 },
      { l: 'Qp/Qs por oximetría', u: '', f: x => x.qpqsOx, dec: 2 },
      { l: 'Cortocircuito neto', u: 'L/min', f: x => x.qsh, dec: 1 },
      { l: 'Dirección', u: '', f: x => x.tipo === 'ninguno' || Math.abs(x.qsh) < 0.05 ? 'sin paso' : x.qsh > 0 ? 'izq → der' : 'der → izq' },
      { l: 'Saturación arterial', u: '%', f: x => x.sa * 100, dec: 0 },
      { l: 'Saturación venosa mixta', u: '%', f: x => x.sv * 100, dec: 0 },
      { l: 'Salto oximétrico', u: '% en AD/VD/AP', f: x => num((x.sra - x.sv) * 100, 0) + '/' + num((x.srv - x.sv) * 100, 0) + '/' + num((x.spa - x.sv) * 100, 0) },
      { l: 'Presión arterial', u: 'mmHg', f: x => num(x.sbp, 0) + '/' + num(x.dbp, 0) },
      { l: 'Presión pulmonar', u: 'mmHg', f: x => num(x.paps, 0) + '/' + num(x.papd, 0) },
      { l: 'Resistencia pulmonar', u: 'dyn·s·cm⁻⁵', f: x => x.rvp, dec: 0 },
      { l: 'Resistencia sistémica', u: 'dyn·s·cm⁻⁵', f: x => x.rvs, dec: 0 },
      { l: 'Volumen telediastólico del VD', u: 'mL', f: x => x.edvR, dec: 0 },
      { l: 'Presión sistólica del VD', u: 'mmHg', f: x => x.prvs, dec: 0 }
    ]);
    const nota = h('div', { class: 'note' }), alerta = h('div', { class: 'note' });

    const fp = FE.panelFormulas(
      ['tamaño del defecto', 'y *relación entre resistencias*', 'dirección y magnitud del cortocircuito', 'saturaciones y sobrecarga de cámaras'],
      [
        { n: 'Principio de Fick', f: 'Q = VO₂ / [(Sa − Sv) × 1,34 × Hb × 10]',
          d: [['VO₂', 'consumo de oxígeno, ~250 mL/min'], ['Hb', 'g/dL']],
          v: x => 'Qs ' + num(x.qs, 1) + ' L/min con Sa ' + num(x.sa * 100, 0) + ' % y Sv ' + num(x.sv * 100, 0) + ' %',
          nota: 'Con cortocircuito hay que usar la saturación venosa *mixta calculada* (Flamm: 3×VCS + 1×VCI, dividido entre 4), porque la sangre de la aurícula derecha ya está contaminada.' },
        { n: 'Qp/Qs por oximetría', f: 'Qp/Qs = (Sa − Sv) / (Spv − Sap)',
          d: [['Sap', 'saturación en arteria pulmonar'], ['Spv', 'saturación en vena pulmonar, ~98 %']],
          v: x => '(' + num(x.sa * 100, 0) + ' − ' + num(x.sv * 100, 0) + ') / (' + num(x.spv * 100, 0) + ' − ' + num(x.spa * 100, 0) + ') = ' + num(x.qpqsOx, 2),
          nota: 'Compárala con el Qp/Qs que sale de los flujos del simulador: es la misma cifra por dos caminos. Más de 1,5 justifica cerrar el defecto; más de 2 es sobrecarga clara.' },
        { n: 'Salto oximétrico', f: 'Un escalón de saturación señala el nivel del cortocircuito',
          d: [['aurícula derecha', '≥ 7 % → CIA'], ['ventrículo derecho', '≥ 5 % → CIV'], ['arteria pulmonar', '≥ 5 % → ductus']],
          v: x => 'AD ' + num((x.sra - x.sv) * 100, 0) + ' % · VD ' + num((x.srv - x.sv) * 100, 0) + ' % · AP ' + num((x.spa - x.sv) * 100, 0) + ' %' },
        { n: 'Resistencias (ley de Ohm)', f: 'RVP = (PAP media − PCP) / Qp × 80   ·   RVS = (PAM − PVC) / Qs × 80',
          v: x => 'RVP ' + num(x.rvp, 0) + ' · RVS ' + num(x.rvs, 0) + ' dyn·s·cm⁻⁵',
          nota: 'Ojo: con cortocircuito hay que dividir entre el flujo *de ese lado*, no entre el gasto por termodilución.' },
        { n: 'Lo que decide la dirección', f: 'Defecto grande → el flujo sigue la relación RVP/RVS',
          v: x => 'RVP/RVS = ' + num(x.rvp / Math.max(1, x.rvs), 2) + ' → ' + (x.qsh > 0.05 ? 'izquierda a derecha' : x.qsh < -0.05 ? 'derecha a izquierda' : 'equilibrado'),
          nota: 'En quirófano mueves las dos: la pulmonar con oxígeno, CO₂, pH, PEEP, volumen pulmonar, óxido nítrico; la sistémica con anestésicos y vasopresores.' },
        { n: 'Ecuación del cortocircuito pulmonar', f: 'Qs/Qt = (CcO₂ − CaO₂) / (CcO₂ − CvO₂)',
          nota: 'La hipoxemia de un cortocircuito derecha-izquierda *no responde al oxígeno*: la sangre desviada nunca pasa por el alvéolo. Si la saturación no sube con FiO₂ 1, piensa en cortocircuito.' },
        { n: 'Inducción con cortocircuito', f: 'Derecha-izquierda: la inducción intravenosa se acelera y la inhalatoria se retrasa',
          nota: 'Y al revés con el izquierda-derecha. Además: *filtros de aire en todas las vías*, porque cualquier burbuja puede hacerse embolia paradójica.' }
      ],
      'Los flujos salen del simulador; las saturaciones, de Fick y de la mezcla en cada cámara.');

    function recal() {
      s = simular(par); dia.pinta(s.m); cr.pinta(s.m); met.pinta(s.m); fp.pinta(s.m);
      const m = s.m, av = [];
      if (m.qpqs > 1.5) av.push('Qp/Qs de ' + num(m.qpqs, 2) + ': sobrecarga de volumen pulmonar y del lado derecho');
      if (m.sa < 0.92) av.push('saturación arterial del ' + num(m.sa * 100, 0) + ' %, que no mejorará con oxígeno');
      if (m.rvp > 400) av.push('resistencia pulmonar de ' + num(m.rvp, 0) + ' dyn·s·cm⁻⁵');
      if (m.qsh < -0.2) av.push('cortocircuito invertido de ' + num(-m.qsh, 1) + ' L/min');
      if (av.length) {
        alerta.style.borderColor = m.sa < 0.9 ? 'var(--art)' : 'var(--warn)';
        alerta.innerHTML = txt('*Atención:* ' + av.join('; ') + '.');
      } else {
        alerta.style.borderColor = 'var(--vol)';
        alerta.innerHTML = txt('Sin repercusión relevante: Qp/Qs de ' + num(m.qpqs, 2) + ' y saturación arterial del ' + num(m.sa * 100, 0) + ' %.');
      }
    }

    const sl = {};
    const selT = h('div', { class: 'esc' });
    const bt = Object.keys(TIPOS).map((k, i) => {
      const b = h('button', {
        type: 'button', 'aria-pressed': i === 0,
        onclick: () => { bt.forEach((z, j) => z.setAttribute('aria-pressed', i === j)); par.tipo = k; recal(); }
      }, k === 'ninguno' ? 'Sin defecto' : k === 'cia' ? 'Auricular (CIA)' : k === 'civ' ? 'Ventricular (CIV)' : 'Ductus');
      selT.append(b); return b;
    });
    const ctr = [
      ['tam', 'Tamaño del defecto', '%', 1, 100, 1, 0],
      ['rpul', 'Resistencia vascular pulmonar', 'mmHg·s/mL', 0.05, 1.3, 0.01, 2],
      ['rsys', 'Resistencia vascular sistémica', 'mmHg·s/mL', 0.5, 1.8, 0.05, 2],
      ['ppl', 'Presión intratorácica media (PEEP)', 'mmHg', -5, 8, 0.5, 1],
      ['spv', 'Saturación de la vena pulmonar (FiO₂)', 'fracción', 0.85, 1, 0.01, 2],
      ['vo2', 'Consumo de oxígeno', 'mL/min', 150, 500, 10, 0],
      ['hb', 'Hemoglobina', 'g/dL', 7, 18, 0.5, 1],
      ['hr', 'Frecuencia cardiaca', 'lpm', 50, 130, 1, 0]
    ].map(([k, l, u, min, max, step, d]) => sl[k] = slider({
      id: 'sh-' + k, l, u, min, max, step, val: B[k], d, on: z => { par[k] = z; recal(); }
    }));

    const esel = h('div', { class: 'esc' });
    const bs = ESC.map((e, i) => {
      const b = h('button', {
        type: 'button', 'aria-pressed': i === 0, onclick: () => {
          bs.forEach((z, j) => z.setAttribute('aria-pressed', i === j));
          par = Object.assign({}, B, e[1]);
          for (const k in sl) sl[k].set(par[k]);
          bt.forEach((z, j) => z.setAttribute('aria-pressed', Object.keys(TIPOS)[j] === par.tipo));
          nota.innerHTML = txt('*' + e[0] + '.* ' + e[2]); recal();
        }
      }, e[0]);
      esel.append(b); return b;
    });
    nota.innerHTML = txt('*Sin comunicación.* ' + ESC[0][2]);

    v.append(fp);
    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Escenarios'), esel, nota,
      h('div', { class: 'row', style: 'margin-top:12px' },
        h('button', {
          class: 'btn p', type: 'button', onclick: () => {
            par = Object.assign({}, B); bs.forEach((z, j) => z.setAttribute('aria-pressed', j === 0));
            for (const k in sl) sl[k].set(par[k]);
            bt.forEach((z, j) => z.setAttribute('aria-pressed', j === 0));
            nota.innerHTML = txt('*Sin comunicación.* ' + ESC[0][2]); recal();
          }
        }, 'Volver a normal'))));

    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Dónde está el defecto'), selT, dia, alerta));

    v.append(h('div', { class: 'grid c2' },
      h('div', { class: 'pan' }, h('h3', {}, 'Palancas'), h('div', { class: 'ctr' }, ctr)),
      h('div', {}, h('div', { class: 'pan' }, h('h3', {}, 'Resistencias y cortocircuito'), cr,
        h('p', { class: 'fn', html: txt('La curva es lo que haría un defecto *no restrictivo*. Cuanto más abajo quede el punto, más está limitando el propio defecto al cortocircuito.') })),
        h('div', { class: 'pan' }, met))));

    v.append(h('div', { class: 'pan' }, h('h3', {}, 'El adulto con cardiopatía congénita en quirófano'),
      UL([
        '*Pregunta primero la dirección del cortocircuito*: condiciona todo lo demás, incluida la velocidad de inducción.',
        '*Filtros de aire en todas las vías venosas*: con cualquier comunicación, una burbuja puede acabar en el cerebro.',
        '*Mantén la resistencia sistémica* en los cortocircuitos derecha-izquierda: la hipotensión aumenta la mezcla y desatura. Fenilefrina o noradrenalina, no más oxígeno.',
        '*Evita subir la resistencia pulmonar*: hipoxia, hipercapnia, acidosis, dolor, PEEP excesiva, hipotermia y presión positiva alta la empeoran.',
        '*En Eisenmenger*, la anestesia regional con bloqueo simpático extenso y la hipovolemia son especialmente peligrosas; la mortalidad perioperatoria es alta y la cirugía debe estar muy justificada.',
        '*Cuidado con la hiperviscosidad y la coagulopatía* del paciente cianótico crónico: hematocrito alto, plaquetas bajas y hemostasia frágil.',
        '*Profilaxis de endocarditis* según la lesión y el procedimiento, y cuidado con las arritmias auriculares, que son la causa más frecuente de descompensación.'
      ]),
      h('p', { class: 'ref', html: txt('Modelo docente: circulación cerrada biventricular con una comunicación resistiva y balance de oxígeno por Fick. Los umbrales de salto oximétrico y de Qp/Qs siguen la práctica del cateterismo; referencias: Warnes et al., guías de cardiopatías congénitas del adulto; Cannesson & Kaplan, anestesia en el adulto congénito.') })
    ));

    recal();
  }

  FE._shunt = { simular, B };
  FE.subtema('cardiaca', {
    id: 'shunts', titulo: 'Cortocircuitos y congénitas',
    intro: 'Qué decide la dirección y el tamaño de un cortocircuito, cómo se calcula el Qp/Qs con saturaciones y qué mueve cada maniobra anestésica.',
    render
  }, 8);
})();
