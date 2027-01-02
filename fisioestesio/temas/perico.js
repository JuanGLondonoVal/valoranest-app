/* FisioEstesio — Pericardio, taponamiento y constricción
   Modelo biventricular con pericardio compartido (curva presión-volumen
   exponencial), circulación cerrada de 8 compartimentos, respiración y
   barorreflejo simplificado. Unidades: mmHg, mL, s. */
(function () {
  const { h, sv, num, p: P, ul: UL, txt, slider, anim, vive, escala, mets } = FE;
  const DT = 0.0004, MUESTRA = 0.004, DUR = 26, VENT = 8.6, S0 = 0.30;

  const B = {
    hr: 75, emaxL: 2.7, emaxR: 0.55, v0L: 10, v0R: 14, betaL: 0.036, betaR: 0.026,
    cas: 1.6, v0as: 610, cvs: 90, v0vs: 2880, cpa: 4.3, v0pa: 90, cpv: 8.4, v0pv: 490,
    cra: 11, v0ra: 20, cla: 9, v0la: 20, zc: 0.03,
    rsys: 1.05, rpul: 0.085, rvs: 0.020, rpv: 0.010,
    rmi: 0.006, rtr: 0.004, rao: 0.028, rpp: 0.018,
    vtot: 5200, liq: 0, v0pe: 300, kpe: 30, p0pe: 0.35, tppl: 1,
    fr: 14, vt: 0, ppl0: -4, dppl: 3.5, insp: 0.40,
    gan: 1, vaso: 1, obj: 93
  };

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

  function simular(ent) {
    const p = Object.assign({}, B, ent || {});
    const Tr = 60 / p.fr;
    let Vlv = 120, Vrv = 130, Vla = 55, Vra = 60, Vas = 760, Vpa = 160, Vpv = 560;
    let Vvs = p.vtot - (Vlv + Vrv + Vla + Vra + Vas + Vpa + Vpv);
    let S = S0, mapF = 93, sig = 0, tFase = 0;
    const n = Math.round(DUR / DT), reg = [];
    for (let i = 0; i < n; i++) {
      const t = i * DT, tr = t % Tr, u = tr / Tr;
      const hr = p.hr + 80 * (S - S0), T2 = 60 / hr;
      tFase += DT * hr / 60; if (tFase >= 1) tFase -= 1;
      const tc = tFase * T2;
      const ppl = p.vt > 0
        ? p.ppl0 + (p.vt / 500) * 7 * (u < p.insp ? u / p.insp : Math.exp(-(u - p.insp) / 0.12))
        : p.ppl0 - p.dppl * (u < p.insp ? Math.sin(Math.PI * u / p.insp) : 0);
      const e = act(tc, T2), eA = actA(tc, T2);
      const inot = 1 + 0.9 * (S - S0), rsysE = p.rsys * (1 + 1.2 * (S - S0)) * p.vaso;
      const v0vsE = p.v0vs - 1800 * (S - S0);
      const Vpe = Vlv + Vrv + Vla + Vra + p.liq;
      const pcon = Math.min(70, p.p0pe * (Math.exp(Math.max(0, Vpe - p.v0pe) / p.kpe) - 1));
      const ppe = pcon + p.tppl * ppl;
      const plv = e * p.emaxL * inot * (Vlv - p.v0L) + pasv(Vlv, p.v0L, p.betaL) + ppe;
      const prv = e * p.emaxR * inot * (Vrv - p.v0R) + pasv(Vrv, p.v0R, p.betaR) + ppe;
      const pla = (Vla - p.v0la) / p.cla + eA * 0.22 * Math.max(0, Vla - p.v0la) + ppe;
      const pra = (Vra - p.v0ra) / p.cra + eA * 0.18 * Math.max(0, Vra - p.v0ra) + ppe;
      const paA = (Vas - p.v0as) / p.cas;
      const ppa = (Vpa - p.v0pa) / p.cpa + ppl;
      const ppv = (Vpv - p.v0pv) / p.cpv + ppl;
      const pvs = (Vvs - v0vsE) / p.cvs;
      const qao = plv > paA ? (plv - paA) / p.rao : 0;
      const qpp = prv > ppa ? (prv - ppa) / p.rpp : 0;
      const qmi = pla > plv ? (pla - plv) / p.rmi : 0;
      const qtr = pra > prv ? (pra - prv) / p.rtr : 0;
      const qsys = (paA - pvs) / rsysE, qvr = (pvs - pra) / p.rvs;
      const qpul = (ppa - ppv) / p.rpul, qla = (ppv - pla) / p.rpv;
      Vlv += (qmi - qao) * DT; Vrv += (qtr - qpp) * DT;
      Vla += (qla - qmi) * DT; Vra += (qvr - qtr) * DT;
      Vas += (qao - qsys) * DT; Vvs += (qsys - qvr) * DT;
      Vpa += (qpp - qpul) * DT; Vpv += (qpul - qla) * DT;
      mapF += (paA - mapF) * DT / 1.0;
      S += (Math.min(1, Math.max(0, S0 - p.gan * 0.012 * (mapF - p.obj))) - S) * DT / 4.0;
      if (t > DUR - VENT && t >= sig) {
        sig = Math.max(sig + MUESTRA, DUR - VENT);
        reg.push({
          t: t - (DUR - VENT), plv, prv, pla, pra, paA: paA + qao * p.zc, ppa, ppe, ppl, pcon, pvs,
          Vlv, Vrv, qao, qtr, hr, S,
          ttrL: plv - ppe, ttrR: prv - ppe
        });
      }
    }
    // métricas: los picos se miden en el último ciclo respiratorio
    const sysP = [], diaP = [], t0m = reg[reg.length - 1].t - Tr;
    for (let i = 1; i < reg.length - 1; i++) {
      if (reg[i].t < t0m) continue;
      if (reg[i].paA > reg[i - 1].paA && reg[i].paA >= reg[i + 1].paA) sysP.push(reg[i].paA);
      if (reg[i].paA < reg[i - 1].paA && reg[i].paA <= reg[i + 1].paA) diaP.push(reg[i].paA);
    }
    const med = a => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
    let q = 0; for (const x of reg) q += x.qao * MUESTRA;
    const dur = reg[reg.length - 1].t - reg[0].t;
    const sbp = Math.max(...sysP), sbpMin = Math.min(...sysP);
    const vmin = a => Math.min(...reg.map(a)), vmax = a => Math.max(...reg.map(a));
    return {
      p, reg, Tr,
      m: {
        sbp, dbp: Math.min(...diaP), map: med(reg.map(x => x.paA)),
        pp: sbp - sbpMin, ppPct: 100 * (sbp - sbpMin) / sbp,
        co: q / dur * 60 / 1000, hr: med(reg.map(x => x.hr)), simp: med(reg.map(x => x.S)) * 100,
        pra: med(reg.map(x => x.pra)), ppe: med(reg.map(x => x.ppe)), pcon: med(reg.map(x => x.pcon)),
        pla: med(reg.map(x => x.pla)), paps: vmax(x => x.ppa), papd: vmin(x => x.ppa),
        edvL: vmax(x => x.Vlv), esvL: vmin(x => x.Vlv), edvR: vmax(x => x.Vrv),
        ttrR: vmin(x => x.ttrR), liq: p.liq,
        // variación respiratoria del volumen telediastólico de cada ventrículo
        swingL: 100 * (vmax(x => x.Vlv) - (() => { let mn = 1e9; for (const r of reg) if (r.Vlv > 0) mn = Math.min(mn, r.Vlv); return mn; })()) / vmax(x => x.Vlv)
      }
    };
  }

  const ESC = [
    ['Pericardio normal', {}, 'El pericardio normal está casi vacío (15-50 mL de líquido) y tiene una reserva de volumen generosa: las cámaras se llenan sin estorbarse. La presión pericárdica sigue a la pleural y es ligeramente negativa.'],
    ['Derrame crónico lento', { liq: 450, v0pe: 700, kpe: 55 }, 'Medio litro de derrame *sin* taponamiento: el pericardio ha tenido meses para estirarse, así que sigue en la parte plana de su curva. El volumen importa menos que la velocidad con que se acumula.'],
    ['Taponamiento moderado', { liq: 180 }, 'Menos de 200 mL acumulados deprisa bastan para llevar al pericardio a la parte empinada de su curva. Aparece el pulso paradójico, sube la presión venosa y la taquicardia sostiene el gasto.'],
    ['Taponamiento severo', { liq: 300 }, 'Igualación de las presiones diastólicas: pericardio, aurícula derecha, ventrículo derecho y capilar pulmonar convergen. El gasto cae y el paciente vive de la taquicardia y de la vasoconstricción.'],
    ['Taponamiento + hipovolemia', { liq: 260, vtot: 4600 }, '*Taponamiento de baja presión*: el paciente deshidratado o sangrante no alcanza presiones venosas altas, así que la presión venosa yugular puede parecer normal. La ecografía manda sobre la clínica.'],
    ['Taponamiento + inducción anestésica', { liq: 260, gan: 0.25, vaso: 0.72 }, 'Lo mismo, pero quitando la respuesta simpática y añadiendo vasodilatación: *este es el paro cardiaco en la inducción*. Por eso se drena con anestesia local y el paciente despierto y respirando espontáneamente siempre que se pueda.'],
    ['Taponamiento + presión positiva', { liq: 260, vt: 600, ppl0: -1 }, 'La ventilación con presión positiva sube la presión intratorácica durante la inspiración y reduce el gradiente de retorno venoso, que ya era el factor limitante. Si hay que ventilar: volúmenes bajos, PEEP mínima y drenaje cuanto antes.'],
    ['Taponamiento tratado con volumen', { liq: 280, vtot: 5900 }, 'Cargar volumen sube la presión de llenado por encima de la pericárdica y recupera *algo* de gasto. Fíjate en cuánto: el efecto es modesto y a costa de una presión venosa de 20 mmHg. Es un puente mientras llega el drenaje, no un tratamiento.'],
    ['Pericarditis constrictiva', { v0pe: 260, kpe: 12, p0pe: 0.4, tppl: 0.25, vtot: 6100 }, 'Presiones de llenado altas (PVC 13, aurícula izquierda 16) con gasto y presión arterial casi normales y sin pulso paradójico. Sin líquido, pero con una coraza rígida que además aísla al corazón de la presión pleural. El llenado precoz es rápido y se frena de golpe (*dip-plateau*), y en inspiración el gradiente hacia el ventrículo izquierdo cae mientras el derecho se llena más: discordancia e interdependencia extremas.']
  ];

  /* ---- trazados ---- */
  function trazos() {
    const W = 760, H = 430, x0 = 58, x1 = 746;
    const g = sv('svg', { class: 'fig', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Presión arterial, presión venosa central, presión pleural y volúmenes ventriculares' });
    const mk = (t, a, pa) => { const e = sv(t, a); (pa || g).append(e); return e; };
    const yA = escala(0, 160, 150, 22), yV = escala(-8, 26, 250, 172), yP = escala(-16, 26, 330, 272), yX = escala(0, 180, 418, 352);
    const bandas = [[22, 150, 'Presión arterial (mmHg)'], [172, 250, 'Presiones de llenado (mmHg)'],
      [272, 330, 'Presión pleural y pericárdica (mmHg)'], [352, 418, 'Volumen ventricular (mL)']];
    bandas.forEach(([a, b, t]) => {
      mk('line', { x1: x0, y1: b, x2: x1, y2: b, stroke: 'var(--line)' });
      mk('text', { x: x0, y: a - 5, fill: 'var(--mut)', 'font-size': 12 }).append(document.createTextNode(t));
    });
    [50, 100, 150].forEach(v => {
      mk('line', { x1: x0, y1: yA(v), x2: x1, y2: yA(v), stroke: 'var(--line)', opacity: .28 });
      mk('text', { x: x0 - 6, y: yA(v) + 4, fill: 'var(--mut)', 'font-size': 10.5, 'text-anchor': 'end' }).append(document.createTextNode(v));
    });
    [0, 10, 20].forEach(v => {
      mk('line', { x1: x0, y1: yP(v), x2: x1, y2: yP(v), stroke: 'var(--line)', opacity: .22 });
      mk('text', { x: x0 - 6, y: yP(v) + 4, fill: 'var(--mut)', 'font-size': 10.5, 'text-anchor': 'end' }).append(document.createTextNode(v));
    });
    [0, 10, 20].forEach(v => {
      mk('line', { x1: x0, y1: yV(v), x2: x1, y2: yV(v), stroke: 'var(--line)', opacity: .28 });
      mk('text', { x: x0 - 6, y: yV(v) + 4, fill: 'var(--mut)', 'font-size': 10.5, 'text-anchor': 'end' }).append(document.createTextNode(v));
    });
    [0, 100].forEach(v => mk('text', { x: x0 - 6, y: yX(v) + 4, fill: 'var(--mut)', 'font-size': 10.5, 'text-anchor': 'end' }).append(document.createTextNode(v)));
    const gI = mk('g', {});
    const cA = mk('path', { fill: 'none', stroke: 'var(--art)', 'stroke-width': 2 });
    const cRA = mk('path', { fill: 'none', stroke: 'var(--ven)', 'stroke-width': 2 });
    const cLA = mk('path', { fill: 'none', stroke: 'var(--vol)', 'stroke-width': 1.8 });
    const cPE = mk('path', { fill: 'none', stroke: 'var(--warn)', 'stroke-width': 2, 'stroke-dasharray': '5 3' });
    const cPpe = mk('path', { fill: 'none', stroke: 'var(--warn)', 'stroke-width': 2 });
    const cPpl = mk('path', { fill: 'none', stroke: 'var(--mut)', 'stroke-width': 1.8 });
    const cVL = mk('path', { fill: 'none', stroke: 'var(--vol)', 'stroke-width': 2 });
    const cVR = mk('path', { fill: 'none', stroke: 'var(--ven)', 'stroke-width': 2 });
    const lMax = mk('line', { stroke: 'var(--ink)', 'stroke-dasharray': '3 3', opacity: .7 });
    const lMin = mk('line', { stroke: 'var(--ink)', 'stroke-dasharray': '3 3', opacity: .7 });
    const lPP = mk('text', { fill: 'var(--ink)', 'font-size': 11.5 });
    const cur = mk('line', { y1: 22, y2: 418, stroke: 'var(--ink)', 'stroke-width': 1.3, opacity: .7 });

    g.pinta = s => {
      const r = s.reg, n = r.length, x = escala(0, r[n - 1].t, x0, x1);
      const lin = (f, y) => { let d = ''; for (let i = 0; i < n; i++) d += (d ? 'L' : 'M') + x(r[i].t).toFixed(1) + ' ' + y(f(r[i])).toFixed(1); return d; };
      const cl = (v, a, b) => Math.min(b, Math.max(a, v));
      cA.setAttribute('d', lin(z => cl(z.paA, 0, 160), yA));
      cRA.setAttribute('d', lin(z => cl(z.pra, -8, 26), yV));
      cLA.setAttribute('d', lin(z => cl(z.pla, -8, 26), yV));
      cPE.setAttribute('d', lin(z => cl(z.ppe, -8, 26), yV));
      cPpe.setAttribute('d', lin(z => cl(z.ppe, -16, 26), yP));
      cPpl.setAttribute('d', lin(z => cl(z.ppl, -16, 26), yP));
      cVL.setAttribute('d', lin(z => cl(z.Vlv, 0, 180), yX));
      cVR.setAttribute('d', lin(z => cl(z.Vrv, 0, 180), yX));
      lMax.setAttribute('x1', x0); lMax.setAttribute('x2', x1);
      lMax.setAttribute('y1', yA(s.m.sbp)); lMax.setAttribute('y2', yA(s.m.sbp));
      const mn = s.m.sbp - s.m.pp;
      lMin.setAttribute('x1', x0); lMin.setAttribute('x2', x1);
      lMin.setAttribute('y1', yA(mn)); lMin.setAttribute('y2', yA(mn));
      lPP.setAttribute('x', x0 + 6); lPP.setAttribute('y', yA(s.m.sbp) - 5);
      lPP.textContent = 'pulso paradójico ' + num(s.m.pp, 0) + ' mmHg';
      // bandas de inspiración
      gI.textContent = '';
      const esp = s.p.vt > 0;
      const f0 = ((26 - VENT) % s.Tr) / s.Tr;
      for (let k = 0; k * s.Tr < r[n - 1].t + s.Tr; k++) {
        const a = (k - f0) * s.Tr, b = a + s.Tr * s.p.insp;
        if (b < 0) continue;
        if (a > r[n - 1].t) break;
        mk('rect', {
          x: x(Math.max(0, a)), y: 22, width: Math.max(1, x(Math.min(b, r[n - 1].t)) - x(Math.max(0, a))), height: 396,
          fill: esp ? 'var(--warn)' : 'var(--ven)', opacity: .07
        }, gI);
        mk('text', { x: x(Math.max(0, a)) + 4, y: 34, fill: 'var(--mut)', 'font-size': 10.5 }, gI)
          .append(document.createTextNode(esp ? 'insuflación' : 'inspiración'));
      }
      g.mueve = t => { const q = x(t % r[n - 1].t); cur.setAttribute('x1', q); cur.setAttribute('x2', q); };
      g.mueve(0);
    };
    return g;
  }

  /* ---- corte con pericardio ---- */
  function corte() {
    const g = sv('svg', { class: 'fig', viewBox: '0 0 340 300', role: 'img', 'aria-label': 'Corte del corazón dentro del pericardio' });
    const mk = (t, a) => { const e = sv(t, a); g.append(e); return e; };
    const liq = mk('ellipse', { fill: 'var(--ven)', 'fill-opacity': .22, stroke: 'none' });
    const sac = mk('ellipse', { fill: 'none', stroke: 'var(--warn)', 'stroke-width': 2.5 });
    const vdB = mk('path', { fill: 'var(--pan)', stroke: 'none' });
    const viB = mk('path', { fill: 'var(--pan)', stroke: 'none' });
    const vd = mk('path', { fill: 'var(--ven)', 'fill-opacity': .32, stroke: 'var(--ven)', 'stroke-width': 2 });
    const vi = mk('path', { fill: 'var(--warn)', 'fill-opacity': .30, stroke: 'var(--warn)', 'stroke-width': 2 });
    const sep = mk('path', { fill: 'none', stroke: 'var(--ink)', 'stroke-width': 2.5, opacity: .85 });
    const lVD = mk('text', { fill: 'var(--ven)', 'font-size': 12.5, 'text-anchor': 'middle' });
    const lVI = mk('text', { fill: 'var(--warn)', 'font-size': 12.5, 'text-anchor': 'middle' });
    const lCol = mk('text', { x: 170, y: 26, fill: 'var(--art)', 'font-size': 12, 'text-anchor': 'middle' });
    const lLiq = mk('text', { x: 170, y: 288, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'middle' });
    g.pinta = (s, i) => {
      const r = s.reg[i], m = s.m, cy = 150;
      const rl = 56 * Math.cbrt(Math.max(18, r.Vlv) / 120);
      const anc = 88 * Math.cbrt(Math.max(18, r.Vrv) / 150);
      const hueco = 3 + s.p.liq * 0.075;
      const izq = -anc, der = rl, cx = 178 - (izq + der) / 2 * 0 - 0;
      const x0 = 186;                                   // plano del tabique
      const rx = (der - izq) / 2 + hueco, ry = Math.max(rl, anc * 0.78) + hueco;
      const cxs = x0 + (izq + der) / 2;
      sac.setAttribute('cx', cxs); sac.setAttribute('cy', cy);
      sac.setAttribute('rx', rx); sac.setAttribute('ry', ry);
      liq.setAttribute('cx', cxs); liq.setAttribute('cy', cy);
      liq.setAttribute('rx', rx - 1.5); liq.setAttribute('ry', ry - 1.5);
      liq.setAttribute('fill-opacity', (0.06 + Math.min(.34, s.p.liq / 800)).toFixed(3));
      const arriba = `${x0} ${cy - rl}`, abajo = `${x0} ${cy + rl}`;
      const septo = `Q${x0 - 16} ${cy} ${x0} ${cy + rl}`;
      const dVI = `M${arriba} A${rl} ${rl} 0 0 1 ${abajo} ${septo.replace('Q', 'Q')} Z`;
      const dVI2 = `M${arriba} A${rl} ${rl} 0 0 1 ${abajo} Q${x0 - 16} ${cy} ${x0} ${cy - rl} Z`;
      const dVD = `M${arriba} ${septo} Q${x0 - anc * 2} ${cy} ${x0} ${cy - rl} Z`;
      viB.setAttribute('d', dVI2); vi.setAttribute('d', dVI2);
      vdB.setAttribute('d', dVD); vd.setAttribute('d', dVD);
      sep.setAttribute('d', `M${arriba} ${septo}`);
      lVI.setAttribute('x', x0 + rl * 0.45); lVI.setAttribute('y', cy + 4);
      lVD.setAttribute('x', x0 - anc * 0.62); lVD.setAttribute('y', cy + 4);
      lVI.textContent = 'VI'; lVD.textContent = 'VD';
      const colapso = r.ttrR < 0;
      vd.setAttribute('stroke', colapso ? 'var(--art)' : 'var(--ven)');
      lCol.textContent = colapso ? 'colapso diastólico del ventrículo derecho' : '';
      lLiq.textContent = s.p.liq > 5
        ? num(s.p.liq, 0) + ' mL de derrame · presión pericárdica ' + num(m.pcon, 0) + ' mmHg'
        : 'sin derrame · presión de contacto ' + num(m.pcon, 1) + ' mmHg';
    };
    return g;
  }

  function render(v) {
    let par = Object.assign({}, B), s = simular(par), t = 0;
    const tr = trazos(), co = corte();
    const met = mets([
      { l: 'Presión arterial', u: 'mmHg', f: x => num(x.sbp, 0) + '/' + num(x.dbp, 0) },
      { l: 'Pulso paradójico', u: 'mmHg', f: x => x.pp, dec: 0 },
      { l: 'Gasto cardiaco', u: 'L/min', f: x => x.co, dec: 1 },
      { l: 'Frecuencia cardiaca', u: 'lpm', f: x => x.hr, dec: 0 },
      { l: 'Presión venosa central', u: 'mmHg', f: x => x.pra, dec: 0 },
      { l: 'Presión pericárdica', u: 'mmHg', f: x => x.ppe, dec: 0 },
      { l: 'Presión auricular izquierda', u: 'mmHg', f: x => x.pla, dec: 0 },
      { l: 'Presión pulmonar', u: 'mmHg', f: x => num(x.paps, 0) + '/' + num(x.papd, 0) },
      { l: 'Volumen telediastólico del VI', u: 'mL', f: x => x.edvL, dec: 0 },
      { l: 'Volumen telediastólico del VD', u: 'mL', f: x => x.edvR, dec: 0 },
      { l: 'Presión transmural mínima del VD', u: 'mmHg', f: x => x.ttrR, dec: 1 },
      { l: 'Actividad simpática', u: '%', f: x => x.simp, dec: 0 }
    ]);
    const nota = h('div', { class: 'note' }), alerta = h('div', { class: 'note' });

    const fp = FE.panelFormulas(
      ['líquido en el saco', '*presión pericárdica*', 'menos presión transmural', 'menos llenado', 'menos volumen sistólico', 'taquicardia y vasoconstricción'],
      [
        { n: 'Presión transmural: la que de verdad llena', f: 'P transmural = P intracavitaria − P pericárdica',
          d: [['P intracavitaria', 'lo que mide el catéter'], ['P pericárdica', '≈ pleural si el saco no está tenso']],
          v: x => 'VD: transmural mínima ' + num(x.ttrR, 1) + ' mmHg (pericárdica ' + num(x.ppe, 0) + ')',
          nota: 'Una PVC de 18 con presión pericárdica de 17 es una precarga *nula*. El número del monitor engaña: lo que estira la fibra es la diferencia.' },
        { n: 'Curva presión-volumen del pericardio', f: 'P ≈ P₀ × (e^(ΔV/k) − 1)',
          d: [['reserva de volumen', 'la parte plana de la curva']],
          v: x => num(x.liq, 0) + ' mL de derrame → presión de contacto ' + num(x.pcon, 1) + ' mmHg',
          nota: 'Es exponencial: 100 mL rápidos pueden taponar y 800 mL lentos pueden no hacerlo. Lo decisivo es dónde estás en la curva, no el volumen absoluto.' },
        { n: 'Retorno venoso', f: 'Q = (Pms − PAD) / R venosa',
          v: x => 'PVC ' + num(x.pra, 0) + ' mmHg · gasto ' + num(x.co, 1) + ' L/min',
          nota: 'El taponamiento sube la PAD y estrangula el gradiente. Todo lo que suba más la PAD (presión positiva, PEEP) o baje la Pms (vasodilatación, hipovolemia) empeora el cuadro de golpe.' },
        { n: 'Pulso paradójico', f: 'PAS espiratoria − PAS inspiratoria > 10 mmHg',
          d: [['mecanismo', 'interdependencia ventricular con pericardio lleno']],
          v: x => num(x.pp, 0) + ' mmHg (' + num(x.ppPct, 0) + ' % de la sistólica)',
          nota: 'No es una paradoja: es la exageración de un fenómeno normal. En inspiración el VD se llena más, el tabique se desplaza y el VI se llena menos. Falta si hay hipovolemia extrema, insuficiencia aórtica o comunicación interauricular.' },
        { n: 'Igualación de presiones diastólicas', f: 'P pericárdica ≈ PAD ≈ PTD del VD ≈ presión capilar pulmonar',
          v: x => 'pericárdica ' + num(x.ppe, 0) + ' · PVC ' + num(x.pra, 0) + ' · aurícula izquierda ' + num(x.pla, 0) + ' · PAP diastólica ' + num(x.papd, 0),
          nota: 'Cuando las cuatro cifras convergen en 5 mmHg, el diagnóstico hemodinámico es taponamiento.' },
        { n: 'Interdependencia ventricular', f: 'Volumen total intrapericárdico constante: lo que gana uno lo pierde el otro',
          v: x => 'VTD del VI ' + num(x.edvL, 0) + ' mL · VTD del VD ' + num(x.edvR, 0) + ' mL',
          nota: 'Con el pericardio tenso, los dos ventrículos comparten un espacio fijo: la interdependencia deja de ser un matiz y pasa a gobernar la hemodinámica.' },
        { n: 'Ventilación con presión positiva', f: 'Retorno venoso ∝ Pms − (PAD + ΔP intratorácica)',
          nota: 'La inducción con ventilación mecánica combina tres golpes: vasodilatación (baja Pms), pérdida del tono simpático (baja frecuencia y contractilidad) y presión positiva (sube la PAD). Es la razón de drenar antes de inducir.' }
      ],
      'Modelo biventricular con pericardio compartido y barorreflejo.');

    function recal() {
      s = simular(par); tr.pinta(s); met.pinta(s.m); fp.pinta(s.m); co.pinta(s, 0);
      const m = s.m, av = [];
      if (m.pp > 10) av.push('pulso paradójico de ' + num(m.pp, 0) + ' mmHg');
      if (Math.abs(m.pra - m.ppe) < 3 && m.ppe > 5) av.push('igualación de presiones diastólicas en ' + num(m.pra, 0) + ' mmHg');
      if (m.ttrR < 0) av.push('presión transmural del VD negativa en diástole (colapso)');
      if (m.co < 3.2) av.push('gasto de ' + num(m.co, 1) + ' L/min');
      if (av.length) {
        alerta.style.borderColor = m.co < 2.5 ? 'var(--art)' : 'var(--warn)';
        alerta.innerHTML = txt('*Fisiología de taponamiento:* ' + av.join('; ') + '. La frecuencia (' + num(m.hr, 0) + ' lpm) y la actividad simpática (' + num(m.simp, 0) + ' %) son lo que sostiene la presión.');
      } else {
        alerta.style.borderColor = 'var(--vol)';
        alerta.innerHTML = txt('Sin compromiso hemodinámico: pulso paradójico de ' + num(m.pp, 0) + ' mmHg y gasto de ' + num(m.co, 1) + ' L/min.');
      }
    }
    const a = vive(anim(dt => {
      const T = s.reg[s.reg.length - 1].t;
      t = (t + dt * 0.5) % T;
      tr.mueve(t); co.pinta(s, Math.min(s.reg.length - 1, Math.round(t / MUESTRA)));
    }));
    const play = h('button', { class: 'btn p', type: 'button', onclick: () => { a.alt(); play.textContent = a.on ? '⏸ Pausar' : '▶ Animar'; } }, a.lento ? '▶ Animar' : '⏸ Pausar');

    const sl = {};
    const ctr = [
      ['liq', 'Líquido en el pericardio', 'mL', 0, 500, 10, 0],
      ['v0pe', 'Reserva de volumen del pericardio', 'mL', 280, 760, 10, 0],
      ['kpe', 'Distensibilidad del saco', 'mL por e', 6, 60, 1, 0],
      ['vtot', 'Volemia', 'mL', 4400, 6000, 50, 0],
      ['gan', 'Reflejo simpático (1 = despierto)', '× normal', 0, 1.3, 0.05, 2],
      ['vaso', 'Tono vascular (anestesia lo baja)', '× normal', 0.6, 1.3, 0.02, 2],
      ['vt', 'Volumen corriente (0 = espontánea)', 'mL', 0, 800, 50, 0],
      ['hr', 'Frecuencia cardiaca de base', 'lpm', 50, 130, 1, 0]
    ].map(([k, l, u, min, max, step, d]) => sl[k] = slider({
      id: 'pe-' + k, l, u, min, max, step, val: B[k], d, on: z => { par[k] = z; recal(); }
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
    nota.innerHTML = txt('*Pericardio normal.* ' + ESC[0][2]);

    v.append(fp);
    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Escenarios'), esel, nota,
      h('div', { class: 'row', style: 'margin-top:12px' }, play,
        h('button', {
          class: 'btn', type: 'button', onclick: () => {
            par = Object.assign({}, B); bs.forEach((z, j) => z.setAttribute('aria-pressed', j === 0));
            for (const k in sl) sl[k].set(par[k]); nota.innerHTML = txt('*Pericardio normal.* ' + ESC[0][2]); recal();
          }
        }, 'Volver a normal'))));

    v.append(h('div', { class: 'pan' }, tr,
      h('div', { class: 'key' },
        h('span', {}, h('i', { style: 'background:var(--art)' }), 'Presión arterial'),
        h('span', {}, h('i', { style: 'background:var(--ven)' }), 'PVC / volumen del VD'),
        h('span', {}, h('i', { style: 'background:var(--vol)' }), 'Aurícula izquierda / volumen del VI'),
        h('span', {}, h('i', { style: 'background:var(--warn)' }), 'Presión pericárdica'),
        h('span', {}, h('i', { style: 'background:var(--mut)' }), 'Presión pleural'))));

    v.append(h('div', { class: 'grid c2' },
      h('div', { class: 'pan' }, co, alerta),
      h('div', { class: 'pan' }, h('h3', {}, 'Resultado'), met)));

    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Palancas'), h('div', { class: 'ctr' }, ctr)));

    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Lo que hay que tener decidido antes de inducir'),
      UL([
        '*Drenar antes de dormir* siempre que sea posible: anestesia local, paciente sentado, respiración espontánea. La inducción retira de golpe los tres pilares que sostienen a este paciente.',
        '*Los tres pilares*: precarga alta, frecuencia rápida y tono simpático. No corrijas la taquicardia: es terapéutica.',
        '*Volumen antes y durante*: sube la Pms y recupera parte del gradiente de retorno venoso, aunque el efecto sea modesto y transitorio.',
        '*Evita la presión positiva* hasta tener el drenaje puesto; si hay que ventilar, volúmenes bajos, frecuencia alta y PEEP mínima.',
        '*Ketamina o etomidato* a dosis reducidas, con vasopresor preparado y el cirujano con el campo listo y las manos lavadas.',
        '*Después del drenaje*, vigila la descompresión: puede aparecer edema pulmonar y disfunción ventricular transitoria por aumento brusco de la precarga sobre ventrículos desacostumbrados.'
      ]),
      h('div', { class: 'cl' }, h('h4', {}, 'Taponamiento frente a constricción'),
        h('div', { class: 'scroll' }, h('table', { class: 'stack' },
          h('thead', {}, h('tr', {}, ['Rasgo', 'Taponamiento', 'Constricción'].map(x => h('th', {}, x)))),
          h('tbody', {}, [
            ['Curva de la PVC', 'Descenso x conservado, *descenso y ausente*', 'Descenso y profundo (*dip-plateau*)'],
            ['Llenado ventricular', 'Restringido durante toda la diástole', 'Rápido al principio, frenado de golpe'],
            ['Signo de Kussmaul', 'Ausente', 'Presente'],
            ['Pulso paradójico', 'Característico y marcado', 'Menos frecuente'],
            ['Presión pleural', 'Se transmite al pericardio', 'No se transmite: de ahí la discordancia'],
            ['Tratamiento', 'Drenaje urgente', 'Pericardiectomía programada']
          ].map(r => h('tr', {}, r.map(c => h('td', { html: txt(c) })))))))),
      h('p', { class: 'ref', html: txt('Modelo docente: dos ventrículos de elastancia variable dentro de un pericardio con curva presión-volumen exponencial, circulación cerrada de ocho compartimentos, respiración y barorreflejo simplificado. Referencias: Spodick, _N Engl J Med_ 2003 (taponamiento); Reddy & Shabetai, _Am J Cardiol_ (pulso paradójico); Santamore & Dell\'Italia (interdependencia ventricular).') })
    ));

    recal();
    if (!a.lento) a.play();
  }

  FE._peri = { simular, B };
  FE.subtema('cardiaca', {
    id: 'pericardio', titulo: 'Pericardio y taponamiento',
    intro: 'Qué pasa cuando el corazón deja de tener sitio: presión transmural, interdependencia ventricular, pulso paradójico y por qué la inducción anestésica puede ser letal.',
    render
  }, 6);
})();
