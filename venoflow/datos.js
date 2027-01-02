// Datos de Venoflow. Cada flujo lleva sus condiciones de medición y su fuente.
// luces: Q ml/min medido, cm = presión de medición en cmH2O, mu = viscosidad relativa del líquido de prueba,
// d = diámetro interno equivalente aproximado (mm), L = longitud (mm).
// Yelcos B. Braun: [calibre, largo en mm, ml/min por gravedad]. El primero de cada calibre es el que se muestra al abrir.
const LINEAS = {
  intro: { n: 'Introcan Safety', src: 'Catálogos B. Braun Introcan Safety', t: [[24, 19, 22], [22, 25, 35], [20, 32, 60], [20, 25, 65], [18, 32, 105], [18, 45, 100], [16, 50, 210], [16, 32, 215], [14, 50, 345]] },
  intro3: { n: 'Introcan Safety 3', src: 'B. Braun Introcan Safety 3, FDA 510(k) K213085', t: [[24, 19, 22], [22, 25, 35], [20, 32, 60], [20, 25, 65], [20, 50, 55], [18, 32, 105], [18, 45, 100], [16, 50, 185], [14, 50, 310]] },
  vaso: { n: 'Vasofix Safety', src: 'Catálogos B. Braun Vasofix Safety', t: [[24, 19, 22], [22, 25, 36], [20, 33, 61], [18, 33, 103], [18, 45, 96], [17, 45, 128], [16, 50, 196], [14, 50, 343]] }
};
const y = (G, color, od, d, uso) => ({ id: 'g' + G, G, n: `Yelco ${G}G`, fam: 'yelco', color, od, d, vena: od > 1.4 ? 6 : 4.5, cond: 'Gravedad, prueba del fabricante con el catéter solo', uso });
const TODOS = [
  y(24, '#f2c500', .7, .5, 'Neonatos, lactantes y venas muy frágiles. No sirve para reanimar.'),
  y(22, '#1b6fc2', .9, .65, 'Niños y adultos con venas pequeñas. Líquidos de mantenimiento y medicamentos.'),
  y(20, '#ef6fa5', 1.1, .82, 'Cirugía de bajo sangrado, medicamentos y la mayoría de adultos estables.'),
  y(18, '#1f9d55', 1.3, 1, 'Cirugía con posible transfusión. Equilibrio entre flujo y facilidad.'),
  y(17, '#d9dcdf', 1.5, 1.15, 'Calibre intermedio entre 18G y 16G. De estas tres líneas, solo aparece en Vasofix.'),
  y(16, '#8b9096', 1.7, 1.3, 'Cirugía mayor y trauma. Transfusión rápida.'),
  y(14, '#f07d1a', 2.2, 1.75, 'Choque hemorrágico. Corto y ancho: supera a muchos catéteres centrales.'),
  { id: 'cvc', n: 'Certofix Trio 7 Fr, 20 cm, 3 luces', corto: 'CVC 7 Fr 3 luces', fam: 'cvc', color: '#3d62c9', od: 2.33, L: 200, vena: 15,
    luces: [{ n: 'Distal 16G', Q: 46, cm: 100, mu: 1, d: 1.05, L: 200 }, { n: 'Medial 18G', Q: 22, cm: 100, mu: 1, d: .8, L: 200 }, { n: 'Proximal 18G', Q: 22, cm: 100, mu: 1, d: .8, L: 200 }],
    dato: '46, 22 y 22 ml/min', rango: 'Distal, medial y proximal. Suman 90 con las tres abiertas', cond: 'Gravedad, prueba del fabricante con el catéter solo',
    uso: 'Vasopresores, soluciones irritantes, varias infusiones a la vez y presión venosa central. No es un acceso de reanimación.', src: 'Catálogo B. Braun, Certofix Trio V 720' },
  { id: 'ric7', n: 'Introductor periférico RIC 7 Fr', corto: 'RIC 7 Fr', fam: 'intro', color: '#b2367a', od: 2.3, L: 51, vena: 6,
    luces: [{ n: 'Única', Q: 500, cm: 100, mu: 1, d: 2.1, L: 51 }], dato: '500 ml/min', rango: 'Cifra máxima del fabricante', cond: 'Dato del fabricante. La revisión no detalla la presión usada',
    uso: 'Se cambia por un yelco ya colocado (20G o mayor) usando guía. Necesita una vena de buen calibre.', src: 'Scorer y cols., BJA Open 2025' },
  { id: 'ric8', n: 'Introductor periférico RIC 8.5 Fr', corto: 'RIC 8.5 Fr', fam: 'intro', color: '#8e1f4f', od: 2.8, L: 64, vena: 7,
    luces: [{ n: 'Única', Q: 572, cm: 100, mu: 1, d: 2.6, L: 64 }], dato: '572 ml/min', rango: 'Hasta 1200 ml/min como máximo descrito', cond: 'Dato del fabricante. La revisión no detalla la presión usada',
    uso: 'Hemorragia masiva cuando hay una buena vena en el antebrazo o el pliegue.', src: 'Scorer y cols., BJA Open 2025' },
  { id: 'mac', n: 'Introductor central 9 Fr (MAC)', corto: 'Introductor 9 Fr', fam: 'intro', color: '#5a4bb5', od: 3.8, L: 115, vena: 15, est: true,
    luces: [{ n: 'Distal 9 Fr', Q: 1000, cm: 295, mu: 3, d: 2.6, L: 115 }], dato: '≈ 600 ml/min', rango: 'Llegó a 1000 ml/min, el tope del infusor rápido', cond: 'Estimado para cristaloide a 100 cm, desde la conductancia medida con glóbulos rojos y plasma (4.6 ml/min/mmHg)',
    uso: 'Reanimación masiva por vía central y paso de catéter de arteria pulmonar.', src: 'Milne y cols., Transfusion 2021' },
  { id: 'hd', n: 'Catéter de alto flujo (hemodiálisis) 12 Fr', corto: 'Alto flujo 12 Fr', fam: 'hd', color: '#0f8f8a', od: 4, L: 160, vena: 15,  est: true,
    luces: [{ n: 'Venosa', Q: 220, cm: 136, mu: 3, d: 1.8, L: 160 }, { n: 'Arterial', Q: 220, cm: 136, mu: 3, d: 1.8, L: 160 }],
    dato: '220 a 370 ml/min con bomba', rango: '220 con 100 mmHg y 370 con 200 mmHg. Otras marcas informan hasta 400', cond: 'Bomba de diálisis y líquido similar a la sangre. Por gravedad, aquí se estima',
    uso: 'Hemodiálisis, terapia de reemplazo renal continua y aféresis. Puede servir para reanimar si ya está colocado.', src: 'Teleflex, catéteres agudos de hemodiálisis' }
];
TODOS.forEach(d => d.corto ??= d.n);
let DEV = [];
// Aplica la línea de yelcos elegida y el largo elegido por calibre
const largos = (linea, G) => LINEAS[linea].t.filter(f => f[0] === G);
function ponLinea(linea, largo) {
  DEV = TODOS.filter(d => !d.G || largos(linea, d.G).length);
  for (const d of DEV) if (d.G) {
    const op = largos(linea, d.G), [, L, Q] = op.find(f => f[1] === largo[d.G]) || op[0];
    Object.assign(d, { L, dato: `${Q} ml/min`, rango: op.map(f => `${f[2]} ml/min con ${f[1]} mm`).join(', '), src: LINEAS[linea].src, luces: [{ n: 'Única', Q, cm: 100, mu: 1, d: d.d, L }] });
  }
}
const LIQ = [['Cristaloide', 1], ['Cristaloide a 37 °C', .7], ['Plasma', 1.7], ['Sangre total', 4], ['Glóbulos rojos', 6]];

