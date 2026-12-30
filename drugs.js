// Medicamentos. p: preparaciones [concentración por mL, unidad, cómo se prepara].
// u: usos [etiqueta, mín, máx, unidad, peso, opciones{o:[mín,máx] rango reducido, max: tope en la unidad de masa, p: índice de preparación, n: nota, f: volumen de dilución de la infusión corta}]
// Pesos: R real, I ideal, M magro, A ajustado. Colores de clase según etiquetas de jeringa ISO 26825.
const GRUPOS = [
 ['ind','Inductores e hipnóticos','#ffe100'],['bzd','Benzodiacepinas y alfa-2','#ff8a1f'],['opi','Opioides','#7db8e8'],['rnm','Relajantes musculares','#ff5a4a'],['rev','Reversores y anticolinérgicos','#8fce7c'],
 ['vas','Vasopresores e inotrópicos','#d9a8e0'],['anh','Antihipertensivos y antiarrítmicos','#c9a3d4'],['al','Anestésicos locales','#b9bcbf'],['ana','Analgésicos y coadyuvantes','#e3d5b8'],['eme','Antieméticos','#f3b089'],['otr','Antibióticos, hemostasia y otros','#d5dde0'],['cri','Crisis','#ffffff']];
const DROGAS = [
 {g:'ind',n:'Propofol',p:[[10,'mg','Ampolla al 1 %, lista para usar']],u:[['Inducción',1.5,2.5,'mg/kg','M',{o:[1,1.5]}],['Mantenimiento TIVA',4,10,'mg/kg/h','A',{o:[3,6]}],['Sedación',1.5,4.5,'mg/kg/h','A',{o:[1,3]}]]},
 {g:'ind',n:'Etomidato',p:[[2,'mg','20 mg/10 mL, listo para usar']],u:[['Inducción',.2,.3,'mg/kg','M',{o:[.15,.2]}]],w:c=>c.S.sepsis&&'Sepsis: suprime la suprarrenal.'},
 {g:'ind',n:'Ketamina',p:[[10,'mg','2 mL de ampolla de 50 mg/mL + 8 mL de SSN'],[1,'mg','100 mg (2 mL) + 98 mL de SSN']],u:[['Inducción',1,2,'mg/kg','I',{o:[.5,1]}],['Bolo analgésico',.15,.3,'mg/kg','I'],['Infusión analgésica',.1,.2,'mg/kg/h','I',{p:1}]],w:c=>(c.S.isq||c.S.hta)&&'Puede causar taquicardia e hipertensión.'},
 {g:'ind',n:'Tiopental',p:[[25,'mg','1 g + 40 mL de SSN']],u:[['Inducción',3,5,'mg/kg','M',{o:[2,3]}]],x:c=>c.S.porf&&'Porfiria aguda: contraindicado.'},
 {g:'bzd',n:'Midazolam',p:[[1,'mg','5 mg/5 mL, listo para usar']],u:[['Ansiólisis',.01,.03,'mg/kg','I',{o:[.005,.015]}],['Inducción',.1,.2,'mg/kg','I',{o:[.05,.1]}]],w:c=>(c.age>=65||c.S.delp||c.S.demen)&&'Riesgo de delirium: evitar si es posible.'},
 {g:'bzd',n:'Dexmedetomidina',p:[[4,'mcg','200 mcg (2 mL) + 48 mL de SSN']],u:[['Carga en 10 a 20 min',.5,1,'mcg/kg','I',{o:[.25,.5]}],['Infusión',.2,.7,'mcg/kg/h','I',{o:[.1,.4]}]],w:c=>c.S.brad&&'Bradicardia o bloqueo AV: evitar.'},
 {g:'opi',n:'Fentanilo',p:[[50,'mcg','0,5 mg/10 mL, listo para usar']],u:[['Inducción',1,3,'mcg/kg','M',{o:[.5,1.5]}],['Bolo intraoperatorio',.5,1,'mcg/kg','M',{o:[.25,.5]}],['Infusión',1,3,'mcg/kg/h','M',{o:[.5,1.5]}]]},
 {g:'opi',n:'Remifentanilo',p:[[40,'mcg','2 mg + 50 mL de SSN']],u:[['Inducción en 60 s',.5,1,'mcg/kg','I',{o:[.25,.5]}],['Infusión',.05,.3,'mcg/kg/min','I',{o:[.03,.15]}]],nota:'Dejar analgesia de transición antes de suspender.'},
 {g:'opi',n:'Sufentanilo',p:[[5,'mcg','250 mcg (5 mL) + 45 mL de SSN']],u:[['Inducción',.1,.3,'mcg/kg','M',{o:[.05,.15]}],['Infusión',.2,.5,'mcg/kg/h','M',{o:[.1,.3]}]]},
 {g:'opi',n:'Morfina',p:[[1,'mg','10 mg (1 mL) + 9 mL de SSN']],u:[['Transición',.05,.1,'mg/kg','I',{o:[.03,.05]}],['Rescate cada 5 a 10 min',2,3,'mg','',{o:[1,2]}]],w:c=>c.renalMal?'Falla renal: acumula metabolito activo. Preferir hidromorfona o fentanilo.':c.S.asma&&'Asma: libera histamina.'},
 {g:'opi',n:'Hidromorfona',p:[[.2,'mg','2 mg (1 mL) + 9 mL de SSN']],u:[['Transición',.01,.015,'mg/kg','I',{o:[.005,.01]}],['Rescate cada 5 a 10 min',.2,.4,'mg','',{o:[.1,.2]}]]},
 {g:'opi',n:'Tramadol',p:[[50,'mg','100 mg/2 mL. Diluir en 100 mL de SSN y pasar en 20 a 30 min']],u:[['Analgesia cada 6 a 8 h',1,1.5,'mg/kg','I',{max:100,f:1}]],x:c=>c.S.mimao&&'IMAO: contraindicado.',w:c=>c.S.epil?'Epilepsia: baja el umbral convulsivo.':c.S.misrs?'ISRS: riesgo de síndrome serotoninérgico.':c.renalMal?'Falla renal: cada 12 h, máximo 200 mg al día.':c.age>75&&'Máximo 300 mg al día en > 75 años.'},
 {g:'opi',n:'Meperidina',p:[[10,'mg','100 mg (2 mL) + 8 mL de SSN']],u:[['Escalofrío',12.5,25,'mg','']],x:c=>c.S.mimao&&'IMAO: contraindicada.',w:c=>c.renalMal?'Falla renal: evitar, metabolito neurotóxico.':c.S.misrs?'ISRS: riesgo de síndrome serotoninérgico.':c.age>=65&&'Riesgo de delirium: evitar.'},
 {g:'rnm',n:'Succinilcolina',p:[[20,'mg','200 mg (2 mL de 100 mg/mL) + 8 mL de SSN']],u:[['Secuencia rápida',1,1.5,'mg/kg','R']],x:c=>c.S.hm?'Susceptible a hipertermia maligna: contraindicada.':c.S.denerv?'Denervación, inmovilización, quemadura > 24 h o miopatía: contraindicada por hiperpotasemia.':c.S.hiperk&&'Hiperpotasemia: contraindicada.',w:c=>c.S.dial&&'Diálisis: verificar potasio antes.'},
 {g:'rnm',n:'Rocuronio',p:[[10,'mg','50 mg/5 mL, listo para usar']],u:[['Intubación',.6,1,'mg/kg','I'],['Secuencia rápida',1,1.2,'mg/kg','I'],['Refuerzo',.1,.2,'mg/kg','I'],['Infusión',.3,.6,'mg/kg/h','I']]},
 {g:'rnm',n:'Vecuronio',p:[[1,'mg','10 mg + 10 mL de agua estéril']],u:[['Intubación',.08,.1,'mg/kg','I'],['Refuerzo',.01,.02,'mg/kg','I']],w:c=>c.renalMal&&'Falla renal: efecto prolongado.'},
 {g:'rnm',n:'Cisatracurio',p:[[2,'mg','10 mg/5 mL, listo para usar']],u:[['Intubación',.15,.2,'mg/kg','I'],['Refuerzo',.02,.03,'mg/kg','I'],['Infusión',1,2,'mcg/kg/min','I']]},
 {g:'rnm',n:'Atracurio',p:[[10,'mg','50 mg/5 mL, listo para usar']],u:[['Intubación',.4,.5,'mg/kg','I'],['Refuerzo',.08,.1,'mg/kg','I']],w:c=>c.S.asma&&'Asma: libera histamina.'},
 {g:'rev',n:'Sugammadex',p:[[100,'mg','200 mg/2 mL, listo para usar']],u:[['Bloqueo moderado, TOF ≥ 2',2,2,'mg/kg','R'],['Bloqueo profundo, PTC 1 a 2',4,4,'mg/kg','R'],['Reversión inmediata de rocuronio',16,16,'mg/kg','R']],nota:'Solo revierte rocuronio y vecuronio.',w:c=>[c.renalMal&&'Falla renal severa: no recomendado en ficha técnica.',c.S.caco&&'Anticonceptivo hormonal: usar método adicional por 7 días.'].filter(Boolean).join(' ')},
 {g:'rev',n:'Neostigmina',p:[[.5,'mg','0,5 mg/mL, listo para usar']],u:[['Reversión con TOF ≥ 0,4 o 4 respuestas',.03,.05,'mg/kg','I',{max:5}]],nota:'Siempre con anticolinérgico.',w:c=>c.S.asma&&'Asma: riesgo de broncoespasmo.'},
 {g:'rev',n:'Atropina',p:[[1,'mg','1 mg/mL, lista para usar']],u:[['Con neostigmina',.015,.02,'mg/kg','I',{max:2}],['Bradicardia, máx. 3 mg en total',.5,1,'mg','']],w:c=>c.age>=65&&'Riesgo de delirium anticolinérgico.'},
 {g:'rev',n:'Glicopirrolato',p:[[.2,'mg','0,2 mg/mL, si está disponible']],u:[['Con neostigmina',.007,.01,'mg/kg','I',{max:1}]]},
 {g:'rev',n:'Naloxona',p:[[.04,'mg','0,4 mg (1 mL) + 9 mL de SSN']],u:[['Titular cada 2 a 3 min',.04,.1,'mg','']]},
 {g:'rev',n:'Flumazenil',p:[[.1,'mg','0,5 mg/5 mL, listo para usar']],u:[['Por dosis, hasta 1 mg en total',.1,.2,'mg','']],w:c=>(c.S.epil||c.S.bzd)&&'Epilepsia o benzodiacepina crónica: riesgo de convulsión.'},
 {g:'vas',n:'Etilefrina',p:[[1,'mg','10 mg (1 mL) + 9 mL de SSN']],u:[['Bolo',1,2,'mg','']],w:c=>c.S.isq&&'Cardiopatía isquémica: evitar taquicardia.'},
 {g:'vas',n:'Efedrina',p:[[5,'mg','Diluir a 5 mg/mL según ampolla disponible']],u:[['Bolo',5,10,'mg','']],w:c=>(c.S.isq||c.S.mimao)&&'Cardiopatía isquémica o IMAO: preferir vasopresor directo.'},
 {g:'vas',n:'Fenilefrina',p:[[100,'mcg','10 mg (1 mL) + 99 mL de SSN']],u:[['Bolo',50,100,'mcg',''],['Infusión',.1,1,'mcg/kg/min','I']],w:c=>c.S.ic&&'Falla cardiaca: aumenta la poscarga.'},
 {g:'vas',n:'Norepinefrina',p:[[16,'mcg','4 mg (4 mL) + 246 mL de DAD 5 %']],u:[['Infusión',.02,.5,'mcg/kg/min','I']],nota:'Verificar si la ampolla rotula base o bitartrato.'},
 {g:'vas',n:'Epinefrina',p:[[16,'mcg','4 mg (4 mL) + 246 mL de DAD 5 %']],u:[['Infusión',.02,.3,'mcg/kg/min','I']]},
 {g:'vas',n:'Vasopresina',p:[[.2,'U','20 U (1 mL) + 99 mL de SSN']],u:[['Infusión fija',.01,.04,'U/min','']]},
 {g:'vas',n:'Dobutamina',p:[[1000,'mcg','250 mg + SSN hasta 250 mL']],u:[['Infusión',2.5,10,'mcg/kg/min','I']]},
 {g:'vas',n:'Dopamina',p:[[800,'mcg','200 mg (5 mL) + 245 mL de SSN']],u:[['Infusión',5,15,'mcg/kg/min','I']],w:c=>c.S.fa&&'Fibrilación auricular: proarrítmica.'},
 {g:'vas',n:'Milrinone',p:[[200,'mcg','20 mg (20 mL) + 80 mL de SSN']],u:[['Infusión sin carga',c=>c.S.dial||c.crcl!==null&&c.crcl<50?.2:.25,c=>c.S.dial||c.crcl!==null&&c.crcl<50?.4:.75,'mcg/kg/min','I']],w:c=>(c.S.dial||c.crcl!==null&&c.crcl<50)&&'Rango ya reducido por función renal.'},
 {g:'anh',n:'Labetalol',p:[[5,'mg','100 mg/20 mL, listo para usar']],u:[['Bolo cada 10 min',5,20,'mg','']],w:c=>(c.S.asma||c.S.brad)&&'Asma, bradicardia o bloqueo: evitar.'},
 {g:'anh',n:'Esmolol',p:[[10,'mg','100 mg/10 mL, listo para usar']],u:[['Bolo',.25,.5,'mg/kg','I'],['Infusión',50,200,'mcg/kg/min','I']],w:c=>c.S.brad&&'Bradicardia o bloqueo: evitar.'},
 {g:'anh',n:'Metoprolol',p:[[1,'mg','5 mg/5 mL, listo para usar']],u:[['Bolo lento cada 5 min, máx. 15 mg',1,5,'mg','']],w:c=>(c.S.asma||c.S.brad)&&'Asma, bradicardia o bloqueo: evitar.'},
 {g:'anh',n:'Nitroglicerina',p:[[200,'mcg','50 mg (10 mL) + 240 mL de DAD 5 %']],u:[['Infusión',10,200,'mcg/min','']],w:c=>c.S.valv&&'Estenosis aórtica severa: evitar.'},
 {g:'anh',n:'Nitroprusiato',p:[[200,'mcg','50 mg en 250 mL de DAD 5 %, proteger de la luz']],u:[['Infusión',.25,3,'mcg/kg/min','I']],w:c=>c.renalMal&&'Falla renal: riesgo de tiocianato.'},
 {g:'anh',n:'Amiodarona',p:[[1.5,'mg','150 mg (3 mL) + 97 mL de DAD 5 %']],u:[['Con pulso, en 10 min',150,150,'mg','']],w:c=>c.S.qt&&'QT prolongado: evitar.'},
 {g:'al',n:'Lidocaína sin epinefrina',p:[[20,'mg','Al 2 %']],u:[['Dosis máxima regional o infiltración',null,4.5,'mg/kg','I',{max:300}]]},
 {g:'al',n:'Lidocaína con epinefrina',p:[[20,'mg','Al 2 % con epinefrina 1:200.000']],u:[['Dosis máxima regional o infiltración',null,7,'mg/kg','I',{max:500}]]},
 {g:'al',n:'Bupivacaína sin epinefrina',p:[[5,'mg','Al 0,5 %']],u:[['Dosis máxima regional o infiltración',null,2,'mg/kg','I',{max:175}]]},
 {g:'al',n:'Bupivacaína con epinefrina',p:[[5,'mg','Al 0,5 % con epinefrina 1:200.000']],u:[['Dosis máxima regional o infiltración',null,3,'mg/kg','I',{max:225}]]},
 {g:'al',n:'Levobupivacaína',p:[[5,'mg','Al 0,5 %']],u:[['Dosis máxima regional o infiltración',null,2,'mg/kg','I',{max:150}]]},
 {g:'al',n:'Ropivacaína',p:[[7.5,'mg','Al 0,75 %']],u:[['Dosis máxima regional o infiltración',null,3,'mg/kg','I',{max:200}]]},
 {g:'al',n:'Bupivacaína pesada intratecal',p:[[5,'mg','Al 0,5 % hiperbárica']],u:[['Raquídea',7.5,15,'mg','',{o:[7.5,10]}]]},
 {g:'al',n:'Bupivacaína epidural',p:[[1.25,'mg','25 mL al 0,5 % + 75 mL de SSN = 0,125 %']],u:[['Infusión epidural',5,12.5,'mg/h','',{o:[3.75,7.5]}]]},
 {g:'al',n:'Fentanilo intratecal',p:[[50,'mcg','Sin conservantes']],u:[['Coadyuvante raquídeo',10,25,'mcg','',{o:[10,15]}]]},
 {g:'al',n:'Morfina intratecal',p:[[100,'mcg','Morfina SIN conservantes, llevar a 100 mcg/mL (0,1 mg/mL)']],u:[['Coadyuvante raquídeo',100,150,'mcg','',{o:[50,100]}]],nota:'Vigilancia respiratoria por 24 h.',w:c=>c.S.sahos&&'Apnea del sueño: vigilancia monitorizada.'},
 {g:'ana',n:'Lidocaína intravenosa',p:[[20,'mg','Al 2 % sin epinefrina ni conservantes']],u:[['Bolo en 2 a 3 min',1,1.5,'mg/kg','I'],['Infusión',1,1.5,'mg/kg/h','I',{max:120}]],x:c=>c.S.brad&&'Bloqueo AV sin marcapasos: contraindicada.',nota:'No combinar con bloqueos regionales. Sumar a la dosis total de anestésico local.'},
 {g:'ana',n:'Sulfato de magnesio',p:[[200,'mg','2 g/10 mL (20 %). Diluir en 100 mL de SSN y pasar en 15 a 20 min']],u:[['Bolo analgésico',30,50,'mg/kg','I',{f:1}],['Infusión',8,15,'mg/kg/h','I']],nota:'Potencia los relajantes musculares.',x:c=>c.S.nm&&'Enfermedad neuromuscular: contraindicado.',w:c=>c.renalMal&&'Falla renal: evitar infusión, riesgo de hipermagnesemia.'},
 {g:'ana',n:'Acetaminofén',p:[[10,'mg','1 g/100 mL, listo para usar, en 15 min']],u:[['Cada 6 a 8 h',c=>c.tbw<50?12.5*c.tbw:1000,c=>c.tbw<50?15*c.tbw:1000,'mg','']],w:c=>c.S.cirr&&'Cirrosis: máximo 2 g al día.'},
 {g:'ana',n:'Dipirona',p:[[500,'mg','1 g/2 mL. Diluir en 100 mL de SSN y pasar en 15 a 20 min']],u:[['Cada 6 a 8 h',15,30,'mg/kg','I',{max:2000,f:1}]],x:c=>c.S.aine&&'Alergia a AINE o pirazolonas: contraindicada.'},
 {g:'ana',n:'Ketorolaco',p:[[30,'mg','30 mg/mL, listo para usar']],u:[['Cada 6 a 8 h',15,30,'mg','',{o:[10,15]}]],aine:1},
 {g:'ana',n:'Diclofenaco',p:[[.75,'mg','75 mg (3 mL) + 97 mL de SSN, en 30 min']],u:[['Cada 12 h',75,75,'mg','']],aine:1},
 {g:'ana',n:'Parecoxib',p:[[20,'mg','40 mg + 2 mL de SSN']],u:[['Cada 12 h',40,40,'mg','',{o:[20,20]}]],aine:1},
 {g:'eme',n:'Dexametasona',p:[[4,'mg','8 mg/2 mL, lista para usar']],u:[['Después de la inducción',4,8,'mg','']],w:c=>(c.S.dmo||c.S.dmi)&&'Diabetes: vigilar glucemia.'},
 {g:'eme',n:'Ondansetrón',p:[[2,'mg','4 mg/2 mL u 8 mg/4 mL, listo para usar']],u:[['Al final de la cirugía',4,8,'mg','',{o:[4,4]}]],w:c=>c.S.qt&&'QT prolongado: evitar.'},
 {g:'eme',n:'Haloperidol',p:[[.5,'mg','5 mg (1 mL) + 9 mL de SSN']],u:[['Profilaxis o rescate',.5,1,'mg','']],x:c=>c.S.park&&'Parkinson: contraindicado.',w:c=>c.S.qt&&'QT prolongado: evitar.'},
 {g:'eme',n:'Droperidol',p:[[.25,'mg','2,5 mg (1 mL) + 9 mL de SSN']],u:[['Profilaxis o rescate',.625,1.25,'mg','']],x:c=>c.S.park&&'Parkinson: contraindicado.',w:c=>c.S.qt&&'QT prolongado: evitar.'},
 {g:'eme',n:'Metoclopramida',p:[[5,'mg','10 mg/2 mL, pasar lento']],u:[['Rescate',10,10,'mg','',{o:[5,10]}]],x:c=>c.S.park&&'Parkinson: contraindicada.'},
 {g:'eme',n:'Palonosetrón',p:[[.05,'mg','0,25 mg/5 mL, listo para usar']],u:[['Antes de la inducción',.075,.075,'mg','']]},
 {g:'otr',n:'Cefazolina',p:[[100,'mg','1 g + 10 mL de agua estéril']],u:[['Antes de la incisión, repetir cada 4 h',c=>c.tbw>=120?3000:2000,c=>c.tbw>=120?3000:2000,'mg','']],x:c=>c.S.peni&&'Reacción grave a betalactámicos: confirmar el alérgeno y usar alternativa si procede.'},
 {g:'otr',n:'Clindamicina',p:[[18,'mg','900 mg (6 mL) + 44 mL de SSN, en 30 min']],u:[['Alternativa en alergia, repetir cada 6 h',900,900,'mg','']]},
 {g:'otr',n:'Vancomicina',p:[[5,'mg','Diluir a 5 mg/mL y pasar a ≤ 1 g por hora']],u:[['Iniciar 60 a 120 min antes',15,15,'mg/kg','R',{max:2000}]]},
 {g:'otr',n:'Metronidazol',p:[[5,'mg','500 mg/100 mL, listo para usar']],u:[['Cobertura de anaerobios',500,500,'mg','']]},
 {g:'otr',n:'Ácido tranexámico',p:[[100,'mg','500 mg/5 mL. Diluir en 100 mL de SSN y pasar en 10 min']],u:[['Dosis inicial',10,15,'mg/kg','R',{max:1000,f:1}],['Infusión',1,2,'mg/kg/h','R']],w:c=>[c.S.epil&&'Epilepsia: riesgo de convulsión.',c.renalMal&&'Falla renal: reducir la dosis.',(c.S.ctev||c.S.cacv)&&'Trombosis reciente: evaluar riesgo y beneficio.'].filter(Boolean).join(' ')},
 {g:'otr',n:'Heparina no fraccionada',p:[[5000,'U','25.000 U/5 mL. Verificar el rótulo']],u:[['Anticoagulación vascular',70,100,'U/kg','R']],x:c=>c.S.chit&&'HIT: contraindicada.'},
 {g:'otr',n:'Enoxaparina, profilaxis',p:[[100,'mg','Jeringa prellenada']],u:[[c=>c.bmi>=40&&!c.renalMal?'Subcutánea cada 12 h':'Subcutánea cada 24 h',c=>c.renalMal?30:40,c=>c.renalMal?30:40,'mg','']],x:c=>c.S.chit&&'HIT: contraindicada.',w:c=>c.S.dial&&'Diálisis: preferir heparina no fraccionada.'},
 {g:'otr',n:'Hidrocortisona',p:[[50,'mg','100 mg + 2 mL de agua estéril']],u:[['Dosis de estrés en la inducción',50,100,'mg','']]},
 {g:'cri',n:'Epinefrina en paro',p:[[1,'mg','1 mg/mL sin diluir']],u:[['Cada 3 a 5 min',1,1,'mg','']]},
 {g:'cri',n:'Epinefrina en anafilaxia',p:[[10,'mcg','1 mg (1 mL) + 99 mL de SSN'],[1,'mg','1 mg/mL sin diluir']],u:[['IV, hipotensión moderada',10,20,'mcg',''],['IV, colapso',100,200,'mcg',''],['Intramuscular, sin acceso venoso',.3,.5,'mg','',{p:1}]]},
 {g:'cri',n:'Dantroleno',p:[[.333,'mg','Vial de 20 mg + 60 mL de agua estéril']],u:[['Hipertermia maligna, repetir hasta control',2.5,2.5,'mg/kg','R']],nota:'Suspender halogenados y succinilcolina.'},
 {g:'cri',n:'Emulsión lipídica 20 %',p:[[1,'mL','Lista para usar']],u:[['Bolo en 2 a 3 min',c=>c.tbw<70?1.5*c.ibw:100,c=>c.tbw<70?1.5*c.ibw:100,'mL',''],['Infusión en 15 a 20 min',c=>c.tbw<70?.25*c.ibw*15:200,c=>c.tbw<70?.25*c.ibw*20:250,'mL',''],['Máximo total',null,12,'mL/kg','I']],nota:'Toxicidad sistémica por anestésicos locales. Epinefrina en dosis ≤ 1 mcg/kg.'},
 {g:'cri',n:'Gluconato de calcio 10 %',p:[[100,'mg','1 g/10 mL, pasar en 5 a 10 min']],u:[['Hiperpotasemia o hipocalcemia',1000,3000,'mg','']]},
 {g:'cri',n:'Amiodarona en paro',p:[[50,'mg','150 mg/3 mL sin diluir']],u:[['Primera dosis',300,300,'mg',''],['Segunda dosis',150,150,'mg','']]}
];
const PESO = {R:['real','tbw'],I:['ideal','ibw'],M:['magro','lbw'],A:['ajustado','abw']};
const fmt = x => { if (x === 0) return '0'; const a = Math.abs(x), ex = a < 100 && Math.abs(x * 1000 - Math.round(x * 1000)) < 1e-7, d = ex ? 3 : a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 1 : a >= .1 ? 2 : 3; const [e, f] = x.toFixed(d).split('.'); const m = e.replace(/\B(?=(\d{3})+(?!\d))/g, e.length > 4 ? '\u00a0' : ''); const g = f && f.replace(/0+$/, ''); return g ? m + ',' + g : m; };
const rango = (a, b, u) => (a === null ? 'hasta ' + fmt(b >= 10 ? Math.floor(b * 10 + 1e-6) / 10 : b) : fmt(a) === fmt(b) ? fmt(b) : fmt(a) + ' a ' + fmt(b)) + ' ' + u;
// conc: {"Nombre|índice": valor} concentraciones cambiadas por el usuario
function dosis(c, conc = {}) {
  const val = (x, c) => typeof x === 'function' ? x(c) : x;
  return DROGAS.map(D => {
    const pr = D.p.map((p, i) => { const e = conc[D.n + '|' + i]; return {i, c:e > 0 ? e : p[0], u:p[1], t:p[2], ed:e > 0 && e !== p[0]}; });
    let x = D.x && D.x(c) || '', w = D.w && D.w(c) || '';
    if (D.aine) { if (c.S.aine) x = 'Alergia a AINE: contraindicado.'; else if (c.renalMal || c.S.dial) x = 'Falla renal severa: contraindicado.'; else if (c.S.ulc) x = 'Úlcera o sangrado digestivo: contraindicado.';
      else w = [c.crcl !== null && c.crcl < 60 && 'CrCl < 60: evitar.', c.S.ic && 'Falla cardiaca: evitar.', c.S.isq && 'Cardiopatía isquémica: evitar.', c.S.cirr && 'Cirrosis: evitar.'].filter(Boolean).join(' '); }
    const u = D.u.map(([l, lo, hi, un, pe, o = {}]) => {
      const red = c.reducir && o.o; let a = val(lo, c), b = val(hi, c); if (red) [a, b] = o.o;
      const [masa] = un.split('/'), kg = un.includes('/kg'), porMin = un.endsWith('/min'), inf = porMin || un.endsWith('/h');
      const W = kg ? c[PESO[pe][1]] : 1, P = pr[o.p || 0];
      let A = a === null ? null : a * W, B = b * W, tope = false;
      if (o.max) { if (B > o.max) { B = o.max; tope = true; } if (A !== null && A > o.max) A = o.max; }
      const f = masa === P.u ? 1 : masa === 'mcg' && P.u === 'mg' ? 1e-3 : masa === 'mg' && P.u === 'mcg' ? 1e3 : NaN;
      const v = q => q === null ? null : q * f / P.c * (porMin ? 60 : 1);
      return {l:val(l, c), ref:kg ? rango(a, b, un) : '', peso:kg ? PESO[pe][0] : '', total:rango(A, B, masa + (inf ? (porMin ? '/min' : '/h') : '')), vol:masa === 'mL' ? '' : rango(v(A), v(B), inf ? 'mL/h' : 'mL'), inf, dil:!!o.f, red:!!red, tope, prep:o.p || 0, A, B, vA:v(A), vB:v(B)};
    });
    return {g:D.g, n:D.n, pr, u, x, w, nota:D.nota || ''};
  });
}
if (typeof module !== 'undefined') module.exports = {GRUPOS,DROGAS,dosis,fmt};
