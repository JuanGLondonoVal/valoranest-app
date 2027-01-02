# FisioEstesio

Fisiología aplicada a la anestesiología, interactiva y animada. Diseñado por LOMO soluciones en Anestesia.

Material educativo para anestesiólogos y residentes. Los simuladores son modelos
matemáticos simplificados: reproducen tendencias, no valores de un paciente concreto.

## Estructura

- `index.html`: armazón, estilos y carga de módulos.
- `app.js`: registro de temas, navegación por `#tema-subtema` y utilidades (sliders, animación, escalas).
- `motor.js`: motor cardiovascular (ventrículo de elastancia variable + Windkessel de 3 elementos).
- `temas/cardiaca.js`: tema de fisiología cardiaca con sus subtemas.

## Cómo agregar un subtema

En el archivo del tema, añade una entrada al arreglo `sub` del `FE.tema({...})`:

```js
{ id: 'coronaria', titulo: 'Circulación coronaria', intro: '…', render: el => { /* pinta en el */ } }
```

## Cómo agregar un tema nuevo

Crea `temas/<tema>.js`, llama a `FE.tema({ id, titulo, nav, sub: [...] })` y agrega
su `<script>` en `index.html` antes de `FE.iniciar()`.

## Temas

- **Cardiaca**: ciclo cardiaco (Wiggers animado), bucle presión-volumen, retorno venoso (Guyton), balance de O₂ miocárdico.