const VENAS = [
  { id: 'facil', n: 'Antebrazo, visible', c: 4, r: 1.5, min: 10, max: 30, txt: 'Vena recta a 4 mm de profundidad. Buen punto de partida.' },
  { id: 'fragil', n: 'Frágil y móvil', c: 3, r: 1.1, min: 10, max: 20, roll: true, txt: 'Adulto mayor: vena fina que rueda si no fijas la piel.' },
  { id: 'honda', n: 'Profunda, con ecógrafo', c: 11, r: 2, min: 30, max: 45, txt: 'Vena basílica a 11 mm. Exige más ángulo y un catéter largo.' }
];

// Seldinger: la primera opción es la correcta; se barajan al mostrar.
const SELD = [
  { t: 'Preparación', q: 'El paciente está monitorizado y con consentimiento. ¿Qué sigue?', o: [
    ['Lista de chequeo, clorhexidina, barreras estériles máximas y cabeza abajo si la tolera', 'La posición de Trendelenburg distiende la yugular y reduce el riesgo de embolia aérea.'],
    ['Guantes limpios y campo pequeño', 'Un catéter central exige gorro, tapabocas, bata, guantes estériles y campo de cuerpo completo.'],
    ['Puncionar primero y cubrir después', 'La contaminación ocurre al insertar. El campo estéril va antes.']] },
  { t: 'Punción', q: 'La vena está identificada con el ecógrafo. ¿Cómo entras?', o: [
    ['Aguja con aspiración continua, viendo la punta en tiempo real', 'Ver la punta, no solo el tallo, evita atravesar la pared posterior y llegar a la carótida.'],
    ['Marcar la piel, guardar el ecógrafo y puncionar', 'La guía en tiempo real es preferible a solo marcar, sobre todo en yugular interna.'],
    ['Avanzar hasta tocar hueso y retirar aspirando', 'Esa maniobra aumenta punciones arteriales y pleurales.']] },
  { t: 'Guía', q: 'Aspiras sangre con facilidad. ¿Qué haces?', o: [
    ['Pasar la guía en J sin forzar y mirando el monitor', 'Si aparecen extrasístoles, retira la guía unos centímetros. Nunca avances contra resistencia.'],
    ['Confiar en que es vena porque la sangre es oscura', 'El color y la falta de pulso no confirman que estás en vena.'],
    ['Dilatar de inmediato', 'Sin guía no hay trayecto seguro para el dilatador.']] },
  { t: 'Retiro de la aguja', q: 'La guía pasó sin resistencia. ¿Qué sigue?', o: [
    ['Retirar la aguja sosteniendo siempre la guía', 'La guía debe estar en tu mano o a la vista en todo momento.'],
    ['Soltar la guía y retirar la aguja con las dos manos', 'Así se pierde una guía dentro del paciente.'],
    ['Halar la guía a través de la aguja', 'El bisel puede cortar la guía. Si hay que retirarla, salen juntas.']] },
  { t: 'Confirmación', q: 'Solo queda la guía en el vaso. ¿Qué es indispensable antes de dilatar?', o: [
    ['Confirmar que la guía está en la vena, con ecógrafo u otro método', 'Una aguja 18G en la carótida suele resolverse con compresión. Un dilatador en la carótida puede ser una catástrofe.'],
    ['Mirar el color de la sangre', 'No es confiable, menos aún con hipoxemia o choque.'],
    ['Pedir la radiografía de tórax', 'Se hace al final. Ahora necesitas una confirmación inmediata.']] },
  { t: 'Dilatación', q: 'Ves la guía dentro de la yugular. ¿Cómo dilatas?', o: [
    ['Incisión pequeña y dilatador solo hasta la profundidad de la vena', 'El dilatador abre piel y tejido. Si entra completo puede romper la vena.'],
    ['Introducir el dilatador hasta el tope', 'Es más largo de lo necesario y puede perforar la vena o la pleura.'],
    ['Saltar la dilatación y empujar el catéter', 'El catéter blando se dobla contra el tejido.']] },
  { t: 'Catéter', q: 'Retiras el dilatador y comprimes. ¿Qué sigue?', o: [
    ['Avanzar el catéter cuando la guía asome por la luz distal y la tengas sujeta', 'Primero ves la guía por atrás, luego avanzas el catéter.'],
    ['Avanzar el catéter y buscar la guía después', 'Es la causa clásica de guía retenida.'],
    ['Retirar la guía y meter el catéter por el trayecto', 'Sin guía el catéter no sigue el trayecto.']] },
  { t: 'Retiro de la guía', q: 'El catéter está a la profundidad elegida. ¿Y ahora?', o: [
    ['Retirar la guía completa y decirlo en voz alta', 'Verifica que salió entera y que el equipo la contó.'],
    ['Conectar líquidos con la guía adentro', 'La guía ocupa la luz y puede migrar.'],
    ['Cortar el tramo que sobra de la guía', 'Nunca se corta: el resto quedaría en el corazón.']] },
  { t: 'Comprobación final', q: 'Guía afuera. ¿Cómo terminas?', o: [
    ['Aspirar y lavar cada luz, fijar, cubrir y confirmar la punta', 'Con radiografía, ecografía o electrocardiograma intracavitario según tu protocolo. Revisa también si hay neumotórax.'],
    ['Lavar solo la luz distal', 'Las demás luces quedan con aire y se pueden ocluir.'],
    ['Iniciar vasopresor sin comprobar', 'Salvo emergencia, primero confirma que todas las luces están en la vena.']] }
];

