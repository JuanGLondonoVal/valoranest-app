/* FisioEstesio — Valvulopatías sobre el bucle presión-volumen
   Ventrículo izquierdo de elastancia variable + aurícula izquierda compliante +
   Windkessel de 3 elementos. Las válvulas se modelan como orificios (Gorlin):
   Q = 44,3 · área · √ΔP para el flujo anterógrado y para la regurgitación. */
(function () {
  const { h, sv, num, p: P, ul: UL, txt, slider, anim, vive, escala, mets } = FE;
  const DT = 0.0005, LAT = 22, MUESTRA = 0.002, K = 44.3;

  const BAS = {
    hr: 72, emax: 2.6, beta: 0.030, v0: 10, rsvr: 1.05, ca: 1.5, zc: 0.033,
    ppv: 9.6, cla: 9, v0la: 15, emaxla: 0.22, rpv: 0.04, pra: 3,
    ava: 4.5, mva: 5, eroa: 0, erom: 0     // áreas en cm²
  };

  const sistole = T => Math.min(0.45 * T, 0.16 + 0.2 * T);
  function act(t, T) {
    const d = 0.04, Ts = sistole(T);
    let x = t - d; if (x < 0) x += T;
    if (x >= Ts) return 0;
    const Tc = Ts * 0.62;
    return x < Tc ? 0.5 * (1 - Math.cos(Math.PI * x / Tc))
      : 0.5 * (1 + Math.cos(Math.PI * (x - Tc) / (Ts - Tc)));
  }
  function actA(t, T) {           // contracción auricular al final de la diástole
    const Ta = 0.11, ini = T - 0.15;
    if (t < ini || t > ini + Ta) return 0;
    return 0.5 * (1 - Math.cos(2 * Math.PI * (t - ini) / Ta));
  }
  const pdias = (V, p) => 0.3 * (Math.exp(p.beta * Math.max(0, V - p.v0)) - 1);
  const plvP = (V, e, p) => e * p.emax * (V - p.v0) + (1 - e) * pdias(V, p);
  const plaP = (V, e, p) => (V - p.v0la) / p.cla + e * p.emaxla * Math.max(0, V - p.v0la);

  // flujo por un orificio con impedancia en serie: zc·Q + (Q/(K·A))² = ΔP
  function orificio(dp, area, zc) {
    if (dp <= 0 || area <= 0) return 0;
    const k = 1 / Math.pow(K * area, 2);
    if (!zc) return K * area * Math.sqrt(dp);
    return (-zc + Math.sqrt(zc * zc + 4 * k * dp)) / (2 * k);
  }

  function simular(ent) {
    const p = Object.assign({}, BAS, ent || {});
    const T = 60 / p.hr, pasos = Math.round(T / DT);
    let V = 130, Vla = 70, Pao = 90, reg = null;

    for (let lat = 0; lat < LAT; lat++) {
      const ult = lat === LAT - 1;
      if (ult) reg = { t: [], plv: [], pao: [], pla: [], v: [], vla: [], qa: [], qm: [], qar: [], qmr: [] };
      let sig = 0, dpdt = 0;
      for (let i = 0; i < pasos; i++) {
        const t = i * DT, e = act(t, T), eA = actA(t, T);
        const Plv = plvP(V, e, p), Pla = plaP(Vla, eA, p);
        const Qm = orificio(Pla - Plv, p.mva, 0);
        const Qmr = orificio(Plv - Pla, p.erom, 0);
        const Qa = orificio(Plv - Pao, p.ava, p.zc);
        const Qar = orificio(Pao - Plv, p.eroa, 0);
        const Qout = (Pao - p.pra) / p.rsvr;
        const Qpv = (p.ppv - Pla) / p.rpv;
        const Vn = V + (Qm + Qar - Qa - Qmr) * DT;
        const Vlan = Vla + (Qpv + Qmr - Qm) * DT;
        const Pn = Pao + (Qa - Qout - Qar) * DT / p.ca;
        if (ult) {
          const dp = (plvP(Vn, act(t + DT, T), p) - Plv) / DT;
          if (dp > dpdt) dpdt = dp;
          if (t >= sig) {
            sig += MUESTRA;
            reg.t.push(t); reg.plv.push(Plv); reg.pao.push(Pao + Qa * p.zc); reg.pla.push(Pla);
            reg.v.push(V); reg.vla.push(Vla); reg.qa.push(Qa); reg.qm.push(Qm);
            reg.qar.push(Qar); reg.qmr.push(Qmr);
          }
        }
        V = Math.max(p.v0 + 0.5, Vn); Vla = Math.max(p.v0la + 0.5, Vlan); Pao = Math.max(1, Pn);
      }
      if (ult) reg.dpdt = dpdt;
    }

    const r = reg, n = r.t.length, dt = T / n;
    // el volumen telediastólico se mide al cerrarse la mitral, no en el máximo
    // (en la insuficiencia aórtica el ventrículo sigue llenándose durante la contracción isovolumétrica)
    let iMc = 0;
    for (let i = 0; i < n; i++) if (r.qm[i] > 1) iMc = i;
    const edv = r.v[iMc], esv = Math.min(...r.v), svTot = Math.max(...r.v) - esv;
    let vAnt = 0, vRegA = 0, vRegM = 0, gaSum = 0, gaN = 0, gmSum = 0, gmN = 0, gaMax = 0;
    for (let i = 0; i < n; i++) {
      vAnt += r.qa[i] * dt; vRegA += r.qar[i] * dt; vRegM += r.qmr[i] * dt;
      if (r.qa[i] > 1) { gaSum += r.plv[i] - r.pao[i]; gaN++; gaMax = Math.max(gaMax, r.plv[i] - r.pao[i]); }
      if (r.qm[i] > 1) { gmSum += r.pla[i] - r.plv[i]; gmN++; }
    }
    const svNeto = vAnt - vRegA;
    const co = svNeto * p.hr / 1000;
    const sbp = Math.max(...r.pao), dbp = Math.min(...r.pao);
    const map = r.pao.reduce((a, b) => a + b, 0) / n;
    const plaMed = r.pla.reduce((a, b) => a + b, 0) / n, plaMax = Math.max(...r.pla);
    const iEsv = r.v.indexOf(esv);
    let sw = 0;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; sw += (r.v[i] - r.v[j]) * (r.plv[i] + r.plv[j]) / 2; }
    return {
      p, T, reg: r,
      m: {
        edv, esv, sv: svTot, svNeto, co, ef: 100 * svTot / edv, efNeta: 100 * svNeto / edv,
        sbp, dbp, map, edp: r.plv[iMc], esp: r.plv[iEsv], plaMed, plaMax,
        gradA: gaN ? gaSum / gaN : 0, gradAmax: gaMax, gradM: gmN ? gmSum / gmN : 0,
        regA: vRegA, regM: vRegM,
        fraccA: vAnt > 0 ? 100 * vRegA / vAnt : 0,
        fraccM: svTot > 0 ? 100 * vRegM / svTot : 0,
        dpdt: r.dpdt, sw: Math.abs(sw), ea: r.plv[iEsv] / Math.max(1, svTot), ees: p.emax,
        ppc: dbp - r.plv[iMc], tdias: (T - sistole(T)) * p.hr, rpp: sbp * p.hr / 1000,
        ava: p.ava, mva: p.mva
      }
    };
  }

  const ESC = [
    ['Válvulas normales', {}, 'Bucle de referencia: contracción isovolumétrica vertical, eyección, relajación isovolumétrica y llenado. Cada lesión deforma una de esas cuatro paredes.'],
    ['Estenosis aórtica severa', { ava: 0.9, emax: 4.5, beta: 0.05, ppv: 14, rsvr: 1.2 }, 'El VI genera una presión muy superior a la aórtica: el bucle se hace *alto y estrecho*. La hipertrofia concéntrica mantiene el gasto a costa de una presión de llenado alta y un miocardio dependiente de la patada auricular, de la precarga y del ritmo sinusal.'],
    ['Estenosis aórtica + taquicardia', { ava: 0.9, emax: 4.5, beta: 0.05, ppv: 14, rsvr: 1.2, hr: 120 }, 'El gradiente sube (va con el cuadrado del flujo) y el volumen sistólico cae. Mira el tiempo diastólico por minuto: es el que alimenta un ventrículo hipertrófico que consume más. La taquicardia es la peor noticia en una estenosis aórtica severa.'],
    ['Estenosis aórtica + hipotensión', { ava: 0.9, emax: 4.5, beta: 0.05, ppv: 14, rsvr: 0.62 }, '*Espiral de la muerte*: la caída de la resistencia reduce la presión de perfusión coronaria del ventrículo hipertrófico, que se isquemia, pierde fuerza, baja más el gasto y la presión. En estenosis aórtica severa la vasodilatación no se negocia: fenilefrina temprana.'],
    ['Insuficiencia aórtica crónica', { eroa: 0.28, v0: 25, emax: 2.4, beta: 0.023, rsvr: 0.85, ppv: 8 }, 'El ventrículo dilatado acepta el volumen regurgitante con presiones de llenado todavía normales: bucle *ancho y desplazado a la derecha*, sin verdadera relajación isovolumétrica. La presión diastólica baja y la presión de pulso se amplía.'],
    ['Insuficiencia aórtica aguda', { eroa: 0.30, beta: 0.045, rsvr: 1.15, hr: 110, ppv: 12 }, 'Mismo volumen regurgitante en un ventrículo *no dilatado*: la presión telediastólica se dispara, el llenado se interrumpe antes de tiempo y aparece edema pulmonar. Mantener taquicardia relativa y evitar el vasoconstrictor puro; es una urgencia quirúrgica.'],
    ['Estenosis mitral', { mva: 0.9, ppv: 18, emax: 2.4, hr: 80 }, 'La obstrucción está *antes* del ventrículo: bucle pequeño, con presión auricular izquierda alta y gradiente transmitral mantenido toda la diástole. El gasto depende del tiempo de llenado.'],
    ['Estenosis mitral + fibrilación rápida', { mva: 0.9, ppv: 22, emax: 2.2, hr: 130, emaxla: 0, rsvr: 0.95 }, 'Se pierde la patada auricular y se acorta la diástole: el gradiente sube, el llenado cae y la presión auricular se dispara. El tratamiento es frenar la frecuencia, no cargar volumen.'],
    ['Insuficiencia mitral crónica', { erom: 0.35, v0: 20, emax: 2.0, beta: 0.020, cla: 16, rsvr: 1.0, ppv: 10 }, 'Parte del volumen se escapa hacia una aurícula dilatada y compliante: no hay contracción isovolumétrica, la fracción de eyección *sobreestima* la función y el gasto anterógrado es menor de lo que parece.'],
    ['Insuficiencia mitral aguda', { erom: 0.60, cla: 1.5, rpv: 0.14, beta: 0.045, hr: 105, rsvr: 1.2, ppv: 18 }, 'Aurícula pequeña y poco compliante: onda v gigante y edema pulmonar con un ventrículo de tamaño normal. Bajar la poscarga aumenta el flujo anterógrado; el vasoconstrictor lo empeora.'],
    ['Doble lesión aórtica', { ava: 1.0, eroa: 0.22, emax: 3.6, beta: 0.04, ppv: 13 }, 'Sobrecarga de presión y de volumen a la vez: el margen de maniobra hemodinámico es mínimo en ambos sentidos.']
  ];

  /* ---- bucle presión-volumen ---- */
  function bucle() {
    const W = 420, H = 360;
    const g = sv('svg', { class: 'fig', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Bucle presión-volumen' });
    const mk = (t, a, pa) => { const e = sv(t, a); (pa || g).append(e); return e; };
    const x = escala(0, 260, 52, 404), y = escala(0, 250, 318, 20);
    mk('line', { x1: 52, y1: 318, x2: 404, y2: 318, stroke: 'var(--line)' });
    mk('line', { x1: 52, y1: 318, x2: 52, y2: 20, stroke: 'var(--line)' });
    [0, 100, 200].forEach(v => mk('text', { x: x(v), y: 336, fill: 'var(--mut)', 'font-size': 11, 'text-anchor': 'middle' }).append(document.createTextNode(v)));
    [50, 100, 150, 200].forEach(v => mk('text', { x: 46, y: y(v) + 4, fill: 'var(--mut)', 'font-size': 11, 'text-anchor': 'end' }).append(document.createTextNode(v)));
    mk('text', { x: 228, y: 352, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'middle' }).append(document.createTextNode('Volumen del VI (mL)'));
    mk('text', { x: 14, y: 170, fill: 'var(--mut)', 'font-size': 11.5, 'text-anchor': 'middle', transform: 'rotate(-90 14 170)' }).append(document.createTextNode('Presión (mmHg)'));
    const ref = mk('path', { fill: 'none', stroke: 'var(--mut)', 'stroke-width': 1.4, 'stroke-dasharray': '4 4', opacity: .5 });
    const bu = mk('path', { fill: 'var(--vol)', 'fill-opacity': .10, stroke: 'var(--vol)', 'stroke-width': 2.6 });
    const ees = mk('line', { stroke: 'var(--art)', 'stroke-width': 1.6, 'stroke-dasharray': '5 4', opacity: .8 });
    const ed = mk('path', { fill: 'none', stroke: 'var(--ven)', 'stroke-width': 1.6, opacity: .8 });
    const pt = mk('circle', { r: 5.5, fill: 'var(--ink)', stroke: 'var(--bg)', 'stroke-width': 2 });
    const lEes = mk('text', { fill: 'var(--art)', 'font-size': 11 });
    g.pinta = (s, s0) => {
      const r = s.reg, n = r.t.length;
      const d = f => { let q = ''; for (let i = 0; i < n; i++) q += (q ? 'L' : 'M') + x(f.v[i]).toFixed(1) + ' ' + y(f.plv[i]).toFixed(1); return q + 'Z'; };
      bu.setAttribute('d', d(r));
      ref.setAttribute('d', s0 ? d(s0.reg) : '');
      const p = s.p, esv = s.m.esv, esp = s.m.esp;
      const vx = p.v0, px = 0, x2 = Math.min(250, esv + 40), y2 = esp + (x2 - esv) * p.emax;
      ees.setAttribute('x1', x(vx)); ees.setAttribute('y1', y(px));
      ees.setAttribute('x2', x(Math.min(250, x2))); ees.setAttribute('y2', y(Math.min(245, y2)));
      lEes.setAttribute('x', x(Math.min(235, x2)) + 4); lEes.setAttribute('y', y(Math.min(240, y2)));
      lEes.textContent = 'Ees ' + num(p.emax, 1);
      let q = '';
      for (let v = p.v0; v <= 258; v += 4) {
        const pv = 0.3 * (Math.exp(p.beta * (v - p.v0)) - 1);
        if (pv > 248) break;
        q += (q ? 'L' : 'M') + x(v).toFixed(1) + ' ' + y(pv).toFixed(1);
      }
      ed.setAttribute('d', q);
      g.mueve = i => { pt.setAttribute('cx', x(r.v[i])); pt.setAttribute('cy', y(Math.min(248, r.plv[i]))); };
      g.mueve(0);
    };
    return g;
  }

  /* ---- presiones en el tiempo ---- */
  function trazos() {
    const W = 740, H = 330, x0 = 54, x1 = 726;
    const g = sv('svg', { class: 'fig', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Presiones del ventrículo, la aorta y la aurícula izquierda' });
    const mk = (t, a, pa) => { const e = sv(t, a); (pa || g).append(e); return e; };
    const clip = mk('clipPath', { id: 'vxclip' }); clip.append(sv('rect', { x: x0, y: 16, width: x1 - x0, height: 242 }));
    const y = escala(0, 250, 258, 16), yQ = escala(-900, 900, 322, 268);
    [50, 100, 150, 200].forEach(v => {
      mk('line', { x1: x0, y1: y(v), x2: x1, y2: y(v), stroke: 'var(--line)', opacity: .3 });
      mk('text', { x: x0 - 6, y: y(v) + 4, fill: 'var(--mut)', 'font-size': 11, 'text-anchor': 'end' }).append(document.createTextNode(v));
    });
    mk('line', { x1: x0, y1: 258, x2: x1, y2: 258, stroke: 'var(--line)' });
    mk('line', { x1: x0, y1: yQ(0), x2: x1, y2: yQ(0), stroke: 'var(--line)', opacity: .5 });
    mk('text', { x: x0, y: 12, fill: 'var(--mut)', 'font-size': 12.5 }).append(document.createTextNode('Presión (mmHg)'));
    mk('text', { x: x0, y: 332, fill: 'var(--mut)', 'font-size': 11.5 }).append(document.createTextNode('Flujo valvular (mL/s): arriba anterógrado, abajo regurgitante'));
    const gr = mk('g', { 'clip-path': 'url(#vxclip)' });
    const aGrad = mk('path', { fill: 'var(--warn)', 'fill-opacity': .22, stroke: 'none' }, gr);
    const aReg = mk('path', { fill: 'var(--ven)', 'fill-opacity': .22, stroke: 'none' }, gr);
    const cPao = mk('path', { fill: 'none', stroke: 'var(--art)', 'stroke-width': 2.2 }, gr);
    const cPlv = mk('path', { fill: 'none', stroke: 'var(--warn)', 'stroke-width': 2.4 }, gr);
    const cPla = mk('path', { fill: 'none', stroke: 'var(--ven)', 'stroke-width': 2 }, gr);
    const cQa = mk('path', { fill: 'none', stroke: 'var(--vol)', 'stroke-width': 1.8 });
    const cQr = mk('path', { fill: 'none', stroke: 'var(--art)', 'stroke-width': 1.8 });
    const cur = mk('line', { y1: 16, y2: 322, stroke: 'var(--ink)', 'stroke-width': 1.4, opacity: .75 });
    g.pinta = s => {
      const r = s.reg, n = r.t.length, T = s.T, x = escala(0, 2 * T, x0, x1);
      const lin = (f, yy) => { let d = ''; for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) d += (d ? 'L' : 'M') + x(k * T + r.t[i]).toFixed(1) + ' ' + yy(f(i)).toFixed(1); return d; };
      cPao.setAttribute('d', lin(i => r.pao[i], y));
      cPlv.setAttribute('d', lin(i => r.plv[i], y));
      cPla.setAttribute('d', lin(i => r.pla[i], y));
      cQa.setAttribute('d', lin(i => Math.min(900, r.qa[i] + r.qm[i]), yQ));
      cQr.setAttribute('d', lin(i => -Math.min(900, r.qar[i] + r.qmr[i]), yQ));
      // áreas de gradiente: sistólico VI-aorta y diastólico aurícula-VI
      const area = (cond, a2, b2) => {
        let d = '', back = [];
        for (let k = 0; k < 2; k++) {
          let abierto = false;
          for (let i = 0; i < n; i++) {
            const X = x(k * T + r.t[i]);
            if (cond(i)) {
              if (!abierto) { d += 'M' + X.toFixed(1) + ' ' + y(a2(i)).toFixed(1); abierto = true; back = []; }
              else d += 'L' + X.toFixed(1) + ' ' + y(a2(i)).toFixed(1);
              back.push(X.toFixed(1) + ' ' + y(b2(i)).toFixed(1));
            } else if (abierto) { while (back.length) d += 'L' + back.pop(); d += 'Z'; abierto = false; }
          }
          if (abierto) { while (back.length) d += 'L' + back.pop(); d += 'Z'; }
        }
        return d;
      };
      aGrad.setAttribute('d', area(i => r.qa[i] > 1 && r.plv[i] - r.pao[i] > 1, i => r.plv[i], i => r.pao[i]));
      aReg.setAttribute('d', area(i => r.qm[i] > 1 && r.pla[i] - r.plv[i] > 0.6, i => r.pla[i], i => r.plv[i]));
      g.mueve = t => { const q = x(t % (2 * T)); cur.setAttribute('x1', q); cur.setAttribute('x2', q); };
      g.mueve(0);
    };
    return g;
  }

  function render(v) {
    let par = Object.assign({}, BAS), s = simular(par), s0 = simular(BAS), t = 0;
    const bu = bucle(), tr = trazos();
    const met = mets([
      { l: 'Volumen telediastólico', u: 'mL', f: x => x.edv, dec: 0 },
      { l: 'Volumen sistólico total', u: 'mL', f: x => x.sv, dec: 0 },
      { l: 'Volumen sistólico anterógrado', u: 'mL', f: x => x.svNeto, dec: 0 },
      { l: 'Gasto cardiaco anterógrado', u: 'L/min', f: x => x.co, dec: 1 },
      { l: 'Fracción de eyección', u: '%', f: x => x.ef, dec: 0 },
      { l: 'Presión arterial', u: 'mmHg', f: x => num(x.sbp, 0) + '/' + num(x.dbp, 0) },
      { l: 'Presión telediastólica del VI', u: 'mmHg', f: x => x.edp, dec: 0 },
      { l: 'Presión auricular izquierda', u: 'mmHg', f: x => x.plaMed, dec: 0 },
      { l: 'Onda v auricular', u: 'mmHg', f: x => x.plaMax, dec: 0 },
      { l: 'Gradiente aórtico medio', u: 'mmHg', f: x => x.gradA, dec: 0 },
      { l: 'Gradiente transmitral medio', u: 'mmHg', f: x => x.gradM, dec: 0 },
      { l: 'Volumen regurgitante', u: 'mL', f: x => x.regA + x.regM, dec: 0 },
      { l: 'Fracción regurgitante', u: '%', f: x => Math.max(x.fraccA, x.fraccM), dec: 0 },
      { l: 'Presión de perfusión coronaria', u: 'mmHg', f: x => x.ppc, dec: 0 },
      { l: 'Tiempo diastólico', u: 's/min', f: x => x.tdias, dec: 0 }
    ]);
    const nota = h('div', { class: 'note' }), alerta = h('div', { class: 'note' });

    const fp = FE.panelFormulas(
      ['área valvular', '*gradiente* (Gorlin)', 'presión que debe generar el VI', 'volumen que sale hacia delante', 'gasto y presión de llenado'],
      [
        { n: 'Ecuación de Gorlin', f: 'A = Q / (44,3 × √ΔP)   ⇔   ΔP = (Q / (44,3 × A))²',
          d: [['A', 'área valvular (cm²)'], ['Q', 'flujo medio por el orificio (mL/s)'], ['ΔP', 'gradiente medio (mmHg)']],
          v: x => 'aórtica ' + num(x.ava, 1) + ' cm² → ' + num(x.gradA, 0) + ' mmHg · mitral ' + num(x.mva, 1) + ' cm² → ' + num(x.gradM, 0) + ' mmHg',
          nota: 'El gradiente va con el *cuadrado* del flujo: en estenosis aórtica, una taquicardia o una transfusión pueden duplicarlo. Y al revés, un gradiente bajo con gasto bajo no descarta una estenosis severa (estenosis de bajo flujo y bajo gradiente).' },
        { n: 'Severidad de la estenosis aórtica', f: 'Severa: área < 1,0 cm² · gradiente medio > 40 mmHg · Vmáx > 4 m/s',
          v: x => 'área ' + num(x.ava, 1) + ' cm² · gradiente medio ' + num(x.gradA, 0) + ' mmHg · pico ' + num(x.gradAmax, 0) + ' mmHg' },
        { n: 'Severidad de la estenosis mitral', f: 'Severa: área < 1,5 cm² · gradiente medio > 10 mmHg',
          v: x => 'área ' + num(x.mva, 1) + ' cm² · gradiente ' + num(x.gradM, 0) + ' mmHg · aurícula ' + num(x.plaMed, 0) + ' mmHg',
          nota: 'El gradiente depende del tiempo de llenado: la misma válvula da gradientes muy distintos a 60 o a 130 lpm.' },
        { n: 'Fracción regurgitante', f: 'FR = volumen regurgitante / volumen sistólico total',
          d: [['leve', '< 30 %'], ['moderada', '30-49 %'], ['severa', '≥ 50 %']],
          v: x => num(x.regA + x.regM, 0) + ' mL de ' + num(x.sv, 0) + ' mL = ' + num(Math.max(x.fraccA, x.fraccM), 0) + ' %' },
        { n: 'Flujo anterógrado real', f: 'VS anterógrado = VS total − volumen regurgitante',
          v: x => num(x.sv, 0) + ' − ' + num(x.regA + x.regM, 0) + ' = ' + num(x.svNeto, 0) + ' mL → GC ' + num(x.co, 1) + ' L/min',
          nota: 'En la insuficiencia mitral la fracción de eyección *sobreestima* la contractilidad: parte del vaciado es hacia una aurícula de baja presión. Una FE del 50 % en insuficiencia mitral severa ya es disfunción.' },
        { n: 'Orificio regurgitante efectivo', f: 'ERO = volumen regurgitante / integral de velocidad',
          d: [['IM severa', 'ERO ≥ 0,40 cm²'], ['IA severa', 'ERO ≥ 0,30 cm²']],
          v: x => 'el simulador usa el ERO como palanca de severidad' },
        { n: 'Presión de perfusión coronaria', f: 'PPC = presión diastólica aórtica − PTDVI',
          v: x => num(x.dbp, 0) + ' − ' + num(x.edp, 0) + ' = ' + num(x.ppc, 0) + ' mmHg',
          nota: 'Es la cifra que explica la espiral descendente de la estenosis aórtica y de la insuficiencia aórtica aguda: la diastólica baja y la telediastólica sube.' }
      ],
      'Todos los valores salen del simulador con las áreas valvulares actuales.');

    const META = [
      ['Estenosis aórtica', 'Normal-alta, sinusal', 'Lenta (60-80)', 'Alta: mantener RVS', 'Mantener', 'Ritmo sinusal y presión de perfusión. Fenilefrina temprana, nada de vasodilatación.'],
      ['Insuficiencia aórtica', 'Alta', 'Rápida (80-100)', 'Baja', 'Mantener', 'Llena, rápida y con poscarga baja: menos tiempo diastólico, menos regurgitación.'],
      ['Estenosis mitral', 'Adecuada, sin sobrecargar', 'Lenta, sinusal', 'Mantener', 'Mantener', 'El llenado necesita tiempo; evitar taquicardia, FA rápida e hipercapnia (sube la presión pulmonar).'],
      ['Insuficiencia mitral', 'Normal-alta', 'Normal-rápida', 'Baja', 'Mantener o apoyar', 'Bajar la poscarga desvía flujo hacia delante; el vasoconstrictor aumenta la regurgitación.']
    ];

    function recal() {
      s = simular(par); bu.pinta(s, s0); tr.pinta(s); met.pinta(s.m); fp.pinta(s.m);
      const m = s.m, av = [];
      if (m.gradA > 40) av.push('gradiente aórtico de ' + num(m.gradA, 0) + ' mmHg');
      if (m.gradM > 10) av.push('gradiente mitral de ' + num(m.gradM, 0) + ' mmHg');
      if (m.plaMax > 25) av.push('onda v de ' + num(m.plaMax, 0) + ' mmHg (congestión pulmonar)');
      if (m.edp > 22) av.push('presión telediastólica de ' + num(m.edp, 0) + ' mmHg');
      if (m.ppc < 45) av.push('presión de perfusión coronaria de ' + num(m.ppc, 0) + ' mmHg');
      if (Math.max(m.fraccA, m.fraccM) >= 50) av.push('fracción regurgitante del ' + num(Math.max(m.fraccA, m.fraccM), 0) + ' % (severa)');
      if (m.co < 3.2) av.push('gasto anterógrado de solo ' + num(m.co, 1) + ' L/min');
      if (av.length) {
        alerta.style.borderColor = m.ppc < 40 || m.plaMax > 32 || m.co < 3.2 ? 'var(--art)' : 'var(--warn)';
        alerta.innerHTML = txt('*Atención:* ' + av.join('; ') + '. Gasto anterógrado ' + num(m.co, 1) + ' L/min.');
      } else {
        alerta.style.borderColor = 'var(--vol)';
        alerta.innerHTML = txt('Hemodinámica compensada: gasto anterógrado ' + num(m.co, 1) + ' L/min con presiones de llenado normales.');
      }
    }
    const a = vive(anim(dt => {
      t = (t + dt * 0.35) % (2 * s.T);
      tr.mueve(t); bu.mueve(Math.min(s.reg.t.length - 1, Math.floor((t % s.T) / MUESTRA)));
    }));
    const play = h('button', { class: 'btn p', type: 'button', onclick: () => { a.alt(); play.textContent = a.on ? '⏸ Pausar' : '▶ Animar'; } }, a.lento ? '▶ Animar' : '⏸ Pausar');

    const sl = {};
    const ctr = [
      ['ava', 'Área valvular aórtica', 'cm²', 0.5, 4.5, 0.1, 1],
      ['eroa', 'Insuficiencia aórtica (ERO)', 'cm²', 0, 0.5, 0.02, 2],
      ['mva', 'Área valvular mitral', 'cm²', 0.6, 5, 0.1, 1],
      ['erom', 'Insuficiencia mitral (ERO)', 'cm²', 0, 0.6, 0.02, 2],
      ['hr', 'Frecuencia cardiaca', 'lpm', 45, 140, 1, 0],
      ['rsvr', 'Resistencia vascular sistémica', 'mmHg·s/mL', 0.4, 1.8, 0.05, 2],
      ['ppv', 'Volemia (presión venosa pulmonar)', 'mmHg', 4, 22, 0.5, 1],
      ['emax', 'Contractilidad (Ees)', 'mmHg/mL', 1, 5, 0.1, 1],
      ['beta', 'Rigidez diastólica', '1/mL', 0.012, 0.07, 0.002, 3]
    ].map(([k, l, u, min, max, step, d]) => sl[k] = slider({
      id: 'vv-' + k, l, u, min, max, step, val: BAS[k], d, on: z => { par[k] = z; recal(); }
    }));

    const esel = h('div', { class: 'esc' });
    const bs = ESC.map((e, i) => {
      const b = h('button', {
        type: 'button', 'aria-pressed': i === 0, onclick: () => {
          bs.forEach((z, j) => z.setAttribute('aria-pressed', i === j));
          par = Object.assign({}, BAS, e[1]);
          for (const k in sl) sl[k].set(par[k]);
          nota.innerHTML = txt('*' + e[0] + '.* ' + e[2]); recal();
        }
      }, e[0]);
      esel.append(b); return b;
    });
    nota.innerHTML = txt('*Válvulas normales.* ' + ESC[0][2]);

    v.append(fp);
    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Escenarios'), esel, nota,
      h('div', { class: 'row', style: 'margin-top:12px' }, play,
        h('button', {
          class: 'btn', type: 'button', onclick: () => {
            par = Object.assign({}, BAS); bs.forEach((z, j) => z.setAttribute('aria-pressed', j === 0));
            for (const k in sl) sl[k].set(par[k]); nota.innerHTML = txt('*Válvulas normales.* ' + ESC[0][2]); recal();
          }
        }, 'Volver a normal'))));

    v.append(h('div', { class: 'grid c2' },
      h('div', { class: 'pan' }, bu,
        h('div', { class: 'key' },
          h('span', {}, h('i', { style: 'background:var(--vol)' }), 'Bucle actual'),
          h('span', {}, h('i', { style: 'background:var(--mut)' }), 'Bucle normal'),
          h('span', {}, h('i', { style: 'background:var(--art)' }), 'Ees (contractilidad)'),
          h('span', {}, h('i', { style: 'background:var(--ven)' }), 'Curva de llenado'))),
      h('div', { class: 'pan' }, h('h3', {}, 'Resultado'), met, alerta)));

    v.append(h('div', { class: 'pan' }, tr,
      h('div', { class: 'key' },
        h('span', {}, h('i', { style: 'background:var(--warn)' }), 'Presión del VI'),
        h('span', {}, h('i', { style: 'background:var(--art)' }), 'Presión aórtica'),
        h('span', {}, h('i', { style: 'background:var(--ven)' }), 'Presión auricular izquierda'),
        h('span', {}, h('i', { style: 'background:var(--vol)' }), 'Flujo anterógrado'),
        h('span', {}, h('i', { style: 'background:var(--art)' }), 'Flujo regurgitante')),
      h('p', { class: 'fn' }, 'El área sombreada en naranja es el gradiente sistólico entre el ventrículo y la aorta; la azul, el gradiente diastólico entre la aurícula y el ventrículo.')));

    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Palancas'), h('div', { class: 'ctr' }, ctr)));

    v.append(h('div', { class: 'pan' }, h('h3', {}, 'Objetivos hemodinámicos'),
      h('div', { class: 'scroll' }, h('table', { class: 'stack' },
        h('thead', {}, h('tr', {}, ['Lesión', 'Precarga', 'Frecuencia', 'Poscarga', 'Contractilidad', 'La idea en una frase'].map(x => h('th', {}, x)))),
        h('tbody', {}, META.map(r => h('tr', {}, r.map(c => h('td', { html: txt(c) }))))))),
      h('div', { class: 'cl' }, h('h4', {}, 'Cómo leer la forma del bucle'),
        UL([
          '*Estenosis aórtica*: alto y estrecho, con la pared de eyección descendida respecto a la presión aórtica (el gradiente). Ees muy empinada por la hipertrofia.',
          '*Insuficiencia aórtica*: ancho y desplazado a la derecha; la pared izquierda se inclina porque el ventrículo sigue llenándose desde la aorta mientras se relaja. No hay fase isovolumétrica verdadera.',
          '*Estenosis mitral*: bucle pequeño con volumen telediastólico bajo; el problema está por encima de la válvula, en una aurícula hipertensa.',
          '*Insuficiencia mitral*: la pared derecha (contracción isovolumétrica) desaparece: el ventrículo empieza a vaciarse hacia la aurícula en cuanto sube la presión.',
          'En todas, compara el bucle actual con el punteado normal: la diferencia es exactamente la carga que la válvula le impone al ventrículo.'
        ])),
      h('p', { class: 'ref', html: txt('Modelo docente: elastancia variable (Suga & Sagawa) con aurícula izquierda compliante y válvulas como orificios (Gorlin). Umbrales de severidad según las guías de valvulopatías (ACC/AHA 2020; ESC/EACTS 2021). Los números ilustran mecanismos: no sustituyen la ecocardiografía del paciente.') })
    ));

    recal();
    if (!a.lento) a.play();
  }

  FE._valv = { simular, BAS };
  FE.subtema('cardiaca', {
    id: 'valvulas', titulo: 'Valvulopatías',
    intro: 'Las cuatro lesiones clásicas sobre el mismo bucle presión-volumen, con su gradiente, su volumen regurgitante y los objetivos hemodinámicos que se derivan de la física.',
    render
  }, 2);
})();
