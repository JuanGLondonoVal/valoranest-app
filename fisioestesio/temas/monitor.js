/* FisioEstesio — Monitorización hemodinámica */
(function () {
  const { h, sv, num, p: P, ul: UL, txt, slider, anim, vive, escala, mets } = FE;
  const M = FE.motor;

  /* =========== 1. Curva arterial y sistema de medida =========== */
  // sistema de segundo orden: x'' + 2ζωn x' + ωn² x = ωn² p(t)
  function filtra(p, dt, fn, z) {
    const w = 2 * Math.PI * fn, n = p.length;
    let x = p[0], v = 0; const y = new Array(n);
    const sub = 8, h2 = dt / sub;
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < sub; k++) {
        const a = w * w * (p[i] - x) - 2 * z * w * v;
        v += a * h2; x += v * h2;
      }
      y[i] = x;
    }
    return y;
  }
  // amplificación distal (radial): realza el pico sistólico y retrasa la incisura
  function radial(p, dt) {
    const n = p.length, y = new Array(n), ret = Math.round(0.04 / dt);
    let d = 0;
    for (let i = 0; i < n; i++) {
      const j = (i - ret + n) % n, k = (i - 1 + n) % n;
      d = (p[i] - p[k]) / dt;
      y[i] = p[j] + Math.max(0, d) * 0.011;
    }
    return y;
  }

  function arterial() {
    const W = 740, H = 300, x0 = 54, x1 = 486, x2 = 520;
    const g = sv('svg', { class: 'fig', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Curva arterial medida frente a la real y prueba de onda cuadrada' });
    const mk = (t, a, pa) => { const e = sv(t, a); (pa || g).append(e); return e; };
    const y = escala(20, 180, 250, 26), yT = escala(-20, 260, 250, 26);
    [50, 100, 150].forEach(v => {
      mk('line', { x1: x0, y1: y(v), x2: x1, y2: y(v), stroke: 'var(--line)', opacity: .3 });
      mk('text', { x: x0 - 6, y: y(v) + 4, fill: 'var(--mut)', 'font-size': 11, 'text-anchor': 'end' }).append(document.createTextNode(v));
    });
    mk('line', { x1: x0, y1: 250, x2: x1, y2: 250, stroke: 'var(--line)' });
    mk('line', { x1: x2, y1: 250, x2: 726, y2: 250, stroke: 'var(--line)' });
    mk('text', { x: x0, y: 18, fill: 'var(--mut)', 'font-size': 12.5 }).append(document.createTextNode('Presión arterial (mmHg)'));
    mk('text', { x: x2, y: 18, fill: 'var(--mut)', 'font-size': 12.5 }).append(document.createTextNode('Prueba de onda cuadrada'));
    mk('text', { x: 623, y: 268, fill: 'var(--mut)', 'font-size': 11, 'text-anchor': 'middle' }).append(document.createTextNode('purga rápida y suelta'));
    const cReal = mk('path', { fill: 'none', stroke: 'var(--mut)', 'stroke-width': 1.8, 'stroke-dasharray': '5 3' });
    const cMed = mk('path', { fill: 'none', stroke: 'var(--art)', 'stroke-width': 2.4 });
    const cSq = mk('path', { fill: 'none', stroke: 'var(--art)', 'stroke-width': 2.2 });
    const ejes = mk('g', {});
    g.pinta = (s, fn, z, cero, dist) => {
      const r = s.reg, n = r.t.length, T = s.T, dt = T / n;
      let base = r.pao.slice();
      if (dist) base = radial(base, dt);
      const med = filtra(base, dt, fn, z).map(v => v + cero);
      const x = escala(0, 2 * T, x0, x1);
      const lin = (a, yy) => { let d = ''; for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) d += (d ? 'L' : 'M') + x(k * T + r.t[i]).toFixed(1) + ' ' + yy(Math.min(180, Math.max(20, a[i]))).toFixed(1); return d; };
      cReal.setAttribute('d', lin(r.pao, y));
      cMed.setAttribute('d', lin(med, y));
      // onda cuadrada: escalón a 260 mmHg y respuesta del sistema
      const NS = 260, dts = 0.004, paso = new Array(NS);
      for (let i = 0; i < NS; i++) paso[i] = i < 40 ? 100 : (i < 110 ? 250 : 100);
      const resp = filtra(paso, dts, fn, z);
      const xs = escala(0, NS, x2, 726);
      let d = '';
      for (let i = 0; i < NS; i++) d += (d ? 'L' : 'M') + xs(i).toFixed(1) + ' ' + yT(Math.min(260, Math.max(-20, resp[i]))).toFixed(1);
      cSq.setAttribute('d', d);
      return { med, real: r.pao };
    };
    return g;
  }

  /* =========== 2. Presión venosa central =========== */
  const PVC = [
    ['Normal (ritmo sinusal)', { a: 1, c: 1, v: 1, x: 1, y: 1 }, 'Onda *a* (contracción auricular), *c* (cierre tricuspídeo), descenso *x* (relajación auricular y descenso de la base), onda *v* (llenado auricular contra la válvula cerrada) y descenso *y* (apertura tricuspídea).'],
    ['Fibrilación auricular', { a: 0, c: 1, v: 1.3, x: 0.5, y: 1 }, 'Desaparece la onda *a*: no hay contracción auricular organizada. El descenso x se atenúa y la onda v destaca.'],
    ['Disociación auriculoventricular', { a: 1, c: 1, v: 1, x: 1, y: 1, canon: 1 }, 'Ondas *a en cañón*: la aurícula se contrae contra una tricúspide cerrada. Se ven en el ritmo nodal, el bloqueo completo y la estimulación ventricular; explican el malestar y la hipotensión del ritmo nodal bajo anestesia.'],
    ['Insuficiencia tricuspídea', { a: 1, c: 1, v: 3.4, x: -0.4, y: 1.6 }, 'Onda *v gigante* que borra el descenso x: la sístole ventricular bombea sangre hacia la aurícula. La PVC media sube y deja de reflejar la precarga del VI.'],
    ['Taponamiento', { a: 1.4, c: 1, v: 1.4, x: 1.5, y: 0.1, base: 14 }, 'Descenso *x conservado y descenso y ausente*: durante la diástole el ventrículo ya no puede aceptar más volumen, así que la apertura tricuspídea no descomprime la aurícula.'],
    ['Pericarditis constrictiva', { a: 1.3, c: 1, v: 1.5, x: 1.4, y: 2.2, base: 13 }, 'Morfología en *M* o *W*: descensos x e y profundos. El llenado precoz es rápido (y profundo) y se frena de golpe al chocar con la coraza.'],
    ['Infarto del ventrículo derecho', { a: 1.8, c: 1, v: 1.2, x: 1.2, y: 1.6, base: 15 }, 'PVC alta con presiones izquierdas bajas: el VD no impulsa el volumen. Necesita precarga y a menudo inotrópico; los vasodilatadores y los diuréticos lo hunden.'],
    ['Hipovolemia', { a: 1, c: 1, v: 1, x: 1, y: 1, base: 0 }, 'Todo el trazado baja y la variación respiratoria se acentúa. Recuerda: el valor absoluto de la PVC predice mal la respuesta a volumen; la tendencia y la variación dicen más.']
  ];

  function venosa() {
    const W = 740, H = 260, x0 = 54, x1 = 726;
    const g = sv('svg', { class: 'fig', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Curva de presión venosa central con ECG' });
    const mk = (t, a, pa) => { const e = sv(t, a); (pa || g).append(e); return e; };
    const yE = escala(-0.4, 1.2, 76, 24), yP = escala(-4, 30, 226, 100);
    [0, 10, 20].forEach(v => {
      mk('line', { x1: x0, y1: yP(v), x2: x1, y2: yP(v), stroke: 'var(--line)', opacity: .3 });
      mk('text', { x: x0 - 6, y: yP(v) + 4, fill: 'var(--mut)', 'font-size': 11, 'text-anchor': 'end' }).append(document.createTextNode(v));
    });
    mk('line', { x1: x0, y1: 226, x2: x1, y2: 226, stroke: 'var(--line)' });
    mk('text', { x: x0, y: 18, fill: 'var(--mut)', 'font-size': 12.5 }).append(document.createTextNode('ECG'));
    mk('text', { x: x0, y: 94, fill: 'var(--mut)', 'font-size': 12.5 }).append(document.createTextNode('Presión venosa central (mmHg)'));
    const cE = mk('path', { fill: 'none', stroke: 'var(--ecg)', 'stroke-width': 1.8 });
    const cP = mk('path', { fill: 'none', stroke: 'var(--ven)', 'stroke-width': 2.4 });
    const gL = mk('g', {});
    const gauss = (x, m, s) => Math.exp(-((x - m) ** 2) / (2 * s * s));
    g.pinta = (cfg, hr) => {
      const T = 60 / hr, N = 400, dt = T / N;
      const base = cfg.base === undefined ? 5 : cfg.base;
      const onda = t => {
        const u = t / T;
        let p = base;
        p += cfg.a * 3.2 * gauss(u, 0.88, 0.045) * (cfg.canon ? 2.6 : 1);
        p += cfg.c * 1.4 * gauss(u, 0.10, 0.03);
        p -= cfg.x * 2.4 * gauss(u, 0.24, 0.07);
        p += cfg.v * 2.8 * gauss(u, 0.46, 0.075);
        p -= cfg.y * 2.6 * gauss(u, 0.64, 0.055);
        return p;
      };
      const x = escala(0, 2.4 * T, x0, x1);
      let dE = '', dP = '';
      for (let k = 0; k < 2.4; k += 1 / N) {
        const t = k * T, u = (k % 1);
        const ec = 0.1 * gauss(u, 0.80, 0.022) - 0.18 * gauss(u, 0.02, 0.008) + gauss(u, 0.05, 0.010)
          - 0.3 * gauss(u, 0.08, 0.010) + 0.22 * gauss(u, 0.40, 0.04);
        dE += (dE ? 'L' : 'M') + x(t).toFixed(1) + ' ' + yE(ec).toFixed(1);
        dP += (dP ? 'L' : 'M') + x(t).toFixed(1) + ' ' + yP(Math.min(30, Math.max(-4, onda(u * T)))).toFixed(1);
      }
      cE.setAttribute('d', dE); cP.setAttribute('d', dP);
      gL.textContent = '';
      const et = [[0.88, 'a', cfg.a * (cfg.canon ? 2.6 : 1)], [0.10, 'c', cfg.c], [0.24, 'x', Math.abs(cfg.x)], [0.46, 'v', cfg.v], [0.64, 'y', cfg.y]];
      et.forEach(([u, l, w]) => {
        if (w < 0.25) return;
        const t = u * T + (u < 0.8 ? T : 0);
        mk('text', { x: x(t), y: yP(onda(u * T)) + (l === 'x' || l === 'y' ? 16 : -8), fill: 'var(--ink)', 'font-size': 12.5, 'text-anchor': 'middle' }, gL)
          .append(document.createTextNode(l));
      });
      return onda;
    };
    return g;
  }

  /* =========== 3. Catéter de arteria pulmonar =========== */
  const POS = [
    ['Aurícula derecha', 'a, c, v con oscilación respiratoria; media 2-6 mmHg', 15],
    ['Ventrículo derecho', 'Presión sistólica alta con diastólica que cae casi a cero y asciende: 25/0-5', 30],
    ['Arteria pulmonar', 'Aparece la incisura dicrota y la diastólica sube: 25/10. El paso del VD a la AP es el momento de las arritmias', 45],
    ['Enclavamiento', 'Se infla el balón y reaparece una curva auricular amortiguada: 6-12 mmHg. Refleja la presión de la aurícula izquierda', 62]
  ];
  function cateter() {
    const g = sv('svg', { class: 'fig', viewBox: '0 0 740 260', role: 'img', 'aria-label': 'Trazado del catéter de arteria pulmonar según su posición' });
    const mk = (t, a, pa) => { const e = sv(t, a); (pa || g).append(e); return e; };
    const x0 = 54, x1 = 726, y = escala(-2, 42, 212, 30);
    [0, 10, 20, 30, 40].forEach(v => {
      mk('line', { x1: x0, y1: y(v), x2: x1, y2: y(v), stroke: 'var(--line)', opacity: .28 });
      mk('text', { x: x0 - 6, y: y(v) + 4, fill: 'var(--mut)', 'font-size': 11, 'text-anchor': 'end' }).append(document.createTextNode(v));
    });
    mk('line', { x1: x0, y1: 212, x2: x1, y2: 212, stroke: 'var(--line)' });
    mk('text', { x: x0, y: 22, fill: 'var(--mut)', 'font-size': 12.5 }).append(document.createTextNode('Presión (mmHg)'));
    const c = mk('path', { fill: 'none', stroke: 'var(--ven)', 'stroke-width': 2.4 });
    const gB = mk('g', {});
    const gauss = (x2, m, s) => Math.exp(-((x2 - m) ** 2) / (2 * s * s));
    g.pinta = (ppa, pvd, pra, paop, hr, avance) => {
      const T = 60 / hr, tot = 8 * T, x = escala(0, tot, x0, x1), N = 1200;
      const onda = (t) => {
        const u = (t / T) % 1, f = t / tot;       // f marca dónde está el catéter
        const et = avance === null ? null : avance;
        const pos = et === null ? (f < 0.25 ? 0 : f < 0.5 ? 1 : f < 0.75 ? 2 : 3) : et;
        if (pos === 0) return pra + 3.2 * gauss(u, 0.88, 0.05) + 1.2 * gauss(u, 0.10, 0.03) - 2 * gauss(u, 0.24, 0.07) + 2.6 * gauss(u, 0.46, 0.08) - 2.2 * gauss(u, 0.64, 0.06);
        if (pos === 1) {
          const sis = u < 0.35 ? Math.sin(Math.PI * u / 0.35) : 0;
          return pra * 0.6 + (pvd - pra * 0.6) * sis + (u >= 0.35 ? (u - 0.35) * 6 : 0);
        }
        if (pos === 2) {
          const sis = u < 0.33 ? Math.sin(Math.PI * u / 0.33) : 0;
          const dic = 1.4 * gauss(u, 0.36, 0.022);
          return (ppa * 0.42) + (ppa - ppa * 0.42) * sis + dic - (u > 0.36 ? (u - 0.36) * 4 : 0);
        }
        return paop + 2.2 * gauss(u, 0.90, 0.06) + 2.4 * gauss(u, 0.48, 0.09) - 1.6 * gauss(u, 0.66, 0.07);
      };
      let d = '';
      for (let i = 0; i <= N; i++) { const t = i * tot / N; d += (d ? 'L' : 'M') + x(t).toFixed(1) + ' ' + y(Math.min(42, Math.max(-2, onda(t)))).toFixed(1); }
      c.setAttribute('d', d);
      gB.textContent = '';
      if (avance === null) POS.forEach(([n], i) => {
        const a = i * tot / 4;
        if (i) mk('line', { x1: x(a), y1: 30, x2: x(a), y2: 212, stroke: 'var(--line)', 'stroke-dasharray': '3 3' }, gB);
        mk('text', { x: x(a) + 6, y: 44, fill: 'var(--mut)', 'font-size': 11.5 }, gB).append(document.createTextNode(n));
      }); else {
        mk('text', { x: x0 + 6, y: 44, fill: 'var(--ven)', 'font-size': 12.5 }, gB).append(document.createTextNode(POS[avance][0]));
        mk('text', { x: x0 + 6, y: 232, fill: 'var(--mut)', 'font-size': 11.5 }, gB).append(document.createTextNode(POS[avance][1]));
      }
    };
    return g;
  }

  function render(v) {
    const s = M.simular({});
    const ar = arterial(), ve = venosa(), ca = cateter();
    let fn = 22, z = 0.65, cero = 0, dist = 0, hr = 75, cfg = PVC[0][1], avance = null;

    const metA = mets([
      { l: 'Sistólica real', u: 'mmHg', f: x => x.sr, dec: 0 },
      { l: 'Sistólica medida', u: 'mmHg', f: x => x.sm, dec: 0 },
      { l: 'Diastólica real', u: 'mmHg', f: x => x.dr, dec: 0 },
      { l: 'Diastólica medida', u: 'mmHg', f: x => x.dm, dec: 0 },
      { l: 'Presión media real', u: 'mmHg', f: x => x.mr, dec: 0 },
      { l: 'Presión media medida', u: 'mmHg', f: x => x.mm, dec: 0 },
      { l: 'Error en la sistólica', u: 'mmHg', f: x => x.sm - x.sr, dec: 0 },
      { l: 'Frecuencia natural', u: 'Hz', f: x => x.fn, dec: 0 },
      { l: 'Coeficiente de amortiguación', u: '', f: x => x.z, dec: 2 }
    ]);
    const notaA = h('div', { class: 'note' }), notaV = h('div', { class: 'note' });

    const fp = FE.panelFormulas(
      ['catéter y sistema de tubos', '*respuesta dinámica* (frecuencia natural y amortiguación)', 'curva que ves', 'número que tratas'],
      [
        { n: 'Respuesta dinámica del sistema', f: 'fn = (d / 8) × √(1 / (π ρ L C))   ·   ζ = coeficiente de amortiguación',
          d: [['d', 'diámetro del tubo'], ['L', 'longitud'], ['C', 'distensibilidad del sistema']],
          v: x => 'fn ' + num(x.fn, 0) + ' Hz · ζ ' + num(x.z, 2),
          nota: 'Tubos cortos, rígidos y anchos, sin burbujas ni llaves de más: eso es todo lo que puedes controlar a pie de cama.' },
        { n: 'Sistema óptimo', f: 'fn > 10-12 Hz   ·   ζ ≈ 0,6-0,7',
          v: x => x.z < 0.4 ? 'subamortiguado: sobreestima la sistólica'
            : x.z > 0.85 ? 'sobreamortiguado: infraestima la sistólica y redondea la curva'
              : 'respuesta dinámica adecuada',
          nota: 'La *presión media* es la más robusta frente a ambos errores: cuando la curva es dudosa, trata la media.' },
        { n: 'Prueba de onda cuadrada', f: 'Oscilaciones tras la purga: 1-2 y rápidas = correcto',
          d: [['> 2-3 oscilaciones', 'subamortiguado'], ['sin oscilación y regreso lento', 'sobreamortiguado']],
          nota: 'Es la comprobación de 3 segundos que casi nadie hace y que explica la mitad de las presiones raras.' },
        { n: 'Altura del transductor', f: 'Error = Δaltura (cm) × 0,74 mmHg/cm',
          d: [['referencia', 'eje flebostático: 4.º espacio intercostal, línea axilar media']],
          v: x => x.cero === 0 ? 'transductor en el eje flebostático' : 'desnivel de ' + num(x.cero / 0.74, 0) + ' cm → error de ' + num(x.cero, 0) + ' mmHg',
          nota: 'En posición sentada, un transductor a la altura del corazón sobreestima la presión de perfusión cerebral en unos 20-30 mmHg respecto al conducto auditivo externo.' },
        { n: 'Amplificación distal', f: 'Cuanto más distal, mayor sistólica y menor diastólica; la media apenas cambia',
          v: x => x.dist ? 'radial: sistólica unos 10-20 mmHg más alta que la aórtica' : 'curva aórtica central',
          nota: 'Tras la circulación extracorpórea o con vasodilatación intensa puede invertirse: la radial *infraestima* la central. Si no cuadra, compara con una femoral.' },
        { n: 'Gasto cardiaco por termodilución', f: 'GC = (V × (Ts − Ti) × K) / ∫ΔT dt   (Stewart-Hamilton)',
          nota: 'El área bajo la curva es inversamente proporcional al gasto: curva pequeña y estrecha = gasto alto. La insuficiencia tricuspídea y los cortocircuitos la falsean.' },
        { n: 'Ecuación de Fick', f: 'GC = VO₂ / (CaO₂ − CvO₂)',
          d: [['VO₂', '≈ 250 mL/min'], ['diferencia arteriovenosa', '≈ 5 mL/dL']],
          nota: 'De aquí sale el valor de la saturación venosa mixta: si cae por debajo del 65 %, o el gasto no alcanza o la demanda se disparó.' },
        { n: 'Presión de enclavamiento', f: 'PAOP ≈ presión auricular izquierda ≈ presión telediastólica del VI',
          nota: 'Deja de ser cierta con estenosis mitral, insuficiencia mitral (onda v gigante), PEEP alta o zona pulmonar 1-2. Léela al final de la espiración.' }
      ],
      'Los trazados se generan con el simulador cardiaco y un modelo de segundo orden del sistema de medida.');

    function pintaA() {
      const r = ar.pinta(s, fn, z, cero, dist);
      const sr = Math.max(...r.real), dr = Math.min(...r.real);
      const sm = Math.max(...r.med), dm = Math.min(...r.med);
      const mr = r.real.reduce((a, b) => a + b, 0) / r.real.length;
      const mm = r.med.reduce((a, b) => a + b, 0) / r.med.length;
      metA.pinta({ sr, dr, sm, dm, mr, mm, fn, z, cero, dist });
      fp.pinta({ fn, z, cero, dist });
      const e = sm - sr;
      notaA.style.borderColor = Math.abs(e) > 12 ? 'var(--art)' : Math.abs(e) > 6 ? 'var(--warn)' : 'var(--vol)';
      notaA.innerHTML = txt(z < 0.4
        ? '*Subamortiguado.* La curva oscila y el pico se dispara: la sistólica medida sobra ' + num(e, 0) + ' mmHg. Causas: tubos largos, exceso de llaves, catéter rígido. La media sigue siendo fiable.'
        : z > 0.85
          ? '*Sobreamortiguado.* La curva se redondea y pierde la incisura: la sistólica medida falta ' + num(-e, 0) + ' mmHg y la diastólica sobra. Causas: burbujas, coágulo, acodamiento, tubos blandos, llave entreabierta.'
          : '*Respuesta adecuada.* Error en la sistólica de ' + num(e, 0) + ' mmHg.');
    }
    function pintaV() { ve.pinta(cfg, hr); }
    function pintaC() { ca.pinta(26, 26, 4, 10, hr, avance); }

    const slA = {};
    const ctrA = [
      ['fn', 'Frecuencia natural del sistema', 'Hz', 3, 40, 1, 0, 22],
      ['z', 'Coeficiente de amortiguación', '', 0.05, 2, 0.05, 2, 0.65],
      ['cero', 'Desnivel del transductor', 'mmHg', -14.8, 14.8, 0.74, 1, 0]
    ].map(([k, l, u, min, max, step, d, val]) => slA[k] = slider({
      id: 'mo-' + k, l, u, min, max, step, val, d,
      on: q => { if (k === 'fn') fn = q; else if (k === 'z') z = q; else cero = q; pintaA(); }
    }));
    const bDist = h('button', {
      class: 'btn', type: 'button', onclick: () => {
        dist = dist ? 0 : 1; bDist.textContent = dist ? 'Ver curva aórtica central' : 'Ver curva radial'; pintaA();
      }
    }, 'Ver curva radial');
    const presets = [['Sistema correcto', 22, 0.65], ['Subamortiguado', 14, 0.12], ['Sobreamortiguado', 4, 1.6], ['Burbuja de aire', 6, 0.45], ['Alargadera larga', 9, 0.3]]
      .map(([n, f2, z2]) => h('button', {
        type: 'button', onclick: () => { fn = f2; z = z2; slA.fn.set(f2); slA.z.set(z2); pintaA(); }
      }, n));

    v.append(fp);
    v.append(h('div', { class: 'pan' }, h('h3', {}, 'La curva arterial y el sistema que la mide'),
      h('div', { class: 'esc' }, presets), ar,
      h('div', { class: 'key' },
        h('span', {}, h('i', { style: 'background:var(--art)' }), 'Curva medida'),
        h('span', {}, h('i', { style: 'background:var(--mut)' }), 'Presión real')),
      notaA,
      h('div', { class: 'row', style: 'margin-top:10px' }, bDist),
      h('div', { class: 'ctr', style: 'margin-top:12px' }, ctrA), metA));

    const eselV = h('div', { class: 'esc' });
    const bv = PVC.map((e, i) => {
      const b = h('button', {
        type: 'button', 'aria-pressed': i === 0, onclick: () => {
          bv.forEach((z2, j) => z2.setAttribute('aria-pressed', i === j));
          cfg = e[1]; notaV.innerHTML = txt('*' + e[0] + '.* ' + e[2]); pintaV();
        }
      }, e[0]);
      eselV.append(b); return b;
    });
    notaV.innerHTML = txt('*' + PVC[0][0] + '.* ' + PVC[0][2]);

    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Presión venosa central: leer la curva, no el número'),
      eselV, ve, notaV,
      h('p', { class: 'fn' }, 'Regla de lectura: la onda a sigue a la P del ECG; la onda v, a la T. Lee siempre al final de la espiración.')));

    const bAv = POS.map(([n], i) => h('button', {
      type: 'button', onclick: () => { avance = i; bAv.forEach((b, j) => b.setAttribute('aria-pressed', i === j)); pintaC(); }
    }, n));
    const bTodo = h('button', {
      type: 'button', 'aria-pressed': true,
      onclick: () => { avance = null; bAv.forEach(b => b.setAttribute('aria-pressed', false)); bTodo.setAttribute('aria-pressed', true); pintaC(); }
    }, 'Recorrido completo');
    bAv.forEach(b => b.addEventListener('click', () => bTodo.setAttribute('aria-pressed', false)));

    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Catéter de arteria pulmonar: el trazado dice dónde está la punta'),
      h('div', { class: 'esc' }, bTodo, bAv), ca,
      h('p', { class: 'fn', html: txt('Al pasar del ventrículo derecho a la arteria pulmonar la presión diastólica *sube*: es la señal de que la punta cruzó la válvula pulmonar. Si la curva ventricular reaparece, el catéter ha retrocedido al VD: retira el balón y revísalo.') })));

    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Qué mide cada cosa y cuándo miente'),
      h('div', { class: 'scroll' }, h('table', { class: 'stack' },
        h('thead', {}, h('tr', {}, ['Medida', 'Qué informa', 'Cuándo engaña'].map(x => h('th', {}, x)))),
        h('tbody', {}, [
          ['Presión arterial invasiva', 'Presión latido a latido, forma de la curva, acceso a gasometrías', 'Respuesta dinámica mala, transductor mal nivelado, amplificación distal'],
          ['PVC', 'Presión de llenado del lado derecho y morfología de las ondas', 'Casi nunca predice la respuesta a volumen: léela como tendencia y como curva'],
          ['Variación de presión de pulso', 'Respuesta a volumen en ventilación mecánica', 'Respiración espontánea, arritmia, volumen corriente < 8 mL/kg, tórax abierto, VD fallando'],
          ['Presión de enclavamiento', 'Presión auricular izquierda', 'Estenosis o insuficiencia mitral, PEEP alta, zona pulmonar 1-2'],
          ['Termodilución', 'Gasto cardiaco', 'Insuficiencia tricuspídea, cortocircuitos, inyección lenta o tibia'],
          ['Contorno de pulso', 'Gasto latido a latido y variables dinámicas', 'Requiere buena curva arterial; se descalibra con cambios bruscos de tono vascular'],
          ['Saturación venosa central', 'Equilibrio entre aporte y consumo', 'Sepsis y cortocircuitos: puede ser alta con tejidos hipóxicos'],
          ['Ecocardiografía', 'Volumen, función, válvulas, pericardio, causa del problema', 'Es una foto, no un monitor continuo: depende de quién la haga']
        ].map(r => h('tr', {}, r.map(c => h('td', { html: txt(c) }))))))),
      h('div', { class: 'cl' }, h('h4', {}, 'Antes de tratar un número raro'),
        UL([
          '*Mira la curva*, no solo la cifra: la mitad de las hipotensiones del monitor son problemas de la línea.',
          '*Haz la prueba de onda cuadrada* y comprueba el cero y la altura del transductor.',
          '*Compara con otra fuente*: palpa el pulso, toma una presión no invasiva, mira la pletismografía.',
          '*Lee al final de la espiración*, sobre todo con PEEP o presión positiva.',
          'Si la curva y el paciente no coinciden, *el paciente tiene razón*.'
        ])),
      h('p', { class: 'ref', html: txt('Referencias: Gardner RM, _Anesthesiology_ 1981 (respuesta dinámica y prueba de onda cuadrada); Magder S, _Crit Care_ (lectura de la PVC); Pinsky & Teboul (monitorización funcional).') })
    ));

    pintaA(); pintaV(); pintaC();
  }

  FE.subtema('cardiaca', {
    id: 'monitor', titulo: 'Monitorización hemodinámica',
    intro: 'La curva arterial y el sistema que la deforma, la presión venosa central onda a onda y el recorrido del catéter de arteria pulmonar.',
    render
  }, 7);
})();
