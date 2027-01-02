/* FisioEstesio — Fisiología cardiaca */
(function () {
  const { h, sv, num, p: P, ul: UL, txt, slider, anim, vive, escala } = FE;
  const M = FE.motor;

  /* ---------- escenarios clínicos y farmacológicos ---------- */
  const ESC = [
    { id: 'basal', n: 'Basal sano', p: {}, nota: 'Adulto de 70 kg despierto: VS 72 mL, GC 5 L/min, 122/71, PTDVI 9 mmHg, Ea/Ees 0,6.' },
    { id: 'hipo', n: 'Hipovolemia', p: { pla: 2, hr: 95, rsvr: 1.25 }, nota: 'Cae la precarga: el bucle se estrecha y se desplaza a la izquierda. El VS cae aunque la contractilidad (pendiente Ees) esté intacta. La taquicardia y la vasoconstricción sostienen la PAM hasta que se agotan: por eso el paciente hipovolémico se desploma al inducir.' },
    { id: 'sobre', n: 'Sobrecarga de volumen', p: { pla: 16, hr: 78 }, nota: 'Más precarga suma VS por Frank-Starling, pero sobre la rama plana de la curva el precio es presión de llenado alta (PTDVI > 18 mmHg): congestión pulmonar sin ganancia de gasto.' },
    { id: 'sepsis', n: 'Vasoplejía / sepsis', p: { rsvr: 0.5, hr: 115, pla: 5, emax: 2.2 }, nota: 'Poscarga muy baja: bucle alto y angosto en presión, VS conservado o alto, GC elevado con PAM baja. El problema no es la bomba, es el tono: vasopresor antes que inotrópico.' },
    { id: 'hta', n: 'HTA crónica / aorta rígida', p: { rsvr: 1.45, ca: 0.65, emax: 3.2, beta: 0.042, hr: 68 }, nota: 'Compliance aórtica baja: presión de pulso amplia, PAS alta con PAD conservada o baja. Hipertrofia concéntrica (Ees alta, cámara rígida) → muy sensible a la hipovolemia y a la taquicardia.' },
    { id: 'fsist', n: 'Falla sistólica (FEVI 25 %)', p: { emax: 0.85, pla: 16, beta: 0.032, hr: 88, rsvr: 1.25 }, nota: 'Ees plana: el bucle es bajo, ancho y desplazado a la derecha. La poscarga domina el VS (sensibilidad a la poscarga), así que bajar la RVS sube el gasto. Ea/Ees > 1,5 = acoplamiento ineficiente.' },
    { id: 'fdiast', n: 'Falla diastólica (ICFEp)', p: { beta: 0.055, emax: 3.4, pla: 17, hr: 92, rsvr: 1.35, ca: 0.7 }, nota: 'Cámara rígida: la curva de llenado se empina, el bucle es estrecho y alto. Depende de la patada auricular y de un tiempo diastólico suficiente: la FA rápida o la taquicardia lo descompensan. FE normal con VS bajo.' },
    { id: 'propofol', n: 'Propofol 2 mg/kg', p: { rsvr: 0.68, pla: 3, emax: 2.1, hr: 72 }, nota: 'Venodilatación (↓precarga) + arteriodilatación (↓RVS) + depresión miocárdica leve, sin taquicardia refleja compensadora. La caída de PAM es la suma de los tres, y es máxima en hipovolémicos y ancianos con aorta rígida.' },
    { id: 'sevo', n: 'Sevoflurano 1 CAM', p: { rsvr: 0.78, emax: 2.0, pla: 4.5, hr: 80 }, nota: 'Vasodilatación dosis-dependiente con depresión contráctil moderada; mantiene mejor la FC que el propofol. El GC se conserva más que la PAM.' },
    { id: 'keta', n: 'Ketamina 1,5 mg/kg', p: { hr: 98, rsvr: 1.3, emax: 2.9, pla: 7.5 }, nota: 'Simpaticomimética indirecta: ↑FC, ↑RVS, ↑precarga → sube PAM y consumo miocárdico (doble producto). En catecolaminas agotadas (shock prolongado) predomina su efecto inotrópico negativo directo.' },
    { id: 'neuro', n: 'Bloqueo neuroaxial alto', p: { rsvr: 0.7, pla: 2.5, hr: 52, emax: 2.4 }, nota: 'Simpaticólisis: venodilatación con caída de precarga y, por encima de T4, bloqueo de las fibras cardioaceleradoras → bradicardia paradójica con hipotensión. Volumen + vasopresor; atropina o efedrina si la FC manda.' },
    { id: 'fenil', n: 'Fenilefrina', p: { rsvr: 1.62, hr: 56, pla: 8 }, nota: 'Agonista α₁ puro: sube PAM y PAD (mejora la presión de perfusión coronaria), pero con bradicardia refleja y aumento de poscarga el VS cae. Útil si la hipotensión es por vasoplejía; mala elección si el problema es la bomba.' },
    { id: 'nora', n: 'Noradrenalina', p: { rsvr: 1.3, pla: 8.5, emax: 3.0, hr: 78 }, nota: 'α₁ + β₁: vasoconstricción con algo de inotropía y venoconstricción que recluta volumen no estresado. Sube PAM sin sacrificar tanto el VS como la fenilefrina.' },
    { id: 'dobu', n: 'Dobutamina', p: { emax: 4.2, rsvr: 0.85, hr: 95, pla: 4.5 }, nota: 'β₁ > β₂: Ees más pendiente y algo de vasodilatación → el bucle crece en anchura (↑VS) con menos presión de llenado. Cuesta consumo de O₂ y puede bajar la PAD.' },
    { id: 'esmolol', n: 'Esmolol', p: { hr: 52, emax: 1.9, rsvr: 1.15, pla: 9 }, nota: 'β-bloqueo: menos FC y menos contractilidad → baja el consumo miocárdico y alarga la diástole (mejor perfusión coronaria). Peligroso si el gasto depende de la FC o hay falla descompensada.' },
    { id: 'fa', n: 'FA rápida 150 lpm', p: { hr: 150, pla: 8, beta: 0.04 }, nota: 'Diástole corta: el llenado se trunca y se pierde la contribución auricular (hasta 30 % del VTD en cámaras rígidas). Cae el VS, sube el consumo y se acorta el tiempo de perfusión coronaria. Control de frecuencia o cardioversión.' }
  ];

  /* ---------- eventos valvulares dentro del latido ---------- */
  function eventos(s) {
    const r = s.reg, n = r.t.length, ev = {};
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (r.qm[i] > 0 && r.qm[j] === 0 && ev.cm === undefined) ev.cm = i;   // cierre mitral (R1)
      if (r.qa[i] === 0 && r.qa[j] > 0 && ev.aa === undefined) ev.aa = j;   // apertura aórtica
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (r.qa[i] > 0 && r.qa[j] === 0 && ev.ca === undefined) ev.ca = i;   // cierre aórtico (R2)
      if (ev.ca !== undefined && r.qm[i] === 0 && r.qm[j] > 0 && ev.am === undefined) ev.am = j; // apertura mitral
    }
    if (ev.cm === undefined) ev.cm = 0;
    if (ev.am === undefined) ev.am = n - 1;
    return ev;
  }

  const FASES = [
    ['Contracción isovolumétrica', 'cm', 'aa', 'Ambas válvulas cerradas. El volumen no cambia y la presión sube muy rápido: aquí se mide el dP/dt máximo. Es la fase de mayor consumo de O₂ por unidad de trabajo útil.'],
    ['Eyección', 'aa', 'ca', 'Válvula aórtica abierta. Sale el volumen sistólico; la presión ventricular y la aórtica corren juntas. El pico de flujo ocurre en el primer tercio.'],
    ['Relajación isovolumétrica', 'ca', 'am', 'Ambas cerradas otra vez. Proceso activo que consume ATP (recaptación de Ca²⁺ por SERCA): la lusitropía determina qué tan baja queda la presión antes de abrir la mitral.'],
    ['Llenado', 'am', 'cm', 'Llenado rápido pasivo (gradiente AI-VI, onda E), diástasis y patada auricular (onda A, hasta 20-30 % del VTD). Es además la fase en que se perfunde el subendocardio del VI.']
  ];

  /* ---------- corazón esquemático ---------- */
  function corazon() {
    const g = sv('svg', { class: 'fig', viewBox: '0 0 300 330', role: 'img', 'aria-label': 'Corte del corazón izquierdo animado' });
    const mk = (t, a) => { const e = sv(t, a); g.append(e); return e; };
    const tx = (x, y, c, sz, an, w) => mk('text', { x, y, fill: c, 'font-size': sz, 'text-anchor': an || 'middle', 'font-weight': w || 400 });
    // aorta: raíz, cayado y descendente
    const ao = mk('path', {
      d: 'M163 146 L163 108 C163 74 182 60 206 60 C232 60 246 82 246 114 L246 276',
      fill: 'none', stroke: 'var(--art)', 'stroke-width': 24, 'stroke-linecap': 'round', opacity: .35
    });
    // venas pulmonares y aurícula izquierda
    mk('path', { d: 'M18 86 L60 98 M18 130 L62 120', stroke: 'var(--ven)', 'stroke-width': 10, 'stroke-linecap': 'round', opacity: .45 });
    const la = mk('ellipse', { cx: 106, cy: 110, rx: 44, ry: 32, fill: 'var(--ven)', opacity: .3, stroke: 'var(--ven)', 'stroke-width': 2 });
    // ventrículo izquierdo (crece hacia el ápex; la base queda fija)
    const mio = mk('ellipse', { cx: 128, fill: 'var(--pan2)', stroke: 'var(--warn)', 'stroke-width': 2 });
    const cav = mk('ellipse', { cx: 128, fill: 'var(--warn)', opacity: .3 });
    // anillos valvulares (mismo plano, como en el corazón real)
    mk('line', { x1: 86, y1: 148, x2: 132, y2: 148, stroke: 'var(--line)', 'stroke-width': 2 });
    mk('line', { x1: 150, y1: 146, x2: 176, y2: 146, stroke: 'var(--line)', 'stroke-width': 2 });
    const hoja = (x, y, L) => mk('path', { d: `M0 0 L${L} 0`, stroke: 'var(--ink)', 'stroke-width': 5, 'stroke-linecap': 'round', transform: `translate(${x} ${y})` });
    const vm1 = hoja(88, 148, 22), vm2 = hoja(130, 148, -22);
    const va1 = hoja(151, 146, 12), va2 = hoja(175, 146, -12);
    const lAI = tx(106, 116, 'var(--ink)', 13), lVI = tx(128, 214, 'var(--ink)', 14, 'middle', 600);
    const lVol = tx(128, 234, 'var(--ink)', 13), lAo = tx(296, 216, 'var(--art)', 13, 'end');
    tx(106, 72, 'var(--ven)', 12).append(document.createTextNode('Aurícula izquierda'));
    tx(296, 196, 'var(--art)', 12, 'end').append(document.createTextNode('Aorta'));
    tx(128, 314, 'var(--warn)', 12).append(document.createTextNode('Ventrículo izquierdo'));
    tx(80, 168, 'var(--mut)', 11, 'end').append(document.createTextNode('mitral'));
    tx(192, 134, 'var(--mut)', 11, 'start').append(document.createTextNode('aórtica'));

    g.pinta = d => {
      const si = Math.cbrt(d.v / 124), so = Math.cbrt((d.v + 150) / 124);
      const cy = 145 + 54 * so;
      mio.setAttribute('rx', 40 * so); mio.setAttribute('ry', 54 * so); mio.setAttribute('cy', cy);
      cav.setAttribute('rx', 30 * si); cav.setAttribute('ry', 44 * si); cav.setAttribute('cy', cy);
      cav.setAttribute('opacity', (0.18 + 0.5 * Math.min(1, d.plv / 130)).toFixed(3));
      ao.setAttribute('opacity', (0.22 + 0.5 * Math.min(1, (d.pao - 40) / 100)).toFixed(3));
      la.setAttribute('opacity', (0.2 + 0.35 * Math.min(1, d.pla / 25)).toFixed(3));
      const am = d.qm > 0 ? Math.min(1, 0.45 + d.qm / 600) : 0;
      const aa = d.qa > 0 ? Math.min(1, 0.45 + d.qa / 700) : 0;
      vm1.setAttribute('transform', `translate(88 148) rotate(${72 * am})`);
      vm2.setAttribute('transform', `translate(130 148) rotate(${-72 * am})`);
      va1.setAttribute('transform', `translate(151 146) rotate(${-74 * aa})`);
      va2.setAttribute('transform', `translate(175 146) rotate(${74 * aa})`);
      lAI.textContent = num(d.pla, 0) + ' mmHg';
      lVI.textContent = num(d.plv, 0) + ' mmHg';
      lVol.textContent = num(d.v, 0) + ' mL';
      lAo.textContent = num(d.pao, 0) + ' mmHg';
      lVI.setAttribute('y', cy - 4); lVol.setAttribute('y', cy + 16);
    };
    return g;
  }

  /* ---------- diagrama de Wiggers ---------- */
  function wiggers() {
    const W = 780, H = 470, x0 = 54, x1 = 768;
    const g = sv('svg', { class: 'fig', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Diagrama de Wiggers animado' });
    const mk = (t, a, pa) => { const e = sv(t, a); (pa || g).append(e); return e; };
    const cp = mk('clipPath', { id: 'wgclip' });
    cp.append(sv('rect', { x: x0, y: 14, width: x1 - x0, height: 412 }));
    const gBand = mk('g', { 'clip-path': 'url(#wgclip)' }), gCur = mk('g', {}), gEv = mk('g', {});
    const yP = escala(0, 140, 210, 22), yV = escala(30, 150, 318, 248), yE = escala(-.45, 1.15, 420, 340);
    // marcos y etiquetas fijas
    [[22, 210, 'Presión (mmHg)'], [248, 318, 'Volumen VI (mL)'], [340, 420, 'ECG']].forEach(([a, b, t]) => {
      mk('line', { x1: x0, y1: b, x2: x1, y2: b, stroke: 'var(--line)' });
      mk('line', { x1: x0, y1: a, x2: x0, y2: b, stroke: 'var(--line)' });
      mk('text', { x: x0, y: a - 7, fill: 'var(--mut)', 'font-size': 12.5 }).append(document.createTextNode(t));
    });
    [0, 40, 80, 120].forEach(v => {
      mk('line', { x1: x0, y1: yP(v), x2: x1, y2: yP(v), stroke: 'var(--line)', opacity: .45 });
      mk('text', { x: x0 - 6, y: yP(v) + 4, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'end' }).append(document.createTextNode(v));
    });
    [50, 100, 150].forEach(v =>
      mk('text', { x: x0 - 6, y: yV(v) + 4, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'end' }).append(document.createTextNode(v)));
    const pth = (c, w, o) => mk('path', { fill: 'none', stroke: c, 'stroke-width': w, opacity: o || 1, 'stroke-linejoin': 'round' });
    const cPlv = pth('var(--warn)', 2.6), cPao = pth('var(--art)', 2.2), cPla = pth('var(--ven)', 2),
      cV = pth('var(--vol)', 2.4), cE = pth('var(--ecg)', 2);
    const cur = mk('line', { y1: 22, y2: 420, stroke: 'var(--ink)', 'stroke-width': 1.5, opacity: .8 }, gCur);

    g.pinta = (s, ev) => {
      const r = s.reg, n = r.t.length, T = s.T, x = escala(0, 2 * T, x0, x1);
      const lin = (arr, y) => {
        let d = '';
        for (let c = 0; c < 2; c++) for (let i = 0; i < n; i++)
          d += (d ? 'L' : 'M') + x(c * T + r.t[i]).toFixed(1) + ' ' + y(arr[i]).toFixed(1);
        return d;
      };
      cPao.setAttribute('d', lin(r.pao, yP)); cPlv.setAttribute('d', lin(r.plv, yP));
      cPla.setAttribute('d', lin(r.pla, yP)); cV.setAttribute('d', lin(r.v, yV));
      cE.setAttribute('d', lin(r.ecg, yE));
      gBand.textContent = ''; gEv.textContent = '';
      const col = ['#ffb43d', '#ff5a4d', '#57a9e0', '#2fd3b5'];
      for (let c = 0; c < 2; c++) FASES.forEach((f, k) => {
        let a = r.t[ev[f[1]]], b = r.t[ev[f[2]]];
        if (b < a) b += T;
        mk('rect', {
          x: x(c * T + a), y: 22, width: Math.max(0, x(c * T + b) - x(c * T + a)), height: 398,
          fill: col[k], opacity: .07
        }, gBand);
      });
      [['R1', 'cm', 'var(--warn)'], ['AA', 'aa', 'var(--art)'], ['R2', 'ca', 'var(--art)'], ['AM', 'am', 'var(--ven)']]
        .forEach(([t, k, c]) => {
          const px = x(r.t[ev[k]]);
          mk('line', { x1: px, y1: 22, x2: px, y2: 420, stroke: c, 'stroke-width': 1, 'stroke-dasharray': '3 3', opacity: .7 }, gEv);
          mk('text', { x: px + 3, y: 440, fill: c, 'font-size': 11.5 }, gEv).append(document.createTextNode(t));
        });
      mk('text', { x: x0, y: 462, fill: 'var(--mut)', 'font-size': 11.5 }, gEv)
        .append(document.createTextNode('R1 cierre mitral · AA apertura aórtica · R2 cierre aórtico · AM apertura mitral'));
      g.xe = x;
    };
    g.cursor = t => { const q = g.xe(t); cur.setAttribute('x1', q); cur.setAttribute('x2', q); };
    return g;
  }

  /* ---------- bucle presión-volumen ---------- */
  function bucle() {
    const W = 560, H = 470, x0 = 58, x1 = 540, y0 = 400, y1 = 24;
    const g = sv('svg', { class: 'fig', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Bucle presión-volumen del ventrículo izquierdo' });
    const mk = (t, a, pa) => { const e = sv(t, a); (pa || g).append(e); return e; };
    const x = escala(0, 220, x0, x1), y = escala(0, 180, y0, y1);
    mk('line', { x1: x0, y1: y0, x2: x1, y2: y0, stroke: 'var(--line)' });
    mk('line', { x1: x0, y1: y0, x2: x0, y2: y1, stroke: 'var(--line)' });
    for (let v = 0; v <= 220; v += 50) {
      mk('line', { x1: x(v), y1: y0, x2: x(v), y2: y1, stroke: 'var(--line)', opacity: .35 });
      mk('text', { x: x(v), y: y0 + 18, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'middle' }).append(document.createTextNode(v));
    }
    for (let v = 0; v <= 180; v += 40) {
      mk('line', { x1: x0, y1: y(v), x2: x1, y2: y(v), stroke: 'var(--line)', opacity: .35 });
      mk('text', { x: x0 - 6, y: y(v) + 4, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'end' }).append(document.createTextNode(v));
    }
    mk('text', { x: (x0 + x1) / 2, y: H - 22, fill: 'var(--mut)', 'font-size': 12.5, 'text-anchor': 'middle' }).append(document.createTextNode('Volumen del VI (mL)'));
    mk('text', { x: 14, y: (y0 + y1) / 2, fill: 'var(--mut)', 'font-size': 12.5, 'text-anchor': 'middle', transform: `rotate(-90 14 ${(y0 + y1) / 2})` }).append(document.createTextNode('Presión del VI (mmHg)'));
    const fan = mk('path', { fill: 'none', stroke: 'var(--mut)', 'stroke-width': 1.6, 'stroke-dasharray': '4 4', opacity: .65 });
    const ees = mk('line', { stroke: 'var(--art)', 'stroke-width': 1.6, 'stroke-dasharray': '6 4', opacity: .85 });
    const eaL = mk('line', { stroke: 'var(--ven)', 'stroke-width': 1.6, 'stroke-dasharray': '6 4', opacity: .8 });
    const edp = mk('path', { fill: 'none', stroke: 'var(--vol)', 'stroke-width': 1.8, opacity: .85 });
    const loop = mk('path', { fill: 'var(--warn)', 'fill-opacity': .1, stroke: 'var(--warn)', 'stroke-width': 2.6, 'stroke-linejoin': 'round' });
    const dot = mk('circle', { r: 5.5, fill: 'var(--ink)' });
    const tEes = mk('text', { fill: 'var(--art)', 'font-size': 12 }), tEa = mk('text', { fill: 'var(--ven)', 'font-size': 12 });
    const gTx = mk('g', {});

    g.pinta = (s, ref) => {
      const r = s.reg, m = s.m, pr = s.p, n = r.t.length;
      const dd = (arr, vol) => { let d = ''; for (let i = 0; i < n; i++) d += (d ? 'L' : 'M') + x(vol[i]).toFixed(1) + ' ' + y(arr[i]).toFixed(1); return d + 'Z'; };
      loop.setAttribute('d', dd(r.plv, r.v));
      fan.setAttribute('d', ref ? dd(ref.reg.plv, ref.reg.v) : '');
      // ESPVR: recta por (V0,0) y el punto telesistólico
      const k = (m.esp) / (m.esv - pr.v0), vEnd = Math.min(220, pr.v0 + 180 / k);
      ees.setAttribute('x1', x(pr.v0)); ees.setAttribute('y1', y(0));
      ees.setAttribute('x2', x(vEnd)); ees.setAttribute('y2', y(k * (vEnd - pr.v0)));
      tEes.setAttribute('x', x(vEnd) - 4); tEes.setAttribute('y', y(k * (vEnd - pr.v0)) + 14);
      tEes.setAttribute('text-anchor', 'end'); tEes.textContent = 'Ees ' + num(m.ees, 1);
      // Ea: recta desde (VTD,0) hasta el punto telesistólico
      eaL.setAttribute('x1', x(m.edv)); eaL.setAttribute('y1', y(0));
      eaL.setAttribute('x2', x(m.esv)); eaL.setAttribute('y2', y(m.esp));
      tEa.setAttribute('x', x(m.edv) + 5); tEa.setAttribute('y', y(8));
      tEa.textContent = 'Ea ' + num(m.ea, 1);
      // EDPVR
      let d = '';
      for (let v = pr.v0; v <= 220; v += 4) d += (d ? 'L' : 'M') + x(v) + ' ' + y(0.3 * (Math.exp(pr.beta * (v - pr.v0)) - 1));
      edp.setAttribute('d', d);
      gTx.textContent = '';
      const et = (vx, vy, t, c, an) => mk('text', { x: x(vx) + (an === 'end' ? -6 : 6), y: y(vy), fill: c, 'font-size': 12, 'text-anchor': an || 'start' }, gTx)
        .append(document.createTextNode(t));
      et(m.esv, m.esp + 14, 'telesístole', 'var(--mut)', 'end');
      et(m.edv, m.edp + 16, 'telediástole', 'var(--mut)');
      g.pos = i => { dot.setAttribute('cx', x(r.v[i])); dot.setAttribute('cy', y(r.plv[i])); };
      g.pos(0);
    };
    return g;
  }

  /* ---------- panel de métricas ---------- */
  const mets = FE.mets;

  const esct = [
    { l: 'VS', u: 'mL', f: m => m.sv }, { l: 'GC', u: 'L/min', f: m => m.co, dec: 1 },
    { l: 'FEVI', u: '%', f: m => m.ef }, { l: 'PA sist/diast', u: 'mmHg', f: m => num(m.sbp, 0) + '/' + num(m.dbp, 0) },
    { l: 'PAM', u: 'mmHg', f: m => m.map }, { l: 'PTDVI', u: 'mmHg', f: m => m.edp },
    { l: 'VTD', u: 'mL', f: m => m.edv }, { l: 'VTS', u: 'mL', f: m => m.esv }
  ];

  /* ---------- selector de escenarios ---------- */
  function escenarios(on) {
    const el = h('div', { class: 'esc' });
    const bs = ESC.map(e => {
      const b = h('button', { type: 'button', 'aria-pressed': e.id === 'basal', onclick: () => { el.sel(e.id); on(e); } }, e.n);
      el.append(b); return b;
    });
    el.sel = id => bs.forEach((b, i) => b.setAttribute('aria-pressed', ESC[i].id === id));
    return el;
  }

  /* ================= 1. Ciclo cardiaco ================= */
  function ciclo(v) {
    let par = { hr: 70 }, s = M.simular(par), ev = eventos(s), t = 0, vel = 1;
    const w = wiggers(), cor = corazon(), fase = h('span', { class: 'fase' }), desc = h('p', {});
    const met = mets(esct.slice(0, 6));
    const tarjetas = FASES.map((f, i) => h('div', { class: 'pan', style: 'margin:0' },
      h('h3', {}, f[0]), FE.p(f[3])));

    const recalcular = () => { s = M.simular(par); ev = eventos(s); w.pinta(s, ev); met.pinta(s.m); fp.pinta(s); };
    const idx = tt => Math.min(s.reg.t.length - 1, Math.floor((tt % s.T) / 0.002));
    function cuadro() {
      const i = idx(t), r = s.reg;
      w.cursor(t % (2 * s.T));
      cor.pinta({ plv: r.plv[i], pao: r.pao[i], pla: r.pla[i], v: r.v[i], qa: r.qa[i], qm: r.qm[i] });
      const n = r.t.length, k = FASES.findIndex(f => {
        let a = ev[f[1]], b = ev[f[2]];
        return b > a ? (i >= a && i < b) : (i >= a || i < b);
      });
      const kk = k < 0 ? 3 : k;
      fase.textContent = FASES[kk][0];
      desc.innerHTML = txt(FASES[kk][3]);
      tarjetas.forEach((c, j) => c.style.borderColor = j === kk ? 'var(--warn)' : 'var(--line)');
    }
    const a = vive(anim(dt => { t = (t + dt * vel) % (2 * s.T); cuadro(); }));

    const play = h('button', { class: 'btn p', type: 'button', onclick: () => { a.alt(); play.textContent = a.on ? '⏸ Pausar' : '▶ Animar'; } }, a.lento ? '▶ Animar' : '⏸ Pausar');
    const scr = h('input', {
      type: 'range', id: 'ciclo-t', min: 0, max: 1, step: 0.002, value: 0, 'aria-label': 'Avanzar en el ciclo',
      oninput: () => { a.pausa(); play.textContent = '▶ Animar'; t = +scr.value * s.T; cuadro(); }
    });
    const velS = h('select', {
      class: 'btn', 'aria-label': 'Velocidad', onchange: () => vel = +velS.value
    }, [['1', 'Tiempo real'], ['0.35', 'Lento 0,35×'], ['0.12', 'Muy lento 0,12×']].map(o => h('option', { value: o[0] }, o[1])));

    const fp = FE.panelFormulas(
      ['FC', 'T = 60/FC', '*Tsístole*', 'Tdiástole', 'llenado → VTD', '*VS*', 'GC'],
      [
        { n: 'Duración del ciclo', f: 'T = 60 / FC', d: [['T', 'duración del latido, s'], ['FC', 'latidos por minuto']],
          v: s => '60 / ' + num(s.p.hr, 0) + ' = ' + num(s.T * 1000, 0) + ' ms por latido' },
        { n: 'Reparto sístole-diástole', f: 'Tsís ≈ 0,16 + 0,2 × T   ·   Tdia = T − Tsís',
          d: [['Tsís', 'sístole eléctrica-mecánica, s'], ['Tdia', 'diástole, s']],
          v: s => 'sístole ' + num(s.Ts * 1000, 0) + ' ms · diástole ' + num((s.T - s.Ts) * 1000, 0) + ' ms',
          nota: 'Aproximación de Weissler: la sístole se acorta poco al subir la FC, así que lo que se pierde es diástole.' },
        { n: 'Tiempo diastólico por minuto', f: 'TD = Tdia × FC', d: [['TD', 's de diástole por minuto']],
          v: s => num(s.T - s.Ts, 3) + ' s × ' + num(s.p.hr, 0) + ' = ' + num(s.m.tdias, 1) + ' s/min',
          nota: 'Es el tiempo real de perfusión coronaria izquierda y de llenado ventricular.' },
        { n: 'Volumen sistólico', f: 'VS = VTD − VTS', d: [['VTD', 'volumen telediastólico'], ['VTS', 'telesistólico']],
          v: s => num(s.m.edv, 0) + ' − ' + num(s.m.esv, 0) + ' = ' + num(s.m.sv, 0) + ' mL' },
        { n: 'Fracción de eyección', f: 'FE = VS / VTD × 100', d: [['FE', '%; normal 55-70 %']],
          v: s => num(s.m.sv, 0) + ' / ' + num(s.m.edv, 0) + ' = ' + num(s.m.ef, 0) + ' %',
          nota: 'Es una razón, no una medida de contractilidad: depende de la carga.' },
        { n: 'Gasto e índice cardiaco', f: 'GC = VS × FC   ·   IC = GC / SC',
          d: [['GC', 'L/min'], ['SC', 'superficie corporal, m²']],
          v: s => num(s.m.sv, 0) + ' mL × ' + num(s.p.hr, 0) + ' = ' + num(s.m.co, 1) + ' L/min · IC ' + num(s.m.ic, 1) + ' L/min/m² (SC 1,8)' },
        { n: 'Velocidad de contracción', f: 'dP/dt máx = pendiente máxima en la fase isovolumétrica',
          d: [['dP/dt', 'mmHg/s; normal 1200-2000']], v: s => num(s.m.dpdt, 0) + ' mmHg/s' }
      ],
      'Los valores se recalculan con la frecuencia que elijas arriba.');
    v.append(fp);
    v.append(h('div', { class: 'pan' },
      h('div', { class: 'row' }, play, velS,
        h('div', { style: 'flex:1;min-width:220px' }, slider({
          id: 'ciclo-hr', l: 'Frecuencia cardiaca', u: 'lpm', min: 40, max: 160, step: 1, val: 70,
          on: x => { par.hr = x; recalcular(); }
        })),
        h('div', { style: 'flex:1;min-width:200px' },
          h('label', { for: 'ciclo-t' }, 'Recorrer el ciclo a mano'), scr))));

    v.append(h('div', { class: 'grid c2' },
      h('div', { class: 'pan' }, w,
        h('div', { class: 'key' },
          h('span', {}, h('i', { style: 'background:var(--art)' }), 'Presión aórtica'),
          h('span', {}, h('i', { style: 'background:var(--warn)' }), 'Presión del VI'),
          h('span', {}, h('i', { style: 'background:var(--ven)' }), 'Presión auricular izquierda'),
          h('span', {}, h('i', { style: 'background:var(--vol)' }), 'Volumen del VI'),
          h('span', {}, h('i', { style: 'background:var(--ecg)' }), 'ECG'))),
      h('div', {}, h('div', { class: 'pan' }, cor,
        h('div', { style: 'margin-top:6px' }, fase), desc),
        h('div', { class: 'pan' }, met))));

    v.append(h('div', { class: 'grid', style: 'grid-template-columns:repeat(auto-fit,minmax(240px,1fr))' }, tarjetas));
    recalcular(); cuadro();
    if (!a.lento) a.play();

    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Cómo leer el diagrama'),
      P('El eje de tiempo está anclado en la onda R. Todo lo mecánico va *detrás* de lo eléctrico: el R1 (cierre mitral) aparece unos 40-60 ms después del QRS y el R2 (cierre aórtico) coincide con el final de la onda T.'),
      UL([
        '*Cruces de presión, no tiempos fijos*: cada válvula se abre o se cierra cuando el gradiente cambia de signo. Por eso la poscarga alta retrasa la apertura aórtica y alarga la fase isovolumétrica.',
        '*Onda dícrota*: la muesca de la curva aórtica marca el cierre valvular; en el monitor, su posición en la onda de presión invasiva se usa para estimar el fin de la sístole.',
        '*Onda a* de la presión auricular: patada auricular. Desaparece en fibrilación auricular y se hace gigante cuando la aurícula se contrae contra una válvula cerrada (disociación AV por marcapasos ventricular).',
        '*Onda v*: llenado auricular durante la sístole ventricular; prominente en insuficiencia mitral.'
      ]),
      h('div', { class: 'cl' }, h('h4', {}, 'Para el quirófano'),
        UL([
          'La diástole es la variable que se sacrifica primero: al subir la FC de 70 a 140 lpm el tiempo sistólico por latido casi no cambia, pero el diastólico por minuto se desploma. Menos llenado y menos perfusión coronaria al mismo tiempo.',
          'Con el ventrículo rígido (HVI, ICFEp, anciano), la patada auricular puede aportar un 30 % del VTD: una FA rápida intraoperatoria es un evento hemodinámico, no un hallazgo del monitor.',
          'El dP/dt máximo de la fase isovolumétrica es un índice de contractilidad *dependiente de la precarga y la poscarga*: no lo interpretes aislado.'
        ]))));
  }

  /* ================= 2. Bucle presión-volumen ================= */
  function pv(v) {
    let par = {}, s = M.simular(par), ref = M.simular({}), t = 0;
    const g = bucle(), cor = corazon(), met = mets(esct);
    const aco = mets([
      { l: 'Ea elastancia arterial', u: 'mmHg/mL', f: m => m.ea, dec: 2 },
      { l: 'Ees contractilidad', u: 'mmHg/mL', f: m => m.ees, dec: 2 },
      { l: 'Acoplamiento Ea/Ees', u: '', f: m => m.vac, dec: 2 },
      { l: 'Trabajo sistólico', u: 'mmHg·mL', f: m => m.sw },
      { l: 'Área presión-volumen', u: 'mmHg·mL', f: m => m.pva },
      { l: 'Energía por minuto', u: 'mmHg·L/min', f: m => m.pvaMin },
      { l: 'dP/dt máx', u: 'mmHg/s', f: m => m.dpdt },
      { l: 'Presión de perfusión coronaria', u: 'mmHg', f: m => m.ppc }
    ]);
    const nota = h('div', { class: 'note', html: txt('*Escenario basal.* ' + ESC[0].nota) });
    const sl = {};
    const ctr = [
      ['pla', 'Precarga — presión auricular izquierda', 'mmHg', 1, 22, 0.5, M.BASAL.pla, 1],
      ['rsvr', 'Poscarga — resistencia vascular sistémica', 'mmHg·s/mL', 0.4, 1.8, 0.05, M.BASAL.rsvr, 2],
      ['emax', 'Contractilidad — Ees', 'mmHg/mL', 0.5, 4.5, 0.1, M.BASAL.emax, 1],
      ['beta', 'Rigidez diastólica', '1/mL', 0.015, 0.06, 0.002, M.BASAL.beta, 3],
      ['hr', 'Frecuencia cardiaca', 'lpm', 40, 160, 1, M.BASAL.hr, 0],
      ['ca', 'Compliance arterial', 'mL/mmHg', 0.4, 2.4, 0.05, M.BASAL.ca, 2]
    ].map(([k, l, u, min, max, step, val, d]) => sl[k] = slider({
      id: 'pv-' + k, l, u, min, max, step, val, d, on: x => { par[k] = x; recalc(); }
    }));

    function recalc() {
      s = M.simular(par); g.pinta(s, ref); met.pinta(s.m); aco.pinta(s.m); fp.pinta(s);
      cor.pinta({ plv: s.reg.plv[0], pao: s.reg.pao[0], pla: s.reg.pla[0], v: s.reg.v[0], qa: 0, qm: 0 });
    }
    const esel = escenarios(e => {
      par = Object.assign({}, e.p);
      for (const k in sl) sl[k].set(par[k] !== undefined ? par[k] : M.BASAL[k]);
      nota.innerHTML = txt('*' + e.n + '.* ' + e.nota);
      recalc();
    });
    const a = vive(anim(dt => {
      t = (t + dt) % s.T;
      const i = Math.min(s.reg.t.length - 1, Math.floor(t / 0.002)), r = s.reg;
      g.pos(i); cor.pinta({ plv: r.plv[i], pao: r.pao[i], pla: r.pla[i], v: r.v[i], qa: r.qa[i], qm: r.qm[i] });
    }));
    const play = h('button', { class: 'btn p', type: 'button', onclick: () => { a.alt(); play.textContent = a.on ? '⏸ Pausar' : '▶ Animar'; } }, a.lento ? '▶ Animar' : '⏸ Pausar');

    const fp = FE.panelFormulas(
      ['precarga → VTD', 'Ees y Ea', '*VS = VTD − VTS*', 'GC = VS × FC', 'PAM = GC × RVS'],
      [
        { n: 'Contractilidad (ESPVR)', f: 'Ees = PTS / (VTS − V₀)',
          d: [['Ees', 'elastancia telesistólica, mmHg/mL; normal 2-3'], ['V₀', 'volumen a presión cero']],
          v: s => num(s.m.esp, 0) + ' / (' + num(s.m.esv, 0) + ' − ' + num(s.p.v0, 0) + ') = ' + num(s.m.ees, 2) + ' mmHg/mL',
          nota: 'Índice de contractilidad independiente de la carga, a diferencia de la FE o el dP/dt.' },
        { n: 'Poscarga efectiva', f: 'Ea = PTS / VS',
          d: [['Ea', 'elastancia arterial, mmHg/mL'], ['PTS', 'presión telesistólica']],
          v: s => num(s.m.esp, 0) + ' / ' + num(s.m.sv, 0) + ' = ' + num(s.m.ea, 2) + ' mmHg/mL',
          nota: 'Resume RVS, compliance arterial y frecuencia en un solo número comparable con Ees.' },
        { n: 'Acoplamiento ventrículo-arterial', f: 'VAC = Ea / Ees',
          d: [['VAC', 'óptimo 0,6-1,2']],
          v: s => num(s.m.ea, 2) + ' / ' + num(s.m.ees, 2) + ' = ' + num(s.m.vac, 2),
          nota: 'Por encima de 1,5 el ventrículo trabaja mucho y entrega poco: transferencia de energía ineficiente.' },
        { n: 'Trabajo y energía', f: 'TS = ∮ P dV   ·   APV = TS + EP',
          d: [['TS', 'trabajo sistólico (área del bucle)'], ['EP', 'energía potencial residual'], ['APV', 'área presión-volumen']],
          v: s => 'TS ' + num(s.m.sw, 0) + ' + EP ' + num(s.m.pe, 0) + ' = APV ' + num(s.m.pva, 0) + ' mmHg·mL' },
        { n: 'Consumo de O₂ del miocardio', f: 'MVO₂ ∝ APV × FC',
          d: [['MVO₂', 'proporcional al área presión-volumen por minuto']],
          v: s => num(s.m.pva, 0) + ' × ' + num(s.p.hr, 0) + ' = ' + num(s.m.pvaMin, 0) + ' mmHg·L/min · doble producto ' + num(s.m.rpp, 1) + ' ×1000',
          nota: 'Subir presión cuesta más O₂ que subir volumen; la frecuencia multiplica todo.' },
        { n: 'Tensión parietal (Laplace)', f: 'σ = P × r / (2 × h)',
          d: [['σ', 'tensión parietal'], ['r', 'radio de la cavidad'], ['h', 'grosor de la pared']],
          nota: 'Por eso la dilatación ventricular encarece cada latido y la hipertrofia, al subir h, lo abarata a costa de rigidez.' },
        { n: 'Resistencia vascular sistémica', f: 'RVS = 80 × (PAM − PVC) / GC',
          d: [['RVS', 'dyn·s·cm⁻⁵; normal 800-1200']],
          v: s => '80 × (' + num(s.m.map, 0) + ' − 3) / ' + num(s.m.co, 1) + ' ≈ ' + num(80 * (s.m.map - 3) / s.m.co, 0) + ' dyn·s·cm⁻⁵' },
        { n: 'Presión de perfusión coronaria', f: 'PPC = PAD − PTDVI',
          d: [['PAD', 'presión arterial diastólica'], ['PTDVI', 'presión telediastólica del VI']],
          v: s => num(s.m.dbp, 0) + ' − ' + num(s.m.edp, 0) + ' = ' + num(s.m.ppc, 0) + ' mmHg' }
      ],
      'Cada fórmula se recalcula con el escenario y las palancas que elijas.');
    v.append(fp);
    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Escenarios clínicos y fármacos'), esel, nota));
    v.append(h('div', { class: 'grid c2r' },
      h('div', { class: 'pan' }, h('h3', {}, 'Palancas'), h('div', { class: 'ctr' }, ctr),
        h('div', { class: 'row', style: 'margin-top:14px' }, play,
          h('button', {
            class: 'btn', type: 'button', onclick: () => {
              ref = s; g.pinta(s, ref);
            }
          }, 'Fijar como referencia'),
          h('button', {
            class: 'btn', type: 'button', onclick: () => {
              par = {}; esel.sel('basal'); for (const k in sl) sl[k].set(M.BASAL[k]);
              nota.innerHTML = txt('*Escenario basal.* ' + ESC[0].nota); ref = M.simular({}); recalc();
            }
          }, 'Volver a basal')),
        h('div', { style: 'margin-top:14px' }, cor)),
      h('div', { class: 'pan' }, g,
        h('div', { class: 'key' },
          h('span', {}, h('i', { style: 'background:var(--warn)' }), 'Bucle actual'),
          h('span', {}, h('i', { style: 'background:var(--mut)' }), 'Referencia'),
          h('span', {}, h('i', { style: 'background:var(--art)' }), 'ESPVR (Ees)'),
          h('span', {}, h('i', { style: 'background:var(--vol)' }), 'EDPVR (llenado)'),
          h('span', {}, h('i', { style: 'background:var(--ven)' }), 'Ea'))
      )));
    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Hemodinamia resultante'), met,
      h('div', { class: 'cl' }, h('h4', {}, 'Acoplamiento y energética'), aco)));

    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Leer el bucle en cuatro preguntas'),
      UL([
        '*¿Dónde está el borde derecho?* Es el VTD: lo mueve la precarga. Hipovolemia e inducción anestésica lo empujan a la izquierda; volumen y Trendelenburg, a la derecha.',
        '*¿Qué tan empinada es la tapa?* La recta telesistólica (ESPVR, pendiente Ees) es el índice de contractilidad *independiente de carga*. Inotrópicos la empinan, halogenados y propofol la aplanan.',
        '*¿Qué tan alta es la esquina superior derecha?* La recta Ea = PTS/VS resume la poscarga (RVS + rigidez arterial + FC). Ea/Ees entre 0,6 y 1,2 es acoplamiento eficiente; por encima de 1,5 el ventrículo gasta mucho y entrega poco.',
        '*¿Cuánto sube la esquina inferior derecha?* Es la PTDVI sobre la curva de llenado (EDPVR). Una PTDVI alta con VTD normal o bajo = ventrículo rígido, no sobrecargado: dar volumen empeora la congestión sin subir el gasto.'
      ]),
      h('div', { class: 'scroll' }, h('table', { class: 'stack' },
        h('thead', {}, h('tr', {}, ['Palanca', 'Qué cambia en el bucle', 'Ejemplo anestésico'].map(x => h('th', {}, x)))),
        h('tbody', {}, [
          ['↑ Precarga', 'Se ensancha a la derecha; sube VS y PTDVI', 'Volumen, elevar piernas, fin de la insuflación'],
          ['↓ Precarga', 'Se estrecha; VS cae con Ees intacta', 'Propofol, neuroaxial, PEEP alta, neumoperitoneo, sangrado'],
          ['↑ Poscarga', 'Se hace más alto y angosto; sube VTS, baja VS', 'Fenilefrina, pinzamiento aórtico, despertar doloroso'],
          ['↓ Poscarga', 'Más ancho y bajo; sube VS sobre todo si Ees es baja', 'Vasoplejía, halogenados, nitroglicerina'],
          ['↑ Contractilidad', 'ESPVR más empinada; VTS baja, VS sube', 'Dobutamina, adrenalina, ketamina (indirecta)'],
          ['↑ Rigidez diastólica', 'EDPVR se empina; PTDVI alta con VTD bajo', 'HVI hipertensiva, ICFEp, isquemia aguda'],
          ['↑ Frecuencia', 'Bucle más pequeño; menos llenado y más consumo', 'Dolor, hipovolemia, efedrina, FA rápida']
        ].map(r => h('tr', {}, r.map(c => h('td', { html: txt(c) }))))))),
      h('div', { class: 'cl' }, h('h4', {}, 'Energética miocárdica'),
        P('El *área presión-volumen* (trabajo sistólico + energía potencial) es el mejor predictor del consumo de O₂ por latido; multiplicada por la frecuencia da el gasto energético por minuto. De ahí tres reglas prácticas:'),
        UL([
          'Subir la presión cuesta más O₂ que subir el volumen eyectado: la poscarga es cara, la precarga es barata.',
          'La frecuencia cardiaca es el multiplicador: duplicarla duplica el consumo y además recorta el tiempo de perfusión.',
          'El doble producto (PAS × FC) sirve como índice de cabecera del consumo; la presión de perfusión coronaria (PAD − PTDVI) resume la oferta.'
        ])),
      h('p', { class: 'ref', html: txt('Modelo de elastancia variable de Suga y Sagawa con Windkessel de tres elementos. Para fundamentos: Pagel & Kampine en _Miller\'s Anesthesia_; Burkhoff D. _Am J Physiol_ 2005 (análisis presión-volumen); Klabunde, _Cardiovascular Physiology Concepts_.') })
    ));
    recalc();
    if (!a.lento) a.play();
  }

  /* ================= 3. Retorno venoso (Guyton) ================= */
  function guyton(v) {
    const B = { pms: 14, rvr: 1.0, comax: 8.6, ppl: 0, cks: 2.2 };
    let par = Object.assign({}, B), ref = null;
    const W = 700, H = 440, x0 = 62, x1 = 676, y0 = 372, y1 = 26;
    const g = sv('svg', { class: 'fig', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Curvas de función cardiaca y retorno venoso' });
    const mk = (t, a, pa) => { const e = sv(t, a); (pa || g).append(e); return e; };
    const x = escala(-5, 22, x0, x1), y = escala(0, 14, y0, y1);
    mk('line', { x1: x0, y1: y0, x2: x1, y2: y0, stroke: 'var(--line)' });
    mk('line', { x1: x(0), y1: y0, x2: x(0), y2: y1, stroke: 'var(--line)', opacity: .8 });
    for (let p0 = -4; p0 <= 22; p0 += 2) {
      mk('line', { x1: x(p0), y1: y0, x2: x(p0), y2: y1, stroke: 'var(--line)', opacity: .25 });
      if (p0 % 4 === 0) mk('text', { x: x(p0), y: y0 + 18, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'middle' }).append(document.createTextNode(p0));
    }
    for (let q = 0; q <= 14; q += 2) {
      mk('line', { x1: x0, y1: y(q), x2: x1, y2: y(q), stroke: 'var(--line)', opacity: .25 });
      mk('text', { x: x0 - 6, y: y(q) + 4, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'end' }).append(document.createTextNode(q));
    }
    mk('text', { x: (x0 + x1) / 2, y: H - 18, fill: 'var(--mut)', 'font-size': 12.5, 'text-anchor': 'middle' })
      .append(document.createTextNode('Presión auricular derecha (mmHg)'));
    mk('text', { x: 16, y: (y0 + y1) / 2, fill: 'var(--mut)', 'font-size': 12.5, 'text-anchor': 'middle', transform: `rotate(-90 16 ${(y0 + y1) / 2})` })
      .append(document.createTextNode('Flujo (L/min)'));
    const cRef = mk('path', { fill: 'none', stroke: 'var(--mut)', 'stroke-width': 1.5, 'stroke-dasharray': '4 4', opacity: .6 });
    const cVR = mk('path', { fill: 'none', stroke: 'var(--ven)', 'stroke-width': 2.8 });
    const cCO = mk('path', { fill: 'none', stroke: 'var(--art)', 'stroke-width': 2.8 });
    const gui = mk('g', {}), pt = mk('circle', { r: 6.5, fill: 'var(--ink)', stroke: 'var(--bg)', 'stroke-width': 2 });
    const tVR = mk('text', { fill: 'var(--ven)', 'font-size': 12.5 }), tCO = mk('text', { fill: 'var(--art)', 'font-size': 12.5 });

    const fCO = (pra, p0) => { const e = pra - p0.ppl; return e <= 0 ? 0 : p0.comax * e / (p0.cks + e); };
    const fVR = (pra, p0) => { const col = p0.ppl - 2, pr = Math.max(pra, col); return Math.max(0, (p0.pms - pr) / p0.rvr / 2.2); };
    function equil(p0) {
      let a = p0.ppl - 2, b = 30;
      for (let i = 0; i < 60; i++) { const m0 = (a + b) / 2; (fCO(m0, p0) < fVR(m0, p0) ? a = m0 : b = m0); }
      const pra = (a + b) / 2; return { pra, co: fCO(pra, p0) };
    }
    const curva = (f, p0) => { let d = ''; for (let pp = -5; pp <= 22; pp += 0.25) d += (d ? 'L' : 'M') + x(pp).toFixed(1) + ' ' + y(f(pp, p0)).toFixed(1); return d; };

    const met = mets([
      { l: 'Gasto cardiaco', u: 'L/min', f: m => m.co, dec: 2 },
      { l: 'PVC en equilibrio', u: 'mmHg', f: m => m.pra, dec: 1 },
      { l: 'Presión media de llenado (Pms)', u: 'mmHg', f: m => m.pms, dec: 1 },
      { l: 'Gradiente de retorno venoso', u: 'mmHg', f: m => m.grad, dec: 1 }
    ]);
    const nota = h('div', { class: 'note' });
    const sl = {};
    const ctr = [
      ['pms', 'Volumen estresado y tono venoso (Pms)', 'mmHg', 6, 26, 0.5, B.pms, 1],
      ['rvr', 'Resistencia al retorno venoso', 'relativa', 0.5, 2.5, 0.05, B.rvr, 2],
      ['comax', 'Función cardiaca (meseta)', 'L/min', 3, 14, 0.1, B.comax, 1],
      ['ppl', 'Presión intratorácica (PEEP, neumoperitoneo)', 'mmHg', 0, 16, 0.5, B.ppl, 1]
    ].map(([k, l, u, min, max, step, val, d]) => sl[k] = slider({
      id: 'gy-' + k, l, u, min, max, step, val, d, on: z => { par[k] = z; pinta(); }
    }));

    function pinta() {
      cVR.setAttribute('d', curva(fVR, par)); cCO.setAttribute('d', curva(fCO, par));
      if (ref) cRef.setAttribute('d', curva(fVR, ref) + ' ' + curva(fCO, ref));
      const e = equil(par);
      pt.setAttribute('cx', x(e.pra)); pt.setAttribute('cy', y(e.co));
      gui.textContent = '';
      mk('line', { x1: x(par.pms), y1: y0, x2: x(par.pms), y2: y(0), stroke: 'var(--ven)', 'stroke-dasharray': '3 3', opacity: .7 }, gui);
      mk('text', { x: x(par.pms), y: y0 - 6, fill: 'var(--ven)', 'font-size': 11.5, 'text-anchor': 'middle' }, gui)
        .append(document.createTextNode('Pms ' + num(par.pms, 0)));
      mk('line', { x1: x(e.pra), y1: y0, x2: x(e.pra), y2: y(e.co), stroke: 'var(--ink)', 'stroke-width': 1, opacity: .45 }, gui);
      tVR.setAttribute('x', x(par.ppl - 4)); tVR.setAttribute('y', y(fVR(par.ppl - 2, par)) - 12);
      tVR.textContent = 'Retorno venoso';
      tCO.setAttribute('x', x(21)); tCO.setAttribute('y', y(fCO(21, par)) + 20); tCO.setAttribute('text-anchor', 'end');
      tCO.textContent = 'Función cardiaca';
      const mm = { co: e.co, pra: e.pra, pms: par.pms, grad: par.pms - e.pra };
      met.pinta(mm); fp.pinta(mm);
    }

    const ESCG = [
      ['Basal', {}, 'Pms 14 mmHg, PVC 3-4 mmHg: el gradiente de retorno venoso son apenas 10 mmHg. Todo el gasto cardiaco depende de esa diferencia pequeña.'],
      ['Hemorragia 25 %', { pms: 9 }, 'Cae el volumen estresado: la recta de retorno venoso se desplaza a la izquierda y el equilibrio baja. La PVC baja *y* el gasto baja: el corazón no puede bombear lo que no le llega.'],
      ['Volumen 1 L', { pms: 18 }, 'Desplaza la recta a la derecha: sube el gasto si la curva cardiaca está en su parte ascendente. Si ya está en la meseta, solo sube la PVC → congestión sin respuesta a volumen.'],
      ['Vasoplejía / propofol', { pms: 10, rvr: 0.85 }, 'La venodilatación traslada sangre al volumen no estresado: baja la Pms aunque el volumen total sea el mismo. Es la causa principal de la hipotensión de inducción.'],
      ['Noradrenalina', { pms: 17, rvr: 1.15, comax: 8 }, 'Venoconstricción: recluta volumen no estresado y sube la Pms. Ese es el mecanismo por el que un vasopresor aumenta el retorno venoso, no solo la presión arterial.'],
      ['Falla cardiaca aguda', { comax: 4.2 }, 'La curva cardiaca se aplana: el equilibrio se mueve a PVC alta con gasto bajo. Aquí el volumen sube la PVC casi sin subir el gasto; lo que cambia la curva es la inotropía o bajar la poscarga.'],
      ['PEEP 15 / neumoperitoneo', { ppl: 6, pms: 16 }, 'La presión intratorácica desplaza la curva cardiaca a la derecha: para el mismo gasto hace falta una PVC mayor. Aunque la compresión abdominal suba algo la Pms, el gradiente neto cae: la PVC medida sube mientras el retorno venoso real baja.'],
      ['Sepsis hiperdinámica', { rvr: 0.65, comax: 12, pms: 12 }, 'Resistencia al retorno baja y corazón hiperdinámico: gasto alto con PVC baja. La hipotensión viene del tono arterial, no del flujo.']
    ];
    const esel = h('div', { class: 'esc' });
    const bs = ESCG.map((e, i) => {
      const b = h('button', {
        type: 'button', 'aria-pressed': i === 0, onclick: () => {
          bs.forEach((z, j) => z.setAttribute('aria-pressed', i === j));
          par = Object.assign({}, B, e[1]);
          for (const k in sl) sl[k].set(par[k]);
          nota.innerHTML = txt('*' + e[0] + '.* ' + e[2]); pinta();
        }
      }, e[0]);
      esel.append(b); return b;
    });
    nota.innerHTML = txt('*Basal.* ' + ESCG[0][2]);

    const fp = FE.panelFormulas(
      ['volumen estresado', '*Pms*', 'gradiente Pms − PVC', 'retorno venoso', 'GC en equilibrio'],
      [
        { n: 'Retorno venoso', f: 'RV = (Pms − PVC) / RRV',
          d: [['Pms', 'presión media de llenado sistémico, 8-18 mmHg'], ['RRV', 'resistencia al retorno venoso']],
          v: m => '(' + num(m.pms, 1) + ' − ' + num(m.pra, 1) + ') / RRV = ' + num(m.co, 2) + ' L/min',
          nota: 'El motor del flujo es un gradiente de apenas 8-12 mmHg: cualquier subida de la PVC lo recorta mucho.' },
        { n: 'Presión media de llenado', f: 'Pms = Volumen estresado / Compliance sistémica',
          d: [['V estresado', '~30 % del volumen total'], ['C sistémica', '~100 mL/mmHg']],
          v: m => 'Pms actual ' + num(m.pms, 1) + ' mmHg ≈ ' + num(m.pms * 100, 0) + ' mL de volumen estresado',
          nota: 'La venoconstricción convierte volumen no estresado en estresado: sube la Pms sin dar un solo mL.' },
        { n: 'Gasto cardiaco en equilibrio', f: 'GC = RV   (se cruzan las dos curvas)',
          d: [['PVC', 'no es la causa del flujo: es donde se cruzan las curvas']],
          v: m => 'GC ' + num(m.co, 2) + ' L/min con PVC ' + num(m.pra, 1) + ' mmHg' },
        { n: 'Gradiente de retorno venoso', f: 'GRV = Pms − PVC',
          v: m => num(m.pms, 1) + ' − ' + num(m.pra, 1) + ' = ' + num(m.grad, 1) + ' mmHg',
          nota: 'Si sube la PVC sin subir la Pms (PEEP, falla derecha, taponamiento), el flujo cae aunque el volumen sea normal.' },
        { n: 'Presión transmural', f: 'Ptm = P medida − P intratorácica',
          d: [['Ptm', 'la presión que realmente distiende la cámara']],
          nota: 'Con PEEP o neumoperitoneo, la PVC medida sobreestima la precarga real en la magnitud de la presión pleural transmitida.' },
        { n: 'Respuesta a volumen', f: 'VPP = (PPmáx − PPmín) / PPmedia × 100',
          d: [['VPP', 'variación de presión de pulso; > 12-13 % sugiere respuesta']],
          nota: 'Válida con ventilación controlada, volumen corriente ≥ 8 mL/kg, ritmo regular y tórax cerrado.' }
      ],
      'Los números siguen el escenario y las palancas de abajo.');
    v.append(fp);
    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Escenarios'), esel, nota));
    v.append(h('div', { class: 'grid c2' },
      h('div', { class: 'pan' }, g,
        h('div', { class: 'key' },
          h('span', {}, h('i', { style: 'background:var(--ven)' }), 'Retorno venoso'),
          h('span', {}, h('i', { style: 'background:var(--art)' }), 'Función cardiaca'),
          h('span', {}, h('i', { style: 'background:var(--mut)' }), 'Referencia'),
          h('span', {}, '● Punto de equilibrio: el gasto real'))),
      h('div', {}, h('div', { class: 'pan' }, h('h3', {}, 'Palancas'), h('div', { class: 'ctr' }, ctr),
        h('div', { class: 'row', style: 'margin-top:14px' },
          h('button', { class: 'btn', type: 'button', onclick: () => { ref = Object.assign({}, par); pinta(); } }, 'Fijar referencia'),
          h('button', {
            class: 'btn', type: 'button', onclick: () => {
              par = Object.assign({}, B); bs.forEach((z, j) => z.setAttribute('aria-pressed', j === 0));
              for (const k in sl) sl[k].set(par[k]); nota.innerHTML = txt('*Basal.* ' + ESCG[0][2]); pinta();
            }
          }, 'Volver a basal'))),
        h('div', { class: 'pan' }, met))));

    v.append(h('div', { class: 'pan' }, h('h3', {}, 'La idea central'),
      P('El corazón no decide el gasto cardiaco por sí solo: lo decide el *punto donde se cruzan* lo que el corazón puede bombear (curva de función cardiaca) y lo que la circulación puede devolverle (curva de retorno venoso). La PVC no es una causa, es una *consecuencia* de ese cruce, y por eso sirve tan mal como medida de precarga.'),
      UL([
        '*Pms (presión media de llenado sistémico)*: la presión del sistema con el corazón detenido, entre 8 y 18 mmHg. Depende del volumen *estresado* (el que distiende las paredes) y del tono venoso, no del volumen total. El 70 % de la sangre está en el lecho venoso, y buena parte es volumen no estresado, reclutable con venoconstricción.',
        '*Gradiente Pms − PVC*: el motor real del retorno venoso, de apenas 8-12 mmHg. Cualquier cosa que suba la PVC (PEEP, taponamiento, falla derecha, hiperinsuflación) frena el retorno aunque el volumen sea normal.',
        '*Resistencia al retorno venoso*: baja en sepsis y en vasodilatación arteriolar (más flujo por el lecho esplácnico de vaciado rápido), alta con compresión abdominal o neumoperitoneo.',
        '*Un inotrópico solo* desplaza la curva cardiaca hacia arriba: el gasto sube poco si el retorno está limitado. *Un vasopresor venoso* desplaza la recta de retorno: sube el gasto reclutando volumen.'
      ]),
      h('div', { class: 'cl' }, h('h4', {}, 'Por qué importa en anestesia'),
        UL([
          'Inducción: el propofol baja la Pms (venodilatación) y aplana la curva cardiaca (depresión contráctil) a la vez. Por eso la hipotensión es desproporcionada en el paciente con volumen estresado bajo.',
          'Ventilación con presión positiva: cada insuflación sube la presión intratorácica, desplaza la curva cardiaca a la derecha y reduce el retorno. Esa oscilación es justamente lo que generan las variaciones respiratorias del volumen sistólico (VVS, VPP) que usamos para predecir respuesta a volumen.',
          'Respuesta a volumen = estar en la rama ascendente de la curva cardiaca *y* poder subir la Pms. Si el paciente está en la meseta, el líquido solo sube la PVC, el edema intersticial y la presión venosa renal.',
          'Una PVC que sube tras un bolo sin que suba el gasto es la firma gráfica del paciente no respondedor.'
        ])),
      h('p', { class: 'ref', html: txt('Basado en el análisis de Guyton sobre retorno venoso y en las revisiones de Magder S. sobre Pms y volumen estresado (_Crit Care_ 2016; _Curr Opin Crit Care_). Las curvas son esquemáticas, con escalas realistas pero no específicas de un paciente.') })
    ));
    pinta();
  }

  /* ================= 4. Oferta y demanda de O2 miocárdico ================= */
  function oxigeno(v) {
    const B = { hr: 70, pas: 120, pad: 75, ptd: 9, hb: 14, sao2: 98, est: 0, masa: 1 };
    let par = Object.assign({}, B);
    const barra = (l, c) => {
      const f = h('div', { style: `height:100%;width:0;background:${c};border-radius:6px;transition:width .35s` });
      const val = h('b', {}, '');
      const el = h('div', { style: 'margin-top:12px' },
        h('div', { class: 'top' }, h('label', {}, l), val),
        h('div', { style: 'height:18px;background:var(--pan2);border-radius:6px;overflow:hidden' }, f));
      el.set = (pct, txt2) => { f.style.width = Math.min(100, pct) + '%'; val.textContent = txt2; };
      return el;
    };
    const bOf = barra('Oferta de O₂ al miocardio', 'var(--ven)');
    const bDe = barra('Demanda de O₂ del miocardio', 'var(--art)');
    const bSe = barra('Reserva subendocárdica (DPTI/SPTI)', 'var(--vol)');
    const ciclo2 = h('div', { class: 'scroll', style: 'margin-top:16px' });
    const met = mets([
      { l: 'Presión de perfusión coronaria', u: 'mmHg', f: m => m.cpp },
      { l: 'Tiempo diastólico', u: 's/min', f: m => m.dti, dec: 1 },
      { l: 'Doble producto', u: '×1000', f: m => m.rpp, dec: 1 },
      { l: 'Contenido arterial de O₂', u: 'mL/dL', f: m => m.cao2, dec: 1 },
      { l: 'Índice oferta/demanda', u: '', f: m => m.ratio, dec: 2 },
      { l: 'DPTI/SPTI', u: '', f: m => m.sevr, dec: 2 }
    ]);
    const alerta = h('div', { class: 'note' });

    function calc(p0) {
      const T = 60 / p0.hr, Ts = M.sistole(T), Td = T - Ts;
      const pp = p0.pas - p0.pad;
      const pdm = p0.pad + 0.3 * pp, psm = p0.pas - 0.15 * pp;
      const dpti = Math.max(0, (pdm - p0.ptd)) * Td, spti = psm * Ts;
      const cao2 = 1.34 * p0.hb * p0.sao2 / 100;
      const sevr = dpti / spti;
      const flujo = Math.max(0, (p0.pad - p0.ptd)) * Td * p0.hr * (1 - p0.est / 100);
      const fBas = (B.pad - B.ptd) * (60 / B.hr - M.sistole(60 / B.hr)) * B.hr;
      const oferta = (flujo / fBas) * (cao2 / (1.34 * B.hb * B.sao2 / 100));
      const demanda = (p0.pas * p0.hr) / (B.pas * B.hr) * p0.masa;
      return {
        T, Ts, Td, cpp: p0.pad - p0.ptd, dti: Td * p0.hr, rpp: p0.pas * p0.hr / 1000,
        cao2, sevr, oferta, demanda, ratio: oferta / demanda
      };
    }
    function pinta() {
      const m = Object.assign(calc(par), par);
      fp.pinta(m);
      bOf.set(m.oferta * 60, num(m.oferta * 100, 0) + ' % del basal');
      bDe.set(m.demanda * 60, num(m.demanda * 100, 0) + ' % del basal');
      bSe.set(m.sevr * 70, num(m.sevr, 2) + (m.sevr < 0.7 ? ' — bajo' : ''));
      met.pinta(m);
      const pS = 100 * m.Ts / m.T;
      ciclo2.innerHTML = '';
      ciclo2.append(h('div', {},
        h('label', {}, 'Reparto del latido a ' + num(par.hr, 0) + ' lpm'),
        h('div', { style: 'display:flex;height:26px;border-radius:6px;overflow:hidden;background:var(--pan2);margin-top:6px' },
          h('div', { style: `width:${pS}%;background:var(--art);opacity:.75;display:grid;place-items:center;font-size:12px;color:#120404;transition:width .35s` }, 'sístole'),
          h('div', { style: `width:${100 - pS}%;background:var(--vol);opacity:.75;display:grid;place-items:center;font-size:12px;color:#041512;transition:width .35s` }, 'diástole — perfusión del VI')),
        h('p', { class: 'ref' }, 'Diástole: ' + num(m.Td * 1000, 0) + ' ms por latido · ' + num(m.dti, 1) + ' s por minuto (basal 37 s/min).')));
      const r = m.ratio;
      alerta.style.borderColor = r < 0.7 ? 'var(--art)' : r < 1 ? 'var(--warn)' : 'var(--vol)';
      alerta.innerHTML = txt(r >= 1
        ? '*Balance favorable.* La oferta cubre la demanda; la reserva coronaria absorbe los aumentos de consumo.'
        : r < 0.7
          ? '*Déficit marcado.* Con esta combinación el subendocardio se isquemia antes que el epicardio: es el escenario de la lesión miocárdica perioperatoria, muchas veces sin dolor y solo visible como elevación de troponina.'
          : '*Margen estrecho.* Sin estenosis puede tolerarse, pero con enfermedad coronaria la reserva ya está consumida.');
    }
    const sl = {};
    const ctr = [
      ['hr', 'Frecuencia cardiaca', 'lpm', 40, 160, 1, 0],
      ['pas', 'Presión arterial sistólica', 'mmHg', 70, 200, 1, 0],
      ['pad', 'Presión arterial diastólica', 'mmHg', 30, 120, 1, 0],
      ['ptd', 'Presión telediastólica del VI', 'mmHg', 4, 30, 1, 0],
      ['hb', 'Hemoglobina', 'g/dL', 5, 17, 0.5, 1],
      ['sao2', 'Saturación arterial', '%', 80, 100, 1, 0],
      ['est', 'Estenosis coronaria', '%', 0, 90, 5, 0],
      ['masa', 'Masa del VI (hipertrofia)', '× normal', 1, 2, 0.05, 2]
    ].map(([k, l, u, min, max, step, d]) => sl[k] = slider({
      id: 'ox-' + k, l, u, min, max, step, val: B[k], d, on: z => { par[k] = z; pinta(); }
    }));

    const ESCO = [
      ['Basal', {}],
      ['Taquicardia 130', { hr: 130, pas: 135 }],
      ['Hipotensión diastólica', { pad: 45, pas: 95, hr: 95 }],
      ['Anemia Hb 7', { hb: 7, hr: 100 }],
      ['Estenosis 80 %', { est: 80 }],
      ['HTA con HVI', { pas: 175, pad: 95, ptd: 20, masa: 1.5 }],
      ['Triada perioperatoria', { hr: 125, pas: 95, pad: 48, ptd: 18, hb: 8 }],
      ['β-bloqueo y control del dolor', { hr: 58, pas: 115, pad: 72 }]
    ];
    const esel = h('div', { class: 'esc' });
    const bs = ESCO.map((e, i) => {
      const b = h('button', {
        type: 'button', 'aria-pressed': i === 0, onclick: () => {
          bs.forEach((z, j) => z.setAttribute('aria-pressed', i === j));
          par = Object.assign({}, B, e[1]);
          for (const k in sl) sl[k].set(par[k]);
          pinta();
        }
      }, e[0]);
      esel.append(b); return b;
    });

    const fp = FE.panelFormulas(
      ['PAD − PTDVI', 'tiempo diastólico', '*flujo coronario*', '× CaO₂', 'oferta vs demanda'],
      [
        { n: 'Presión de perfusión coronaria', f: 'PPC = PAD − PTDVI',
          d: [['PAD', 'presión arterial diastólica'], ['PTDVI', 'presión telediastólica del VI']],
          v: m => num(m.pad, 0) + ' − ' + num(m.ptd, 0) + ' = ' + num(m.cpp, 0) + ' mmHg',
          nota: 'El VI se perfunde en diástole: la sistólica no cuenta para el subendocardio.' },
        { n: 'Contenido arterial de O₂', f: 'CaO₂ = 1,34 × Hb × SaO₂ + 0,003 × PaO₂',
          d: [['CaO₂', 'mL O₂/dL; normal 18-20']],
          v: m => '1,34 × ' + num(m.hb, 1) + ' × ' + num(m.sao2, 0) + ' % = ' + num(m.cao2, 1) + ' mL/dL',
          nota: 'La Hb manda: duplicar la PaO₂ casi no añade contenido, bajar la Hb a la mitad sí lo parte en dos.' },
        { n: 'Oferta de O₂ al miocardio', f: 'DO₂ = Flujo coronario × CaO₂   ·   Flujo ∝ PPC × tiempo diastólico',
          v: m => 'oferta ' + num(m.oferta * 100, 0) + ' % del basal',
          nota: 'El miocardio extrae ya 70-80 % del O₂ en reposo: solo puede aumentar el flujo, no la extracción.' },
        { n: 'Demanda: doble producto', f: 'DP = PAS × FC',
          d: [['DP', 'índice de consumo; alerta > 12.000']],
          v: m => num(m.pas, 0) + ' × ' + num(m.hr, 0) + ' = ' + num(m.rpp * 1000, 0),
          nota: 'Los determinantes reales son FC, tensión parietal y contractilidad; el doble producto los resume a pie de cama.' },
        { n: 'Reserva subendocárdica (Buckberg)', f: 'DPTI/SPTI = [(PADm − PTDVI) × Tdia] / (PASm × Tsís)',
          d: [['DPTI', 'integral presión-tiempo diastólica (oferta)'], ['SPTI', 'sistólica (demanda)']],
          v: m => num(m.sevr, 2) + (m.sevr < 0.7 ? ' — por debajo de 0,7' : ' — sobre el umbral de 0,7') },
        { n: 'Tensión parietal (Laplace)', f: 'σ = P × r / (2 × h)',
          d: [['σ', 'principal determinante de la demanda']],
          nota: 'Hipertrofia (h alta) y dilatación (r alto) cambian el costo de cada latido en sentidos opuestos.' },
        { n: 'Tiempo diastólico', f: 'TD = (T − Tsís) × FC',
          v: m => num(m.dti, 1) + ' s/min (basal 37)',
          nota: 'Cae de forma no lineal con la taquicardia: es el otro filo de la frecuencia alta.' }
      ],
      'Los valores se actualizan con las variables y los escenarios de abajo.');
    v.append(fp);
    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Escenarios'), esel));
    v.append(h('div', { class: 'grid c2r' },
      h('div', { class: 'pan' }, h('h3', {}, 'Variables'), h('div', { class: 'ctr' }, ctr),
        h('div', { class: 'row', style: 'margin-top:14px' }, h('button', {
          class: 'btn', type: 'button', onclick: () => {
            par = Object.assign({}, B); bs.forEach((z, j) => z.setAttribute('aria-pressed', j === 0));
            for (const k in sl) sl[k].set(par[k]); pinta();
          }
        }, 'Volver a basal'))),
      h('div', { class: 'pan' }, h('h3', {}, 'Balance'), bOf, bDe, bSe, ciclo2, alerta)));
    v.append(h('div', { class: 'pan' }, met));

    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Los determinantes, uno por uno'),
      h('div', { class: 'scroll' }, h('table', { class: 'stack' },
        h('thead', {}, h('tr', {}, ['Oferta', 'Demanda'].map(x => h('th', {}, x)))),
        h('tbody', {}, [
          ['Presión de perfusión coronaria = PAD − PTDVI', 'Frecuencia cardiaca (el multiplicador más caro)'],
          ['Tiempo diastólico por minuto', 'Tensión parietal sistólica (Laplace: P × r / 2h)'],
          ['Contenido arterial de O₂ = 1,34 × Hb × SaO₂', 'Contractilidad'],
          ['Diámetro y tono coronario, colaterales, estenosis', 'Masa miocárdica (hipertrofia)']
        ].map(r => h('tr', {}, r.map(c => h('td', { html: txt(c) }))))))),
      P('El ventrículo izquierdo extrae en reposo el 70-80 % del O₂ que le llega: *no puede aumentar la extracción*, solo el flujo. Toda la reserva es vasodilatación coronaria, y esa reserva se gasta antes en el subendocardio, que además se perfunde únicamente en diástole porque en sístole la presión intramiocárdica iguala o supera la presión de la luz vascular.'),
      h('div', { class: 'cl' }, h('h4', {}, 'Conducta en el quirófano'),
        UL([
          '*Protege la diástole*: controla la frecuencia antes que la presión. Taquicardia = menos tiempo de perfusión y más consumo al mismo tiempo; es la única variable que empeora los dos lados del balance.',
          '*Protege la presión diastólica*: la PAD, no la sistólica, es la que empuja sangre hacia el subendocardio. En estenosis aórtica o HVI, la hipotensión diastólica es más peligrosa que la hipertensión.',
          '*Vigila la PTDVI*: sobrecarga de volumen e isquemia la suben y estrangulan la perfusión desde dentro. Nitroglicerina y control de la congestión suben la presión de perfusión neta.',
          '*Anemia y taquicardia se multiplican*: cada una sola se tolera; juntas, con hipotensión, definen el perfil de lesión miocárdica tras cirugía no cardiaca (MINS), casi siempre silente.',
          'Índices de cabecera: doble producto (PAS × FC) para la demanda, PAD − PTDVI y duración de la diástole para la oferta.'
        ])),
      h('p', { class: 'ref', html: txt('Índice DPTI/SPTI (reserva de viabilidad subendocárdica) según Buckberg y cols., _Circulation_ 1972; valores < 0,7 se asocian a isquemia subendocárdica. Los porcentajes son relativos al estado basal mostrado, con fines docentes.') })
    ));
    pinta();
  }

  /* ---------- registro del tema ---------- */
  FE.tema({
    id: 'cardiaca', titulo: 'Fisiología cardiaca', nav: 'Cardiaca',
    sub: [
      { id: 'ciclo', titulo: 'Ciclo cardiaco', intro: 'Un latido completo, sincronizado: presiones, volumen, ECG y válvulas. Anima el ciclo o recórrelo a mano para ver cuándo se abre y se cierra cada válvula y qué le pasa a la diástole cuando sube la frecuencia.', render: ciclo },
      { id: 'pv', titulo: 'Bucle presión-volumen', intro: 'El resumen gráfico de precarga, poscarga y contractilidad. Mueve cada palanca o aplica un escenario farmacológico y mira cómo cambia el bucle, el gasto y el costo energético.', render: pv },
      { id: 'retorno', titulo: 'Retorno venoso', intro: 'El gasto cardiaco como punto de encuentro entre lo que el corazón puede bombear y lo que la circulación puede devolverle. Aquí se entiende por qué la PVC engaña y por qué un vasopresor aumenta el flujo.', render: guyton },
      { id: 'oxigeno', titulo: 'O₂ miocárdico', intro: 'Oferta contra demanda en el miocardio: presión de perfusión, tiempo diastólico, contenido de O₂ y consumo. El modelo del paciente coronario en cirugía no cardiaca.', render: oxigeno }
    ]
  });
})();
