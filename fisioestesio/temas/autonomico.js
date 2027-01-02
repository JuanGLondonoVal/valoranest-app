/* FisioEstesio — Barorreflejo y control autonómico */
(function () {
  const { h, sv, num, p: P, ul: UL, txt, slider, anim, vive, escala, mets } = FE;

  const S0 = 0.30, V0 = 0.35, VENT = 60;     // ventana de 60 s
  const B = { pms: 14, gan: 1, bb: 0, atr: 0, simp: 0, anes: 0, obj: 0 };

  // estado fisiológico
  function nuevoEstado(p) {
    return { S: S0, V: V0, pms: p.pms, rvsF: 1, t: 0, hist: [], ev: [] };
  }
  function paso(e, p, dt) {
    const act = { pmsMul: 1, rvsMul: 1, gan: 1, est: 0, ppl: 0, vag: 0 };
    e.ev = e.ev.filter(v => e.t - v.t0 < v.dur);
    for (const v of e.ev) {
      const u = (e.t - v.t0) / v.dur;
      if (v.k === 'hemo') act.pmsMul *= 1 - 0.42 * Math.min(1, u * 3);
      if (v.k === 'prop') { act.rvsMul *= 1 - 0.42 * Math.min(1, u * 4); act.pmsMul *= 1 - 0.30 * Math.min(1, u * 4); act.gan *= 0.3; }
      if (v.k === 'lar') act.est += 0.30 * Math.exp(-Math.pow((u - 0.25) / 0.22, 2));
      if (v.k === 'vals') { act.ppl = u < 0.75 ? 32 : 0; if (u >= 0.75 && u < 0.85) act.ppl = -2; }
      if (v.k === 'orto') act.pmsMul *= 1 - 0.28 * Math.min(1, u * 6);
      if (v.k === 'oculo') act.vag += 0.55 * Math.exp(-Math.pow((u - 0.3) / 0.25, 2));
    }
    // hemodinamia con el estado autonómico actual
    const pvc = 3 + act.ppl * 0.78;
    const pms = e.pms * act.pmsMul * (1 + 0.45 * (e.S - S0)) * (1 - 0.18 * p.simp) + act.ppl * 0.435;
    const pre = pms - pvc;
    const vs = 95 * (1 - Math.exp(-Math.max(0, pre + 2) / 9)) * (1 + 0.9 * (e.S - S0) * (1 - p.bb));
    const fc = Math.min(180, Math.max(35, 75 + (80 * (e.S - S0) + 30 * act.est) * (1 - p.bb) - 55 * (e.V - V0 + act.vag) * (1 - p.atr)));
    const rvs = Math.min(2.3, Math.max(0.35, (1 + 1.4 * (e.S - S0)) * (1 - p.simp * 0.45) * act.rvsMul));
    const gc = vs * fc / 1000;
    const pam = 18.6 * gc * rvs;
    // barorreflejo
    const g = p.gan * act.gan * (1 - p.anes * 0.8) * (1 - p.simp * 0.5);
    const obj = 93 + p.obj;
    const err = pam - obj;                      // mmHg de desviación
    const errVol = 11 - pre;                    // mmHg de precarga que faltan (receptores cardiopulmonares)
    const St = Math.min(1, Math.max(0, S0 - g * (0.012 * err - 0.012 * errVol))) + act.est;
    const Vt = Math.min(1, Math.max(0, V0 + g * 0.010 * err - act.est * 1.1));
    e.S += (Math.min(1.2, St) - e.S) * Math.min(1, dt / 4.5);
    e.V += (Vt - e.V) * Math.min(1, dt / 0.8);
    e.t += dt;
    const d = { t: e.t, pam, fc, rvs, gc, vs, S: e.S, V: e.V, pms, ppl: act.ppl, g };
    e.hist.push(d);
    while (e.hist.length && e.t - e.hist[0].t > VENT) e.hist.shift();
    return d;
  }

  /* ---- trazados en el tiempo ---- */
  function trazos() {
    const W = 740, H = 360, x0 = 56, x1 = 726;
    const g = sv('svg', { class: 'fig', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Presión arterial media y frecuencia cardiaca en el tiempo' });
    const mk = (t, a, pa) => { const e = sv(t, a); (pa || g).append(e); return e; };
    const cl = (v, a, b) => Math.min(b, Math.max(a, v));
    const yP0 = escala(20, 180, 168, 26), yF0 = escala(30, 180, 268, 196), yR0 = escala(0.3, 2.3, 336, 292);
    const yP = v => yP0(cl(v, 20, 180)), yF = v => yF0(cl(v, 30, 180)), yR = v => yR0(cl(v, 0.3, 2.3));
    [[26, 168, 'Presión arterial media (mmHg)'], [196, 268, 'Frecuencia cardiaca (lpm)'], [292, 336, 'Resistencia vascular (× normal)']].forEach(([a, b, t]) => {
      mk('line', { x1: x0, y1: b, x2: x1, y2: b, stroke: 'var(--line)' });
      mk('text', { x: x0, y: a - 6, fill: 'var(--mut)', 'font-size': 12.5 }).append(document.createTextNode(t));
    });
    [60, 100, 140].forEach(v => {
      mk('line', { x1: x0, y1: yP(v), x2: x1, y2: yP(v), stroke: 'var(--line)', opacity: .3 });
      mk('text', { x: x0 - 6, y: yP(v) + 4, fill: 'var(--mut)', 'font-size': 11, 'text-anchor': 'end' }).append(document.createTextNode(v));
    });
    [60, 120].forEach(v => {
      mk('line', { x1: x0, y1: yF(v), x2: x1, y2: yF(v), stroke: 'var(--line)', opacity: .3 });
      mk('text', { x: x0 - 6, y: yF(v) + 4, fill: 'var(--mut)', 'font-size': 11, 'text-anchor': 'end' }).append(document.createTextNode(v));
    });
    const obj = mk('line', { x1: x0, x2: x1, stroke: 'var(--mut)', 'stroke-dasharray': '4 4', opacity: .6 });
    const cP = mk('path', { fill: 'none', stroke: 'var(--art)', 'stroke-width': 2.4 });
    const cF = mk('path', { fill: 'none', stroke: 'var(--ecg)', 'stroke-width': 2.2 });
    const cR = mk('path', { fill: 'none', stroke: 'var(--ven)', 'stroke-width': 2 });
    const gE = mk('g', {});
    mk('text', { x: x1, y: 354, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'end' }).append(document.createTextNode('últimos 60 s'));

    g.pinta = (e, p) => {
      const t1 = e.t, t0 = t1 - VENT, x = escala(t0, t1, x0, x1);
      const lin = (f, y) => { let d = ''; for (const h2 of e.hist) d += (d ? 'L' : 'M') + x(h2.t).toFixed(1) + ' ' + y(f(h2)).toFixed(1); return d; };
      cP.setAttribute('d', lin(h2 => h2.pam, yP));
      cF.setAttribute('d', lin(h2 => h2.fc, yF));
      cR.setAttribute('d', lin(h2 => h2.rvs, yR));
      obj.setAttribute('y1', yP(93 + p.obj)); obj.setAttribute('y2', yP(93 + p.obj));
      gE.textContent = '';
      for (const v of (e.marcas || [])) {
        if (v.t0 < t0) continue;
        mk('line', { x1: x(v.t0), y1: 26, x2: x(v.t0), y2: 336, stroke: 'var(--warn)', 'stroke-width': 1, 'stroke-dasharray': '3 3', opacity: .8 }, gE);
        mk('text', { x: x(v.t0) + 4, y: 36, fill: 'var(--warn)', 'font-size': 11 }, gE).append(document.createTextNode(v.n));
      }
    };
    return g;
  }

  /* ---- el arco reflejo ---- */
  function arco() {
    const g = sv('svg', { class: 'fig', viewBox: '0 0 340 260', role: 'img', 'aria-label': 'Arco del barorreflejo' });
    const mk = (t, a) => { const e = sv(t, a); g.append(e); return e; };
    const defs = sv('defs', {}); g.append(defs);
    [['va', 'var(--art)'], ['vv', 'var(--ven)'], ['vm', 'var(--mut)']].forEach(([id, c]) => {
      const m = sv('marker', { id: 'au-' + id, viewBox: '0 0 8 8', refX: 6, refY: 4, markerWidth: 5, markerHeight: 5, orient: 'auto-start-reverse' });
      m.append(sv('path', { d: 'M0 0 L8 4 L0 8 Z', fill: c }));
      defs.append(m);
    });
    const caja = (x, y, w, t, c) => {
      const r = mk('rect', { x, y, width: w, height: 38, rx: 9, fill: 'var(--pan2)', stroke: c, 'stroke-width': 2 });
      mk('text', { x: x + w / 2, y: y + 23, fill: c, 'font-size': 12, 'text-anchor': 'middle' }).append(document.createTextNode(t));
      return r;
    };
    const via = (d, c, m) => mk('path', {
      d, fill: 'none', stroke: c, 'stroke-width': 3, 'stroke-linecap': 'round', opacity: .35,
      'marker-end': 'url(#au-' + (m || (c === 'var(--art)' ? 'va' : c === 'var(--ven)' ? 'vv' : 'vm')) + ')'
    });
    const bBar = caja(14, 16, 130, 'Barorreceptores', 'var(--ven)');
    const bNts = caja(186, 16, 140, 'Bulbo (NTS)', 'var(--ink)');
    const bSim = caja(186, 104, 140, 'Simpático', 'var(--art)');
    const bVag = caja(186, 168, 140, 'Vago', 'var(--ven)');
    const bCor = caja(14, 104, 130, 'Corazón y vasos', 'var(--warn)');
    const vBar = via('M144 35 L186 35', 'var(--ven)');
    const vSim = via('M256 54 L256 104', 'var(--art)');
    const vVag = via('M196 54 C158 92 158 134 196 168', 'var(--ven)');
    const vEfS = via('M186 123 L144 123', 'var(--art)');
    const vEfV = via('M186 187 C120 187 80 170 79 142', 'var(--ven)');
    const vRet = via('M79 16 C79 -6 14 4 14 35', 'var(--mut)');
    const lS = mk('text', { x: 256, y: 92, fill: 'var(--art)', 'font-size': 11.5, 'text-anchor': 'middle' });
    const lV = mk('text', { x: 256, y: 222, fill: 'var(--ven)', 'font-size': 11.5, 'text-anchor': 'middle' });
    const lP = mk('text', { x: 79, y: 158, fill: 'var(--warn)', 'font-size': 12.5, 'text-anchor': 'middle' });
    const lF = mk('text', { x: 79, y: 176, fill: 'var(--ecg)', 'font-size': 12.5, 'text-anchor': 'middle' });
    mk('text', { x: 150, y: 248, fill: 'var(--mut)', 'font-size': 10.5, 'text-anchor': 'middle' })
      .append(document.createTextNode('↑PA → más descarga → menos simpático y más vago'));
    g.pinta = d => {
      const s = Math.min(1, Math.max(0, (d.S - S0) / 0.55 + 0.4)), v = Math.min(1, Math.max(0, (d.V - V0) / 0.4 + 0.4));
      const bar = Math.min(1, Math.max(0, d.pam / 160));
      [vBar, vRet].forEach(p0 => p0.setAttribute('opacity', (0.25 + 0.6 * bar).toFixed(2)));
      vBar.setAttribute('stroke-width', 2 + 5 * bar);
      [vSim, vEfS].forEach(p0 => { p0.setAttribute('opacity', (0.25 + 0.7 * s).toFixed(2)); p0.setAttribute('stroke-width', 2 + 6 * s); });
      [vVag, vEfV].forEach(p0 => { p0.setAttribute('opacity', (0.25 + 0.7 * v).toFixed(2)); p0.setAttribute('stroke-width', 2 + 6 * v); });
      bSim.setAttribute('opacity', (0.5 + 0.5 * s).toFixed(2)); bVag.setAttribute('opacity', (0.5 + 0.5 * v).toFixed(2));
      lS.textContent = 'actividad ' + num(d.S * 100, 0) + ' %';
      lV.textContent = 'actividad ' + num(d.V * 100, 0) + ' %';
      lP.textContent = num(d.pam, 0) + ' mmHg';
      lF.textContent = num(d.fc, 0) + ' lpm';
    };
    return g;
  }

  /* ---- curva del barorreflejo ---- */
  function curva() {
    const g = sv('svg', { class: 'fig', viewBox: '0 0 340 230', role: 'img', 'aria-label': 'Curva del barorreflejo' });
    const mk = (t, a) => { const e = sv(t, a); g.append(e); return e; };
    const x = escala(40, 170, 46, 326), y = escala(35, 150, 190, 22);
    mk('line', { x1: 46, y1: 190, x2: 326, y2: 190, stroke: 'var(--line)' });
    mk('line', { x1: 46, y1: 190, x2: 46, y2: 22, stroke: 'var(--line)' });
    [60, 100, 140].forEach(v => mk('text', { x: x(v), y: 208, fill: 'var(--mut)', 'font-size': 11, 'text-anchor': 'middle' }).append(document.createTextNode(v)));
    [60, 100, 140].forEach(v => mk('text', { x: 40, y: y(v) + 4, fill: 'var(--mut)', 'font-size': 11, 'text-anchor': 'end' }).append(document.createTextNode(v)));
    mk('text', { x: 186, y: 224, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'middle' }).append(document.createTextNode('Presión arterial media (mmHg)'));
    mk('text', { x: 14, y: 106, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'middle', transform: 'rotate(-90 14 106)' }).append(document.createTextNode('FC (lpm)'));
    const c = mk('path', { fill: 'none', stroke: 'var(--ecg)', 'stroke-width': 2.6 });
    const c0 = mk('path', { fill: 'none', stroke: 'var(--mut)', 'stroke-width': 1.6, 'stroke-dasharray': '4 4', opacity: .55 });
    const pt = mk('circle', { r: 6, fill: 'var(--ink)', stroke: 'var(--bg)', 'stroke-width': 2 });
    const fcDe = (pam, p, g2) => {
      const err = pam - (93 + p.obj);
      const S = Math.min(1, Math.max(0, S0 - g2 * 0.012 * err)), V = Math.min(1, Math.max(0, V0 + g2 * 0.010 * err));
      return Math.min(180, Math.max(35, 75 + 80 * (S - S0) * (1 - p.bb) - 55 * (V - V0) * (1 - p.atr)));
    };
    g.pinta = (d, p) => {
      const g2 = p.gan * (1 - p.anes * 0.8) * (1 - p.simp * 0.5);
      let s1 = '', s2 = '';
      for (let v = 40; v <= 170; v += 2) {
        s1 += (s1 ? 'L' : 'M') + x(v).toFixed(1) + ' ' + y(fcDe(v, p, g2)).toFixed(1);
        s2 += (s2 ? 'L' : 'M') + x(v).toFixed(1) + ' ' + y(fcDe(v, { obj: 0, bb: 0, atr: 0 }, 1)).toFixed(1);
      }
      c.setAttribute('d', s1); c0.setAttribute('d', s2);
      pt.setAttribute('cx', x(Math.min(170, Math.max(40, d.pam)))); pt.setAttribute('cy', y(Math.min(150, Math.max(35, d.fc))));
    };
    return g;
  }

  function render(v) {
    let par = Object.assign({}, B), e = nuevoEstado(par), d = null;
    const tr = trazos(), ar = arco(), cu = curva();
    const met = mets([
      { l: 'Presión arterial media', u: 'mmHg', f: x => x.pam, dec: 0 },
      { l: 'Frecuencia cardiaca', u: 'lpm', f: x => x.fc, dec: 0 },
      { l: 'Gasto cardiaco', u: 'L/min', f: x => x.gc, dec: 1 },
      { l: 'Volumen sistólico', u: 'mL', f: x => x.vs, dec: 0 },
      { l: 'Resistencia vascular', u: '× normal', f: x => x.rvs, dec: 2 },
      { l: 'Actividad simpática', u: '%', f: x => x.S * 100, dec: 0 },
      { l: 'Actividad vagal', u: '%', f: x => x.V * 100, dec: 0 },
      { l: 'Ganancia del reflejo', u: '× normal', f: x => x.g, dec: 2 }
    ]);
    const alerta = h('div', { class: 'note' });

    const fp = FE.panelFormulas(
      ['PA', 'estiramiento del seno carotídeo', '*descarga del barorreceptor*', 'bulbo (NTS)', 'simpático ↓ / vago ↑', 'FC, contractilidad, RVS, venas'],
      [
        { n: 'La ecuación que defiende el reflejo', f: 'PAM = GC × RVS = VS × FC × RVS',
          d: [['PAM', 'la variable regulada']],
          v: x => num(x.gc, 1) + ' L/min × ' + num(x.rvs, 2) + ' = ' + num(x.pam, 0) + ' mmHg',
          nota: 'El barorreflejo puede mover los tres factores; la anestesia desactiva sobre todo los dos últimos.' },
        { n: 'Ganancia del barorreflejo', f: 'G = ΔFC / ΔPAM',
          d: [['normal', '≈ 1 lpm por mmHg'], ['anciano', '0,3-0,5']],
          v: x => num(x.g, 2) + ' × lo normal',
          nota: 'Cae con la edad, la diabetes, la HTA crónica y *todos* los anestésicos. Por eso el paciente anestesiado no taquicardiza ante la hipovolemia.' },
        { n: 'Presión de pulso y descarga', f: 'Descarga ∝ presión media *y* pulsátil',
          nota: 'El barorreceptor responde al estiramiento y a su velocidad: una presión de pulso estrecha (hipovolemia, taponamiento) reduce la descarga aunque la media parezca normal.' },
        { n: 'Respuesta cardiaca', f: 'FC = FC₀ + k_simp × (S − S₀) − k_vagal × (V − V₀)',
          d: [['vago', 'responde en < 1 s'], ['simpático', 'tarda 5-10 s']],
          v: x => 'simpático ' + num(x.S * 100, 0) + ' % · vago ' + num(x.V * 100, 0) + ' %',
          nota: 'La asimetría temporal explica la bradicardia instantánea del reflejo oculocardiaco frente a la taquicardia lenta de la hemorragia.' },
        { n: 'Respuesta vascular', f: 'RVS = RVS₀ × (1 + k × actividad simpática)   ·   Pms sube por venoconstricción',
          v: x => 'RVS ' + num(x.rvs, 2) + ' × · Pms efectiva ' + num(x.pms, 1) + ' mmHg',
          nota: 'La venoconstricción recluta volumen no estresado: el reflejo también se autotransfunde.' },
        { n: 'Reajuste del punto de consigna', f: 'Objetivo = PAM de referencia (desplazado en HTA crónica)',
          v: x => 'objetivo ' + num(93 + (x.obj || 0), 0) + ' mmHg',
          nota: 'En el hipertenso crónico la curva se desplaza a la derecha: su "normotensión" es más alta y tolera mal las caídas que otros toleran bien.' },
        { n: 'Receptores cardiopulmonares', f: 'Menos llenado auricular → más simpático (aunque la PA siga normal)',
          v: x => 'precarga efectiva ' + num(x.pms - 3, 1) + ' mmHg',
          nota: 'Son los de baja presión: explican la taquicardia y la vasoconstricción de la hipovolemia antes de que la presión caiga. Por eso la presión normal no descarta el sangrado.' },
        { n: 'Índices derivados', f: 'Índice de shock = FC / PAS   ·   normal < 0,7',
          nota: 'Un índice de shock alto con presión normal delata la compensación simpática antes de que caiga la presión.' }
      ],
      'Simulación en tiempo real: el reflejo se recalcula cada fotograma.');

    const EV = [
      ['Hemorragia 1 L', 'hemo', 45, 'El reflejo compensa con taquicardia, vasoconstricción y venoconstricción: la presión se mantiene hasta perder un 25-30 % de la volemia. El índice de shock avisa antes que la PAM.'],
      ['Inducción con propofol', 'prop', 180, 'Vasodilatación y venodilatación con la ganancia del reflejo deprimida: cae la presión *y* no aparece la taquicardia compensadora. Es la hipotensión de inducción.'],
      ['Laringoscopia', 'lar', 90, 'Descarga simpática exógena: sube presión y frecuencia a la vez. En el coronario o el aneurisma es el momento crítico; de ahí la profundización previa, los opioides o la lidocaína.'],
      ['Maniobra de Valsalva', 'vals', 30, 'Cuatro fases: subida inicial por compresión aórtica, caída con taquicardia al frenarse el retorno, pico al liberar y bradicardia final por sobreimpulso. Si no hay fase 4 hay disautonomía.'],
      ['Ortostatismo / silla', 'orto', 60, 'El volumen se desplaza a las piernas: la respuesta normal mantiene la PAM con taquicardia leve. Bajo anestesia o neuroaxial, no la mantiene.'],
      ['Reflejo oculocardiaco', 'oculo', 25, 'Vía trigémino-vagal: bradicardia brusca por tracción ocular o de peritoneo. Avisar al cirujano, retirar el estímulo y atropina si persiste.']
    ];

    function reinicia() { e = nuevoEstado(par); e.marcas = []; alerta.innerHTML = txt('Estado estable. Lanza un evento para ver responder al reflejo.'); }
    const disparo = (k, dur, n, nota) => {
      e.ev.push({ k, t0: e.t, dur, n });
      (e.marcas = e.marcas || []).push({ t0: e.t, n });
      while (e.marcas.length > 6) e.marcas.shift();
      alerta.style.borderColor = 'var(--warn)';
      alerta.innerHTML = txt('*' + n + '.* ' + nota);
    };

    const a = vive(anim(dt => {
      const n = Math.max(1, Math.round(dt / 0.05));
      for (let i = 0; i < n; i++) d = paso(e, par, dt / n);
      tr.pinta(e, par); ar.pinta(d); cu.pinta(d, par); met.pinta(Object.assign({ obj: par.obj }, d));
    }));
    const play = h('button', { class: 'btn p', type: 'button', onclick: () => { a.alt(); play.textContent = a.on ? '⏸ Pausar' : '▶ Reanudar'; } }, '⏸ Pausar');

    const sl = {};
    const ctr = [
      ['pms', 'Volemia (Pms)', 'mmHg', 7, 20, 0.5, 1],
      ['gan', 'Ganancia del barorreflejo', '× normal', 0, 1.6, 0.05, 2],
      ['anes', 'Profundidad anestésica', '0 a 1', 0, 1, 0.05, 2],
      ['bb', 'β-bloqueo', '0 a 1', 0, 1, 0.05, 2],
      ['atr', 'Bloqueo vagal (atropina)', '0 a 1', 0, 1, 0.05, 2],
      ['simp', 'Simpaticólisis (neuroaxial)', '0 a 1', 0, 1, 0.05, 2],
      ['obj', 'Desplazamiento del punto de consigna', 'mmHg', -15, 35, 1, 0]
    ].map(([k, l, u, min, max, step, d2]) => sl[k] = slider({
      id: 'au-' + k, l, u, min, max, step, val: B[k], d: d2, on: z => { par[k] = z; if (k === 'pms') e.pms = z; }
    }));

    v.append(fp);
    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Lanza un evento'),
      h('div', { class: 'esc' }, EV.map(([n, k, dur, nota]) =>
        h('button', { type: 'button', onclick: () => disparo(k, dur, n, nota) }, n))),
      alerta,
      h('div', { class: 'row', style: 'margin-top:12px' }, play,
        h('button', {
          class: 'btn', type: 'button', onclick: () => {
            par = Object.assign({}, B); for (const k in sl) sl[k].set(par[k]); reinicia();
          }
        }, 'Reiniciar'))));

    v.append(h('div', { class: 'grid c2' },
      h('div', { class: 'pan' }, tr,
        h('div', { class: 'key' },
          h('span', {}, h('i', { style: 'background:var(--art)' }), 'Presión arterial media'),
          h('span', {}, h('i', { style: 'background:var(--ecg)' }), 'Frecuencia cardiaca'),
          h('span', {}, h('i', { style: 'background:var(--ven)' }), 'Resistencia vascular'),
          h('span', {}, h('i', { style: 'background:var(--mut)' }), 'Punto de consigna'))),
      h('div', { class: 'pan' }, ar)));

    v.append(h('div', { class: 'grid c2' },
      h('div', { class: 'pan' }, h('h3', {}, 'Palancas'), h('div', { class: 'ctr' }, ctr)),
      h('div', {}, h('div', { class: 'pan' }, h('h3', {}, 'Curva del reflejo'), cu,
        h('p', { class: 'fn' }, 'La línea discontinua es la curva normal; la sólida, la del paciente actual. La pendiente es la ganancia y el desplazamiento lateral, el punto de consigna.')),
        h('div', { class: 'pan' }, met))));

    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Por qué importa tanto en anestesia'),
      UL([
        '*Todos los anestésicos deprimen la ganancia*: halogenados, propofol y opioides aplanan la curva. El paciente deja de defender su presión justo cuando más lo necesita.',
        '*El vago es rápido, el simpático es lento*: la bradicardia refleja aparece en un latido; la taquicardia compensadora tarda 5-10 s. Por eso una maniobra vagal se ve al instante en el monitor.',
        '*La hipovolemia compensada engaña*: presión normal a costa de vasoconstricción máxima. La inducción retira esa vasoconstricción de golpe y la presión se desploma.',
        '*El hipertenso crónico tiene la curva desplazada*: una PAM de 65 mmHg que otro tolera, en él puede ser hipoperfusión. Ajusta el objetivo a su presión basal.',
        '*El neuroaxial alto corta la vía eferente*: aunque el reflejo detecte la caída, no puede ejecutar la respuesta; por encima de T4 además bloquea las fibras cardioaceleradoras.',
        '*Reflejos a reconocer*: oculocardiaco y vagal por tracción visceral (bradicardia brusca), Bezold-Jarisch (bradicardia paradójica con hipovolemia en el neuroaxial), Cushing (hipertensión con bradicardia por hipertensión intracraneal).'
      ]),
      h('div', { class: 'cl' }, h('h4', {}, 'Lectura rápida del monitor'),
        h('div', { class: 'scroll' }, h('table', { class: 'stack' },
          h('thead', {}, h('tr', {}, ['Patrón', 'Qué suele ser', 'Primer movimiento'].map(x => h('th', {}, x)))),
          h('tbody', {}, [
            ['PA baja + FC alta', 'Hipovolemia o anestesia superficial con vasodilatación', 'Volumen y revisar profundidad'],
            ['PA baja + FC normal o baja', 'Vasoplejía con reflejo deprimido, neuroaxial alto, bradicardia vagal', 'Vasopresor; atropina o efedrina si la FC manda'],
            ['PA alta + FC alta', 'Estímulo nociceptivo, despertar, hipercapnia', 'Profundizar, analgesia'],
            ['PA alta + FC baja', 'Reflejo de Cushing, fenilefrina, dolor en β-bloqueado', 'Pensar en presión intracraneal antes de tratar la cifra']
          ].map(r => h('tr', {}, r.map(c2 => h('td', { html: txt(c2) })))))))),
      h('p', { class: 'ref', html: txt('Simulación en lazo cerrado con fines docentes: constantes de tiempo y ganancias de orden fisiológico, no validadas para un paciente concreto. Referencias: Guyton & Hall, _Textbook of Medical Physiology_; Neukirchen & Kienbaum, _Anesthesiology_ 2008 (control autonómico y anestesia).') })
    ));

    reinicia();
    d = paso(e, par, 0.05);
    tr.pinta(e, par); ar.pinta(d); cu.pinta(d, par); met.pinta(Object.assign({ obj: par.obj }, d));
    if (!a.lento) a.play(); else play.textContent = '▶ Reanudar';
  }

  FE._auto = { nuevoEstado, paso, B };

  FE.subtema('cardiaca', {
    id: 'autonomico', titulo: 'Barorreflejo',
    intro: 'El lazo que defiende la presión arterial, funcionando en tiempo real. Lanza una hemorragia, una inducción o una laringoscopia y mira cómo responde (o cómo no responde) bajo anestesia.',
    render
  }, 4);
})();
