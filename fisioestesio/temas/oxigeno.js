/* FisioEstesio — Respiratoria: oxigenación, V/Q y espacio muerto
   Modelo de Riley de tres compartimentos resuelto en estado estable. */
(function () {
  const { h, sv, num, p: P, ul: UL, txt, slider, anim, vive, escala, mets } = FE;

  const B = {
    alt: 0,        // altitud en metros
    fio2: 0.21,
    shunt: 0.03,   // fracción de cortocircuito
    vdvt: 0.32,    // espacio muerto / volumen corriente
    vt: 500, fr: 12,
    hb: 14, gc: 5.0, vo2: 250, vco2: 200,
    temp: 37, ph: 7.40, dpg: 1        // factores del P50
  };

  const patm = alt => 760 * Math.pow(1 - 2.25577e-5 * alt, 5.25588);

  // P50 corregido por temperatura, pH, PCO2 y 2,3-DPG
  function p50de(p, pco2) {
    let k = 0;
    k += 0.024 * (p.temp - 37);
    k += -0.48 * (p.ph - 7.40);
    k += 0.06 * Math.log10(Math.max(10, pco2) / 40);
    k += 0.30 * (p.dpg - 1) * 0.1;
    return 26.8 * Math.pow(10, k);
  }
  // saturación (Severinghaus) con desplazamiento del P50
  function sat(po2, p50) {
    const p = Math.max(0.1, po2 * 26.8 / p50);
    return Math.min(1, 1 / (23400 / (p * p * p + 150 * p) + 1));
  }
  function po2de(s, p50) {           // inversa por bisección
    let a = 1, b = 700;
    for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (sat(m, p50) < s) a = m; else b = m; }
    return (a + b) / 2;
  }
  const cont = (po2, s, hb) => 1.34 * hb * s + 0.003 * po2;   // mL O2/dL
  // inversa: de contenido a PO2 (incluye el O2 disuelto), por bisección
  function po2cont(c, hb, p50) {
    let a = 1, b = 800;
    for (let i = 0; i < 70; i++) {
      const m = (a + b) / 2;
      if (cont(m, sat(m, p50), hb) < c) a = m; else b = m;
    }
    return (a + b) / 2;
  }

  function gases(ent) {
    const p = Object.assign({}, B, ent || {});
    const pb = patm(p.alt), pio2 = (pb - 47) * p.fio2;
    const va = Math.max(0.3, (p.vt * (1 - p.vdvt)) * p.fr / 1000);   // L/min
    const paco2 = Math.min(120, 0.863 * p.vco2 / va);
    const p50 = p50de(p, paco2);
    const R = p.vco2 / p.vo2;
    const pao2A = Math.max(5, pio2 - paco2 / R);                      // alveolar ideal
    const cc = cont(pao2A, sat(pao2A, p50), p.hb);
    // el contenido venoso depende del arterial: iteración
    let cv = cc - p.vo2 / (Math.max(1, p.gc) * 10), ca = cc;
    for (let i = 0; i < 60; i++) {
      ca = (1 - p.shunt) * cc + p.shunt * cv;
      cv = ca - p.vo2 / (Math.max(1, p.gc) * 10);
    }
    const pao2 = po2cont(ca, p.hb, p50), sa = sat(pao2, p50);
    const pvo2 = po2cont(Math.max(0.5, cv), p.hb, p50), sv = sat(pvo2, p50);
    return {
      p, pb, pio2, paco2, pao2A, pao2, sa, ca, cv, sv, pvo2, p50, va,
      aa: pao2A - pao2, pf: pao2 / p.fio2, do2: ca * p.gc * 10,
      eo2: (ca - cv) / Math.max(0.1, ca), shunt: p.shunt, vdvt: p.vdvt,
      vm: p.vt * p.fr / 1000
    };
  }

  const ESC = [
    ['Sano al nivel del mar', {}, 'Referencia: PaO₂ cercana a 95 mmHg, gradiente alveoloarterial pequeño y cortocircuito fisiológico del 3 %.'],
    ['Bogotá, 2.640 m', { alt: 2640, fr: 15 }, 'La presión barométrica cae a unos 550 mmHg y con ella la presión inspirada de oxígeno. *La misma fisiología, con menos oxígeno disponible*: el residente aclimatado hiperventila un poco, su PaCO₂ baja y aun así la PaO₂ ronda los 60 mmHg con una saturación del 90 %. Todo margen de seguridad se estrecha: la apnea desatura mucho antes.'],
    ['Medellín, 1.495 m', { alt: 1495, fr: 13 }, 'A media altura el efecto es menor pero real. Recuerda corregir tus expectativas de gasometría y de saturación antes de llamar hipoxemia a lo que es altitud.'],
    ['Atelectasias tras la inducción', { shunt: 0.15, fio2: 0.4 }, 'Entre el 15 y el 20 % de la capacidad residual funcional se pierde al inducir. El cortocircuito sube y la PaO₂ cae más de lo que la FiO₂ puede compensar: la respuesta es *PEEP y reclutamiento*, no más oxígeno.'],
    ['Ventilación unipulmonar', { shunt: 0.30, fio2: 0.8, vt: 400, fr: 14 }, 'El pulmón no ventilado sigue recibiendo sangre: cortocircuito obligado del 25 al 30 %, que la vasoconstricción pulmonar hipóxica reduce con el tiempo. Mira cuánto sube la PaO₂ al pasar la FiO₂ de 0,8 a 1: poco.'],
    ['SDRA grave', { shunt: 0.38, fio2: 1.0, vdvt: 0.45, vt: 400, fr: 24 }, 'Cortocircuito que *no responde al oxígeno*. La PaO₂/FiO₂ se desploma. Lo que mejora la oxigenación aquí es reclutar (PEEP, decúbito prono), no subir la FiO₂.'],
    ['Embolia pulmonar', { vdvt: 0.58, shunt: 0.08, fr: 22 }, 'Predomina el *espacio muerto*: zonas ventiladas sin perfusión. Sube la ventilación minuto necesaria y aparece el gradiente entre el CO₂ arterial y el espirado, que es el dato del capnógrafo.'],
    ['EPOC descompensado', { shunt: 0.12, vdvt: 0.52, fio2: 0.28, fr: 16, vco2: 230 }, 'Mezcla de V/Q bajos y altos. Una FiO₂ moderada corrige bien la hipoxemia porque el problema no es cortocircuito puro; pasarse con el oxígeno empeora la retención de CO₂.'],
    ['Hipoventilación', { fr: 9, vt: 450 }, 'Sin enfermedad pulmonar: el gradiente alveoloarterial sigue normal y la hipoxemia se corrige con cualquier aporte de oxígeno. *Si el gradiente es normal, el problema es la ventilación, no el pulmón*.'],
    ['Anemia aguda', { hb: 7 }, 'PaO₂ y saturación perfectas con transporte de oxígeno a la mitad. La oximetría no ve esto: mira el contenido, no el porcentaje.'],
    ['Bajo gasto cardiaco', { gc: 2.6, shunt: 0.15 }, 'El gasto bajo hunde la saturación venosa mixta y, con cortocircuito, esa sangre venosa más desaturada contamina más la arterial. *Mejorar el gasto mejora la PaO₂*: una de las conexiones menos intuitivas y más útiles.']
  ];

  function render(v) {
    let p = Object.assign({}, B), s = gases(p);

    /* ---- curva de disociación ---- */
    const cd = sv('svg', { class: 'fig', viewBox: '0 0 380 290', role: 'img', 'aria-label': 'Curva de disociación de la hemoglobina' });
    const mc = (t, a, pa) => { const e = sv(t, a); (pa || cd).append(e); return e; };
    const cx = escala(0, 140, 52, 360), cy = escala(0, 100, 246, 22);
    [0, 25, 50, 75, 100].forEach(y => {
      mc('line', { x1: 52, y1: cy(y), x2: 360, y2: cy(y), stroke: 'var(--line)', opacity: .25 });
      mc('text', { x: 46, y: cy(y) + 4, fill: 'var(--mut)', 'font-size': 10.5, 'text-anchor': 'end' }).append(document.createTextNode(y));
    });
    [0, 40, 60, 100, 140].forEach(x => mc('text', { x: cx(x), y: 264, fill: 'var(--mut)', 'font-size': 10.5, 'text-anchor': 'middle' }).append(document.createTextNode(x)));
    mc('text', { x: 206, y: 282, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'middle' }).append(document.createTextNode('PO₂ (mmHg)'));
    mc('text', { x: 14, y: 135, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'middle', transform: 'rotate(-90 14 135)' }).append(document.createTextNode('Saturación (%)'));
    const cRef = mc('path', { fill: 'none', stroke: 'var(--mut)', 'stroke-width': 1.6, 'stroke-dasharray': '4 3' });
    const cAct = mc('path', { fill: 'none', stroke: 'var(--art)', 'stroke-width': 2.4 });
    const gPt = mc('g', {});
    let d = '';
    for (let x = 1; x <= 140; x += 1) d += (d ? 'L' : 'M') + cx(x).toFixed(1) + ' ' + cy(sat(x, 26.8) * 100).toFixed(1);
    cRef.setAttribute('d', d);

    function pintaCD() {
      let d2 = '';
      for (let x = 1; x <= 140; x += 1) d2 += (d2 ? 'L' : 'M') + cx(x).toFixed(1) + ' ' + cy(sat(x, s.p50) * 100).toFixed(1);
      cAct.setAttribute('d', d2);
      gPt.textContent = '';
      const punto = (po2, st, col, et, dy) => {
        const X = cx(Math.min(140, po2)), Y = cy(st * 100);
        mc('circle', { cx: X, cy: Y, r: 5, fill: col, stroke: 'var(--bg)', 'stroke-width': 1.5 }, gPt);
        const fin = X > 236;
        mc('text', { x: fin ? X - 8 : X + 8, y: Y + dy, fill: col, 'font-size': 11, 'text-anchor': fin ? 'end' : 'start' }, gPt)
          .append(document.createTextNode(et + ' ' + num(po2, 0) + '/' + num(st * 100, 0) + ' %'));
      };
      punto(s.pvo2, s.sv, 'var(--ven)', 'venosa', 16);
      punto(s.pao2, s.sa, 'var(--art)', 'arterial', -8);
      mc('line', { x1: cx(s.p50), y1: cy(50), x2: cx(s.p50), y2: 246, stroke: 'var(--warn)', 'stroke-dasharray': '3 3', opacity: .8 }, gPt);
      mc('text', { x: cx(s.p50), y: 240, fill: 'var(--warn)', 'font-size': 10.5, 'text-anchor': 'middle' }, gPt)
        .append(document.createTextNode('P50 ' + num(s.p50, 1)));
    }

    /* ---- diagrama de isoshunt ---- */
    const iso = sv('svg', { class: 'fig', viewBox: '0 0 380 290', role: 'img', 'aria-label': 'PaO2 según FiO2 para distintos cortocircuitos' });
    const mi = (t, a, pa) => { const e = sv(t, a); (pa || iso).append(e); return e; };
    const ix = escala(0.21, 1, 52, 360), iy = escala(0, 600, 246, 22);
    [0, 200, 400, 600].forEach(y => {
      mi('line', { x1: 52, y1: iy(y), x2: 360, y2: iy(y), stroke: 'var(--line)', opacity: .25 });
      mi('text', { x: 46, y: iy(y) + 4, fill: 'var(--mut)', 'font-size': 10.5, 'text-anchor': 'end' }).append(document.createTextNode(y));
    });
    [0.21, 0.4, 0.6, 0.8, 1].forEach(x => mi('text', { x: ix(x), y: 264, fill: 'var(--mut)', 'font-size': 10.5, 'text-anchor': 'middle' }).append(document.createTextNode(num(x, 2))));
    mi('text', { x: 206, y: 282, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'middle' }).append(document.createTextNode('FiO₂'));
    mi('text', { x: 14, y: 135, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'middle', transform: 'rotate(-90 14 135)' }).append(document.createTextNode('PaO₂ (mmHg)'));
    const gIso = mi('g', {}), ptIso = mi('circle', { r: 6, fill: 'var(--ink)', stroke: 'var(--bg)', 'stroke-width': 2 });
    const labIso = mi('text', { fill: 'var(--ink)', 'font-size': 11, 'text-anchor': 'middle' });

    function pintaIso() {
      gIso.textContent = '';
      [0, 0.10, 0.20, 0.30, 0.50].forEach(sh => {
        let d2 = '';
        for (let f = 0.21; f <= 1.001; f += 0.02) {
          const g = gases({ ...p, fio2: f, shunt: sh });
          d2 += (d2 ? 'L' : 'M') + ix(f).toFixed(1) + ' ' + iy(Math.min(600, g.pao2)).toFixed(1);
        }
        const act = Math.abs(sh - s.shunt) < 0.03;
        mi('path', { d: d2, fill: 'none', stroke: act ? 'var(--art)' : 'var(--vol)', 'stroke-width': act ? 2.6 : 1.5, opacity: act ? 1 : .55 }, gIso);
        const g1 = gases({ ...p, fio2: 1, shunt: sh });
        mi('text', { x: 356, y: iy(Math.min(600, g1.pao2)) + 3, fill: act ? 'var(--art)' : 'var(--vol)', 'font-size': 10.5, 'text-anchor': 'end' }, gIso)
          .append(document.createTextNode(num(sh * 100, 0) + ' %'));
      });
      ptIso.setAttribute('cx', ix(Math.min(1, p.fio2))); ptIso.setAttribute('cy', iy(Math.min(600, s.pao2)));
      labIso.setAttribute('x', Math.min(330, Math.max(70, ix(p.fio2)))); labIso.setAttribute('y', Math.max(18, iy(Math.min(600, s.pao2)) - 12));
      labIso.textContent = 'PaO₂ ' + num(s.pao2, 0);
    }

    /* ---- tres compartimentos ---- */
    const tc = sv('svg', { class: 'fig', viewBox: '0 0 740 236', role: 'img', 'aria-label': 'Modelo de tres compartimentos' });
    const mt = (t, a, pa) => { const e = sv(t, a); (pa || tc).append(e); return e; };
    mt('text', { x: 370, y: 16, fill: 'var(--mut)', 'font-size': 12, 'text-anchor': 'middle' }).append(document.createTextNode('Modelo de Riley: el pulmón real repartido en tres compartimentos'));
    const gTC = mt('g', {});
    function pintaTC() {
      gTC.textContent = '';
      const cajas = [
        ['Espacio muerto', 'ventilado y no perfundido', s.vdvt, 'var(--mut)', 'V/Q = ∞'],
        ['Unidades ideales', 'ventilación y perfusión acopladas', 1 - s.shunt - s.vdvt * 0.3, 'var(--vol)', 'V/Q ≈ 1'],
        ['Cortocircuito', 'perfundido y no ventilado', s.shunt, 'var(--art)', 'V/Q = 0']
      ];
      let x = 40;
      cajas.forEach(([n, sub, fr, col, vq]) => {
        const w = Math.max(70, 640 * Math.max(0.06, fr));
        mt('rect', { x, y: 40, width: w, height: 92, rx: 10, fill: col, 'fill-opacity': .18, stroke: col, 'stroke-width': 1.6 }, gTC);
        mt('text', { x: x + w / 2, y: 62, fill: 'var(--ink)', 'font-size': 12.5, 'text-anchor': 'middle' }, gTC).append(document.createTextNode(n));
        mt('text', { x: x + w / 2, y: 80, fill: col, 'font-size': 11.5, 'text-anchor': 'middle' }, gTC).append(document.createTextNode(vq));
        mt('text', { x: x + w / 2, y: 100, fill: 'var(--mut)', 'font-size': 10.5, 'text-anchor': 'middle' }, gTC).append(document.createTextNode(num(fr * 100, 0) + ' %'));
        mt('text', { x: x + w / 2, y: 122, fill: 'var(--mut)', 'font-size': 10.5, 'text-anchor': 'middle' }, gTC).append(document.createTextNode(sub));
        x += w + 14;
      });
      mt('text', { x: 40, y: 164, fill: 'var(--mut)', 'font-size': 11.5 }, gTC)
        .append(document.createTextNode('El espacio muerto se paga en CO₂ y en ventilación minuto; el cortocircuito, en oxígeno.'));
      mt('text', { x: 40, y: 186, fill: 'var(--ink)', 'font-size': 12 }, gTC)
        .append(document.createTextNode('PaCO₂ ' + num(s.paco2, 0) + ' mmHg con ' + num(s.vm, 1) + ' L/min de ventilación minuto, de los que ' + num(s.va, 1) + ' son útiles'));
      mt('text', { x: 40, y: 208, fill: 'var(--ink)', 'font-size': 12 }, gTC)
        .append(document.createTextNode('PaO₂ ' + num(s.pao2, 0) + ' mmHg con FiO₂ ' + num(p.fio2, 2) + ' · gradiente alveoloarterial ' + num(s.aa, 0) + ' mmHg'));
    }

    const met = mets([
      { l: 'Presión barométrica', u: 'mmHg', f: x => x.pb, dec: 0 },
      { l: 'PiO₂', u: 'mmHg', f: x => x.pio2, dec: 0 },
      { l: 'PAO₂ ideal', u: 'mmHg', f: x => x.pao2A, dec: 0 },
      { l: 'PaO₂', u: 'mmHg', f: x => x.pao2, dec: 0 },
      { l: 'SaO₂', u: '%', f: x => x.sa * 100, dec: 0 },
      { l: 'PaCO₂', u: 'mmHg', f: x => x.paco2, dec: 0 },
      { l: 'Gradiente alveoloarterial', u: 'mmHg', f: x => x.aa, dec: 0 },
      { l: 'PaO₂ / FiO₂', u: '', f: x => x.pf, dec: 0 },
      { l: 'Contenido arterial', u: 'mL/dL', f: x => x.ca, dec: 1 },
      { l: 'Contenido venoso', u: 'mL/dL', f: x => x.cv, dec: 1 },
      { l: 'SvO₂', u: '%', f: x => x.sv * 100, dec: 0 },
      { l: 'Transporte de O₂', u: 'mL/min', f: x => x.do2, dec: 0 },
      { l: 'Extracción de O₂', u: '%', f: x => x.eo2 * 100, dec: 0 },
      { l: 'Ventilación alveolar', u: 'L/min', f: x => x.va, dec: 1 },
      { l: 'P50', u: 'mmHg', f: x => x.p50, dec: 1 }
    ]);
    const nota = h('div', { class: 'note' }), alerta = h('div', { class: 'note' });

    const fp = FE.panelFormulas(
      ['presión barométrica y FiO₂', '*gas alveolar*', 'mezcla con el cortocircuito', 'contenido y transporte'],
      [
        { n: 'Presión inspirada de oxígeno', f: 'PiO₂ = (P~barométrica~ − 47) × FiO₂',
          v: x => '(' + num(x.pb, 0) + ' − 47) × ' + num(x.p.fio2, 2) + ' = ' + num(x.pio2, 0) + ' mmHg',
          nota: 'El 47 es la presión de vapor de agua a 37 °C, y no cambia con la altitud: por eso en altura pesa proporcionalmente más.' },
        { n: 'Ecuación del gas alveolar', f: 'PAO₂ = PiO₂ − PaCO₂ / R',
          d: [['R', 'cociente respiratorio, ≈ 0,8']],
          v: x => num(x.pio2, 0) + ' − ' + num(x.paco2, 0) + '/' + num(x.p.vco2 / x.p.vo2, 2) + ' = ' + num(x.pao2A, 0) + ' mmHg',
          nota: 'Es la puerta de entrada a todo: sin ella no se puede calcular el gradiente ni interpretar una hipoxemia.' },
        { n: 'Gradiente alveoloarterial', f: 'A-a = PAO₂ − PaO₂   ·   normal ≈ (edad/4) + 4',
          v: x => num(x.pao2A, 0) + ' − ' + num(x.pao2, 0) + ' = ' + num(x.aa, 0) + ' mmHg',
          nota: 'Gradiente *normal* con hipoxemia: hipoventilación o altitud. Gradiente *alto*: cortocircuito, alteración V/Q o difusión. Con FiO₂ altas el gradiente se dispara y deja de ser comparable: ahí usa la PaO₂/FiO₂.' },
        { n: 'Ecuación del cortocircuito', f: 'Qs/Qt = (CcO₂ − CaO₂) / (CcO₂ − CvO₂)',
          v: x => num(x.shunt * 100, 0) + ' % con contenido arterial de ' + num(x.ca, 1) + ' y venoso de ' + num(x.cv, 1) + ' mL/dL',
          nota: 'Por encima del 30 % la FiO₂ deja de servir: esa sangre nunca toca un alvéolo. Mira el diagrama de isoshunt.' },
        { n: 'Contenido arterial de oxígeno', f: 'CaO₂ = 1,34 × Hb × SaO₂ + 0,003 × PaO₂',
          v: x => '1,34 × ' + num(x.p.hb, 1) + ' × ' + num(x.sa, 2) + ' = ' + num(x.ca, 1) + ' mL/dL',
          nota: 'El oxígeno disuelto es casi nada salvo en cámara hiperbárica. Lo que transporta es la hemoglobina.' },
        { n: 'Transporte de oxígeno', f: 'DO₂ = GC × CaO₂ × 10',
          d: [['normal', '~1.000 mL/min'], ['consumo', '~250 mL/min']],
          v: x => num(x.p.gc, 1) + ' × ' + num(x.ca, 1) + ' × 10 = ' + num(x.do2, 0) + ' mL/min',
          nota: 'Tres palancas: hemoglobina, saturación y gasto cardiaco. La oximetría solo vigila una.' },
        { n: 'Espacio muerto (Bohr-Enghoff)', f: 'Vd/Vt = (PaCO₂ − PECO₂) / PaCO₂',
          v: x => num(x.vdvt * 100, 0) + ' % del volumen corriente',
          nota: 'En la práctica lo ves como la diferencia entre el CO₂ arterial y el del capnógrafo: si se abre de repente, piensa en embolia, bajo gasto o hipovolemia.' },
        { n: 'Ventilación alveolar y CO₂', f: 'PaCO₂ = 0,863 × VCO₂ / VA',
          v: x => '0,863 × ' + num(x.p.vco2, 0) + ' / ' + num(x.va, 1) + ' = ' + num(x.paco2, 0) + ' mmHg',
          nota: 'La PaCO₂ solo depende de producción y ventilación alveolar. Subir la frecuencia con volumen bajo ventila poco: crece la fracción de espacio muerto.' }
      ],
      'Modelo de Riley en estado estable: compartimento ideal por la ecuación del gas alveolar, mezcla venosa por la ecuación del cortocircuito y saturación por la ecuación de Severinghaus con P50 corregido.');

    function recal() {
      s = gases(p); pintaCD(); pintaIso(); pintaTC(); met.pinta(s); fp.pinta(s);
      const av = [];
      if (s.sa < 0.90) av.push('saturación del ' + num(s.sa * 100, 0) + ' %');
      if (s.pf < 300 && p.fio2 > 0.3) av.push('PaO₂/FiO₂ de ' + num(s.pf, 0));
      if (s.aa > 30) av.push('gradiente alveoloarterial de ' + num(s.aa, 0) + ' mmHg');
      if (s.paco2 > 50) av.push('PaCO₂ de ' + num(s.paco2, 0) + ' mmHg');
      if (s.do2 < 600) av.push('transporte de oxígeno de ' + num(s.do2, 0) + ' mL/min');
      if (s.sv < 0.60) av.push('saturación venosa mixta del ' + num(s.sv * 100, 0) + ' %');
      if (av.length) {
        alerta.style.borderColor = s.sa < 0.88 || s.do2 < 500 ? 'var(--art)' : 'var(--warn)';
        alerta.innerHTML = txt('*Atención:* ' + av.join('; ') + '.');
      } else {
        alerta.style.borderColor = 'var(--vol)';
        alerta.innerHTML = txt('Oxigenación adecuada: PaO₂ de ' + num(s.pao2, 0) + ' mmHg, saturación del ' + num(s.sa * 100, 0) + ' % y transporte de ' + num(s.do2, 0) + ' mL/min.');
      }
    }

    const sl = {};
    const ctr = [
      ['fio2', 'FiO₂', '', 0.21, 1, 0.01, 2],
      ['alt', 'Altitud', 'm', 0, 4000, 20, 0],
      ['shunt', 'Cortocircuito', 'fracción', 0, 0.6, 0.01, 2],
      ['vdvt', 'Espacio muerto (Vd/Vt)', 'fracción', 0.2, 0.7, 0.01, 2],
      ['vt', 'Volumen corriente', 'mL', 250, 800, 10, 0],
      ['fr', 'Frecuencia respiratoria', '/min', 4, 35, 1, 0],
      ['hb', 'Hemoglobina', 'g/dL', 5, 18, 0.5, 1],
      ['gc', 'Gasto cardiaco', 'L/min', 1.5, 10, 0.1, 1],
      ['vo2', 'Consumo de O₂', 'mL/min', 120, 600, 10, 0],
      ['temp', 'Temperatura', '°C', 32, 41, 0.5, 1],
      ['ph', 'pH', '', 7.0, 7.6, 0.01, 2]
    ].map(([k, l, u, min, max, step, d]) => sl[k] = slider({
      id: 'ox-' + k, l, u, min, max, step, val: B[k], d, on: x => { p[k] = x; recal(); }
    }));

    const esel = h('div', { class: 'esc' });
    const bs = ESC.map((e, i) => {
      const b = h('button', {
        type: 'button', 'aria-pressed': i === 0, onclick: () => {
          bs.forEach((z, j) => z.setAttribute('aria-pressed', i === j));
          p = Object.assign({}, B, e[1]);
          for (const k in sl) sl[k].set(p[k]);
          nota.innerHTML = txt('*' + e[0] + '.* ' + e[2]); recal();
        }
      }, e[0]);
      esel.append(b); return b;
    });
    nota.innerHTML = txt('*Sano al nivel del mar.* ' + ESC[0][2]);

    v.append(fp);
    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Escenarios'), esel, nota, alerta));
    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Dónde se pierde el oxígeno'), tc));
    v.append(h('div', { class: 'grid c2' },
      h('div', { class: 'pan' }, h('h3', {}, 'Palancas'), h('div', { class: 'ctr' }, ctr)),
      h('div', {},
        h('div', { class: 'pan' }, h('h3', {}, 'Curva de disociación'), cd,
          h('div', { class: 'key' },
            h('span', {}, h('i', { style: 'background:var(--art)' }), 'Curva del paciente'),
            h('span', {}, h('i', { style: 'background:var(--mut)' }), 'Curva estándar (P50 26,8)')),
          h('p', { class: 'fn', html: txt('A la derecha (fiebre, acidosis, CO₂ alto, 2,3-DPG alto) la hemoglobina *suelta* oxígeno en el tejido; a la izquierda (hipotermia, alcalosis, sangre almacenada) lo *retiene*.') })),
        h('div', { class: 'pan' }, h('h3', {}, 'Diagrama de isoshunt'), iso,
          h('p', { class: 'fn', html: txt('Cada curva es un porcentaje de cortocircuito. Fíjate en cómo se aplanan: con cortocircuito alto, *subir la FiO₂ casi no mueve la PaO₂*.') })))));
    v.append(h('div', { class: 'pan' }, met));

    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Las cinco causas de hipoxemia y cómo distinguirlas'),
      h('div', { class: 'scroll' }, h('table', { class: 'stack' },
        h('thead', {}, h('tr', {}, ['Causa', 'Gradiente A-a', 'Responde al O₂', 'PaCO₂', 'Ejemplo en quirófano'].map(x => h('th', {}, x)))),
        h('tbody', {}, [
          ['Baja PiO₂ (altitud, mezcla hipóxica)', 'Normal', 'Sí', 'Normal o baja', 'Flujómetro mal puesto, altitud, fallo de la mezcla'],
          ['Hipoventilación', 'Normal', 'Sí', '*Alta*', 'Opioides, relajante residual, ventilación insuficiente'],
          ['Alteración V/Q', 'Alto', 'Sí', 'Variable', 'EPOC, asma, atelectasia parcial, secreciones'],
          ['Cortocircuito', 'Alto', '*No*', 'Normal o baja', 'Atelectasia, ventilación unipulmonar, SDRA, neumonía'],
          ['Difusión', 'Alto', 'Sí', 'Normal', 'Fibrosis; rara vez relevante en reposo'],
          ['Contenido venoso bajo (con cortocircuito)', 'Alto', 'Parcial', 'Normal', 'Bajo gasto, anemia, consumo alto (fiebre, escalofrío)']
        ].map(r => h('tr', {}, r.map(c => h('td', { html: txt(c) }))))))),
      h('div', { class: 'cl' }, h('h4', {}, 'Para la práctica'),
        UL([
          'Antes de subir la FiO₂, pregúntate *si la hipoxemia responde al oxígeno*: si es cortocircuito, lo que hace falta es reclutar.',
          'La saturación es un mal termómetro en la meseta de la curva: entre PaO₂ de 100 y 500 la oximetría no cambia, pero tu margen ante una apnea sí.',
          'En altura, reajusta tus referencias: una saturación del 90 % en Bogotá no significa lo mismo que al nivel del mar.',
          'La vasoconstricción pulmonar hipóxica es tu aliada en la ventilación unipulmonar: la inhiben los anestésicos inhalados a dosis altas, los vasodilatadores y la alcalosis.',
          'Un salto brusco en la diferencia entre PaCO₂ y CO₂ espirado es espacio muerto nuevo: embolia, bajo gasto o hipovolemia aguda.',
          'Hemoglobina, saturación y gasto: el transporte de oxígeno tiene tres palancas y la oximetría solo ve una.'
        ])),
      h('p', { class: 'ref', html: txt('Referencias: West, _Respiratory Physiology_; Riley & Cournand (modelo de tres compartimentos); Severinghaus (curva de disociación); Benatar et al. (diagrama de isoshunt).') })
    ));

    recal();
  }

  FE._ox = { gases, sat, B, patm };
  FE.subtema('respiratoria', {
    id: 'oxigenacion', titulo: 'Oxigenación y V/Q',
    intro: 'De la presión barométrica al tejido: gas alveolar, gradiente, cortocircuito, espacio muerto, curva de disociación y transporte de oxígeno. Con la altitud como palanca, porque no todos operamos al nivel del mar.',
    render
  }, 1);
})();
