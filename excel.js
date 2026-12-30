// Registro en Excel. Hoja 1: un caso por fila con datos y escalas. Hoja 2: cada respuesta del cuestionario.
// casos: [{id, ts, S, E:{idEscala:[nombre, valor, riesgo, faltantes]}}]
const cargarExcel = () => window.ExcelJS ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js'; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('exceljs')); }; document.head.append(s); });
const fechaLocal = ts => new Date(ts - new Date(ts).getTimezoneOffset() * 6e4); // Excel no guarda zona horaria
async function hacerExcel(casos, PASOS) {
  await cargarExcel();
  const wb = new ExcelJS.Workbook(), campos = PASOS.flatMap(p => p.f), marc = (S, f) => f.o.filter(o => S[o[0]]).map(o => o[1]);
  const visible = (S, f) => !f.si || f.si(S), op = (S, id) => campos.find(f => f.id === id).o.find(o => o[0] === S[id])?.[1] ?? '';
  const lab = (S, id) => S['nd_' + id] ? 'No disponible' : num(S[id]) ?? '', red = (x, d) => x === null || !Number.isFinite(x) ? '' : +x.toFixed(d);
  const esc = new Map(); casos.forEach(k => Object.entries(k.E).forEach(([i, e]) => esc.set(i, e[0])));
  const RIES = ['Bajo','Intermedio','Alto'], valor = v => { const n = num(v); return n === null ? v : n; };
  const COL = [['Fecha', 17, k => fechaLocal(k.ts)],['Código', 14, k => k.S.cod || ''],['Edad (años)', 9, k => num(k.S.edad)],['Sexo', 11, k => op(k.S, 'sexo')],['Peso (kg)', 9, k => num(k.S.peso)],['Talla (cm)', 9, k => num(k.S.talla)],['IMC (kg/m²)', 9, (k, c) => red(c.bmi, 1)],
    ['Cirugía', 34, k => op(k.S, 'tipo')],['Abordaje', 18, k => op(k.S, 'abor')],['Severidad', 15, k => op(k.S, 'sev')],['Duración', 14, k => op(k.S, 'dur')],['Urgencia', 20, k => op(k.S, 'urg')],['ASA', 7, k => op(k.S, 'asa').split('.')[0]],
    ['Hemoglobina (g/dL)', 14, k => lab(k.S, 'hb')],['Creatinina (mg/dL)', 14, k => lab(k.S, 'cr')],['SpO₂ (%)', 12, k => lab(k.S, 'spo2')],['BNP o NT-proBNP (pg/mL)', 16, k => lab(k.S, 'bnp')],['TFG CKD-EPI (mL/min)', 13, (k, c) => k.S.dial ? 'Diálisis' : red(c.egfr, 0)],['CrCl (mL/min)', 11, (k, c) => k.S.dial ? 'Diálisis' : red(c.crcl, 0)],
    ['Antecedentes', 46, k => campos.filter(f => f.k === 'chips' && f.id !== 'med' && visible(k.S, f)).flatMap(f => marc(k.S, f)).join('; ') || 'Ninguno'],['Medicación crónica', 38, k => marc(k.S, campos.find(f => f.id === 'med')).join('; ') || 'Ninguna'],
    ...[...esc].flatMap(([i, n]) => [[n, 16, k => k.E[i] ? valor(k.E[i][1]) : 'No aplica'],['Riesgo: ' + n, 14, k => !k.E[i] ? 'No aplica' : k.E[i][2] === null ? 'Sin dato' : RIES[k.E[i][2]]]]),
    ['Datos faltantes en escalas', 34, k => Object.values(k.E).filter(e => e[3].length).map(e => `${e[0]}: ${e[3].join(', ')}`).join('; ') || 'Ninguno']];
  const RESP = [['Fecha', 17, k => fechaLocal(k.ts)],['Código', 14, k => k.S.cod || ''], ...campos.filter(f => f.id !== 'cod').flatMap(f => f.k === 'chips'
    ? f.o.map(o => [o[1], 16, k => visible(k.S, f) ? (k.S[o[0]] ? 'Sí' : 'No') : 'No aplica'])
    : [[f.l, f.k === 'sel' ? 30 : 16, k => !visible(k.S, f) ? 'No aplica' : f.k === 'num' ? lab(k.S, f.id) : f.k === 'yn' ? ({s:'Sí', n:'No'})[k.S[f.id]] ?? '' : op(k.S, f.id)]])];
  const hoja = (nombre, cols) => { const w = wb.addWorksheet(nombre, {views:[{state:'frozen', xSplit:2, ySplit:1}]});
    w.columns = cols.map(c => ({width:c[1]})); w.addRow(cols.map(c => c[0]));
    casos.forEach(k => { const c = contexto(k.S); w.addRow(cols.map(x => x[2](k, c) ?? '')); });
    const h = w.getRow(1); h.height = 62; h.eachCell(c => { c.font = {bold:true}; c.fill = {type:'pattern', pattern:'solid', fgColor:{argb:'FFFFE100'}}; c.alignment = {wrapText:true, vertical:'middle'}; });
    w.getColumn(1).numFmt = 'dd/mm/yyyy hh:mm'; w.autoFilter = {from:{row:1, column:1}, to:{row:1, column:cols.length}};
    return w; };
  const w = hoja('Casos', COL);
  const FON = {Bajo:'FFE2F2E4', Intermedio:'FFFFF0CD', Alto:'FFFCDCD7'};
  COL.forEach((c, j) => { if (c[0].startsWith('Riesgo: ')) for (let i = 2; i <= casos.length + 1; i++) { const q = w.getCell(i, j + 1); if (FON[q.value]) q.fill = {type:'pattern', pattern:'solid', fgColor:{argb:FON[q.value]}}; } });
  hoja('Respuestas', RESP);
  return new Blob([await wb.xlsx.writeBuffer()]);
}