const SITIOS = {
  yug: ['Yugular interna', 'Superficial, compresible y fácil de ver con ecógrafo. La derecha va casi recta a la vena cava superior.', 'Riesgo de punción carotídea. Incómoda en el paciente despierto y difícil con collar cervical.'],
  sub: ['Subclavia', 'Menos infección y trombosis que las otras vías. Cómoda y estable en hipovolemia.', 'Mayor riesgo de neumotórax y no se puede comprimir bien. Evítala en coagulopatía y en enfermedad renal que pueda necesitar fístula.'],
  fem: ['Femoral', 'Sin riesgo de neumotórax, compresible y lejos de la vía aérea. Útil en emergencia.', 'Más trombosis y más riesgo de contaminación. Limita el movimiento. Evítala si hay lesión de cava inferior o de pelvis.']
};

const SOL = [
  { n: 'Solución salina 0.9%', v: [250, 750, 0], c: 'Na 154, Cl 154 mEq/l. 308 mOsm/l', t: 'Se queda fuera de la célula. Con volúmenes altos produce acidosis hiperclorémica.' },
  { n: 'Lactato de Ringer', v: [250, 750, 0], c: 'Na 130, Cl 109, K 4, Ca 3, lactato 28 mEq/l. 273 mOsm/l', t: 'Cristaloide balanceado, un poco hipotónico. Precaución en trauma craneoencefálico.' },
  { n: 'Plasma-Lyte', v: [250, 750, 0], c: 'Na 140, Cl 98, K 5, Mg 3, acetato 27, gluconato 23 mEq/l. 294 mOsm/l', t: 'Balanceado y cercano a la osmolaridad del plasma.' },
  { n: 'Dextrosa 5%', v: [83, 250, 667], c: 'Glucosa 50 g/l. 278 mOsm/l en la bolsa', t: 'La glucosa se metaboliza y queda agua libre, que entra a la célula. No sirve para reanimar.' },
  { n: 'Albúmina 5%', v: [1000, 0, 0], c: 'Albúmina 50 g/l, Na cercano a 145 mEq/l', t: 'Modelo ideal con barrera intacta. En sepsis o inflamación una parte escapa al intersticio.' }
];

