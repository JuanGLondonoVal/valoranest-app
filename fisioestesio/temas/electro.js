/* FisioEstesio — Potencial de acción cardiaco y conducción */
(function () {
  const { h, sv, num, p: P, ul: UL, txt, slider, anim, vive, escala, mets } = FE;

  const CEL = [
    ['vent', 'Ventricular', { mdp: 5, vpeak: 30, apd: 300, nodal: 0, act: 0.175, nota: 'Miocito de trabajo: fase 0 rápida dependiente de Na⁺, meseta larga de Ca²⁺ y periodo refractario que cubre casi toda la sístole.' }],
    ['aur', 'Auricular', { mdp: 12, vpeak: 25, apd: 170, nodal: 0, act: 0.025, nota: 'Igual que el ventricular pero con meseta corta: se repolariza antes y es más vulnerable a reentradas (fibrilación auricular).' }],
    ['purk', 'Purkinje', { mdp: 4, vpeak: 35, apd: 380, nodal: 0, act: 0.15, nota: 'Fase 0 la más rápida (conducción 2-4 m/s) y automatismo de rescate a 20-40 lpm. APD larga: es donde nacen los torsades.' }],
    ['sa', 'Nodo sinusal', { mdp: 35, vpeak: 10, apd: 150, nodal: 1, act: 0, nota: 'Sin fase 0 rápida: despolariza por corriente If y Ca²⁺. Su pendiente de fase 4 es la que fija la frecuencia cardiaca.' }],
    ['av', 'Nodo AV', { mdp: 32, vpeak: 5, apd: 160, nodal: 1, act: 0.095, nota: 'Conducción lenta (0,05 m/s): genera el intervalo PR, protege al ventrículo en la FA rápida y es el blanco de β-bloqueantes y calcioantagonistas.' }]
  ];

  const ESC = [
    ['Basal', {}, 'Potasio 4,0 mEq/L, sin fármacos: fase 0 rápida, PR 160 ms, QRS 90 ms, QTc ~400 ms.'],
    ['Hiperpotasemia 7', { ko: 7 }, 'El potencial de reposo se despolariza hacia el E_K: menos canales de Na⁺ disponibles → fase 0 lenta, QRS ancho y conducción deprimida, con APD corta y onda T alta y picuda. Es el patrón del paciente renal, de la succinilcolina en denervados y de la transfusión masiva.'],
    ['Hipopotasemia 2,5', { ko: 2.5, blq: 0.18 }, 'Reposo más negativo y repolarización prolongada: QT largo, onda U y sustrato para torsades, sobre todo si se suman antieméticos o antiarrítmicos que bloquean IKr.'],
    ['Lidocaína', { na: 0.18, apdk: 0.88 }, 'Bloqueo de Na⁺ de disociación rápida: deprime poco la conducción a frecuencias normales y acorta la APD. Por eso es el anestésico local más seguro en el corazón.'],
    ['Bupivacaína', { na: 0.42, ud: 1.4, apdk: 1.05 }, 'Bloqueo de Na⁺ de disociación lenta y uso-dependiente: el bloqueo *aumenta con la frecuencia cardiaca*. Sube la FC en el simulador y mira cómo se ensancha el QRS: ese es el mecanismo de la toxicidad cardiaca y la razón de la emulsión lipídica.'],
    ['Amiodarona', { blq: 0.35, na: 0.1, beta: 0.75 }, 'Bloqueo multicanal: prolonga APD y QT, frena el nodo sinusal y el AV. Prolonga el QT con menos riesgo de torsades que otros clase III, pero el riesgo no es cero.'],
    ['Esmolol', { beta: 0.55 }, 'β-bloqueo: aplana la fase 4 del nodo sinusal (menos FC) y frena el nodo AV (PR más largo). No cambia el QRS ni el QT del ventrículo.'],
    ['Atropina', { beta: 1.5 }, 'Vagolítico: empina la fase 4 sinusal y acelera el nodo AV. En bloqueo infranodal (His-Purkinje) no sirve.'],
    ['Calcioantagonista', { ca: 0.5, beta: 0.7 }, 'Verapamilo o diltiazem: meseta más baja y nodo AV frenado (PR largo). Efecto inotrópico negativo por la misma vía.'],
    ['Hipotermia 32 °C', { temp: 32 }, 'Todo se enlentece: bradicardia, PR y QRS largos, QT largo y onda J de Osborn. Es la electrofisiología del paciente frío en quirófano.'],
    ['Isquemia aguda', { ko: 6.2, na: 0.15, apdk: 0.8 }, 'El K⁺ extracelular local sube y la zona isquémica se despolariza: APD corta, conducción lenta y heterogénea. El sustrato perfecto para reentrada y fibrilación ventricular.']
  ];

  const B = { ko: 4, na: 0, ud: 0, blq: 0, ca: 1, beta: 1, temp: 37, apdk: 1, hr: 70 };

  function calc(p) {
    const ek = 61.5 * Math.log10(p.ko / 140);
    const T = 60 / p.hr;
    const bloqueo = Math.min(0.92, p.na * (1 + p.ud * Math.max(0, p.hr - 60) / 60));
    const dispo = 1 / (1 + Math.exp((ek + 5 + 72) / 6)) * (1 - bloqueo);
    const d0 = 1 / (1 + Math.exp((-95 + 5 + 72) / 6));
    const rel = dispo / d0;
    const tK = 1 + (37 - p.temp) * 0.035;
    const apd = 300 * Math.pow(T, 0.3) * (1 + p.blq) * p.apdk * (1 - 0.055 * (p.ko - 4)) * tK;
    const cv = 0.55 * Math.sqrt(Math.max(0.05, rel)) / tK;
    const qrs = 0.09 / Math.max(0.25, cv / 0.55);
    const pr = 0.16 * tK / (p.beta * (p.ca < 1 ? p.ca + 0.3 : 1)) * (1 + 0.07 * Math.max(0, p.ko - 4.5));
    const qt = apd / 1000 + 0.06, qtc = qt / Math.sqrt(T);
    return {
      ek, T, apd, cv, qrs, pr, qt, qtc, rel, dispo, bloqueo,
      vrest: ek + 5, dvdt: 350 * rel, auto: p.beta * (1 / tK)
    };
  }

  // potencial de acción de la célula elegida, en mV, para t dentro del ciclo
  function pot(t, c, p, m) {
    const T = m.T, apd = m.apd / 1000 * (c.nodal ? 0.55 : 1);
    if (c.nodal) {
      const mdp = m.ek + c.mdp, umbral = mdp + 22, sub = 0.045;
      let u = t; if (u < 0) u += T;
      if (u < sub) return mdp + (c.vpeak - mdp) * Math.pow(u / sub, 1.7);
      if (u < sub + apd) return c.vpeak - (c.vpeak - mdp) * Math.pow((u - sub) / apd, 0.8);
      const f = (u - sub - apd) / Math.max(0.02, T - sub - apd);
      return mdp + (umbral - mdp) * Math.pow(f, 1.25) * m.auto / Math.max(.4, m.auto);
    }
    const vr = m.ek + c.mdp, act = c.act * (m.pr / 0.16);
    let u = t - act; if (u < 0) u += T;
    const mes = (c.vpeak * 0.35 + 8) * p.ca;
    if (u < 0.002) return vr + (c.vpeak - vr) * (u / 0.002);
    if (u < 0.01) return c.vpeak - (c.vpeak - mes) * (u - 0.002) / 0.008;
    if (u < apd * 0.66) return mes - 9 * (u - 0.01) / (apd * 0.66);
    if (u < apd) {
      const f = (u - apd * 0.66) / (apd * 0.34);
      return (mes - 9) + (vr - (mes - 9)) * (1 - Math.cos(Math.PI * f)) / 2;
    }
    return vr;
  }

  const gauss = (x, mu, s) => Math.exp(-((x - mu) ** 2) / (2 * s * s));
  function ecg(t, p, m) {
    const T = m.T, pr = m.pr, q = m.qrs;
    let v = 0.13 * gauss(t, 0.03, 0.022) * Math.min(1.4, 1 / (1 + 2.2 * Math.max(0, p.ko - 5.5)));
    v += -0.14 * gauss(t, pr, q * 0.22) + 1.05 * gauss(t, pr + q * 0.38, q * 0.26)
      - 0.3 * gauss(t, pr + q * 0.85, q * 0.3);
    const aT = 0.26 * (1 + 0.5 * Math.max(0, p.ko - 4.5)), wT = 0.04 / (1 + 0.45 * Math.max(0, p.ko - 4.5));
    v += aT * gauss(t, pr + m.qt * 0.78, wT);
    if (p.ko < 3.2) v += 0.09 * gauss(t, pr + m.qt * 1.12, 0.035);      // onda U
    if (p.temp < 34) v += 0.18 * gauss(t, pr + q * 1.25, 0.022);         // onda J
    return v;
  }

  /* ---- sistema de conducción ---- */
  const RUTA = [
    ['sa', 'Nodo sinusal', 0, 150, 52],
    ['aur', 'Aurículas', 0.025, 124, 92],
    ['av', 'Nodo AV', 0.085, 152, 126],
    ['his', 'Haz de His', 0.125, 152, 160],
    ['ram', 'Ramas', 0.145, 152, 196],
    ['purk', 'Purkinje', 0.16, 116, 238],
    ['vent', 'Ventrículos', 0.175, 152, 268]
  ];
  function conduccion() {
    const g = sv('svg', { class: 'fig', viewBox: '0 0 300 320', role: 'img', 'aria-label': 'Sistema de conducción animado' });
    const mk = (t, a) => { const e = sv(t, a); g.append(e); return e; };
    mk('path', { d: 'M150 60 C92 60 74 96 80 140 C86 192 112 250 150 286 C188 250 214 192 220 140 C226 96 208 60 150 60 Z', fill: 'var(--pan2)', stroke: 'var(--line)', 'stroke-width': 2 });
    mk('path', { d: 'M150 62 L150 286', stroke: 'var(--line)', 'stroke-width': 2 });
    mk('path', { d: 'M82 112 C110 104 190 104 218 112', stroke: 'var(--line)', 'stroke-width': 2, fill: 'none' });
    mk('path', { d: 'M152 126 L152 196 M152 196 C130 210 116 232 112 256 M152 196 C174 210 188 232 192 256', stroke: 'var(--ven)', 'stroke-width': 3, fill: 'none', opacity: .45 });
    const nodos = RUTA.map(r => {
      const c = mk('circle', { cx: r[3], cy: r[4], r: 9, fill: 'var(--pan)', stroke: 'var(--ven)', 'stroke-width': 2 });
      mk('text', { x: r[3] + 16, y: r[4] + 4, fill: 'var(--mut)', 'font-size': 11.5 }).append(document.createTextNode(r[1]));
      return c;
    });
    const ms = RUTA.map(r => mk('text', { x: r[3] - 16, y: r[4] + 4, fill: 'var(--ecg)', 'font-size': 11, 'text-anchor': 'end' }));
    g.pinta = (t, m) => {
      const esc = m.pr / 0.16;
      RUTA.forEach((r, i) => {
        const ta = r[2] * (i > 1 ? esc : 1), d = (t - ta + m.T) % m.T;
        const on = d < 0.09;
        nodos[i].setAttribute('fill', on ? 'var(--ecg)' : 'var(--pan)');
        nodos[i].setAttribute('r', on ? 11 : 9);
        nodos[i].setAttribute('opacity', on ? 1 : .8);
        ms[i].textContent = num(ta * 1000, 0) + ' ms';
      });
    };
    return g;
  }

  /* ---- trazados: potencial de acción y ECG ---- */
  function trazos() {
    const W = 760, H = 420, x0 = 52, x1 = 748;
    const g = sv('svg', { class: 'fig', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Potencial de acción y ECG' });
    const mk = (t, a, pa) => { const e = sv(t, a); (pa || g).append(e); return e; };
    const yV = escala(-100, 45, 250, 26), yE = escala(-0.45, 1.2, 390, 296);
    mk('line', { x1: x0, y1: 250, x2: x1, y2: 250, stroke: 'var(--line)' });
    mk('line', { x1: x0, y1: 26, x2: x0, y2: 250, stroke: 'var(--line)' });
    mk('line', { x1: x0, y1: 390, x2: x1, y2: 390, stroke: 'var(--line)' });
    [-90, -60, -30, 0, 30].forEach(v => {
      mk('line', { x1: x0, y1: yV(v), x2: x1, y2: yV(v), stroke: 'var(--line)', opacity: v === 0 ? .8 : .3, 'stroke-dasharray': v === 0 ? '4 4' : '' });
      mk('text', { x: x0 - 6, y: yV(v) + 4, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'end' }).append(document.createTextNode(v));
    });
    mk('text', { x: x0, y: 18, fill: 'var(--mut)', 'font-size': 12.5 }).append(document.createTextNode('Potencial de membrana (mV)'));
    mk('text', { x: x0, y: 288, fill: 'var(--mut)', 'font-size': 12.5 }).append(document.createTextNode('ECG de superficie'));
    const cAP = mk('path', { fill: 'none', stroke: 'var(--warn)', 'stroke-width': 2.8, 'stroke-linejoin': 'round' });
    const cRef = mk('path', { fill: 'none', stroke: 'var(--mut)', 'stroke-width': 1.5, 'stroke-dasharray': '4 4', opacity: .6 });
    const cE = mk('path', { fill: 'none', stroke: 'var(--ecg)', 'stroke-width': 2 });
    const gFase = mk('g', {});
    const cur = mk('line', { y1: 26, y2: 390, stroke: 'var(--ink)', 'stroke-width': 1.5, opacity: .8 });
    const dot = mk('circle', { r: 5, fill: 'var(--ink)' });

    g.pinta = (cel, p, m, ref) => {
      const T = m.T, x = escala(0, 2 * T, x0, x1);
      const linea = f => {
        let d = '';
        for (let c = 0; c < 2; c++) for (let i = 0; i <= 260; i++) {
          const t = i / 260 * T;
          d += (d ? 'L' : 'M') + x(c * T + t).toFixed(1) + ' ' + f(t).toFixed(1);
        }
        return d;
      };
      cAP.setAttribute('d', linea(t => yV(pot(t, cel, p, m))));
      cRef.setAttribute('d', ref ? linea(t => yV(pot(t, cel, ref.p, ref.m))) : '');
      cE.setAttribute('d', linea(t => yE(ecg(t, p, m))));
      gFase.textContent = '';
      if (!cel.nodal) {
        const a = cel.act * (m.pr / 0.16), ap = m.apd / 1000;
        [['0', a + 0.004, 36], ['1', a + 0.012, 10], ['2', a + ap * 0.35, 6], ['3', a + ap * 0.85, -30], ['4', a + ap + (T - ap) * 0.5, -78]]
          .forEach(([t, tt, vv]) => mk('text', {
            x: x(tt % (2 * T)), y: yV(vv) - 8, fill: 'var(--warn)', 'font-size': 12.5, 'text-anchor': 'middle', 'font-weight': 600
          }, gFase).append(document.createTextNode(t)));
      } else {
        mk('text', { x: x(0.02), y: yV(m.ek + cel.mdp + 26) - 6, fill: 'var(--warn)', 'font-size': 12, 'text-anchor': 'middle' }, gFase)
          .append(document.createTextNode('fase 4'));
      }
      g.mueve = t => {
        const q = x(t % (2 * T)), tt = t % T;
        cur.setAttribute('x1', q); cur.setAttribute('x2', q);
        dot.setAttribute('cx', q); dot.setAttribute('cy', yV(pot(tt, cel, p, m)));
      };
      g.mueve(0);
    };
    return g;
  }

  /* ---- corrientes iónicas ---- */
  function corrientes() {
    const I = [['I_Na', 'var(--art)'], ['I_CaL', 'var(--warn)'], ['I_to', 'var(--ven)'], ['I_Kr / I_Ks', 'var(--vol)'], ['I_K1', 'var(--mut)'], ['I_f', 'var(--ecg)']];
    const barras = I.map(([n, c]) => {
      const f = h('div', { style: `height:100%;width:0;background:${c};border-radius:5px` });
      return { n, el: h('div', { style: 'margin-top:9px' }, h('div', { class: 'top' }, h('label', {}, n)),
        h('div', { style: 'height:12px;background:var(--pan2);border-radius:5px;overflow:hidden' }, f)), f };
    });
    const el = h('div', {}, barras.map(b => b.el));
    el.pinta = (t, cel, p, m) => {
      const T = m.T, ap = m.apd / 1000, act = cel.nodal ? 0 : cel.act * (m.pr / 0.16);
      let u = (t - act + T) % T;
      const g1 = (mu, s) => Math.exp(-((u - mu) ** 2) / (2 * s * s));
      const v = cel.nodal
        ? [0, g1(0.02, 0.018), 0, g1(0.09, 0.05), 0.25, Math.min(1, (u > 0.06 ? (u - 0.06) / (T - 0.06) : 0))]
        : [g1(0.004, 0.0035) * m.rel, (g1(0.02, 0.012) + 0.45 * (u < ap * 0.7 && u > 0.01 ? 1 : 0)) * p.ca,
           g1(0.012, 0.008), (u > ap * 0.45 && u < ap ? 0.9 : 0.1) / (1 + p.blq), u > ap * 0.9 || u < 0.002 ? 0.8 : 0.15, 0];
      barras.forEach((b, i) => b.f.style.width = Math.min(100, Math.max(0, v[i]) * 100) + '%');
    };
    return el;
  }

  /* ---- subtema ---- */
  function render(v) {
    let par = Object.assign({}, B), cel = CEL[0][2], celId = 'vent', t = 0, vel = 0.25, ref = null;
    const tr = trazos(), cond = conduccion(), cor = corrientes();
    const met = mets([
      { l: 'Potencial de reposo', u: 'mV', f: m => m.vrest, dec: 0 },
      { l: 'E_K (Nernst)', u: 'mV', f: m => m.ek, dec: 0 },
      { l: 'Disponibilidad de Na⁺', u: '%', f: m => m.rel * 100, dec: 0 },
      { l: 'dV/dt fase 0', u: 'V/s', f: m => m.dvdt, dec: 0 },
      { l: 'APD₉₀', u: 'ms', f: m => m.apd, dec: 0 },
      { l: 'Velocidad de conducción', u: 'm/s', f: m => m.cv, dec: 2 },
      { l: 'PR', u: 'ms', f: m => m.pr * 1000, dec: 0 },
      { l: 'QRS', u: 'ms', f: m => m.qrs * 1000, dec: 0 },
      { l: 'QT / QTc', u: 'ms', f: m => num(m.qt * 1000, 0) + '/' + num(m.qtc * 1000, 0) }
    ]);
    const alerta = h('div', { class: 'note' });
    const notaCel = h('p', { class: 'fn' });
    const nota = h('div', { class: 'note' });

    const fp = FE.panelFormulas(
      ['[K⁺]o', 'E_K (Nernst)', '*potencial de reposo*', 'disponibilidad de Na⁺', 'dV/dt fase 0', 'velocidad de conducción', 'QRS'],
      [
        { n: 'Potencial de equilibrio del K⁺', f: 'E_K = 61,5 × log₁₀ ([K⁺]o / [K⁺]i)',
          d: [['[K⁺]i', '≈ 140 mEq/L'], ['E_K', 'mV']],
          v: m => '61,5 × log(' + num(m.ko, 1) + '/140) = ' + num(m.ek, 0) + ' mV → reposo ≈ ' + num(m.vrest, 0) + ' mV',
          nota: 'El reposo sigue al E_K: por eso el potasio extracelular manda sobre toda la excitabilidad.' },
        { n: 'Disponibilidad de canales de Na⁺', f: 'h∞ = 1 / (1 + e^((Vm + 72)/6))',
          d: [['h∞', 'fracción de canales no inactivados']],
          v: m => num(m.rel * 100, 0) + ' % de lo normal' + (m.bloqueo > 0.02 ? ' (bloqueo farmacológico ' + num(m.bloqueo * 100, 0) + ' %)' : ''),
          nota: 'Un reposo despolarizado inactiva canales: la hiperpotasemia bloquea el Na⁺ sin ningún fármaco.' },
        { n: 'Velocidad de la fase 0 y conducción', f: 'dV/dt ∝ h∞   ·   VC ∝ √(dV/dt)   ·   QRS ∝ 1 / VC',
          v: m => 'dV/dt ' + num(m.dvdt, 0) + ' V/s · VC ' + num(m.cv, 2) + ' m/s · QRS ' + num(m.qrs * 1000, 0) + ' ms',
          nota: 'El QRS ancho es el marcador de cabecera de que la fase 0 está deprimida.' },
        { n: 'Restitución de la APD', f: 'APD ≈ APD₀ × (RR)^0,3',
          d: [['RR', 'intervalo entre latidos, s']],
          v: m => 'a ' + num(m.hr, 0) + ' lpm: RR ' + num(m.T * 1000, 0) + ' ms → APD ' + num(m.apd, 0) + ' ms',
          nota: 'La APD se acorta con la taquicardia; si no lo hace (bloqueo IKr), el QT no se adapta y aparece el riesgo de torsades.' },
        { n: 'QT corregido', f: 'QTc = QT / √RR (Bazett)   ·   QTcF = QT / ∛RR (Fridericia)',
          d: [['QTc', 'alerta > 470-500 ms']],
          v: m => 'QT ' + num(m.qt * 1000, 0) + ' → QTc ' + num(m.qtc * 1000, 0) + ' ms (Fridericia ' + num(m.qt / Math.cbrt(m.T) * 1000, 0) + ')',
          nota: 'Bazett sobrecorrige en taquicardia: a FC alta, confirma con Fridericia antes de suspender un fármaco.' },
        { n: 'Periodo refractario y reentrada', f: 'λ = VC × PRE',
          d: [['λ', 'longitud de onda del circuito'], ['PRE', 'periodo refractario efectivo']],
          nota: 'Si la conducción se frena o la APD se acorta, λ cae y cabe un circuito de reentrada dentro del tejido: es la receta de la FA y la FV.' },
        { n: 'Bloqueo uso-dependiente', f: 'Bloqueo = B₀ × (1 + k × (FC − 60)/60)',
          d: [['B₀', 'bloqueo tónico del fármaco']],
          v: m => num(m.bloqueo * 100, 0) + ' % a ' + num(m.hr, 0) + ' lpm',
          nota: 'Bupivacaína: entra rápido y sale lento del canal, así que cada latido suma bloqueo. Lidocaína sale entre latido y latido.' }
      ],
      'Todo se recalcula con la célula, el potasio, la frecuencia y el escenario que elijas.');

    function recal() {
      const m = calc(par); m.ko = par.ko; m.hr = par.hr;
      tr.pinta(cel, par, m, ref); met.pinta(m); fp.pinta(m);
      const riesgo = m.qtc > 0.5 ? ['var(--art)', '*QTc ' + num(m.qtc * 1000, 0) + ' ms.* Riesgo de torsades: corrige K⁺ y Mg²⁺ y evita sumar ondansetrón, droperidol, haloperidol o antiarrítmicos clase III.']
        : m.qrs > 0.12 ? ['var(--art)', '*QRS ' + num(m.qrs * 1000, 0) + ' ms.* Conducción intraventricular deprimida: sospecha hiperpotasemia o toxicidad por bloqueadores de Na⁺. Bicarbonato y calcio según la causa; emulsión lipídica si es un anestésico local.']
          : m.rel < 0.6 ? ['var(--warn)', 'Disponibilidad de Na⁺ en ' + num(m.rel * 100, 0) + ' %: la conducción está al límite, cualquier aumento de frecuencia la empeora.']
            : ['var(--vol)', 'Electrofisiología dentro de rangos normales.'];
      alerta.style.borderColor = riesgo[0]; alerta.innerHTML = txt(riesgo[1]);
      v.m = m;
    }
    const a = vive(anim(dt => {
      t = (t + dt * vel) % (2 * v.m.T);
      tr.mueve(t); cond.pinta(t % v.m.T, v.m); cor.pinta(t % v.m.T, cel, par, v.m);
    }));
    const play = h('button', { class: 'btn p', type: 'button', onclick: () => { a.alt(); play.textContent = a.on ? '⏸ Pausar' : '▶ Animar'; } }, a.lento ? '▶ Animar' : '⏸ Pausar');

    const celBtns = h('div', { class: 'esc' }, CEL.map(([id, n, c]) => h('button', {
      type: 'button', 'aria-pressed': id === celId, onclick: () => {
        celId = id; cel = c;
        celBtns.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', CEL[i][0] === id));
        notaCel.innerHTML = txt('*' + n + '.* ' + c.nota); recal();
      }
    }, n)));
    notaCel.innerHTML = txt('*Ventricular.* ' + CEL[0][2].nota);

    const sl = {};
    const ctr = [
      ['hr', 'Frecuencia cardiaca', 'lpm', 35, 180, 1, 0],
      ['ko', 'Potasio extracelular', 'mEq/L', 2, 8, 0.1, 1],
      ['na', 'Bloqueo de canales de Na⁺', 'fracción', 0, 0.8, 0.02, 2],
      ['blq', 'Bloqueo de K⁺ (prolonga APD)', 'fracción', 0, 0.8, 0.02, 2],
      ['ca', 'Corriente de Ca²⁺ (meseta)', '× normal', 0.3, 1.4, 0.05, 2]
    ].map(([k, l, u, min, max, step, d]) => sl[k] = slider({
      id: 'el-' + k, l, u, min, max, step, val: B[k], d, on: z => { par[k] = z; recal(); }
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
    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Escenarios'), esel, nota));
    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Célula'), celBtns, notaCel,
      h('div', { class: 'row', style: 'margin-top:12px' }, play,
        h('button', { class: 'btn', type: 'button', onclick: () => { ref = { p: Object.assign({}, par), m: calc(par) }; recal(); } }, 'Fijar referencia'),
        h('button', {
          class: 'btn', type: 'button', onclick: () => {
            par = Object.assign({}, B); ref = null; bs.forEach((z, j) => z.setAttribute('aria-pressed', j === 0));
            for (const k in sl) sl[k].set(par[k]); nota.innerHTML = txt('*Basal.* ' + ESC[0][2]); recal();
          }
        }, 'Volver a basal'))));

    v.append(h('div', { class: 'grid c2' },
      h('div', { class: 'pan' }, tr,
        h('div', { class: 'key' },
          h('span', {}, h('i', { style: 'background:var(--warn)' }), 'Potencial de acción'),
          h('span', {}, h('i', { style: 'background:var(--mut)' }), 'Referencia'),
          h('span', {}, h('i', { style: 'background:var(--ecg)' }), 'ECG'))),
      h('div', {}, h('div', { class: 'pan' }, cond),
        h('div', { class: 'pan' }, h('h3', {}, 'Corrientes iónicas'), cor))));

    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Palancas'),
      h('div', { class: 'ctr' }, ctr), h('div', { style: 'margin-top:16px' }, met), alerta));

    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Las fases y quién las mueve'),
      h('div', { class: 'scroll' }, h('table', { class: 'stack' },
        h('thead', {}, h('tr', {}, ['Fase', 'Corriente', 'Qué pasa', 'Quién la toca en anestesia'].map(x => h('th', {}, x)))),
        h('tbody', {}, [
          ['0', 'I_Na (rápida)', 'Despolarización; fija la velocidad de conducción', 'Anestésicos locales, hiperpotasemia, clase I, hipotermia'],
          ['1', 'I_to', 'Muesca inicial', 'Poco relevante en el quirófano'],
          ['2 meseta', 'I_CaL entrante vs K⁺ saliente', 'Entra el Ca²⁺ que dispara la contracción', 'Calcioantagonistas, halogenados, β-agonistas'],
          ['3', 'I_Kr, I_Ks', 'Repolarización; define APD y QT', 'Antieméticos, antiarrítmicos, hipopotasemia, hipomagnesemia'],
          ['4', 'I_K1 (trabajo), I_f (nodal)', 'Reposo estable o despolarización espontánea', 'β-bloqueo, atropina, tono vagal, hipotermia']
        ].map(r => h('tr', {}, r.map(c => h('td', { html: txt(c) }))))))),
      h('div', { class: 'cl' }, h('h4', {}, 'Para el quirófano'),
        UL([
          '*Periodo refractario*: el miocardio no se tetaniza porque la APD cubre casi toda la sístole. Ese escudo se pierde cuando la APD se acorta de forma heterogénea (isquemia): ahí aparece la FV.',
          '*Hiperpotasemia*: primero T picuda, luego PR largo y QRS ancho, al final onda sinusoidal y paro. El calcio no baja el K⁺: estabiliza la membrana en minutos mientras actúan insulina-glucosa, β₂ y diálisis.',
          '*Succinilcolina*: sube el K⁺ unos 0,5 mEq/L en todos; mucho más en quemados, denervados o inmovilización prolongada por receptores extrajuncionales.',
          '*Toxicidad por anestésicos locales*: el QRS se ensancha antes de que caiga la presión, y empeora con la taquicardia y la acidosis. Emulsión lipídica al 20 %, evitar vasopresina y dosis bajas de adrenalina.',
          '*QT largo*: revisa K⁺ y Mg²⁺ antes de culpar al fármaco; evita apilar antieméticos bloqueadores de IKr en el paciente con QTc ya prolongado.'
        ])),
      h('p', { class: 'ref', html: txt('Modelo fenomenológico con fines docentes: reproduce la forma y las tendencias del potencial de acción, no las corrientes de un modelo iónico detallado (Luo-Rudy, O\'Hara-Rudy). Referencias: Bers DM, _Excitation-Contraction Coupling_; Klabunde, _Cardiovascular Physiology Concepts_.') })
    ));

    recal(); cond.pinta(0, v.m); cor.pinta(0, cel, par, v.m);
    if (!a.lento) a.play();
  }

  FE.subtema('cardiaca', {
    id: 'electrico', titulo: 'Potencial de acción',
    intro: 'De dónde sale cada onda del ECG. Potencial de acción por tipo de célula, corrientes iónicas y recorrido del impulso, con el potasio y los bloqueos de canal como palancas.',
    render
  });
})();
