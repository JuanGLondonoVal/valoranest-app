// Informe PDF. Las fuentes estándar de jsPDF no traen todos los símbolos: limpio() los sustituye.
const limpio = s => String(s).replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/₂/g, '2').replace(/\u00a0/g, ' ').replace(/[^\x20-\xff\n]/g, '');
function hacerPDF(S, E, D, M, resumen) {
  const {jsPDF} = window.jspdf, d = new jsPDF({unit:'mm', format:'letter'}), c = E.c, L = limpio, X = 14, W = 188;
  let y = 0;
  const hoy = new Date(), fecha = hoy.toLocaleDateString('es-CO', {day:'2-digit', month:'2-digit', year:'numeric'}) + ', ' + hoy.toLocaleTimeString('es-CO', {hour:'2-digit', minute:'2-digit'});
  d.setFillColor(255, 225, 0); d.rect(0, 0, 216, 24, 'F'); d.setTextColor(20); d.setFont('helvetica', 'bold'); d.setFontSize(18); d.text(L('Valoranest App'), X, 12); d.setFontSize(10); d.setFont('helvetica', 'normal'); d.text(L('Valoración perioperatoria'), X, 18);
  d.setFontSize(9); d.setFont('helvetica', 'normal'); d.text(L(fecha), 202, 15, {align:'right'}); y = 32;
  const txt = (t, o = {}) => { d.setFont('helvetica', o.b ? 'bold' : 'normal'); d.setFontSize(o.s || 9.5); for (const l of d.splitTextToSize(L(t), W)) { if (y > 262) { d.addPage(); y = 16; } d.text(l, X, y); y += (o.s || 9.5) * .47; } y += o.g ?? 1; };
  const tit = t => { if (y > 245) { d.addPage(); y = 16; } y += 4; txt(t, {b:1, s:13, g:2}); };
  const tabla = (head, body, col, extra = {}) => { d.autoTable({startY:y, margin:{left:X, right:14, bottom:18, top:14}, head:[head.map(L)], body:body.map(r => r.map(q => typeof q === 'object' ? {...q, content:L(q.content)} : L(q))), theme:'grid', styles:{fontSize:8, cellPadding:1.5, textColor:20, lineColor:205, lineWidth:.15, overflow:'linebreak'}, headStyles:{fillColor:[21,22,26], textColor:255}, columnStyles:col, rowPageBreak:'avoid', ...extra}); y = d.lastAutoTable.finalY + 4; };
  txt(`Paciente: ${S.cod || 'sin código'}. ${S.edad} años, sexo ${c.F ? 'femenino' : 'masculino'}. ASA ${['I','II','III','IV','V'][c.asa - 1]}.`, {b:1, s:11});
  resumen.datos.forEach(t => txt(t));
  tit('Riesgos altos');
  const al = E.out.filter(o => o.r === 2); if (!al.length) txt('Ninguna escala quedó en riesgo alto.'); al.forEach(o => txt(`${o.n}: ${o.v}. ${o.d}.`));
  const sin = E.out.filter(o => o.falta.length); if (sin.length) txt('Datos faltantes, el riesgo puede estar subestimado: ' + sin.map(o => `${o.n} (${o.falta.join(', ')})`).join('; ') + '.', {b:1});
  tit('Escalas de riesgo');
  const col = [[226,242,228],[255,240,205],[252,220,215]];
  tabla(['Escala','Resultado','Interpretación y factores','Referencia'], E.out.map(o => [o.n, {content:o.v, styles:{fillColor:o.r === null ? 235 : col[o.r], fontStyle:'bold'}}, o.d + '.' + (o.det.length ? '\nFactores: ' + o.det.join(', ') + '.' : '') + (o.falta.length ? '\nFalta: ' + o.falta.join(', ') + '.' : ''), o.ref]), {0:{cellWidth:38}, 1:{cellWidth:24}, 3:{cellWidth:36}});
  const rec = E.out.flatMap(o => o.rec.map(r => [o.g, r])); if (rec.length) { tit('Conductas sugeridas'); tabla(['Área','Sugerencia'], rec, {0:{cellWidth:38}}); }
  if (M.length) { tit('Medicación crónica'); tabla(['Medicamento','Manejo perioperatorio'], M, {0:{cellWidth:50}}); }
  tit('Antecedentes marcados'); txt(resumen.ant);
  y += 2; txt(resumen.aviso, {s:8.5}); y += 8; if (y > 262) { d.addPage(); y = 30; } d.line(X, y, X + 80, y); y += 5; txt('Nombre, firma y registro del profesional');
  d.addPage(); y = 16; tit('Medicamentos'); txt(resumen.dosis);
  for (const g of GRUPOS) {
    const f = D.filter(x => x.g === g[0]).flatMap(x => x.u.map((u, i) => { const p = x.pr[u.prep], av = [x.x && 'CONTRAINDICADO. ' + x.x, x.w, x.nota].filter(Boolean).join(' ');
      return [i ? '' : x.n, u.l + (u.ref ? `\n${u.ref}, peso ${u.peso}` : '') + (u.red ? '\nRango reducido' : '') + (u.tope ? '\nLimitado por dosis máxima' : ''), x.x ? {content:'No usar', styles:{textColor:[179,24,12], fontStyle:'bold'}} : {content:u.total, styles:{fontStyle:'bold'}}, x.x ? '' : u.vol + (u.dil ? '\nantes de diluir' : ''), `${p.ed ? 'Concentración modificada por el usuario' : p.t}\n${fmt(p.c)} ${p.u}/mL` + (i || !av ? '' : '\n' + av)]; }));
    if (y > 235) { d.addPage(); y = 14; }
    const rgb = [1,3,5].map(i => parseInt(g[2].slice(i, i + 2), 16));
    tabla([g[1],'Uso y rango','Dosis','Volumen','Preparación y alertas'], f, {0:{cellWidth:31, fontStyle:'bold'}, 1:{cellWidth:43}, 2:{cellWidth:29}, 3:{cellWidth:26}}, {headStyles:{fillColor:rgb, textColor:20}});
  }
  const n = d.getNumberOfPages(); for (let i = 1; i <= n; i++) { d.setPage(i); d.setFontSize(8); d.setFont('helvetica', 'normal'); d.setTextColor(110); d.text(L('Diseñado por LOMO soluciones en anestesia'), X, 272); d.text(L(`${S.cod || 'Sin código'}   Página ${i} de ${n}`), 202, 272, {align:'right'}); }
  return d;
}
