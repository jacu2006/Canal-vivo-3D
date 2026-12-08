# Canal Vivo 3D — página web

Proyecto semestral de Animación Digital (UTP, II Semestre 2026).

## Estructura

- `index.html`: la página.
- `css/estilos.css`: estilos.
- `js/datos.js`: textos de las escenas, narración de Luis y datos del Canal.
- `js/main.js`: navegación, escenas e interacción.
- `js/visor3d.js`: visor Three.js que carga los modelos .glb.
- `modelos/`: aquí van los .glb exportados de Blender (está vacía).

## Modelos que espera la página

Exportarlos de Blender como glTF Binary (.glb), con Draco, Apply Modifiers y Animation activados:

- `modelos/esclusa.glb`
- `modelos/esclusa-1914.glb`
- `modelos/esclusa-2016.glb`
- `modelos/historia.glb`

Si falta un modelo, la página igual funciona y muestra un modelo provisional en el visor.

## Cómo verla

Los .glb no cargan abriendo `index.html` con doble clic. Hay que usar un servidor local:

- VS Code con la extensión Live Server: clic derecho en `index.html` y luego "Open with Live Server".
- O en una terminal, dentro de esta carpeta: `python -m http.server 8000` y abrir http://localhost:8000

## Publicarla

Arrastra la carpeta completa a https://app.netlify.com/drop y te da un enlace para compartir.
