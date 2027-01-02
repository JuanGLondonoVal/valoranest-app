/* FisioEstesio — Ventrículo derecho e interacción cardiopulmonar */
(function () {
  const { h, sv, num, p: P, ul: UL, txt, slider, anim, vive, escala, mets } = FE;

  const B = { pms: 14, peep: 5, vt: 500, fr: 14, hr: 75, rvp: 1.6, vd: 1, torax: 1 };
  const DUR = 12, DT = 0.004;            // 12 s de trazado a 4 ms

  const ESC = [
    ['Basal', {}, 'Ventilación mecánica habitual: VPP en torno al 8 %, PVC que oscila con la insuflación y ventrículo derecho sin sobrecarga.'],
    ['Hipovolemia', { pms: 7, hr: 95 }, 'Con el volumen estresado bajo, cada insuflación comprime un lecho venoso vacío: la variación del volumen sistólico se dispara. VPP > 13 % con tórax cerrado, ritmo regular y VT adecuado predice respuesta a volumen.'],
    ['Sobrecarga / no respondedor', { pms: 20 }, 'En la meseta de la curva de Starling la insuflación casi no cambia el volumen sistólico: VPP baja. Dar más líquido solo sube presiones de llenado.'],
    ['PEEP 15', { peep: 15 }, 'Sube la presión pleural media: cae el retorno venoso, sube la PVC medida y aumenta la poscarga del VD si el pulmón queda sobredistendido. La presión transmural es la que importa, no la que marca el monitor.'],
    ['Volumen corriente bajo (4 mL/kg)', { vt: 300 }, 'Ventilación protectora: la oscilación de presión pleural es pequeña y la VPP pierde valor predictivo. Usa maniobra de elevación de piernas o prueba de volumen en su lugar.'],
    ['Neumoperitoneo + Trendelenburg', { peep: 10, pms: 17, rvp: 2 }, 'La insuflación abdominal sube la presión intratorácica y la poscarga del VD; el Trendelenburg aumenta el volumen central. La PVC sube por razones mecánicas, no por volemia.'],
    ['Hipertensión pulmonar', { rvp: 4.2, vd: 0.85, pms: 16 }, 'El VD, pared fina y acoplado a un circuito de baja presión, tolera mal la poscarga: se dilata, el septo se desplaza y el VI se llena peor. Evita hipoxia, hipercapnia, acidosis y PEEP excesiva.'],
    ['Falla aguda del VD (TEP)', { rvp: 6, vd: 0.55, pms: 16, hr: 110 }, 'Círculo vicioso: el VD dilatado sube su tensión parietal y baja su propia perfusión coronaria, con caída del gasto izquierdo. Noradrenalina para mantener la presión de perfusión del VD, evitar sobrecarga de volumen y bajar la poscarga pulmonar.'],
    ['SDRA con meseta alta', { peep: 14, vt: 420, rvp: 3.4, pms: 15 }, 'La sobredistensión alveolar comprime capilares y sube la resistencia pulmonar: cor pulmonale agudo. La ventilación protectora también protege al ventrículo derecho.'],
    ['Tórax abierto', { torax: 0.35 }, 'Con el tórax abierto la presión pleural casi no cambia con la insuflación: la VPP deja de ser interpretable aunque el paciente sea respondedor.']
  ];

  /* ---- modelo ---- */
  function simular(p) {
    const T = 60 / p.hr, Tr = 60 / p.fr, Ts = Math.min(0.4 * T, 0.16 + 0.2 * T);
    const R = 1.05, C = 1.5, N = Math.round(DUR / DT);
    const ppl = t => {
      const u = (t % Tr) / Tr, insp = 0.33;
      const forma = u < insp ? u / insp : Math.exp(-(u - insp) / 0.18);
      return (p.peep * 0.37 + (p.vt / 500) * 2.6 * forma) * p.torax;
    };
    // la falla o la sobrecarga del VD suben la presión venosa central
    const pvc0 = 3 + Math.max(0, 1 / p.vd - 1) * 6 + Math.max(0, p.rvp - 2) * 1.2;
    // volumen sistólico latido a latido según la precarga efectiva
    const svDe = pre => 95 * (1 - Math.exp(-Math.max(0, pre + 6) / 12)) *
      Math.pow(p.vd, 0.6) / (1 + Math.max(0, p.rvp - 1.6) * 0.08);
    const pa = new Float64Array(N), pp = new Float64Array(N), pvc = new Float64Array(N);
    const paw = new Float64Array(N);
    let Pao = 80, beat = -1, sv = 70, q = 0;
    const svs = [], pps = [], tpp = [];
    for (let i = 0; i < N; i++) {
      const t = i * DT, nb = Math.floor(t / T), u = t - nb * T, pl = ppl(t);
      if (nb !== beat) { beat = nb; sv = svDe(p.pms - pl - pvc0); svs.push(sv); }
      q = u < Ts ? sv * Math.PI / (2 * Ts) * Math.sin(Math.PI * u / Ts) : 0;
      Pao += (q - (Pao - 5) / R) * DT / C;
      const u2 = (t % Tr) / Tr;
      paw[i] = p.peep + (p.vt / 500) * 12 * (u2 < 0.33 ? u2 / 0.33 : Math.exp(-(u2 - 0.33) / 0.12));
      pa[i] = Pao; pvc[i] = pvc0 + pl; pp[i] = pl;
    }
    // presión de pulso latido a latido (se salta el primer segundo)
    for (let nb = 1; nb * T + T < DUR; nb++) {
      const a = Math.round(nb * T / DT), b = Math.round((nb + 1) * T / DT);
      let mx = -1e9, mn = 1e9;
      for (let i = a; i < b; i++) { mx = Math.max(mx, pa[i]); mn = Math.min(mn, pa[i]); }
      pps.push(mx - mn); tpp.push(nb * T);
    }
    const ult = pps.slice(-Math.round(Tr / T) - 1);
    const mxp = Math.max(...ult), mnp = Math.min(...ult);
    const vpp = 100 * (mxp - mnp) / ((mxp + mnp) / 2);
    const svU = svs.slice(-Math.round(Tr / T) - 1);
    const vvs = 100 * (Math.max(...svU) - Math.min(...svU)) / ((Math.max(...svU) + Math.min(...svU)) / 2);
    const svMed = svU.reduce((a, b) => a + b, 0) / svU.length;
    const gc = svMed * p.hr / 1000;
    const paps = Math.min(30 + 45 * p.vd, 10 + p.rvp * gc * 3.2);
    const papdB = Math.min(paps - 6, 4 + p.rvp * gc * 0.9);
    // un VD que falla genera menos pulso pulmonar
    const papd = paps - (paps - papdB) * Math.min(1, p.vd * 1.05);
    const papm = papd + (paps - papd) / 3;
    const pcp = Math.max(6, p.pms * 0.55);
    const rvpW = (papm - pcp) / gc;
    const pvcMed = pvc0 + (p.peep * 0.37 + (p.vt / 500) * 0.9) * p.torax;
    const pcpReal = Math.max(6, pcp);
    const papi = (paps - papd) / Math.max(1, pvcMed);
    const ecc = Math.min(1, Math.max(0, (papm - 18) / 26 + (p.vd < 0.8 ? 0.25 : 0)));
    return {
      pa, pvc, pp, paw, N, T, Tr, Ts, vpp, vvs, gc, sv: svMed, paps, papd, papm, pcp, rvpW,
      rvpD: rvpW * 80, pvcMed, papi, ecc, pplMed: (p.peep * 0.37 + (p.vt / 500) * 0.9) * p.torax,
      pas: Math.max(...pa.slice(-1200)), pad: Math.min(...pa.slice(-1200)),
      pam: pa.slice(-1200).reduce((a, b) => a + b, 0) / 1200
    };
  }

  /* ---- trazados: línea arterial, PVC y ventilador ---- */
  function trazos() {
    const W = 740, H = 380, x0 = 54, x1 = 728;
    const g = sv('svg', { class: 'fig', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Línea arterial con variación respiratoria' });
    const mk = (t, a, pa) => { const e = sv(t, a); (pa || g).append(e); return e; };
    const yA = escala(30, 170, 200, 24), yV = escala(0, 26, 274, 224), yP = escala(0, 40, 348, 300);
    [[24, 200, 'Presión arterial invasiva (mmHg)'], [224, 274, 'PVC (mmHg)'], [300, 348, 'Presión en la vía aérea (cmH₂O)']].forEach(([a, b, t]) => {
      mk('line', { x1: x0, y1: b, x2: x1, y2: b, stroke: 'var(--line)' });
      mk('text', { x: x0, y: a - 6, fill: 'var(--mut)', 'font-size': 12 }).append(document.createTextNode(t));
    });
    [[0, yV], [10, yV], [20, yV]].forEach(([v, y]) => {
      mk('line', { x1: x0, y1: y(v), x2: x1, y2: y(v), stroke: 'var(--line)', opacity: .25 });
      mk('text', { x: x0 - 6, y: y(v) + 4, fill: 'var(--mut)', 'font-size': 10.5, 'text-anchor': 'end' }).append(document.createTextNode(v));
    });
    [[0, yP], [20, yP], [40, yP]].forEach(([v, y]) => {
      mk('line', { x1: x0, y1: y(v), x2: x1, y2: y(v), stroke: 'var(--line)', opacity: .25 });
      mk('text', { x: x0 - 6, y: y(v) + 4, fill: 'var(--mut)', 'font-size': 10.5, 'text-anchor': 'end' }).append(document.createTextNode(v));
    });
    [60, 100, 140].forEach(v => {
      mk('line', { x1: x0, y1: yA(v), x2: x1, y2: yA(v), stroke: 'var(--line)', opacity: .3 });
      mk('text', { x: x0 - 6, y: yA(v) + 4, fill: 'var(--mut)', 'font-size': 11, 'text-anchor': 'end' }).append(document.createTextNode(v));
    });
    const cA = mk('path', { fill: 'none', stroke: 'var(--art)', 'stroke-width': 2 });
    const cV = mk('path', { fill: 'none', stroke: 'var(--ven)', 'stroke-width': 2 });
    const cP = mk('path', { fill: 'none', stroke: 'var(--vol)', 'stroke-width': 2 });
    const gM = mk('g', {});
    const cur = mk('line', { y1: 24, y2: 348, stroke: 'var(--ink)', 'stroke-width': 1.5, opacity: .75 });

    g.pinta = s => {
      const x = escala(0, DUR, x0, x1), paso = 3;
      const lin = (arr, y) => { let d = ''; for (let i = 0; i < s.N; i += paso) d += (d ? 'L' : 'M') + x(i * DT).toFixed(1) + ' ' + y(arr[i]).toFixed(1); return d; };
      cA.setAttribute('d', lin(s.pa, yA)); cV.setAttribute('d', lin(s.pvc, yV));
      cP.setAttribute('d', lin(s.paw, yP));
      gM.textContent = '';
      // marca el máximo y el mínimo de presión de pulso del último ciclo respiratorio
      const ini = Math.round((DUR - s.Tr) / DT);
      let iMax = ini, iMin = ini, mx = -1e9, mn = 1e9, a = ini;
      for (let nb = Math.ceil((DUR - s.Tr) / s.T); nb * s.T + s.T < DUR; nb++) {
        const p0 = Math.round(nb * s.T / DT), p1 = Math.round((nb + 1) * s.T / DT);
        let lo = 1e9, hi = -1e9, ih = p0, il = p0;
        for (let i = p0; i < p1; i++) { if (s.pa[i] > hi) { hi = s.pa[i]; ih = i; } if (s.pa[i] < lo) { lo = s.pa[i]; il = i; } }
        if (hi - lo > mx) { mx = hi - lo; iMax = ih; }
        if (hi - lo < mn) { mn = hi - lo; iMin = ih; }
      }
      [[iMax, 'PP máx', 'var(--art)'], [iMin, 'PP mín', 'var(--ven)']].forEach(([i, t, c]) => {
        mk('line', { x1: x(i * DT), y1: yA(s.pa[i]), x2: x(i * DT), y2: 200, stroke: c, 'stroke-dasharray': '3 3', opacity: .8 }, gM);
        mk('text', { x: x(i * DT), y: yA(s.pa[i]) - 8, fill: c, 'font-size': 11.5, 'text-anchor': 'middle' }, gM).append(document.createTextNode(t));
      });
      g.mueve = t => { const q = x(t); cur.setAttribute('x1', q); cur.setAttribute('x2', q); };
      g.mueve(0);
    };
    return g;
  }

  /* ---- corte transversal de los ventrículos ---- */
  function corte() {
    const g = sv('svg', { class: 'fig', viewBox: '0 0 340 260', role: 'img', 'aria-label': 'Corte transversal de los ventrículos con desplazamiento del septo' });
    const mk = (t, a) => { const e = sv(t, a); g.append(e); return e; };
    const vi = mk('path', { fill: 'var(--warn)', opacity: .18, stroke: 'var(--warn)', 'stroke-width': 3 });
    const vd = mk('path', { fill: 'var(--ven)', opacity: .3, stroke: 'var(--ven)', 'stroke-width': 2 });
    const sep = mk('path', { fill: 'none', stroke: 'var(--ink)', 'stroke-width': 4 });
    const lVI = mk('text', { x: 252, y: 136, fill: 'var(--warn)', 'font-size': 13, 'text-anchor': 'middle' });
    const lVD = mk('text', { x: 120, y: 136, fill: 'var(--ven)', 'font-size': 13, 'text-anchor': 'middle' });
    mk('text', { x: 252, y: 118, fill: 'var(--warn)', 'font-size': 12, 'text-anchor': 'middle' }).append(document.createTextNode('VI'));
    mk('text', { x: 120, y: 118, fill: 'var(--ven)', 'font-size': 12, 'text-anchor': 'middle' }).append(document.createTextNode('VD'));
    const lEcc = h('p', { class: 'fn', style: 'text-align:center;margin-top:4px' });
    g.pie = lEcc;
    g.pinta = s => {
      const d = 20 - 80 * s.ecc, cx = 236, r = 66;
      const arriba = `${cx} ${130 - r}`, abajo = `${cx} ${130 + r}`;
      const septo = `Q${cx - d} 130 ${cx} ${130 + r}`;
      // VI: pared libre derecha (semicírculo) cerrada por el septo
      vi.setAttribute('d', `M${arriba} A${r} ${r} 0 0 1 ${abajo} Q${cx - d} 130 ${arriba.split(' ')[0]} ${130 - r} Z`);
      // septo: se abomba hacia el VD (normal) o hacia el VI (sobrecarga del VD)
      sep.setAttribute('d', `M${arriba} ${septo}`);
      // VD: media luna entre el septo y la pared libre izquierda
      const ancho = 148 + 126 * s.ecc;
      vd.setAttribute('d', `M${arriba} ${septo} Q${cx - ancho} 130 ${arriba} Z`);
      lVI.textContent = num(s.pas, 0) + '/' + num(s.pad, 0);
      lVD.textContent = num(s.paps, 0) + '/' + num(s.papd, 0);
      lEcc.textContent = s.ecc > 0.45 ? 'Septo desplazado hacia el VI: el ventrículo izquierdo se llena peor («signo de la D»)'
        : 'Septo en posición normal';
      lEcc.style.color = s.ecc > 0.45 ? 'var(--art)' : 'var(--mut)';
    };
    return g;
  }

  function render(v) {
    let par = Object.assign({}, B), s = simular(par), t = 0;
    const tr = trazos(), cr = corte();
    const met = mets([
      { l: 'VPP', u: '%', f: x => x.vpp, dec: 0 },
      { l: 'VVS', u: '%', f: x => x.vvs, dec: 0 },
      { l: 'Gasto cardiaco', u: 'L/min', f: x => x.gc, dec: 1 },
      { l: 'PA media', u: 'mmHg', f: x => x.pam, dec: 0 },
      { l: 'Presión pulmonar', u: 'mmHg', f: x => num(x.paps, 0) + '/' + num(x.papd, 0) },
      { l: 'PAP media', u: 'mmHg', f: x => x.papm, dec: 0 },
      { l: 'RVP', u: 'UW', f: x => x.rvpW, dec: 1 },
      { l: 'PVC medida', u: 'mmHg', f: x => x.pvcMed, dec: 0 },
      { l: 'PVC transmural', u: 'mmHg', f: x => x.pvcMed - x.pplMed, dec: 0 },
      { l: 'PAPi', u: '', f: x => x.papi, dec: 1 }
    ]);
    const nota = h('div', { class: 'note' }), alerta = h('div', { class: 'note' });

    const fp = FE.panelFormulas(
      ['insuflación', '↑presión pleural', '*↓retorno venoso*', '↓volumen sistólico del VD', '↓precarga del VI', 'VPP'],
      [
        { n: 'Variación de presión de pulso', f: 'VPP = (PPmáx − PPmín) / [(PPmáx + PPmín)/2] × 100',
          d: [['PP', 'presión de pulso = sistólica − diastólica'], ['VPP', '> 13 % predice respuesta a volumen']],
          v: x => num(x.vpp, 0) + ' % · VVS ' + num(x.vvs, 0) + ' %',
          nota: 'Solo vale con ventilación controlada, VT ≥ 8 mL/kg, ritmo regular, tórax cerrado y sin ventilación espontánea.' },
        { n: 'Presión transmural', f: 'Ptm = P medida − P pleural',
          v: x => 'PVC ' + num(x.pvcMed, 0) + ' − ' + num(x.pplMed, 0) + ' = ' + num(x.pvcMed - x.pplMed, 0) + ' mmHg',
          nota: 'La PEEP infla la PVC del monitor sin llenar el ventrículo: la precarga real es la transmural.' },
        { n: 'Resistencia vascular pulmonar', f: 'RVP = (PAPm − PCP) / GC   [UW]   ·   × 80 = dyn·s·cm⁻⁵',
          d: [['PCP', 'presión de enclavamiento'], ['normal', '< 2 UW (160 dyn·s·cm⁻⁵)']],
          v: x => '(' + num(x.papm, 0) + ' − ' + num(x.pcp, 0) + ') / ' + num(x.gc, 1) + ' = ' + num(x.rvpW, 1) + ' UW (' + num(x.rvpD, 0) + ' dyn·s·cm⁻⁵)' },
        { n: 'Presión pulmonar media', f: 'PAPm = PAPd + (PAPs − PAPd)/3',
          d: [['hipertensión pulmonar', 'PAPm ≥ 20 mmHg en reposo']],
          v: x => num(x.papd, 0) + ' + (' + num(x.paps, 0) + ' − ' + num(x.papd, 0) + ')/3 = ' + num(x.papm, 0) + ' mmHg' },
        { n: 'Índice de pulsatilidad pulmonar', f: 'PAPi = (PAPs − PAPd) / PVC',
          d: [['PAPi', '< 1,0-1,5 sugiere falla del VD']],
          v: x => '(' + num(x.paps, 0) + ' − ' + num(x.papd, 0) + ') / ' + num(x.pvcMed, 0) + ' = ' + num(x.papi, 1),
          nota: 'Un VD que falla no genera pulso pulmonar aunque su presión de llenado sea alta.' },
        { n: 'Perfusión del ventrículo derecho', f: 'PPC_VD = PAM − PVC (o presión sistólica del VD)',
          nota: 'A diferencia del VI, el VD se perfunde en sístole y en diástole… hasta que su presión sube. Por eso en la falla aguda del VD se sube la PAM con vasopresor: para perfundirlo.' },
        { n: 'Acoplamiento del VD', f: 'Ees/Ea del VD   ·   trabajo VD ≈ PAPm × VS',
          nota: 'El VD entrega el mismo volumen que el VI con una cuarta parte del trabajo: está hecho para flujo, no para presión. Duplicar su poscarga lo dilata en minutos.' }
      ],
      'Los valores se recalculan con el escenario y las palancas de abajo.');

    function recal() {
      s = simular(par); tr.pinta(s); cr.pinta(s); met.pinta(s); fp.pinta(s);
      const valida = par.vt >= 400 && par.torax > 0.8;
      const est = !valida ? ['var(--warn)', '*VPP no interpretable* con este volumen corriente o con el tórax abierto: la oscilación de presión pleural es demasiado pequeña. Usa elevación pasiva de piernas, prueba de volumen de 250 mL o variación del flujo con ecocardiografía.']
        : s.vpp >= 13 ? ['var(--art)', '*VPP ' + num(s.vpp, 0) + ' %:* alta probabilidad de respuesta a volumen. Confirma que la hipotensión sea por precarga y no por tono o bomba antes de cargar líquido.']
          : s.vpp <= 9 ? ['var(--vol)', '*VPP ' + num(s.vpp, 0) + ' %:* poco probable que responda a volumen. Si está hipotenso, piensa en vasopresor o inotrópico.']
            : ['var(--warn)', '*VPP ' + num(s.vpp, 0) + ' %:* zona gris (9-13 %). Decide con otra prueba dinámica, no con un solo número.'];
      if (s.ecc > 0.45) est[1] += ' Además hay sobrecarga del VD con desplazamiento septal: el volumen puede empeorarlo.';
      alerta.style.borderColor = est[0]; alerta.innerHTML = txt(est[1]);
    }
    const a = vive(anim(dt => { t = (t + dt) % DUR; tr.mueve(t); }));
    const play = h('button', { class: 'btn p', type: 'button', onclick: () => { a.alt(); play.textContent = a.on ? '⏸ Pausar' : '▶ Animar'; } }, a.lento ? '▶ Animar' : '⏸ Pausar');

    const sl = {};
    const ctr = [
      ['pms', 'Volemia (Pms)', 'mmHg', 6, 24, 0.5, 1],
      ['peep', 'PEEP', 'cmH₂O', 0, 20, 1, 0],
      ['vt', 'Volumen corriente', 'mL', 250, 700, 10, 0],
      ['fr', 'Frecuencia respiratoria', 'rpm', 8, 30, 1, 0],
      ['hr', 'Frecuencia cardiaca', 'lpm', 50, 140, 1, 0],
      ['rvp', 'Resistencia pulmonar', 'UW', 1, 7, 0.1, 1],
      ['vd', 'Contractilidad del VD', '× normal', 0.4, 1.4, 0.05, 2]
    ].map(([k, l, u, min, max, step, d]) => sl[k] = slider({
      id: 'vd-' + k, l, u, min, max, step, val: B[k], d, on: z => { par[k] = z; recal(); }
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
          h('span', {}, h('i', { style: 'background:var(--art)' }), 'Presión arterial'),
          h('span', {}, h('i', { style: 'background:var(--ven)' }), 'PVC'),
          h('span', {}, h('i', { style: 'background:var(--vol)' }), 'Vía aérea'))),
      h('div', { class: 'pan' }, cr, cr.pie, alerta)));

    v.append(h('div', { class: 'grid c2' },
      h('div', { class: 'pan' }, h('h3', {}, 'Palancas'), h('div', { class: 'ctr' }, ctr)),
      h('div', { class: 'pan' }, h('h3', {}, 'Resultado'), met)));

    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Dos ventrículos en la misma caja'),
      P('El VD y el VI comparten el septo y el pericardio, y los dos están dentro del tórax: *todo lo que hace el ventilador cambia la hemodinamia*. La insuflación sube la presión pleural y hace tres cosas a la vez.'),
      UL([
        '*Baja la precarga del VD*: menos gradiente entre Pms y la aurícula derecha. Es el mecanismo dominante y el origen de la VPP.',
        '*Cambia la poscarga del VD*: mínima al volumen de reposo funcional, aumentada tanto en atelectasia (vasoconstricción hipóxica) como en sobredistensión (compresión capilar).',
        '*Ayuda al VI*: la presión positiva reduce la poscarga transmural del VI. Por eso la VMNI mejora el edema agudo de pulmón y por eso la extubación puede desencadenarlo.',
        '*Interdependencia*: un VD dilatado desplaza el septo y reduce la distensibilidad del VI; el gasto cae sin que el VI tenga nada malo.'
      ]),
      h('div', { class: 'cl' }, h('h4', {}, 'Ventrículo derecho en apuros'),
        UL([
          'Mantén la *presión de perfusión*: noradrenalina temprano; la hipotensión alimenta el círculo isquemia-dilatación.',
          'Baja la *poscarga*: evita hipoxemia, hipercapnia, acidosis y dolor; considera óxido nítrico inhalado o prostaciclina.',
          'Cuidado con el volumen: en el VD dilatado, cada bolo empeora el desplazamiento septal. Ecocardiografía antes de cargar.',
          'Ventila protegiendo: VT bajo, presión meseta baja y PEEP la justa para reclutar sin sobredistender.',
          'Conserva el ritmo sinusal y la sincronía AV: el VD enfermo depende de la patada auricular.'
        ])),
      h('p', { class: 'ref', html: txt('Modelo docente de interacción corazón-pulmón. Referencias: Michard F. _Anesthesiology_ 2005 (variaciones respiratorias); Vieillard-Baron A. y cols. sobre cor pulmonale agudo y ventilación protectora; Magder S. sobre presión transmural.') })
    ));

    recal();
    if (!a.lento) a.play();
  }

  FE.subtema('cardiaca', {
    id: 'derecho', titulo: 'VD e interacción cardiopulmonar',
    intro: 'Lo que el ventilador le hace al corazón: variación respiratoria de la línea arterial, respuesta a volumen, presión transmural y el ventrículo derecho sobrecargado.',
    render
  });
})();
