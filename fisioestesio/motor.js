/* FisioEstesio — motor cardiovascular
   Ventrículo izquierdo con elastancia variable (Suga & Sagawa) acoplado a un
   Windkessel de 3 elementos. Integración explícita, dt = 0,5 ms, 25 latidos
   hasta estado estable. Todas las unidades: mmHg, mL, s, mL/s, mmHg·s/mL. */
window.FE = window.FE || {};
FE.motor = (function () {
  const DT = 0.0005, LAT = 25, MUESTRA = 0.002;

  // parámetros por defecto: adulto sano de 70 kg
  const BASAL = {
    hr: 70,      // frecuencia cardiaca, lpm
    emax: 2.6,   // elastancia telesistólica (Ees), mmHg/mL — contractilidad
    beta: 0.030, // rigidez diastólica (EDPVR exponencial), 1/mL
    v0: 10,      // volumen muerto, mL
    pla: 6,      // presión auricular izquierda media, mmHg — precarga
    rsvr: 1.05,  // resistencia vascular sistémica, mmHg·s/mL
    ca: 1.5,     // compliance arterial, mL/mmHg
    zc: 0.033,   // impedancia característica aórtica, mmHg·s/mL
    rm: 0.008,   // resistencia mitral, mmHg·s/mL
    pra: 3       // presión auricular derecha, mmHg
  };

  const sistole = T => Math.min(0.45 * T, 0.16 + 0.2 * T);

  // activación normalizada e(t): 0 en diástole, 1 en telesístole mecánica
  function act(t, T) {
    const d = 0.04, Ts = sistole(T);            // retardo electromecánico
    let x = t - d; if (x < 0) x += T;
    if (x >= Ts) return 0;
    const Tc = Ts * 0.62;
    return x < Tc ? 0.5 * (1 - Math.cos(Math.PI * x / Tc))
                  : 0.5 * (1 + Math.cos(Math.PI * (x - Tc) / (Ts - Tc)));
  }

  const gauss = (x, mu, s) => Math.exp(-((x - mu) ** 2) / (2 * s * s));

  // presión diastólica pasiva (curva de llenado exponencial)
  const pdias = (V, p) => 0.3 * (Math.exp(p.beta * Math.max(0, V - p.v0)) - 1);
  const plvP = (V, e, p) => e * p.emax * (V - p.v0) + (1 - e) * pdias(V, p);

  // presión auricular izquierda: media + onda a (patada auricular) + onda v
  function pla(t, T, p) {
    return p.pla + 4 * gauss(t, T - 0.09, 0.028) + 2.5 * gauss(t, 0.30 * T + 0.08, 0.05);
  }

  // ECG sintético (solo referencia temporal: R en t = 0)
  function ecg(t, T) {
    const Ts = sistole(T);
    return 0.12 * gauss(t, T - 0.17, 0.022)                       // P
      - 0.22 * gauss(t, 0.018, 0.007) + 1 * gauss(t, 0.042, 0.009)
      - 0.35 * gauss(t, 0.068, 0.009)                             // QRS
      + 0.26 * gauss(t, Ts * 0.92, 0.035);                        // T
  }

  function simular(ent) {
    const p = Object.assign({}, BASAL, ent || {});
    const T = 60 / p.hr, pasos = Math.round(T / DT);
    let V = 120, Pao = 80, reg = null;

    for (let lat = 0; lat < LAT; lat++) {
      const ult = lat === LAT - 1;
      if (ult) reg = { t: [], plv: [], pao: [], pla: [], v: [], qa: [], qm: [], ecg: [], e: [] };
      let sig = 0, dpdt = 0;
      for (let i = 0; i < pasos; i++) {
        const t = i * DT, e = act(t, T), Pla = pla(t, T, p);
        const Plv = plvP(V, e, p);
        const Qm = Pla > Plv ? (Pla - Plv) / p.rm : 0;
        const Qa = Plv > Pao ? (Plv - Pao) / p.zc : 0;
        const Qout = (Pao - p.pra) / p.rsvr;
        const Vn = V + (Qm - Qa) * DT;
        const Pn = Pao + (Qa - Qout) * DT / p.ca;
        if (ult) {
          const dp = (plvP(Vn, act(t + DT, T), p) - Plv) / DT;
          if (dp > dpdt) dpdt = dp;
          if (t >= sig) {
            sig += MUESTRA;
            reg.t.push(t); reg.plv.push(Plv); reg.pao.push(Pao + Qa * p.zc);
            reg.pla.push(Pla); reg.v.push(V); reg.qa.push(Qa); reg.qm.push(Qm);
            reg.ecg.push(ecg(t, T)); reg.e.push(e);
          }
        }
        V = Math.max(p.v0 + 0.5, Vn); Pao = Math.max(1, Pn);
      }
      if (ult) reg.dpdt = dpdt;
    }

    // métricas derivadas
    const r = reg, n = r.t.length;
    const edv = Math.max(...r.v), esv = Math.min(...r.v), sv = edv - esv;
    const co = sv * p.hr / 1000, ef = 100 * sv / edv;
    const sbp = Math.max(...r.pao), dbp = Math.min(...r.pao);
    const map = r.pao.reduce((a, b) => a + b, 0) / n;
    const iEdv = r.v.indexOf(edv), iEsv = r.v.indexOf(esv);
    const edp = r.plv[iEdv], esp = r.plv[iEsv];
    const Ts = sistole(T), tdias = (T - Ts) * p.hr;   // s de diástole por minuto

    // trabajo sistólico (área del bucle) y energía potencial residual
    let sw = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      sw += (r.v[i] - r.v[j]) * (r.plv[i] + r.plv[j]) / 2;
    }
    sw = Math.abs(sw);
    const vEsp = esv, pEd = pdias(esv, p);
    const pe = Math.max(0, 0.5 * (esp - pEd) * (vEsp - p.v0));
    const pva = sw + pe;

    return {
      p, T, Ts, reg: r,
      m: {
        edv, esv, sv, co, ef, sbp, dbp, map, edp, esp,
        dpdt: r.dpdt, sw, pe, pva, pvaMin: pva * p.hr / 1000,
        ea: esp / sv, ees: p.emax, vac: (esp / sv) / p.emax,
        ppc: dbp - edp, tdias, rpp: sbp * p.hr / 1000,
        svr: p.rsvr * 1333, ic: co / 1.8
      }
    };
  }

  return { simular, BASAL, sistole, act };
})();
