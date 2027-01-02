/* FisioEstesio — Fisiología respiratoria: mecánica ventilatoria */
(function () {
  const { h, sv, num, p: P, ul: UL, txt, slider, anim, vive, escala, mets } = FE;

  /* ================== modelo ==================
     Ecuación de movimiento: Pva = V/C + R·V̇ + PEEP total
     Pulmón y pared torácica en serie: 1/C = 1/CL + 1/Ccw
     Presión transpulmonar: PL = Palv − Ppl                      */
  const B = {
    modo: 'vcv',        // vcv | pcv | esp
    vt: 500,            // mL
    dp: 14,             // cmH2O sobre PEEP (presión control)
    fr: 12,             // por minuto
    peep: 5,            // cmH2O
    ti: 1.6,            // s de inspiración
    pausa: 0.3,         // s de pausa inspiratoria
    cl: 80,             // compliance pulmonar mL/cmH2O
    ccw: 200,           // compliance de la pared torácica
    rins: 8,            // resistencia inspiratoria cmH2O/L/s
    rexp: 10,           // resistencia espiratoria
    ppl0: -5,           // presión pleural de reposo (cmH2O)
    pmus: 0,            // esfuerzo inspiratorio del paciente (cmH2O)
    desac: 0            // patrón de flujo desacelerado en VCV
  };

  const ctot = p => 1 / (1 / p.cl + 1 / p.ccw);

  // un ciclo completo, muestreado a 200 Hz
  function ciclo(p) {
    const T = 60 / p.fr, dt = 0.005;
    const ti = Math.min(p.ti, T * 0.8), tp = Math.min(p.pausa, Math.max(0, T - ti - 0.25));
    const C = ctot(p), n = Math.round(T / dt);
    // el volumen inicial se resuelve iterando dos ciclos (atrapamiento aéreo)
    let V = 0, out = null;
    for (let rep = 0; rep < 12; rep++) {
      const reg = [];
      for (let i = 0; i < n; i++) {
        const t = i * dt;
        const palv = V / C + p.peep;
        let q, paw;                                   // q en L/s
        if (t < ti) {                                 // inspiración
          if (p.modo === 'vcv') {
            const qm = (p.vt / 1000) / ti;
            q = p.desac ? qm * 2 * (1 - t / ti) : qm;
            paw = palv + q * p.rins;
          } else if (p.modo === 'pcv') {
            paw = p.peep + p.dp;
            q = (paw - palv) / p.rins;
          } else {                                    // espontánea / presión de soporte
            const pm = -p.pmus * Math.sin(Math.PI * t / ti);
            paw = p.peep + p.dp;
            q = (paw - palv - pm) / p.rins;
          }
        } else if (t < ti + tp) { q = 0; paw = palv; }      // pausa
        else { q = (p.peep - palv) / p.rexp; paw = p.peep; }  // espiración
        V = Math.max(0, V + q * 1000 * dt);
        reg.push({ t, q, paw, V, palv, ppl: V / p.ccw + p.peep * (p.ccw / (p.ccw + p.cl)) + p.ppl0 });
      }
      out = { reg, ti, tp, T, C };
      if (rep > 6 && Math.abs(reg[0].V - V) < 0.5) break;
    }
    const reg = out.reg;
    const iIns = Math.round(ti / dt);
    const vtR = Math.max(...reg.map(x => x.V)) - reg[0].V;
    const ppico = Math.max(...reg.slice(0, iIns).map(x => x.paw));
    const pmes = tp > 0.05 ? reg[Math.round((ti + tp) / dt) - 1].palv : reg[iIns - 1].palv;
    const atrap = reg[0].V, peepT = p.peep + atrap / out.C;
    const pl = pmes - reg[Math.round((ti + tp) / dt) - 1].ppl;     // presión transpulmonar meseta
    const pawM = reg.reduce((a, b) => a + b.paw, 0) / reg.length;
    const dpD = pmes - peepT;
    const ie = (T - ti - tp) / ti;
    const pot = 0.098 * p.fr * (vtR / 1000) * (peepT + dpD / 2 + p.rins * (vtR / 1000) / ti);
    return {
      ...out, p, vt: vtR, ppico, pmes, peepT, autop: peepT - p.peep, dp: dpD,
      cdin: vtR / Math.max(0.5, ppico - peepT), cest: vtR / Math.max(0.5, dpD),
      pl, pawM, ve: vtR * p.fr / 1000, ie, pot,
      tau: out.C * p.rexp / 1000, te: T - ti - tp,
      pplMes: reg[Math.round((ti + tp) / dt) - 1].ppl
    };
  }

  const ESC = [
    ['Pulmón sano', {}, 'Referencia: compliance de 80 mL/cmH₂O, resistencia de 8. Presión pico y meseta separadas por pocos cmH₂O y presión de distensión baja.'],
    ['Laparoscopia y Trendelenburg', { ccw: 75, vt: 480, ppl0: 2 }, 'El neumoperitoneo y la posición rigidizan la *pared torácica*, no el pulmón: suben la presión pico y la meseta, pero la presión transpulmonar casi no cambia. No corras a bajar el volumen corriente por una meseta alta sin mirar de dónde viene.'],
    ['Obesidad', { ccw: 90, peep: 8, vt: 480, ppl0: 0 }, 'Misma historia que la laparoscopia: la pared pesa. Estos pacientes necesitan *más PEEP*, no menos volumen, y maniobras de reclutamiento tras la inducción.'],
    ['SDRA moderado', { cl: 30, peep: 10, vt: 400, fr: 20, ti: 1.0, ppl0: -2 }, 'Ahora sí es el pulmón: compliance baja de verdad. El objetivo es presión de distensión por debajo de 15 cmH₂O y volumen corriente de 6 mL/kg de peso *predicho*.'],
    ['Broncoespasmo', { rins: 22, rexp: 32, fr: 16, ti: 1.2 }, 'Resistencia alta: la presión pico se dispara mientras la meseta casi no se mueve. El tiempo espiratorio se queda corto y aparece *auto-PEEP*. Baja la frecuencia y alarga la espiración antes que subir la presión.'],
    ['EPOC con atrapamiento', { rins: 16, rexp: 26, cl: 110, fr: 18, ti: 1.2, peep: 5 }, 'Pulmón muy distensible y espiración lenta: la constante de tiempo es larga y el aire no termina de salir. El atrapamiento baja el retorno venoso y puede provocar hipotensión e incluso actividad eléctrica sin pulso si no lo reconoces.'],
    ['Tubo acodado o secreciones', { rins: 30, rexp: 34 }, 'Presión pico muy alta con *meseta normal*: el problema está en la vía aérea, no en el pulmón. Aspira, revisa el tubo y busca la mordida antes de tocar el ventilador.'],
    ['Intubación endobronquial', { cl: 38, rins: 14, vt: 500 }, 'Se ventila un solo pulmón con el mismo volumen: la compliance se parte por la mitad y la presión sube. Ausculta, retira el tubo unos centímetros y confirma.'],
    ['Neumotórax a tensión', { cl: 22, ccw: 120, rins: 12, peep: 5 }, 'Caída brusca de compliance con presiones en ascenso, hipotensión y desaturación. Es diagnóstico clínico: descomprime, no pidas una radiografía primero.'],
    ['Ventilación protectora', { cl: 45, vt: 400, peep: 8, fr: 16, ti: 1.1, pausa: 0.3 }, 'Volumen bajo, PEEP suficiente y presión de distensión vigilada. Comprueba cómo cae la potencia mecánica respecto a ventilar con 700 mL.']
  ];

  function render(v) {
    let p = Object.assign({}, B), s = ciclo(p);

    /* ---------- monitor del ventilador ---------- */
    const W = 740, HH = 346, x0 = 58, x1 = 726;
    const mon = sv('svg', { class: 'fig', viewBox: `0 0 ${W} ${HH}`, role: 'img', 'aria-label': 'Curvas de presión, flujo y volumen del ventilador' });
    const mk = (t, a, pa) => { const e = sv(t, a); (pa || mon).append(e); return e; };
    const bandas = [
      { t: 'Presión (cmH₂O)', y0: 26, y1: 124, d0: 0, d1: 45, c: 'var(--art)' },
      { t: 'Flujo (L/min)', y0: 146, y1: 242, d0: -60, d1: 60, c: 'var(--ecg)' },
      { t: 'Volumen (mL)', y0: 264, y1: 340, d0: 0, d1: 800, c: 'var(--ven)' }
    ];
    bandas.forEach(b => {
      b.y = escala(b.d0, b.d1, b.y1, b.y0);
      mk('text', { x: x1, y: b.y0 - 5, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'end' }).append(document.createTextNode(b.t));
      mk('line', { x1: x0, y1: b.y(b.d0 < 0 ? 0 : b.d0), x2: x1, y2: b.y(b.d0 < 0 ? 0 : b.d0), stroke: 'var(--line)' });
      [b.d1, b.d0 < 0 ? 0 : b.d1 / 2, b.d0].forEach((val, k) => {
        mk('text', {
          x: x0 - 6, y: b.y(val) + (k === 0 ? 9 : k === 2 ? -2 : 4),
          fill: 'var(--mut)', 'font-size': 10.5, 'text-anchor': 'end'
        }).append(document.createTextNode(num(val, 0)));
      });
      b.c1 = mk('path', { fill: 'none', stroke: b.c, 'stroke-width': 2.2 });
      b.c2 = mk('path', { fill: b.c, 'fill-opacity': .12, stroke: 'none' });
    });
    const lPeep = mk('line', { x1: x0, x2: x1, stroke: 'var(--mut)', 'stroke-dasharray': '4 4', opacity: .6 });
    const gMar = mk('g', {});
    const cur = mk('line', { y1: 26, y2: 340, stroke: 'var(--ink)', opacity: .35 });

    const VENT = 12;  // segundos visibles
    let hist = [], treal = 0;
    const xs = escala(0, VENT, x0, x1);

    function pintaMon(animando) {
      const r = s.reg, T = s.T;
      const nC = Math.max(1, Math.ceil(VENT / T));
      const d = bandas.map(() => ['', '']);
      const pts = [];
      for (let k = 0; k < nC; k++) for (let i = 0; i < r.length; i++) {
        const t = k * T + r[i].t; if (t > VENT) break;
        pts.push({ t, paw: r[i].paw, q: r[i].q * 60, V: r[i].V });
      }
      const dd = bandas.map((b, j) => {
        let s1 = '';
        pts.forEach((q, i) => {
          const val = j === 0 ? q.paw : j === 1 ? q.q : q.V;
          s1 += (i ? 'L' : 'M') + xs(q.t).toFixed(1) + ' ' + b.y(Math.max(b.d0, Math.min(b.d1, val))).toFixed(1);
        });
        b.c1.setAttribute('d', s1);
        const base = b.y(b.d0 < 0 ? 0 : b.d0);
        b.c2.setAttribute('d', s1 + 'L' + xs(pts[pts.length - 1].t).toFixed(1) + ' ' + base + 'L' + xs(0) + ' ' + base + 'Z');
      });
      lPeep.setAttribute('y1', bandas[0].y(s.p.peep)); lPeep.setAttribute('y2', bandas[0].y(s.p.peep));
      // marcas de pico y meseta en el primer ciclo
      gMar.textContent = '';
      const tp1 = r.findIndex(x => x.paw >= s.ppico - 0.01);
      const marca = (t, val, txt2, col) => {
        mk('circle', { cx: xs(t), cy: bandas[0].y(Math.min(45, val)), r: 3.5, fill: col }, gMar);
        mk('text', { x: xs(t) + 6, y: bandas[0].y(Math.min(45, val)) - 5, fill: col, 'font-size': 11 }, gMar)
          .append(document.createTextNode(txt2));
      };
      marca(r[Math.max(0, tp1)].t, s.ppico, 'pico ' + num(s.ppico, 0), 'var(--art)');
      if (s.tp > 0.05) marca(s.ti + s.tp - 0.01, s.pmes, 'meseta ' + num(s.pmes, 0), 'var(--warn)');
      if (s.autop > 0.4) {
        mk('text', { x: x1, y: bandas[1].y(-60) - 3, fill: 'var(--warn)', 'font-size': 11, 'text-anchor': 'end' }, gMar)
          .append(document.createTextNode('el flujo espiratorio no llega a cero: auto-PEEP de ' + num(s.autop, 1)));
      }
      cur.setAttribute('x1', xs(animando)); cur.setAttribute('x2', xs(animando));
      cur.setAttribute('opacity', animando ? .35 : 0);
    }

    /* ---------- bucle presión-volumen ---------- */
    const bp = sv('svg', { class: 'fig', viewBox: '0 0 360 300', role: 'img', 'aria-label': 'Bucle presión-volumen' });
    const mb = (t, a, pa) => { const e = sv(t, a); (pa || bp).append(e); return e; };
    const bx = escala(0, 45, 48, 340), by = escala(0, 900, 256, 24);
    mb('line', { x1: 48, y1: 256, x2: 340, y2: 256, stroke: 'var(--line)' });
    mb('line', { x1: 48, y1: 256, x2: 48, y2: 24, stroke: 'var(--line)' });
    [0, 15, 30, 45].forEach(x => mb('text', { x: bx(x), y: 274, fill: 'var(--mut)', 'font-size': 10.5, 'text-anchor': 'middle' }).append(document.createTextNode(x)));
    [300, 600, 900].forEach(y => mb('text', { x: 42, y: by(y) + 4, fill: 'var(--mut)', 'font-size': 10.5, 'text-anchor': 'end' }).append(document.createTextNode(y)));
    mb('text', { x: 194, y: 292, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'middle' }).append(document.createTextNode('Presión en la vía aérea (cmH₂O)'));
    mb('text', { x: 14, y: 140, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'middle', transform: 'rotate(-90 14 140)' }).append(document.createTextNode('Volumen (mL)'));
    const bCur = mb('path', { fill: 'none', stroke: 'var(--ven)', 'stroke-width': 2.2 });
    const bTra = mb('path', { fill: 'none', stroke: 'var(--vol)', 'stroke-width': 2, 'stroke-dasharray': '5 3' });
    const bEst = mb('line', { stroke: 'var(--mut)', 'stroke-width': 1.6, 'stroke-dasharray': '4 4' });
    const bLab = mb('text', { fill: 'var(--mut)', 'font-size': 10.5 });

    function pintaPV() {
      const r = s.reg;
      let d = '', d2 = '';
      r.forEach((q, i) => {
        d += (i ? 'L' : 'M') + bx(Math.min(45, q.paw)).toFixed(1) + ' ' + by(Math.min(900, q.V)).toFixed(1);
        d2 += (i ? 'L' : 'M') + bx(Math.min(45, Math.max(0, q.palv - q.ppl))).toFixed(1) + ' ' + by(Math.min(900, q.V)).toFixed(1);
      });
      bCur.setAttribute('d', d); bTra.setAttribute('d', d2);
      bEst.setAttribute('x1', bx(s.peepT)); bEst.setAttribute('y1', by(0));
      bEst.setAttribute('x2', bx(Math.min(45, s.pmes))); bEst.setAttribute('y2', by(Math.min(900, s.vt)));
      bLab.setAttribute('x', bx(Math.min(40, s.pmes)) + 5); bLab.setAttribute('y', by(Math.min(880, s.vt)) - 4);
      bLab.textContent = 'compliance ' + num(s.cest, 0) + ' mL/cmH₂O';
    }

    /* ---------- cascada de presiones ---------- */
    const cas = sv('svg', { class: 'fig', viewBox: '0 0 360 230', role: 'img', 'aria-label': 'Composición de la presión en la vía aérea' });
    const mc = (t, a, pa) => { const e = sv(t, a); (pa || cas).append(e); return e; };
    const cy = escala(0, 45, 186, 24);
    mc('line', { x1: 40, y1: 186, x2: 348, y2: 186, stroke: 'var(--line)' });
    [0, 15, 30, 45].forEach(x => {
      mc('line', { x1: 40, y1: cy(x), x2: 348, y2: cy(x), stroke: 'var(--line)', opacity: .25 });
      mc('text', { x: 34, y: cy(x) + 4, fill: 'var(--mut)', 'font-size': 10.5, 'text-anchor': 'end' }).append(document.createTextNode(x));
    });
    const gCas = mc('g', {});
    function pintaCas() {
      gCas.textContent = '';
      const barras = [
        ['Presión pico', [[s.peepT, 'var(--ven)', 'PEEP total'], [s.pmes - s.peepT, 'var(--vol)', 'distensión'], [s.ppico - s.pmes, 'var(--art)', 'resistiva']]],
        ['Presión meseta', [[Math.max(0, s.pplMes), 'var(--mut)', 'pared torácica'], [s.pl, 'var(--warn)', 'transpulmonar']]]
      ];
      barras.forEach((b, i) => {
        const x = 70 + i * 150, w = 74; let acu = 0;
        b[1].forEach(([val, col, et]) => {
          if (val <= 0.2) { acu += Math.max(0, val); return; }
          mc('rect', { x, y: cy(acu + val), width: w, height: Math.max(1, cy(acu) - cy(acu + val)), fill: col, 'fill-opacity': .55, stroke: col }, gCas);
          if (cy(acu) - cy(acu + val) > 15)
            mc('text', { x: x + w / 2, y: (cy(acu) + cy(acu + val)) / 2 + 4, fill: 'var(--ink)', 'font-size': 10.5, 'text-anchor': 'middle' }, gCas)
              .append(document.createTextNode(et + ' ' + num(val, 0)));
          acu += val;
        });
        mc('text', { x: x + w / 2, y: 204, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'middle' }, gCas).append(document.createTextNode(b[0]));
        mc('text', { x: x + w / 2, y: 220, fill: 'var(--ink)', 'font-size': 11.5, 'text-anchor': 'middle' }, gCas)
          .append(document.createTextNode(num(acu, 0) + ' cmH₂O'));
      });
    }

    const met = mets([
      { l: 'Presión pico', u: 'cmH₂O', f: x => x.ppico, dec: 0 },
      { l: 'Presión meseta', u: 'cmH₂O', f: x => x.pmes, dec: 0 },
      { l: 'PEEP total', u: 'cmH₂O', f: x => x.peepT, dec: 1 },
      { l: 'Auto-PEEP', u: 'cmH₂O', f: x => x.autop, dec: 1 },
      { l: 'Presión de distensión', u: 'cmH₂O', f: x => x.dp, dec: 0 },
      { l: 'Presión transpulmonar', u: 'cmH₂O', f: x => x.pl, dec: 0 },
      { l: 'Compliance estática', u: 'mL/cmH₂O', f: x => x.cest, dec: 0 },
      { l: 'Compliance dinámica', u: 'mL/cmH₂O', f: x => x.cdin, dec: 0 },
      { l: 'Volumen corriente', u: 'mL', f: x => x.vt, dec: 0 },
      { l: 'Volumen minuto', u: 'L/min', f: x => x.ve, dec: 1 },
      { l: 'Relación I:E', u: '', f: x => '1 : ' + num(x.ie, 1) },
      { l: 'Constante de tiempo', u: 's', f: x => x.tau, dec: 2 },
      { l: 'Tiempo espiratorio', u: 's', f: x => x.te, dec: 1 },
      { l: 'Presión media en la vía aérea', u: 'cmH₂O', f: x => x.pawM, dec: 0 },
      { l: 'Potencia mecánica', u: 'J/min', f: x => x.pot, dec: 1 }
    ]);
    const nota = h('div', { class: 'note' }), alerta = h('div', { class: 'note' });

    const fp = FE.panelFormulas(
      ['volumen y flujo que entregas', '*compliance y resistencia* del sistema', 'presiones pico y meseta', 'riesgo de lesión'],
      [
        { n: 'Ecuación de movimiento', f: 'P~vía aérea~ = V/C + R × V̇ + PEEP total',
          d: [['V/C', 'componente elástico'], ['R × V̇', 'componente resistivo']],
          v: x => num(x.ppico, 0) + ' = ' + num(x.dp, 0) + ' + ' + num(x.ppico - x.pmes, 0) + ' + ' + num(x.peepT, 1) + ' cmH₂O',
          nota: 'Toda la mecánica del ventilador cabe aquí. Cuando una presión sube, pregúntate cuál de los tres términos creció.' },
        { n: 'Compliance', f: 'C~estática~ = Vt / (P~meseta~ − PEEP total)   ·   C~dinámica~ = Vt / (P~pico~ − PEEP total)',
          v: x => 'estática ' + num(x.cest, 0) + ' · dinámica ' + num(x.cdin, 0) + ' mL/cmH₂O',
          nota: 'Si solo cae la dinámica, el problema es *resistivo*. Si caen las dos, el problema es el *parénquima o la pared*.' },
        { n: 'Resistencia de la vía aérea', f: 'R = (P~pico~ − P~meseta~) / V̇',
          v: x => '(' + num(x.ppico, 0) + ' − ' + num(x.pmes, 0) + ') / ' + num(x.vt / 1000 / x.ti, 2) + ' = ' + num((x.ppico - x.pmes) / (x.vt / 1000 / x.ti), 0) + ' cmH₂O/L/s',
          nota: 'Necesita *flujo constante y pausa inspiratoria*: sin pausa no hay meseta y no hay forma de separar resistencia de elastancia.' },
        { n: 'Presión de distensión', f: 'ΔP = P~meseta~ − PEEP total = Vt / C',
          d: [['objetivo', 'menos de 15 cmH₂O']],
          v: x => num(x.dp, 0) + ' cmH₂O con Vt de ' + num(x.vt, 0) + ' mL',
          nota: 'Es la variable que mejor se asocia a mortalidad en SDRA: mejor guía que el volumen corriente aislado.' },
        { n: 'Presión transpulmonar', f: 'P~L~ = P~alveolar~ − P~pleural~',
          v: x => num(x.pmes, 0) + ' − ' + num(x.pplMes, 0) + ' = ' + num(x.pl, 0) + ' cmH₂O',
          nota: 'Es la que *realmente distiende el pulmón*. Con pared rígida (obesidad, laparoscopia, ascitis) la meseta asusta pero la transpulmonar está tranquila.' },
        { n: 'Compliances en serie', f: '1/C~total~ = 1/C~pulmón~ + 1/C~pared~',
          v: x => '1/' + num(1 / (1 / x.p.cl + 1 / x.p.ccw), 0) + ' = 1/' + num(x.p.cl, 0) + ' + 1/' + num(x.p.ccw, 0),
          nota: 'La más rígida de las dos manda. Por eso el neumoperitoneo sube la presión sin dañar el pulmón.' },
        { n: 'Constante de tiempo', f: 'τ = R~espiratoria~ × C   ·   espiración completa ≈ 3-5 τ',
          v: x => 'τ ' + num(x.tau, 2) + ' s → necesita ' + num(x.tau * 4, 1) + ' s y tiene ' + num(x.te, 1) + ' s',
          nota: 'Si el tiempo espiratorio es menor que 3 τ, el aire se queda dentro: eso es el auto-PEEP.' },
        { n: 'Potencia mecánica', f: 'Potencia ≈ 0,098 × FR × Vt × (PEEP + ΔP/2 + R × V̇)',
          d: [['umbral orientativo', '17 J/min']],
          v: x => num(x.pot, 1) + ' J/min',
          nota: 'Reúne volumen, presión y frecuencia en una sola cifra: la energía que depositas en el pulmón cada minuto.' }
      ],
      'Modelo de un compartimento con pulmón y pared torácica en serie; el atrapamiento aéreo se resuelve iterando ciclos hasta el estado estable.');

    function recal() {
      s = ciclo(p);
      pintaMon(a.on ? treal : 0); pintaPV(); pintaCas(); met.pinta(s); fp.pinta(s);
      const av = [];
      if (s.dp > 15) av.push('presión de distensión de ' + num(s.dp, 0) + ' cmH₂O');
      if (s.autop > 1) av.push('auto-PEEP de ' + num(s.autop, 1) + ' cmH₂O: el tiempo espiratorio de ' + num(s.te, 1) + ' s no alcanza para ' + num(s.tau * 3, 1) + ' s');
      if (s.ppico - s.pmes > 12) av.push('componente resistivo de ' + num(s.ppico - s.pmes, 0) + ' cmH₂O: mira el tubo y la vía aérea, no el parénquima');
      if (s.pl > 20) av.push('presión transpulmonar de ' + num(s.pl, 0) + ' cmH₂O');
      if (s.pot > 17) av.push('potencia mecánica de ' + num(s.pot, 1) + ' J/min');
      if (av.length) {
        alerta.style.borderColor = s.dp > 18 || s.pl > 22 ? 'var(--art)' : 'var(--warn)';
        alerta.innerHTML = txt('*Atención:* ' + av.join('; ') + '.');
      } else {
        alerta.style.borderColor = 'var(--vol)';
        alerta.innerHTML = txt('Mecánica segura: presión de distensión de ' + num(s.dp, 0) + ' cmH₂O, transpulmonar de ' + num(s.pl, 0) + ' y potencia de ' + num(s.pot, 1) + ' J/min.');
      }
    }

    const a = vive(anim(dt => {
      treal = (treal + dt) % VENT;
      cur.setAttribute('x1', xs(treal)); cur.setAttribute('x2', xs(treal)); cur.setAttribute('opacity', .35);
    }));

    const sl = {};
    const ctr = [
      ['vt', 'Volumen corriente', 'mL', 250, 800, 10, 0],
      ['fr', 'Frecuencia respiratoria', '/min', 6, 35, 1, 0],
      ['peep', 'PEEP', 'cmH₂O', 0, 20, 1, 0],
      ['ti', 'Tiempo inspiratorio', 's', 0.5, 2.5, 0.1, 1],
      ['pausa', 'Pausa inspiratoria', 's', 0, 0.8, 0.05, 2],
      ['cl', 'Compliance pulmonar', 'mL/cmH₂O', 15, 130, 5, 0],
      ['ccw', 'Compliance de la pared torácica', 'mL/cmH₂O', 50, 250, 5, 0],
      ['rins', 'Resistencia inspiratoria', 'cmH₂O/L/s', 3, 40, 1, 0],
      ['rexp', 'Resistencia espiratoria', 'cmH₂O/L/s', 3, 45, 1, 0],
      ['ppl0', 'Presión pleural de reposo', 'cmH₂O', -8, 6, 0.5, 1],
      ['dp', 'Presión control (sobre PEEP)', 'cmH₂O', 5, 35, 1, 0]
    ].map(([k, l, u, min, max, step, d]) => sl[k] = slider({
      id: 'rm-' + k, l, u, min, max, step, val: B[k], d, on: x => { p[k] = x; recal(); }
    }));

    const modos = [['vcv', 'Volumen control'], ['pcv', 'Presión control']].map(([k, n], i) =>
      h('button', {
        type: 'button', 'aria-pressed': i === 0, onclick: e => {
          [...e.target.parentNode.children].forEach(b => b.setAttribute('aria-pressed', b === e.target));
          p.modo = k; recal();
        }
      }, n));
    const bDes = h('button', {
      type: 'button', 'aria-pressed': false, onclick: () => {
        p.desac = p.desac ? 0 : 1; bDes.setAttribute('aria-pressed', !!p.desac); recal();
      }
    }, 'Flujo desacelerado');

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
    nota.innerHTML = txt('*Pulmón sano.* ' + ESC[0][2]);

    v.append(fp);
    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Escenarios'), esel, nota));
    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Monitor del ventilador'),
      h('div', { class: 'row', style: 'margin-bottom:10px' },
        h('div', { class: 'esc' }, modos, bDes),
        h('button', { class: 'btn p', type: 'button', onclick: e => { a.alt(); e.target.textContent = a.on ? 'Pausa' : 'Animar'; } }, 'Animar')),
      mon, alerta));

    v.append(h('div', { class: 'grid c2' },
      h('div', { class: 'pan' }, h('h3', {}, 'Ajustes y mecánica'), h('div', { class: 'ctr' }, ctr)),
      h('div', {},
        h('div', { class: 'pan' }, h('h3', {}, 'Bucle presión-volumen'), bp,
          h('div', { class: 'key' },
            h('span', {}, h('i', { style: 'background:var(--ven)' }), 'Presión en la vía aérea'),
            h('span', {}, h('i', { style: 'background:var(--vol)' }), 'Presión transpulmonar')),
          h('p', { class: 'fn', html: txt('Cuanto más se separan las dos curvas, más de la presión se la está comiendo la *pared torácica*.') })),
        h('div', { class: 'pan' }, h('h3', {}, 'De qué está hecha la presión'), cas,
          h('div', { class: 'key' },
            h('span', {}, h('i', { style: 'background:var(--ven)' }), 'PEEP total'),
            h('span', {}, h('i', { style: 'background:var(--vol)' }), 'Elástica (distensión)'),
            h('span', {}, h('i', { style: 'background:var(--art)' }), 'Resistiva'),
            h('span', {}, h('i', { style: 'background:var(--mut)' }), 'Pared torácica'),
            h('span', {}, h('i', { style: 'background:var(--warn)' }), 'Transpulmonar')),
          h('p', { class: 'fn', html: txt('La misma meseta, leída de dos maneras: cómo la reparte el ventilador y cuánta llega de verdad al pulmón.') })))));

    v.append(h('div', { class: 'pan' }, met));

    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Presión pico alta: el diagnóstico en dos pasos'),
      h('div', { class: 'scroll' }, h('table', { class: 'stack' },
        h('thead', {}, h('tr', {}, ['Patrón', 'Qué significa', 'Causas típicas', 'Qué hacer'].map(x => h('th', {}, x)))),
        h('tbody', {}, [
          ['Pico alta, *meseta normal*', 'Problema resistivo: vía aérea o circuito', 'Tubo acodado o mordido, secreciones, broncoespasmo, tubo fino, agua en las tubuladuras', 'Aspirar, revisar el tubo, broncodilatador; bajar el flujo inspiratorio'],
          ['Pico alta, *meseta alta*', 'Problema elástico: pulmón o pared', 'Atelectasia, edema, SDRA, neumotórax, intubación bronquial, neumoperitoneo, obesidad, Trendelenburg', 'Separar pulmón de pared; reclutar y ajustar PEEP; descomprimir si hay neumotórax'],
          ['Pico y meseta *subiendo poco a poco*', 'Atrapamiento progresivo', 'Broncoespasmo, EPOC, tiempo espiratorio corto', 'Bajar frecuencia, alargar espiración, desconectar unos segundos si hay compromiso'],
          ['Presiones *bajas* de pronto', 'Fuga o desconexión', 'Desconexión, extubación, fuga del neumotaponador, circuito abierto', 'Ver el capnograma y el volumen espirado; revisar circuito y globo']
        ].map(r => h('tr', {}, r.map(c => h('td', { html: txt(c) }))))))),
      h('div', { class: 'cl' }, h('h4', {}, 'Lo que cambia bajo anestesia general'),
        UL([
          'La capacidad residual funcional cae entre un 15 y un 20 % al inducir, y más en obesos y en decúbito: por eso aparecen atelectasias en los primeros minutos.',
          'La parálisis y la posición empujan el diafragma hacia arriba: *la pared torácica se vuelve el factor limitante*, no el pulmón.',
          'Preoxigenar bien, evitar FiO₂ de 1 mantenida sin PEEP (atelectasia por reabsorción) y usar PEEP desde el inicio, no al final.',
          'Una maniobra de reclutamiento sin PEEP posterior no sirve de nada: el pulmón se vuelve a colapsar en minutos.',
          'El volumen corriente se calcula con el *peso predicho por la talla*, nunca con el peso real: 6-8 mL/kg.'
        ])),
      h('p', { class: 'ref', html: txt('Referencias: Amato et al., _NEJM_ 2015 (presión de distensión); Gattinoni et al. (potencia mecánica); Hedenstierna & Edmark (atelectasias bajo anestesia).') })
    ));

    recal();
  }

  FE._resp = { ciclo, B };
  FE.tema({
    id: 'respiratoria', titulo: 'Fisiología respiratoria', nav: 'Respiratoria',
    sub: [
      { id: 'mecanica', titulo: 'Mecánica ventilatoria', intro: 'La ecuación de movimiento en vivo: de dónde sale cada centímetro de agua de la presión pico, cómo separar el pulmón de la pared torácica y cómo nace el auto-PEEP.', render }
    ]
  });
})();
