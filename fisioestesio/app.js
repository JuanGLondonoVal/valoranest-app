/* FisioEstesio — armazón: registro de temas, navegación y utilidades */
window.FE = window.FE || {};
(function () {
  const temas = [];
  FE.tema = t => temas.push(t);

  const $ = i => document.getElementById(i);
  const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  FE.esc = esc;

  // ---- utilidades DOM / SVG ----
  function h(tag, at, ...kids) {
    const e = document.createElement(tag);
    for (const k in at || {}) {
      if (k === 'html') e.innerHTML = at[k];
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), at[k]);
      else if (at[k] !== null && at[k] !== undefined) e.setAttribute(k, at[k]);
    }
    for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false)
      e.append(c.nodeType ? c : document.createTextNode(c));
    return e;
  }
  function sv(tag, at) {
    const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in at || {}) if (at[k] !== null && at[k] !== undefined) e.setAttribute(k, at[k]);
    return e;
  }
  FE.h = h; FE.sv = sv;
  FE.num = (n, d) => (Math.round(n * 10 ** (d || 0)) / 10 ** (d || 0)).toLocaleString('es-CO',
    { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });

  // texto con un poco de marcado: *negrita*, _cursiva_, ~subíndice~
  FE.txt = s => esc(s).replace(/\*(.+?)\*/g, '<b>$1</b>').replace(/_(.+?)_/g, '<i>$1</i>')
    .replace(/~(.+?)~/g, '<sub>$1</sub>');
  FE.p = s => h('p', { html: FE.txt(s) });
  FE.ul = a => h('ul', {}, a.map(x => h('li', { html: FE.txt(x) })));

  // control deslizante con lectura en vivo
  FE.slider = c => {
    const out = h('b', {}, '', h('i', {}, ' ' + (c.u || '')));
    const inp = h('input', {
      type: 'range', id: c.id, min: c.min, max: c.max, step: c.step, value: c.val,
      'aria-label': c.l, oninput: () => { pintar(); c.on(+inp.value); }
    });
    const pintar = () => out.firstChild.nodeValue = (c.fmt || (v => FE.num(v, c.d || 0)))(+inp.value);
    pintar();
    const el = h('div', {}, h('div', { class: 'top' }, h('label', { for: c.id }, c.l), out), inp);
    el.set = v => { inp.value = v; pintar(); };
    return el;
  };



  // rejilla de métricas con valores en vivo
  FE.mets = defs => {
    const el = h('div', { class: 'mets' });
    const celdas = defs.map(d => {
      const b = h('b', {}, '', h('span', {}, ' ' + (d.u || '')));
      el.append(h('div', {}, b, d.l));
      return { b, d };
    });
    el.pinta = m => celdas.forEach(c => {
      const x = c.d.f(m);
      c.b.firstChild.nodeValue = typeof x === 'string' ? x : FE.num(x, c.d.dec || 0);
    });
    return el;
  };

  // añade un subtema a un tema ya registrado (permite un archivo por subtema)
  FE.subtema = (tid, def, pos) => {
    const t = temas.find(x => x.id === tid);
    if (!t) return;
    if (pos === undefined || pos >= t.sub.length) t.sub.push(def); else t.sub.splice(pos, 0, def);
  };

  // tarjetas de fórmulas con valores en vivo
  FE.formulas = defs => {
    const cards = defs.map(d => {
      const val = h('div', { class: 'fv' }, '');
      const el = h('div', { class: 'fcard' },
        h('h4', {}, d.n),
        h('div', { class: 'fx', html: FE.txt(d.f) }),
        d.v ? val : null,
        d.d ? h('div', { class: 'fs', html: d.d.map(x => '<b>' + esc(x[0]) + '</b> ' + FE.txt(x[1])).join(' · ') }) : null,
        d.nota ? h('div', { class: 'fn', html: FE.txt(d.nota) }) : null);
      return { el, val, d };
    });
    const el = h('div', { class: 'fgrid' }, cards.map(c => c.el));
    el.pinta = m => cards.forEach(c => { if (c.d.v) c.val.textContent = c.d.v(m); });
    return el;
  };

  // cadena de dependencias: A → B → C
  FE.cadena = pasos => h('div', { class: 'cad' },
    pasos.flatMap((p, i) => [i ? h('i', {}, '→') : null,
    h('span', { class: p.startsWith('*') ? 'a' : '' }, p.replace(/^\*|\*$/g, ''))]));

  // panel de fórmulas listo para insertar al inicio de un subtema
  FE.panelFormulas = (cad, defs, pie) => {
    const f = FE.formulas(defs);
    const el = h('div', { class: 'pan' }, h('h3', {}, 'Fórmulas del tema'),
      cad ? FE.cadena(cad) : null, f, pie ? h('p', { class: 'ref', html: FE.txt(pie) }) : null);
    el.pinta = f.pinta;
    return el;
  };

  // bucle de animación con play/pausa
  FE.anim = paso => {
    const lento = matchMedia('(prefers-reduced-motion:reduce)').matches;
    let id = 0, ant = 0, on = false;
    const tic = ts => { const dt = ant ? Math.min(.05, (ts - ant) / 1000) : 0; ant = ts; paso(dt); if (on) id = requestAnimationFrame(tic); };
    const a = {
      get on() { return on; },
      play() { if (!on) { on = true; ant = 0; id = requestAnimationFrame(tic); } },
      pausa() { on = false; cancelAnimationFrame(id); },
      alt() { on ? a.pausa() : a.play(); },
      lento
    };
    return a;
  };

  // escalas lineales para las figuras
  FE.escala = (d0, d1, r0, r1) => {
    const f = v => r0 + (v - d0) * (r1 - r0) / (d1 - d0);
    f.inv = v => d0 + (v - r0) * (d1 - d0) / (r1 - r0);
    return f;
  };

  // ---- navegación ----
  let act = null, vivos = [];
  function limpiar() { vivos.forEach(a => a.pausa && a.pausa()); vivos = []; }
  FE.vive = a => { vivos.push(a); return a; };

  function render(tid, sid) {
    const t = temas.find(x => x.id === tid) || temas[0];
    const s = t.sub.find(x => x.id === sid) || t.sub[0];
    act = [t.id, s.id];
    limpiar();
    for (const b of $('nav').children) b.setAttribute('aria-current', b.dataset.t === t.id);
    const v = $('vista'); v.textContent = '';
    if (t.sub.length > 1) {
      v.append(h('div', { class: 'subs' }, t.sub.map(x =>
        h('button', {
          type: 'button', 'aria-pressed': x.id === s.id,
          onclick: () => { location.hash = t.id + '-' + x.id; }
        }, x.titulo))));
    }
    v.append(h('div', { class: 'hd' }, h('h2', {}, s.titulo), s.intro ? FE.p(s.intro) : null));
    s.render(v);
    if (location.hash.slice(1) !== t.id + '-' + s.id) history.replaceState(null, '', '#' + t.id + '-' + s.id);
    v.focus && v.scrollTo;
  }
  FE.ir = (t, s) => { location.hash = t + '-' + s; };

  function delHash() {
    const x = decodeURIComponent(location.hash.slice(1)).split('-');
    return [x[0] || '', x.slice(1).join('-')];
  }

  FE.iniciar = () => {
    const nav = $('nav');
    temas.forEach(t => nav.append(h('button', {
      type: 'button', 'data-t': t.id, onclick: () => { location.hash = t.id + '-' + t.sub[0].id; }
    }, t.nav || t.titulo)));
    addEventListener('hashchange', () => { const [a, b] = delHash(); render(a, b); });
    const [a, b] = delHash(); render(a, b);
  };
})();
