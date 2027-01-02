# Venoflow

Plataforma educativa interactiva de accesos venosos. Diseñado por LOMO Soluciones en anestesia.

Se abre con `index.html`, sin instalación ni servidor.

- `datos.js`: catéteres, flujos con su fuente, venas, pasos de Seldinger, soluciones y casos
- `motor.js`: modelo de flujo y dibujo
- `flujo.js`, `puncion.js`, `fisiologia.js`: cada módulo
- `app.js`: navegación y casos

Material educativo. No reemplaza la práctica supervisada ni el protocolo institucional.

## Imágenes

`img/` contiene renders propios hechos con Blender (Cycles), exportados a WebP. La página los superpone por capas y los mueve según la simulación.

- Anatomía: BodyParts3D, © The Database Center for Life Science, CC BY 4.0. Modificada por [open-anatomy-3d](https://github.com/MervinR07/open-anatomy-3d) (CC BY 4.0) y Bússola MED, y adaptada para Venoflow. El trayecto de la yugular se prolongó de forma esquemática.
- Manos: WebXR Input Profiles, © 2019 Amazon, licencia MIT.
- Las fotos son ilustrativas: el tamaño del conector no cambia con el calibre, solo su color.