const CASOS = [
  { q: 'Trauma abdominal, presión 70/40 y una buena vena en cada pliegue del codo. Vas a iniciar transfusión masiva. ¿Qué acceso colocas primero?', o: ['Dos yelcos 14G o 16G cortos', 'Un catéter central de 3 luces', 'Un yelco 20G en la mano'], r: 0, e: 'Un 14G de B. Braun da entre 310 y 345 ml/min según la línea. La luz más ancha del catéter central de 3 luces da unos 46.' },
  { q: 'Ya tiene un yelco 18G funcionando, pero el sangrado supera lo que pasas. ¿Cómo ganas más flujo sin otra punción?', o: ['Subir la bolsa 20 cm', 'Cambiarlo por un introductor RIC con guía, si la vena lo permite', 'Agregar una extensión con llave de tres vías'], r: 1, e: 'El RIC aprovecha la misma vena. Subir la bolsa 20 cm aporta poco y la extensión resta flujo.' },
  { q: 'Choque séptico que necesita norepinefrina por varios días, además de antibióticos y nutrición parenteral. ¿Qué acceso le sirve mejor?', o: ['Catéter venoso central de varias luces', 'Introductor de 9 Fr', 'Yelco 24G'], r: 0, e: 'Aquí importan la vena central y las luces separadas, no el flujo máximo.' },
  { q: 'Un paciente en cuidado intensivo requiere terapia de reemplazo renal continua. ¿Qué catéter necesita?', o: ['Catéter central de 3 luces', 'Catéter de alto flujo de 12 Fr', 'Yelco 14G'], r: 1, e: 'La bomba debe extraer y devolver cientos de mililitros por minuto al tiempo, por dos luces amplias.' },
  { q: 'Con un introductor de 9 Fr la transfusión va lenta. Tiene equipo estándar, extensión y conector sin aguja. ¿Cuál es el problema más probable?', o: ['El introductor es muy corto', 'El circuito limita el flujo, no el catéter', 'La sangre está tibia'], r: 1, e: 'Con catéteres grandes, el equipo pasa a ser la resistencia principal. Quita la extensión y el conector y usa un equipo de alto flujo.' },
  { q: 'Al puncionar la yugular aspiras sangre oscura, no pulsátil, con presión arterial de 60/30. ¿Puedes dilatar?', o: ['Sí, el color lo confirma', 'Sí, si la guía pasó fácil', 'No hasta confirmar la guía dentro de la vena'], r: 2, e: 'En choque, la sangre arterial puede verse oscura y sin pulso. Confirma la guía con ecógrafo antes de dilatar.' }
];
// Posición del conector de color en cada foto (izquierda, arriba, ancho, alto en %)
const HUB = {"mano1": [33.25, 42.0, 6.083, 15.6], "canula": [37.833, 42.0, 6.5, 10.6], "fijado": [39.0, 42.0, 5.333, 10.0]};
