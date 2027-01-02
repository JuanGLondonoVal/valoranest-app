# FisioEstesio

Fisiología aplicada a la anestesiología, interactiva y animada. Diseñado por LOMO soluciones en Anestesia.

Material educativo para anestesiólogos y residentes. Los simuladores son modelos
matemáticos simplificados: reproducen tendencias, no valores de un paciente concreto.

## Estructura

- `index.html`: armazón, estilos y carga de módulos.
- `app.js`: registro de temas, navegación por `#tema-subtema` y utilidades (sliders, animación, escalas).
- `motor.js`: motor cardiovascular (ventrículo de elastancia variable + Windkessel de 3 elementos).
- `temas/cardiaca.js`: tema de fisiología cardiaca (ciclo, bucle PV, retorno venoso, O₂ miocárdico).
- Subtemas, cada uno en su archivo y registrado con `FE.subtema('cardiaca', {...}, posicion)`
  (el tercer argumento fija el orden en el índice):

  | Archivo | Subtema |
  | --- | --- |
  | `temas/valvulas.js` | Valvulopatías |
  | `temas/autonomico.js` | Barorreflejo y control autonómico |
  | `temas/coronaria.js` | Circulación coronaria |
  | `temas/perico.js` | Pericardio y taponamiento |
  | `temas/monitor.js` | Monitorización hemodinámica |
  | `temas/shunts.js` | Cortocircuitos y congénitas |
  | `temas/electro.js` | Potencial de acción |
  | `temas/calcio.js` | Calcio y contracción |
  | `temas/derecho.js` | VD e interacción cardiopulmonar |

- Tema respiratorio (`FE.tema` en `temas/respi.js`, subtemas con `FE.subtema('respiratoria', ...)`):

  | Archivo | Subtema |
  | --- | --- |
  | `temas/respi.js` | Mecánica ventilatoria |
  | `temas/oxigeno.js` | Oxigenación y V/Q |

Cada subtema abre con un panel de fórmulas (`FE.panelFormulas`) cuyos valores se
recalculan en vivo con las palancas y los escenarios de ese subtema.

## Cómo agregar un subtema

Crea `temas/<subtema>.js` con su propio IIFE y regístralo al final:

```js
FE.subtema('cardiaca', {
  id: 'coronaria', titulo: 'Circulación coronaria', intro: '…',
  render: el => {
    el.append(FE.panelFormulas(['cadena', 'de', '*pasos*'], [{ n: 'Fórmula', f: 'A = B × C', v: m => '…' }]));
    // figuras, controles y texto
  }
});
```

Luego añade su `<script>` en `index.html`. Utilidades disponibles: `FE.h`, `FE.sv`,
`FE.slider`, `FE.mets`, `FE.anim`, `FE.vive`, `FE.escala`, `FE.cadena`, `FE.panelFormulas`.

## Cómo agregar un tema nuevo

Crea `temas/<tema>.js`, llama a `FE.tema({ id, titulo, nav, sub: [...] })` y agrega
su `<script>` en `index.html` antes de `FE.iniciar()`.

## Temas

- **Cardiaca**: ciclo cardiaco (Wiggers animado), bucle presión-volumen, retorno venoso (Guyton),
  valvulopatías sobre el bucle, retorno venoso (Guyton), barorreflejo y control autonómico,
  balance de O₂ miocárdico, circulación coronaria, potencial de acción y conducción,
  acoplamiento excitación-contracción (calcio) y ventrículo derecho e interacción cardiopulmonar.

Los subtemas de coronaria y valvulopatías traen su propio modelo hemodinámico; el de
barorreflejo es una simulación en lazo cerrado que corre en tiempo real con eventos
(hemorragia, inducción, laringoscopia, Valsalva).
