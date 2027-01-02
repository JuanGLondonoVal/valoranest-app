{
  const VISTAS = ['inicio', 'periferica', 'central', 'flujo', 'fisiologia', 'casos'];
  let R = CASOS.map(() => null);
  function pintarCasos() {
    const hechos = R.filter(x => x !== null).length, ok = R.filter((x, i) => x === CASOS[i].r).length;
    $('xPunt').textContent = hechos ? `${ok} de ${hechos} correctas${hechos === CASOS.length ? '. Terminaste los seis casos.' : ''}` : 'Seis casos. Elige una respuesta y verás la explicación.';
    $('xLista').innerHTML = CASOS.map((c, i) => `<article><h3>${c.q}</h3><div class="ops">${c.o.map((o, k) => `<button class="op ${R[i] !== null ? (k === c.r ? 'bien' : k === R[i] ? 'mal' : '') : ''}" data-i="${i}" data-k="${k}" ${R[i] !== null ? 'disabled' : ''}>${o}</button>`).join('')}</div>${R[i] !== null ? `<p class="aviso ${R[i] === c.r ? '' : 'mal'}">${R[i] === c.r ? 'Correcto. ' : 'No es la mejor opción. '}${c.e}</p>` : ''}</article>`).join('');
  }
  function ir() {
    const v = VISTAS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'inicio';
    VISTAS.forEach(x => { $('v-' + x).hidden = x !== v; });
    document.querySelectorAll('nav a').forEach(a => { const on = a.hash === '#' + v; on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); if (on) a.parentElement.scrollTo({ left: a.offsetLeft - 40 }); });
    scrollTo(0, 0); repintar();
  }
  function arrancar(d = {}) {
    for (const [i, v] of Object.entries(d.campos || {})) { const e = $(i); if (e) e.type === 'checkbox' ? e.checked = v : e.value = v; }
    if (d.F) Object.assign(F, d.F); ponLinea(F.linea, F.largo); if (d.P) P = { ...P, ...d.P }; if (d.E) E = d.E; if (d.S) S = d.S; if (d.R) R = d.R; if (d.sol) sol = d.sol;
    montarFlujo(); montarPuncion(); montarFisio(); pintarCasos();
    $('xLista').onclick = e => { const b = e.target.closest('button'); if (b) { R[b.dataset.i] = +b.dataset.k; pintarCasos(); } };
    $('xRei').onclick = () => { R = CASOS.map(() => null); pintarCasos(); scrollTo(0, 0); };
    const pausa = () => { const n = quieto ? 'Activar animación' : 'Pausar animación'; $('pausa').innerHTML = `<svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><path d="${quieto ? 'M4 2l12 7-12 7z' : 'M3 2h4v14H3zM11 2h4v14h-4z'}"/></svg><span>${n}</span>`; $('pausa').setAttribute('aria-label', n); };
    $('pausa').onclick = () => { quieto = !quieto; pausa(); repintar(); }; pausa();
    addEventListener('hashchange', ir); ir(); requestAnimationFrame(bucle);
  }
  const hot = self.claude?.hot;
  hot?.snapshot?.(() => ({ campos: Object.fromEntries([...document.querySelectorAll('input')].map(e => [e.id, e.type === 'checkbox' ? e.checked : e.value])), F, P, E, S, R, sol }));
  hot?.ready ? hot.ready(arrancar) : arrancar(hot?.data ?? {});
}
