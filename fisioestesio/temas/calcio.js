/* FisioEstesio — Acoplamiento excitación-contracción */
(function () {
  const { h, sv, num, p: P, ul: UL, txt, slider, anim, vive, escala, mets } = FE;

  const B = { ical: 1, ryr: 1, serca: 1, ncx: 1, sens: 1, cao: 1.15, hr: 70 };

  const ESC = [
    ['Basal', {}, 'Transitorio de calcio de ~0,12 a 1,0 µM, pico a los 35 ms, relajación con τ ≈ 170 ms. La fuerza sigue al calcio con unos 25 ms de retraso.'],
    ['Adrenalina / dobutamina', { ical: 1.65, ryr: 1.3, serca: 1.9 }, 'La vía β₁-AMPc-PKA fosforila el canal L (más entrada), el RyR2 (más liberación) y el fosfolambano, que suelta a la SERCA: *más fuerza y relajación más rápida a la vez* (inotropía + lusitropía). El precio es consumo de O₂ y arritmias por sobrecarga de calcio.'],
    ['Sevoflurano 1 CAM', { ical: 0.72, ryr: 0.78, serca: 0.85 }, 'Los halogenados reducen la corriente de Ca²⁺ tipo L y la liberación del retículo: menos pico de calcio y menos fuerza. Efecto dosis-dependiente y aditivo con β-bloqueo o calcioantagonistas.'],
    ['Propofol', { ical: 0.85, sens: 0.92 }, 'Depresión contráctil directa leve a dosis clínicas: la caída de presión viene sobre todo de la vasodilatación, no del miocito.'],
    ['Ketamina', { ical: 1.2, ryr: 1.1 }, 'Por estímulo simpático indirecto se comporta como un β-agonista suave. Aislada del sistema nervioso simpático, deprime el miocito.'],
    ['Verapamilo', { ical: 0.45 }, 'Bloqueo directo del canal L: menos gatillo, menos liberación del retículo y menos fuerza, con el nodo AV frenado a la vez.'],
    ['Acidosis pH 7,1', { sens: 0.6, ical: 0.9, serca: 0.8 }, 'El H⁺ compite con el Ca²⁺ en la troponina C: el transitorio puede ser casi normal y aun así la fuerza cae. Corrige la ventilación y la causa antes de subir el inotrópico.'],
    ['Hipotermia 32 °C', { serca: 0.55, ncx: 0.7, ical: 0.9 }, 'Recaptación lenta: el calcio diastólico sube y la relajación se alarga. Explica la disfunción diastólica y la irritabilidad eléctrica del paciente frío.'],
    ['Hipocalcemia por citrato', { cao: 0.75 }, 'Transfusión masiva o plasmaféresis: el citrato quela el calcio ionizado. Menos gatillo, menos fuerza, hipotensión y QT largo. Trátala con calcio intravenoso, no con volumen.'],
    ['Digoxina', { ncx: 0.6 }, 'Inhibe la Na⁺/K⁺-ATPasa: sube el Na⁺ intracelular, el intercambiador NCX saca menos calcio y el retículo queda más cargado. Más fuerza, pero con margen tóxico estrecho y riesgo de pospotenciales.'],
    ['Levosimendán', { sens: 1.55 }, 'Sensibilizador: baja el Ca50 de la troponina C. Más fuerza *sin* subir el calcio intracelular, así que no aumenta tanto el consumo ni el riesgo de arritmias.'],
    ['Falla cardiaca crónica', { serca: 0.5, ryr: 0.8, ncx: 1.35, ical: 0.85 }, 'Menos SERCA2a y RyR2 con fuga diastólica: transitorio pequeño y lento, calcio diastólico alto. Contracción débil *y* relajación mala, el perfil del corazón insuficiente.']
  ];

  function calc(p) {
    const T = 60 / p.hr;
    const treppe = 1 + 0.22 * (p.hr - 70) / 70 * Math.min(1, p.serca);
    const carga = Math.max(0.25, p.serca / p.ncx) * (p.cao / 1.15);
    const pico = 0.95 * p.ical * p.ryr * Math.pow(carga, 0.45) * treppe * (p.cao / 1.15);
    const dia = 0.11 * (1 + 0.55 * (1 / p.serca - 1) + 0.35 * Math.max(0, (p.hr - 70) / 100));
    const tr = 0.013 / Math.min(1.6, p.ical), td = 0.17 / p.serca * (1 + 0.25 * (p.ncx < 1 ? 1 / p.ncx - 1 : 0));
    const ca50 = 0.58 / p.sens, n = 3.4;
    const fza = c => Math.pow(c, n) / (Math.pow(ca50, n) + Math.pow(c, n));
    const fmax = fza(dia + pico) / fza(0.11 + 0.95) * 100;
    return { T, pico, dia, tr, td, ca50, n, fza, fmax, carga, treppe, tpico: tr * Math.log(1 + td / tr) };
  }
  const caEn = (t, m) => m.dia + m.pico * (1 - Math.exp(-t / m.tr)) * Math.exp(-t / m.td) / (1 - Math.exp(-m.tpico / m.tr)) / Math.exp(-m.tpico / m.td);

  const apV = (t, T, ical) => {
    const apd = 0.3 * Math.pow(T, 0.3), vr = -90, vp = 28, mes = 11 * ical + 4;
    if (t < 0.002) return vr + (vp - vr) * (t / 0.002);
    if (t < 0.012) return vp - (vp - mes) * (t - 0.002) / 0.01;
    if (t < apd * 0.66) return mes - 7 * (t - 0.012) / (apd * 0.66);
    if (t < apd) { const f = (t - apd * 0.66) / (apd * 0.34); return (mes - 7) + (vr - (mes - 7)) * (1 - Math.cos(Math.PI * f)) / 2; }
    return vr;
  };

  // fuerza: Hill sobre el calcio con retraso de 25 ms
  function curvas(p, m) {
    const N = 300, dt = m.T / N, ca = [], fz = [], ap = [];
    let f = 0;
    for (let i = 0; i < N; i++) {
      const t = i * dt, c = caEn(t, m);
      ca.push(c);
      f += (m.fza(c) - f) * dt / 0.028;
      fz.push(f);
      ap.push(apV(t, m.T, p.ical));
    }
    const pk = Math.max(...fz);
    return { ca, fz, ap, dt, N, pico: Math.max(...ca), fpico: pk, t50: (fz.lastIndexOf(fz.filter(x => x > pk / 2).pop()) + 1) * dt };
  }

  /* ---- trazados ---- */
  function trazos() {
    const W = 720, H = 430, x0 = 56, x1 = 708;
    const g = sv('svg', { class: 'fig', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Potencial de acción, calcio y fuerza' });
    const mk = (t, a, pa) => { const e = sv(t, a); (pa || g).append(e); return e; };
    const yA = escala(-95, 35, 120, 26), yC = escala(0, 2, 258, 156), yF = escala(0, 1.05, 396, 294);
    [[26, 120, 'Potencial de acción (mV)'], [156, 258, 'Calcio citosólico (µM)'], [294, 396, 'Fuerza (relativa)']].forEach(([a, b, t]) => {
      mk('line', { x1: x0, y1: b, x2: x1, y2: b, stroke: 'var(--line)' });
      mk('line', { x1: x0, y1: a, x2: x0, y2: b, stroke: 'var(--line)' });
      mk('text', { x: x0, y: a - 6, fill: 'var(--mut)', 'font-size': 12.5 }).append(document.createTextNode(t));
    });
    [[0.5, yC], [1, yC], [1.5, yC]].forEach(([v, y]) => {
      mk('line', { x1: x0, y1: y(v), x2: x1, y2: y(v), stroke: 'var(--line)', opacity: .3 });
      mk('text', { x: x0 - 6, y: y(v) + 4, fill: 'var(--mut)', 'font-size': 11, 'text-anchor': 'end' }).append(document.createTextNode(num(v, 1)));
    });
    const cA = mk('path', { fill: 'none', stroke: 'var(--ecg)', 'stroke-width': 2.2 });
    const cC = mk('path', { fill: 'none', stroke: 'var(--ven)', 'stroke-width': 2.8 });
    const cF = mk('path', { fill: 'none', stroke: 'var(--art)', 'stroke-width': 2.8 });
    const rC = mk('path', { fill: 'none', stroke: 'var(--mut)', 'stroke-width': 1.5, 'stroke-dasharray': '4 4', opacity: .6 });
    const rF = mk('path', { fill: 'none', stroke: 'var(--mut)', 'stroke-width': 1.5, 'stroke-dasharray': '4 4', opacity: .6 });
    const cur = mk('line', { y1: 26, y2: 396, stroke: 'var(--ink)', 'stroke-width': 1.5, opacity: .8 });
    mk('text', { x: x1, y: 420, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'end' }).append(document.createTextNode('dos latidos'));

    g.pinta = (c, m, rc) => {
      const x = escala(0, 2 * m.T, x0, x1);
      const lin = (arr, y) => { let d = ''; for (let k = 0; k < 2; k++) for (let i = 0; i < arr.length; i++) d += (d ? 'L' : 'M') + x(k * m.T + i * c.dt).toFixed(1) + ' ' + y(arr[i]).toFixed(1); return d; };
      cA.setAttribute('d', lin(c.ap, yA)); cC.setAttribute('d', lin(c.ca, yC)); cF.setAttribute('d', lin(c.fz, yF));
      if (rc) {
        const xr = escala(0, 2 * m.T, x0, x1);
        const lr = (arr, y, dtr) => { let d = ''; for (let k = 0; k < 2; k++) for (let i = 0; i < arr.length; i++) d += (d ? 'L' : 'M') + xr(k * m.T + i * dtr).toFixed(1) + ' ' + y(arr[i]).toFixed(1); return d; };
        rC.setAttribute('d', lr(rc.ca, yC, rc.dt)); rF.setAttribute('d', lr(rc.fz, yF, rc.dt));
      } else { rC.setAttribute('d', ''); rF.setAttribute('d', ''); }
      g.mueve = t => { const q = x(t % (2 * m.T)); cur.setAttribute('x1', q); cur.setAttribute('x2', q); };
      g.mueve(0);
    };
    return g;
  }

  /* ---- miocito animado ---- */
  function miocito() {
    const g = sv('svg', { class: 'fig', viewBox: '0 0 360 300', role: 'img', 'aria-label': 'Miocito con manejo del calcio y sarcómero' });
    const mk = (t, a, pa) => { const e = sv(t, a); (pa || g).append(e); return e; };
    const cito = mk('rect', { x: 14, y: 16, width: 332, height: 164, rx: 14, fill: 'var(--ven)', opacity: .1 });
    mk('rect', { x: 14, y: 16, width: 332, height: 164, rx: 14, fill: 'none', stroke: 'var(--line)', 'stroke-width': 2 });
    // túbulo T
    mk('rect', { x: 64, y: 16, width: 18, height: 72, fill: 'var(--pan2)', stroke: 'var(--line)' });
    mk('text', { x: 73, y: 12, fill: 'var(--mut)', 'font-size': 10.5, 'text-anchor': 'middle' }).append(document.createTextNode('túbulo T'));
    // retículo sarcoplásmico
    const rs = mk('rect', { x: 118, y: 52, width: 176, height: 44, rx: 10, fill: 'var(--vol)', opacity: .25, stroke: 'var(--vol)', 'stroke-width': 2 });
    mk('text', { x: 206, y: 79, fill: 'var(--ink)', 'font-size': 11, 'text-anchor': 'middle' }).append(document.createTextNode('retículo sarcoplásmico'));
    // puntos de calcio en el citosol
    const POS = [[40, 126], [70, 146], [100, 124], [130, 148], [160, 128], [190, 150], [220, 126], [250, 146],
      [280, 130], [312, 148], [54, 164], [118, 166], [182, 164], [246, 166], [308, 166], [100, 106], [300, 108]];
    const puntos = POS.map(([x, y]) => mk('circle', { cx: x, cy: y, r: 3.6, fill: 'var(--art)', opacity: 0 }));
    const flecha = (x1, y1, x2, y2, col, lab, lx, ly, an) => {
      const l = mk('line', { x1, y1, x2, y2, stroke: col, 'stroke-width': 3, 'stroke-linecap': 'round', opacity: .3 });
      mk('circle', { cx: x2, cy: y2, r: 3.4, fill: col, opacity: .8 });
      mk('text', { x: lx, y: ly, fill: col, 'font-size': 10.5, 'text-anchor': an || 'middle' }).append(document.createTextNode(lab));
      return l;
    };
    const fL = flecha(84, 68, 112, 74, 'var(--art)', 'canal L', 96, 100);
    const fR = flecha(118, 62, 98, 48, 'var(--art)', 'RyR2', 96, 40);
    const fS = flecha(238, 30, 242, 50, 'var(--vol)', 'SERCA', 242, 24);
    const fN = flecha(300, 62, 334, 38, 'var(--ven)', 'NCX', 330, 28);
    mk('text', { x: 24, y: 172, fill: 'var(--mut)', 'font-size': 11 }).append(document.createTextNode('citosol'));
    // sarcómero
    mk('text', { x: 24, y: 206, fill: 'var(--mut)', 'font-size': 11.5 }).append(document.createTextNode('sarcómero'));
    const z1 = mk('rect', { y: 214, width: 6, height: 60, fill: 'var(--ink)' });
    const z2 = mk('rect', { y: 214, width: 6, height: 60, fill: 'var(--ink)' });
    const act = [0, 1, 2, 3].map(() => mk('rect', { height: 4, fill: 'var(--ven)' }));
    const mio = mk('rect', { x: 140, y: 238, width: 80, height: 12, rx: 6, fill: 'var(--warn)' });
    const puentes = [0, 1, 2, 3, 4, 5].map(i => mk('line', {
      x1: 146 + i * 13, y1: 238, x2: 146 + i * 13, y2: 230, stroke: 'var(--warn)', 'stroke-width': 2.5, opacity: 0
    }));
    const lLong = mk('text', { x: 180, y: 292, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'middle' });

    g.pinta = (ca, f, m, fl) => {
      const int = Math.min(1, Math.max(0, (ca - 0.09) / 1.4));
      cito.setAttribute('opacity', (0.06 + 0.4 * int).toFixed(3));
      rs.setAttribute('opacity', (0.12 + 0.3 * (1 - int) * Math.min(1.4, m.carga) / 1.4).toFixed(3));
      const set = (e, a, w) => { e.setAttribute('opacity', (0.22 + 0.78 * a).toFixed(2)); e.setAttribute('stroke-width', 3 + w * a); };
      set(fL, fl.l, 7); set(fR, fl.r, 9); set(fS, fl.s, 7); set(fN, fl.n, 5);
      puntos.forEach((p0, i) => {
        p0.setAttribute('opacity', ((i + 1) / puntos.length <= int + 0.12 ? 0.35 + 0.6 * int : 0.06).toFixed(2));
        p0.setAttribute('r', (2.6 + 1.6 * int).toFixed(1));
      });
      const L = 152 - 54 * f, cx = 180, zi = cx - L / 2, zd = cx + L / 2 - 6;
      z1.setAttribute('x', zi); z2.setAttribute('x', zd);
      const w = Math.max(18, L / 2 - 14);
      [[zi + 6, 228], [zi + 6, 256], [zd - w, 228], [zd - w, 256]].forEach(([x, y], i) => {
        act[i].setAttribute('x', x); act[i].setAttribute('y', y); act[i].setAttribute('width', w);
      });
      puentes.forEach((p0, i) => { p0.setAttribute('opacity', (f > (i + 1) / 9 ? 0.85 : 0.08).toFixed(2)); });
      lLong.textContent = 'longitud ' + num(2.1 - 0.55 * f, 2) + ' µm · acortamiento ' + num(f * 26, 0) + ' %';
    };
    return g;
  }

  function render(v) {
    let par = Object.assign({}, B), m = calc(par), c = curvas(par, m), ref = null, t = 0, vel = 0.25;
    const tr = trazos(), mio = miocito();
    const met = mets([
      { l: 'Calcio pico', u: 'µM', f: x => x.pico, dec: 2 },
      { l: 'Calcio diastólico', u: 'µM', f: x => x.dia, dec: 2 },
      { l: 'Tiempo al pico', u: 'ms', f: x => x.tpico * 1000, dec: 0 },
      { l: 'τ de relajación', u: 'ms', f: x => x.td * 1000, dec: 0 },
      { l: 'Fuerza pico', u: '% del basal', f: x => x.fmax, dec: 0 },
      { l: 'Carga del retículo', u: '× normal', f: x => x.carga, dec: 2 },
      { l: 'Ca50 de la troponina', u: 'µM', f: x => x.ca50, dec: 2 },
      { l: 'Efecto Bowditch', u: '×', f: x => x.treppe, dec: 2 }
    ]);
    const nota = h('div', { class: 'note' });
    const alerta = h('div', { class: 'note' });

    const fp = FE.panelFormulas(
      ['potencial de acción', 'I_CaL (gatillo)', '*liberación del RS (CICR)*', '[Ca²⁺] citosólico', 'troponina C', 'fuerza'],
      [
        { n: 'Gradiente de calcio', f: 'E_Ca = 30,75 × log₁₀ ([Ca²⁺]e / [Ca²⁺]i)',
          d: [['[Ca²⁺]e', '≈ 1,2 mmol/L'], ['[Ca²⁺]i', '0,1 µM en diástole']],
          v: x => 'gradiente ≈ ' + num(1200 / (x.dia), 0) + ' : 1 en diástole',
          nota: 'Diez mil veces más calcio fuera que dentro: por eso basta abrir un canal un instante para disparar la contracción.' },
        { n: 'Liberación inducida por calcio', f: 'Liberación RS = G × I_CaL × carga del RS',
          d: [['G', 'ganancia del RyR2'], ['carga', 'calcio almacenado']],
          v: x => 'pico ' + num(x.pico, 2) + ' µM con carga ' + num(x.carga, 2) + ' × normal',
          nota: 'El 70-80 % del calcio que contrae viene del retículo; el canal L solo pone el gatillo.' },
        { n: 'Fuerza: curva de Hill', f: 'F = Fmáx × [Ca]ⁿ / (Ca50ⁿ + [Ca]ⁿ)',
          d: [['n', '≈ 3,4, cooperatividad'], ['Ca50', 'calcio para la mitad de la fuerza']],
          v: x => 'Ca50 ' + num(x.ca50, 2) + ' µM → fuerza pico ' + num(x.fmax, 0) + ' % del basal',
          nota: 'Curva muy empinada: cambios pequeños de calcio o de sensibilidad mueven mucho la fuerza. La acidosis sube el Ca50, el levosimendán lo baja.' },
        { n: 'Relajación', f: '[Ca]ᵢ(t) = Ca_dia + A·e^(−t/τ)   ·   τ ∝ 1 / actividad SERCA',
          d: [['SERCA', '~70 % del calcio retirado'], ['NCX', '~28 %']],
          v: x => 'τ ' + num(x.td * 1000, 0) + ' ms · calcio diastólico ' + num(x.dia, 2) + ' µM',
          nota: 'La relajación consume ATP: la lusitropía se pierde antes que la inotropía en la isquemia.' },
        { n: 'Escalera de Bowditch', f: 'Fuerza ∝ carga del RS ∝ frecuencia',
          v: x => 'a ' + num(60 / x.T, 0) + ' lpm: factor ' + num(x.treppe, 2),
          nota: 'Más latidos, más calcio entra por unidad de tiempo y más se carga el retículo. En la falla cardiaca esta escalera se invierte.' },
        { n: 'Calcio ionizado', f: 'Ca corregido = Ca total + 0,8 × (4 − albúmina)',
          d: [['pH', 'cada +0,1 de pH baja ~0,05 mmol/L el ionizado']],
          nota: 'Solo el ionizado es fisiológicamente activo. La alcalosis por hiperventilación y el citrato de los hemoderivados lo bajan.' },
        { n: 'Calcio intravenoso', f: 'CaCl₂ 10 % = 27,2 mg Ca/mL   ·   gluconato 10 % = 9,3 mg Ca/mL',
          d: [['1 g de CaCl₂', '≈ 3 g de gluconato']],
          nota: 'Por vía periférica, gluconato; por vía central y con urgencia, cloruro. Dosis habitual 5-10 mg/kg de calcio elemental.' }
      ],
      'Los valores siguen el escenario y las palancas de abajo.');

    function recal() {
      m = calc(par); c = curvas(par, m); tr.pinta(c, m, ref);
      const x = Object.assign({}, m, { pico: c.pico, fmax: m.fmax });
      met.pinta(x); fp.pinta(m);
      const est = m.dia > 0.2 ? ['var(--art)', '*Calcio diastólico alto (' + num(m.dia, 2) + ' µM).* El ventrículo no termina de relajarse: presión de llenado alta, congestión y riesgo de pospotenciales y arritmias.']
        : m.fmax < 70 ? ['var(--warn)', '*Fuerza en ' + num(m.fmax, 0) + ' % del basal.* Depresión contráctil: revisa si el problema es el calcio (transitorio pequeño) o la sensibilidad (acidosis), porque el tratamiento no es el mismo.']
          : ['var(--vol)', 'Acoplamiento excitación-contracción dentro de lo normal.'];
      alerta.style.borderColor = est[0]; alerta.innerHTML = txt(est[1]);
    }
    const a = vive(anim(dt => {
      t = (t + dt * vel) % (2 * m.T);
      const i = Math.min(c.N - 1, Math.floor((t % m.T) / c.dt));
      tr.mueve(t);
      const u = (t % m.T);
      mio.pinta(c.ca[i], c.fz[i], m, {
        l: Math.exp(-((u - 0.02) ** 2) / 0.0005) * par.ical,
        r: Math.exp(-((u - 0.03) ** 2) / 0.0006) * par.ryr,
        s: Math.min(1, (c.ca[i] - m.dia) / Math.max(0.1, m.pico) * par.serca),
        n: Math.min(1, (c.ca[i] - m.dia) / Math.max(0.1, m.pico) * par.ncx * 0.5)
      });
    }));
    const play = h('button', { class: 'btn p', type: 'button', onclick: () => { a.alt(); play.textContent = a.on ? '⏸ Pausar' : '▶ Animar'; } }, a.lento ? '▶ Animar' : '⏸ Pausar');
    const velS = h('select', { class: 'btn', 'aria-label': 'Velocidad', onchange: () => vel = +velS.value },
      [['0.25', 'Lento 0,25×'], ['1', 'Tiempo real'], ['0.1', 'Muy lento 0,1×']].map(o => h('option', { value: o[0] }, o[1])));

    const sl = {};
    const ctr = [
      ['hr', 'Frecuencia cardiaca', 'lpm', 40, 160, 1, 0],
      ['ical', 'Corriente de Ca²⁺ tipo L', '× normal', 0.3, 1.8, 0.05, 2],
      ['ryr', 'Liberación del retículo (RyR2)', '× normal', 0.3, 1.6, 0.05, 2],
      ['serca', 'Recaptación por SERCA', '× normal', 0.3, 2, 0.05, 2],
      ['ncx', 'Extrusión por NCX', '× normal', 0.4, 1.6, 0.05, 2],
      ['sens', 'Sensibilidad de la troponina', '× normal', 0.5, 1.7, 0.05, 2],
      ['cao', 'Calcio ionizado plasmático', 'mmol/L', 0.6, 1.5, 0.05, 2]
    ].map(([k, l, u, min, max, step, d]) => sl[k] = slider({
      id: 'ca-' + k, l, u, min, max, step, val: B[k], d, on: z => { par[k] = z; recal(); }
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
    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Escenarios y fármacos'), esel, nota,
      h('div', { class: 'row', style: 'margin-top:12px' }, play, velS,
        h('button', { class: 'btn', type: 'button', onclick: () => { ref = c; tr.pinta(c, m, ref); } }, 'Fijar referencia'),
        h('button', {
          class: 'btn', type: 'button', onclick: () => {
            par = Object.assign({}, B); ref = null; bs.forEach((z, j) => z.setAttribute('aria-pressed', j === 0));
            for (const k in sl) sl[k].set(par[k]); nota.innerHTML = txt('*Basal.* ' + ESC[0][2]); recal();
          }
        }, 'Volver a basal'))));

    v.append(h('div', { class: 'grid c2' },
      h('div', { class: 'pan' }, tr,
        h('div', { class: 'key' },
          h('span', {}, h('i', { style: 'background:var(--ecg)' }), 'Potencial de acción'),
          h('span', {}, h('i', { style: 'background:var(--ven)' }), 'Calcio citosólico'),
          h('span', {}, h('i', { style: 'background:var(--art)' }), 'Fuerza'),
          h('span', {}, h('i', { style: 'background:var(--mut)' }), 'Referencia'))),
      h('div', { class: 'pan' }, mio)));

    v.append(h('div', { class: 'grid c2' },
      h('div', { class: 'pan' }, h('h3', {}, 'Palancas'), h('div', { class: 'ctr' }, ctr)),
      h('div', { class: 'pan' }, h('h3', {}, 'Resultado'), met, alerta)));

    v.append(h('div', { class: 'pan' }, h('h3', {}, 'La secuencia, paso a paso'),
      FE.cadena(['despolarización', 'canal L abre', '*CICR en el RyR2*', 'Ca²⁺ a troponina C', 'puentes cruzados', 'SERCA y NCX', 'relajación']),
      UL([
        'El potencial de acción abre los canales de Ca²⁺ tipo L del túbulo T: entra poco calcio, pero justo al lado del retículo.',
        'Ese calcio abre los RyR2 y el retículo suelta la mayor parte del calcio que contrae (liberación inducida por calcio).',
        'El calcio se une a la troponina C, la tropomiosina deja libre el sitio de la actina y los puentes cruzados de miosina generan fuerza consumiendo ATP.',
        'La SERCA lo devuelve al retículo (frenada por el fosfolambano, que la PKA libera al fosforilarlo) y el NCX lo saca de la célula. Esa retirada *activa* es la relajación.',
        'Todo inotrópico clásico sube el calcio intracelular y por eso sube el consumo de O₂ y el riesgo de arritmias; los sensibilizadores cambian la curva de Hill en vez del calcio.'
      ]),
      h('div', { class: 'cl' }, h('h4', {}, 'Para el quirófano'),
        UL([
          '*Halogenados*: deprimen canal L y liberación del retículo; el efecto se suma al de los β-bloqueantes y calcioantagonistas crónicos.',
          '*Transfusión masiva*: vigila el calcio ionizado, no el total. La hipocalcemia por citrato es una causa tratable de hipotensión y coagulopatía.',
          '*Acidosis*: baja la sensibilidad de la troponina. Subir el inotrópico sin corregir la ventilación y la perfusión es trabajar contra la curva.',
          '*Taquicardia en el corazón insuficiente*: la escalera de Bowditch está invertida y la diástole se acorta; la frecuencia alta resta fuerza en vez de sumarla.',
          '*Hipotermia*: la relajación se alarga antes que la contracción; aparece disfunción diastólica con el corazón todavía "fuerte".'
        ])),
      h('p', { class: 'ref', html: txt('Modelo fenomenológico docente del transitorio de calcio y de la relación calcio-fuerza. Referencias: Bers DM, _Nature_ 2002 (cardiac excitation-contraction coupling); Bers, _Excitation-Contraction Coupling and Cardiac Contractile Force_.') })
    ));

    recal();
    mio.pinta(m.dia, 0, m, { l: 0, r: 0, s: 0, n: 0 });
    if (!a.lento) a.play();
  }

  FE.subtema('cardiaca', {
    id: 'calcio', titulo: 'Calcio y contracción',
    intro: 'Qué ocurre entre el potencial de acción y la fuerza: entrada de calcio, liberación del retículo, troponina y relajación activa. Donde actúan de verdad los inotrópicos y los anestésicos.',
    render
  });
})();
