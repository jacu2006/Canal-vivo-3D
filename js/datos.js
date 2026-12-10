// Todos los textos y datos de la página en un solo lugar.
// Si cambian un texto aquí, cambia en toda la página. Deben coincidir con el informe.

export const ETAPAS = ['Nube', 'Río', 'Lago Gatún', 'Esclusa', 'Océano'];

// Escenas del modo guiado "El viaje de la gota" (storyboard 1–8 + escena 9).
// "estado" le dice al visor 3D qué mostrar. "clip" es el nombre del clip en el GLB de Blender.
export const ESCENAS = [
  {
    titulo: 'Nube y selva', corto: 'Se forma la gota y cae sobre la cuenca', etapa: 0, clip: 'Escena1_Nube',
    audio: './audio/escena-01.mp3',
    luis: '“Hola, soy Luis, práctico del Canal. Esta gota acaba de caer sobre la selva de la cuenca. Síguela: va a mover un barco.”',
    estado: { camara: 'nube', nube: 1, gotaRuta: 'caida', nivel: 0, compMar: 0, compLago: 0, barcoX: -44 }
  },
  {
    titulo: 'Río', corto: 'La gota corre hacia el lago', etapa: 1, clip: 'Escena2_Rio',
    audio: './audio/escena-02.mp3',
    luis: '“La gota baja por el río Chagres. Todos los ríos de la cuenca llevan la lluvia hasta el mismo lugar: el lago.”',
    estado: { camara: 'rio', nube: 0, gotaRuta: 'rio', nivel: 0, compMar: 0, compLago: 0, barcoX: -44 }
  },
  {
    titulo: 'Lago Gatún', corto: '26 m sobre el nivel del mar', etapa: 2, clip: 'Escena3_Lago',
    audio: './audio/escena-03.mp3',
    luis: '“Este es el Lago Gatún, 26 metros sobre el nivel del mar. Aquí se guarda el agua de todo el Canal.”',
    estado: { camara: 'lago', nube: 0, gotaRuta: 'lago', nivel: 0, compMar: 0, compLago: 0, barcoX: -44 }
  },
  {
    titulo: 'Barco en espera', corto: 'Un barco llega desde el océano', etapa: 3, clip: 'Escena4_Entrada',
    audio: './audio/escena-04.mp3',
    luis: '“Un barco llega desde el mar. Está 26 metros más abajo que el lago. Se abre la compuerta del mar y el barco entra a la cámara.”',
    estado: { camara: 'lateral', nube: 0, gotaRuta: 'lago', nivel: 0, compMar: 1, compLago: 0, barcoX: 0 }
  },
  {
    titulo: 'Llenado', corto: 'La gota llena la cámara y el barco sube', etapa: 3, clip: 'Escena5_Llenado',
    audio: './audio/escena-05.mp3',
    luis: '“Ahora se abren las válvulas. Nuestra gota baja por la alcantarilla, entra por el fondo de la cámara y, junto con millones de litros más, levanta al barco. Sin bombas: solo gravedad.”',
    estado: { camara: 'corte', nube: 0, gotaRuta: 'llenado', nivel: 1, compMar: 0, compLago: 0, barcoX: 0, valvula: 1 }
  },
  {
    titulo: 'Salida al lago', corto: 'El barco sigue hacia el Lago Gatún', etapa: 3, clip: 'Escena6_Salida',
    audio: './audio/escena-06.mp3',
    luis: '“Los niveles ya son iguales. Se abre la compuerta del lago y el barco sigue su camino.”',
    estado: { camara: 'detras', nube: 0, gotaRuta: null, nivel: 1, compMar: 0, compLago: 1, barcoX: 44 }
  },
  {
    titulo: 'Vaciado', corto: 'La gota sale hacia el océano', etapa: 4, clip: 'Escena7_Vaciado',
    audio: './audio/escena-07.mp3',
    luis: '“Para bajar se hace al revés: el agua de la cámara sale hacia el mar. Nuestra gota termina su viaje en el océano.”',
    estado: { camara: 'corte', nube: 0, gotaRuta: 'vaciado', nivel: 0, compMar: 0, compLago: 0, barcoX: 44, valvula: 1 }
  },
  {
    titulo: 'Cierre', corto: 'El Canal se mueve con lluvia', etapa: 4, clip: 'Escena8_Cierre',
    audio: './audio/escena-08.mp3',
    luis: '“Cada barco que cruza manda al mar unos 200 millones de litros de agua dulce. El Canal no se mueve con motores: se mueve con lluvia.”',
    estado: { camara: 'general', nube: 1, gotaRuta: null, nivel: 0, compMar: 0, compLago: 0, barcoX: 44 }
  },
  {
    titulo: 'Rebobinado del lago', corto: 'El lago se vacía en el tiempo hasta 1906: así empieza la Historia', etapa: 4, clip: 'Escena9_Rebobinado',
    audio: './audio/escena-09-1906.mp3',
    audioAmbiente: './audio/escena-09.mp3',
    luis: '“Pero no siempre hubo lago. Volvamos atrás en el tiempo… hasta 1906, cuando se decidió hacer un canal con esclusas.”',
    estado: { camara: 'general', nube: 0, gotaRuta: null, nivel: 0, compMar: 0, compLago: 0, barcoX: 44, rebobinar: 1 }
  }
];

// Pasos del simulador "¿Cómo funciona?"
export const PASOS = [
  { titulo: 'Cerrar la compuerta del mar', ayuda: 'El barco ya está dentro de la cámara.' },
  { titulo: 'Abrir las válvulas', ayuda: 'El agua del lago baja por la alcantarilla.' },
  { titulo: 'Esperar a que se igualen los niveles', ayuda: 'Unos 8 a 10 minutos en la vida real.' },
  { titulo: 'Abrir la compuerta del lago', ayuda: 'Ya no hay diferencia de altura.' },
  { titulo: 'Avanzar el barco', ayuda: 'Sigue hacia el Lago Gatún.' }
];

// Por qué cada paso no se puede hacer antes de tiempo
export const ERRORES = [
  null,
  'Primero cierra la compuerta del mar. Si abres las válvulas con ella abierta, el agua del lago se iría directo al mar.',
  'Antes hay que abrir las válvulas. Sin agua entrando, los niveles nunca se igualan.',
  'Si intentas abrir la compuerta del lago ahora, el agua caería de golpe sobre el barco. Primero hay que igualar los niveles.',
  'El barco no puede avanzar con la compuerta del lago cerrada.'
];

export const PALABRAS = [
  ['Esclusa', 'Escalón de agua que sube o baja a los barcos.'],
  ['Cámara', 'El espacio entre dos compuertas donde entra el barco.'],
  ['Compuerta', 'La puerta gigante que separa dos niveles de agua.'],
  ['Alcantarilla', 'Túnel por donde el agua pasa de un nivel a otro.'],
  ['Válvula', 'Controla cuándo el agua puede pasar por la alcantarilla.']
];

// Recorrido del Canal. x, y son posiciones en el mapa SVG (600 x 360).
export const PUNTOS = [
  { n: 1, lugar: 'Agua Clara', tipo: 'Esclusa', saber: '3 escalones para buques Neopanamax (2016)', x: 150, y: 96, escalones: '3', conecta: 'Mar Caribe y Lago Gatún', desde: '2016', visitar: 'Centro de visitantes de Agua Clara' },
  { n: 2, lugar: 'Gatún', tipo: 'Esclusa', saber: '3 escalones de las esclusas originales (1914)', x: 196, y: 104, escalones: '3', conecta: 'Mar Caribe y Lago Gatún', desde: '1914', visitar: 'Se ven desde el puente sobre las esclusas' },
  { n: 3, lugar: 'Lago Gatún', tipo: 'Lago', saber: '26 m sobre el nivel del mar; guarda el agua del Canal', x: 246, y: 168, escalones: '—', conecta: 'Esclusas de Gatún y Corte Culebra', desde: '1913', visitar: 'Paseos en bote desde Gamboa' },
  { n: 4, lugar: 'Corte Culebra', tipo: 'Corte', saber: 'Atraviesa la División Continental', x: 306, y: 226, escalones: '—', conecta: 'Lago Gatún y Pedro Miguel', desde: '1914', visitar: 'Se ve desde el Puente Centenario' },
  { n: 5, lugar: 'Pedro Miguel', tipo: 'Esclusa', saber: '1 escalón hacia el Lago Miraflores', x: 341, y: 258, escalones: '1', conecta: 'Corte Culebra y Lago Miraflores', desde: '1914', visitar: 'Se ve desde la carretera Gaillard' },
  { n: 6, lugar: 'Miraflores', tipo: 'Esclusa', saber: '2 escalones y centro de visitantes', x: 362, y: 272, escalones: '2', conecta: 'Océano Pacífico y Lago Miraflores', desde: '1914', visitar: 'Tiene un centro de visitantes' },
  { n: 7, lugar: 'Cocolí', tipo: 'Esclusa', saber: '3 escalones para buques Neopanamax (2016)', x: 336, y: 288, escalones: '3', conecta: 'Océano Pacífico y Corte Culebra', desde: '2016', visitar: 'Se ve desde el mirador de Cocolí' },
  { n: 8, lugar: 'Puente de las Américas', tipo: 'Puente', saber: 'Cruza la entrada del Pacífico', x: 392, y: 312, escalones: '—', conecta: 'Las dos orillas del Pacífico', desde: '1962', visitar: 'Se cruza en carro' },
  { n: 9, lugar: 'Puente Centenario', tipo: 'Puente', saber: 'Cruza el Corte Culebra', x: 323, y: 240, escalones: '—', conecta: 'Las dos orillas del Corte Culebra', desde: '2004', visitar: 'Se cruza en carro' },
  { n: 10, lugar: 'Puente Atlántico', tipo: 'Puente', saber: 'Cruza la entrada del Atlántico', x: 176, y: 70, escalones: '—', conecta: 'Las dos orillas en Colón', desde: '2019', visitar: 'Se cruza en carro' }
];

// Simulador del agua (valores aproximados, simulación educativa)
export const LLUVIAS = {
  mucha:   { nombre: 'Mucha lluvia', nivel: 87, transitos: 38, espera: 3 },
  normal:  { nombre: 'Normal', nivel: 85, transitos: 36, espera: 5 },
  poca:    { nombre: 'Poca lluvia', nivel: 83, transitos: 30, espera: 9 },
  sequia:  { nombre: 'Sequía como en 2023', nivel: 81, transitos: 22, espera: 14 }
};

export const HISTORICO = [
  ['Normal', 36], ['Ago 2023', 32], ['Nov 2023', 24], ['Dic 2023', 22], ['Ene 2024', 24], ['Jul 2024', 34]
];

// Historia. "escena" = clip del visor de historia (derrumbe, inundacion, ancon).
export const FECHAS = [
  { anio: 1881, titulo: 'Francia intenta un canal a nivel del mar', texto: 'Sin esclusas ni lago. Los derrumbes del Corte Culebra, las enfermedades y la falta de dinero hacen que se abandone en 1889.' },
  { anio: 1906, titulo: 'Se decide un canal con esclusas', texto: 'Estados Unidos elige esclusas en lugar de un canal a nivel del mar. Para llenarlas hará falta un lago de agua dulce: así nace la dependencia de la lluvia.', escena: 'derrumbe', etiqueta: 'Tiene escena 3D', boton: 'Ver escena: derrumbes del Corte Culebra' },
  { anio: 1913, titulo: 'Se llena el Lago Gatún', texto: 'Se cierra la represa de Gatún sobre el río Chagres. El lago guarda desde entonces el agua de las esclusas.', escena: 'inundacion', etiqueta: 'Transición animada', boton: 'Ver transición: el corte se inunda' },
  { anio: 1914, titulo: 'Se inaugura el Canal', texto: 'El 15 de agosto, el vapor Ancón hace el primer tránsito oficial.', escena: 'ancon', etiqueta: 'Tiene escena 3D', boton: 'Ver escena: el vapor Ancón cruza el Canal' },
  { anio: 1935, titulo: 'Represa Madden y lago Alhajuela', texto: 'Se construye un segundo lago para reservar agua antes de la estación seca: el Gatún solo no bastaba.' },
  { anio: 1999, titulo: 'El Canal pasa a Panamá', texto: 'Acordado en los Tratados Torrijos-Carter de 1977. Con el Canal, Panamá asume también el cuidado de la cuenca y su agua.' },
  { anio: 2016, titulo: 'Canal ampliado con tinas de ahorro', texto: 'Las esclusas de Agua Clara y Cocolí reutilizan hasta el 60 % del agua en cada esclusaje.', enlace: ['Ver en Antes y ahora', '#antes-y-ahora'] },
  { anio: 2023, titulo: 'La sequía', texto: 'Octubre de 2023 es el mes más seco registrado en la cuenca y los tránsitos bajan a 22 por día. El problema de 1906 sigue vigente.', enlace: ['Ver en El agua del Canal', '#agua'], alerta: true }
];

export const CLIPS_HISTORIA = {
  derrumbe:   { titulo: 'Derrumbes del Corte Culebra', anio: '1907', dura: 9, siguiente: 'inundacion', texto: 'Las laderas del corte ceden una y otra vez. Hubo que sacar mucha más tierra de la que se había calculado.' },
  inundacion: { titulo: 'El corte se inunda', anio: '1913', dura: 8, siguiente: 'ancon', texto: 'Se cierra la represa de Gatún y el agua del Chagres sube hasta llenar el corte: nace el lago.' },
  ancon:      { titulo: 'El vapor Ancón cruza el Canal', anio: '15 de agosto de 1914', dura: 14, siguiente: null, texto: 'Primer tránsito oficial. Desde ese día, cada barco que cruza depende del agua del lago.' }
};

export const AUDIOS_HISTORIA = {
  derrumbe: './audio/historia-derrumbe.mp3',
  inundacion: './audio/historia-inundacion.mp3',
  ancon: './audio/historia-ancon.mp3'
};

// Galería: pongan cada captura en imagenes/galeria/ con este nombre (.webp o .jpg de unos 1200 px).
export const GALERIA = [
  { archivo: 'imagenes/galeria/galeria-01.webp', titulo: 'Esclusa en corte, con alcantarillas', autor: 'Elvis Li', etapa: 'Modelado' },
  { archivo: 'imagenes/galeria/galeria-02.webp', titulo: 'Compuerta rodante con UV mapping', autor: 'Elvis Li', etapa: 'Materiales' },
  { archivo: 'imagenes/galeria/galeria-03.webp', titulo: 'Buque Neopanamax', autor: 'Julián Mosquera', etapa: 'Modelado' },
  { archivo: 'imagenes/galeria/galeria-04.webp', titulo: 'Locomotora “mula”', autor: 'Julián Mosquera', etapa: 'Modelado' },
  { archivo: 'imagenes/galeria/galeria-05.webp', titulo: 'Entorno low-poly de la cuenca', autor: 'Wilson Wu', etapa: 'Modelado' },
  { archivo: 'imagenes/galeria/galeria-06.webp', titulo: 'Rig del personaje guía con Rigify', autor: 'Calvin Zheng', etapa: 'Animación' },
  { archivo: 'imagenes/galeria/galeria-07.webp', titulo: 'Derrumbe del Corte Culebra con Rigid Body', autor: 'Calvin Zheng', etapa: 'Animación' },
  { archivo: 'imagenes/galeria/galeria-08.webp', titulo: 'Primer GLB cargado con Three.js', autor: 'Javier Acuña', etapa: 'Web' },
  { archivo: 'imagenes/galeria/galeria-09.webp', titulo: 'Boceto de la página en Figma', autor: 'Todo el equipo', etapa: 'Web' }
];

// Reto final
export const PREGUNTAS = [
  { p: '¿De dónde sale el agua que sube a los barcos?', o: ['Del mar, con bombas', 'Del Lago Gatún, por gravedad', 'De pozos bajo el Canal'], r: 1, por: 'El agua baja sola del lago por las alcantarillas. No hay bombas.' },
  { p: '¿Cuántos metros sobre el nivel del mar está el Lago Gatún?', o: ['Unos 8 m', 'Unos 26 m', 'Unos 85 m'], r: 1, por: 'El lago está a unos 26 m; por eso hay que subir a los barcos.' },
  { p: '¿Qué hay que hacer antes de abrir la compuerta del lago?', o: ['Igualar los niveles de agua', 'Apagar los motores del barco', 'Vaciar el lago'], r: 0, por: 'Si se abre antes, el agua caería de golpe sobre el barco.' },
  { p: '¿Por qué en la sequía de 2023 cruzaron menos barcos?', o: ['Porque el Canal estaba en obras', 'Porque cada esclusaje gasta agua del lago y el lago estaba bajo', 'Porque los barcos eran más grandes'], r: 1, por: 'Con el lago bajo, la única forma de ahorrar agua es hacer menos esclusajes.' },
  { p: '¿Qué hacen las tinas de ahorro de las esclusas de 2016?', o: ['Guardan agua de lluvia', 'Reutilizan parte del agua de cada esclusaje', 'Bombean agua del mar'], r: 1, por: 'Reutilizan hasta el 60 % del agua que de otro modo iría al mar.' }
];

export const DATOS_CURIOSOS = [
  'Un barco tarda entre 8 y 10 horas en cruzar los 82 km del Canal.',
  'Las esclusas originales de 1914 siguen funcionando hoy.',
  'Las compuertas de las esclusas de 1914 tienen cerca de 2 metros de grosor.',
  'El Lago Gatún fue, en 1913, el lago artificial más grande del mundo.'
];

export const SECCIONES = [
  ['inicio', 'Inicio'], ['viaje', 'El viaje'], ['como-funciona', '¿Cómo funciona?'], ['recorrido', 'Recorrido'],
  ['antes-y-ahora', 'Antes y ahora'], ['agua', 'El agua'], ['historia', 'Historia'], ['galeria', 'Galería'], ['acerca', 'Acerca de']
];

// Diccionario de piezas 3D exportadas desde Blender (.glb) para el Raycaster.
export const PIEZAS_3D = {
  'Agua Lago Gatun': { titulo: 'Lago Gatún', descripcion: '26 m sobre el nivel del mar. Guarda el agua dulce que mueve las esclusas.' },
  'Gota Lluvia': { titulo: 'La gota de lluvia', descripcion: 'Protagonista del recorrido: viaja de la selva al Lago Gatún, mueve el barco y llega al océano.' },
  'Gota Cuerpo': { titulo: 'La gota de lluvia', descripcion: 'Protagonista del recorrido: viaja de la selva al Lago Gatún, mueve el barco y llega al océano.' },
  'Valvula Lateral': { titulo: 'Válvula lateral', descripcion: 'Compuerta interna que deja bajar o salir el agua por la alcantarilla del muro lateral.' },
  'Valvula Central': { titulo: 'Válvula central', descripcion: 'Controla el paso de agua por gravedad en la alcantarilla del muro central.' },
  Panamax: { titulo: 'Buque Panamax', descripcion: 'Barco diseñado para las dimensiones máximas de las esclusas de 1914 (hasta ~5,000 TEU).' },
  Neopanamax: { titulo: 'Buque Neopanamax', descripcion: 'Buque de gran calado para las esclusas ampliadas de 2016 (más de 14,000 TEU).' },
  Mula: { titulo: 'Locomotora “mula”', descripcion: 'Locomotora eléctrica que guía y alinea los barcos dentro de las esclusas de 1914.' },
  'Entrada Hoja': { titulo: 'Compuerta de entrada (mar)', descripcion: 'Hoja de compuerta de inglete que separa la cámara del nivel del mar.' },
  'Salida Hoja': { titulo: 'Compuerta de salida (lago)', descripcion: 'Hoja de compuerta de inglete que separa la cámara del Lago Gatún.' },
  'Compuerta mar': { titulo: 'Compuerta rodante (mar)', descripcion: 'Compuerta deslizable de las esclusas ampliadas de 2016 hacia el lado del mar.' },
  'Compuerta lago': { titulo: 'Compuerta rodante (lago)', descripcion: 'Compuerta deslizable de las esclusas ampliadas de 2016 hacia el Lago Gatún.' },
  'Agua Camara 1914': { titulo: 'Cámara de la esclusa (1914)', descripcion: 'Espacio entre compuertas donde el agua del lago eleva o baja al barco por gravedad.' },
  'Agua camara': { titulo: 'Cámara de la esclusa (2016)', descripcion: 'Cámara ampliada conectada a las tinas de ahorro de agua.' },
  'Agua Tina 1': { titulo: 'Tina de ahorro 1', descripcion: 'Primer estanque escalonado (2016) que reutiliza agua de la cámara en cada esclusaje.' },
  'Agua Tina 2': { titulo: 'Tina de ahorro 2', descripcion: 'Segundo estanque de ahorro que recupera parte del volumen de agua antes de vaciar.' },
  'Agua Tina 3': { titulo: 'Tina de ahorro 3', descripcion: 'Tercer estanque escalonado: junto a las otras tinas ahorra hasta el 60 % del agua.' },
  'Valvula tina': { titulo: 'Válvula de tina de ahorro', descripcion: 'Regula el paso de agua entre la cámara ampliada y las tinas de reutilización.' },
  'Valvula al mar': { titulo: 'Válvula de desagüe al mar', descripcion: 'Permite vaciar el agua restante de la cámara hacia el océano al bajar un barco.' },
  'Bita Ancon': { titulo: 'Bita de amarre (Vía Ancón)', descripcion: 'Poste de amarre en el muro de la esclusa original de 1914 usado durante la maniobra.' },
  'Bita Panamax': { titulo: 'Bita de amarre (Panamax)', descripcion: 'Bolardo de acero en el muro de concreto para asegurar los cabos durante el esclusaje.' },
  Cabrestante: { titulo: 'Cabrestante', descripcion: 'Torno eléctrico en el borde de la esclusa para tensar cables y asistir el paso de buques.' },
  Compuerta_01_Entrada: { titulo: 'Compuerta de entrada (mar)', descripcion: 'Separa la cámara del nivel del mar. Se cierra antes de llenar la esclusa.' },
  Compuerta_02_Salida: { titulo: 'Compuerta de salida (lago)', descripcion: 'Separa la cámara del Lago Gatún. Solo se abre cuando ambos niveles son iguales.' },
  Valvula_Central_Norte: { titulo: 'Válvula central norte', descripcion: 'Controla el paso de agua por la alcantarilla del muro central.' },
  Valvula_Central_Sur: { titulo: 'Válvula central sur', descripcion: 'Regula el flujo de gravedad hacia la cámara desde el muro central.' },
  Valvula_Lateral_Norte: { titulo: 'Válvula lateral norte', descripcion: 'Compuerta interna que deja bajar o salir el agua por el muro lateral.' },
  Valvula_Lateral_Sur: { titulo: 'Válvula lateral sur', descripcion: 'Controla el caudal de la alcantarilla en el muro lateral sur.' },
  Solera: { titulo: 'Solera de la cámara', descripcion: 'Fondo de concreto de la esclusa con los orificios por donde entra el agua.' },
  Muro_Central: { titulo: 'Muro central', descripcion: 'Divide los dos carriles de la esclusa y aloja las alcantarillas principales.' },
  Muro_Lateral: { titulo: 'Muro lateral', descripcion: 'Estructura de concreto que contiene el agua y sostiene las vías de las mulas.' },
  Tinas: { titulo: 'Tinas de ahorro de agua', descripcion: 'Tres estanques escalonados (2016) que reutilizan hasta el 60 % del agua en cada esclusaje.' },
  Barco_Panamax: { titulo: 'Buque Panamax', descripcion: 'Barco diseñado para las dimensiones máximas de las esclusas de 1914 (hasta ~5,000 TEU).' },
  Barco_Neopanamax: { titulo: 'Buque Neopanamax', descripcion: 'Buque de gran calado para las esclusas ampliadas de 2016 (más de 14,000 TEU).' },
  Luis: { titulo: 'Luis, práctico del Canal', descripcion: 'Piloto del Canal encargado de guiar la maniobra y explicar el recorrido.' },
  Gota: { titulo: 'La gota de lluvia', descripcion: 'Protagonista del recorrido: viaja de la selva al Lago Gatún, mueve el barco y llega al océano.' }
};

// Fotogramas por segundo y subclips (rangos 1-based de Blender) del clip maestro en modelos/esclusa.glb.
export const FPS_GLB = 24;

export const SUBCLIPS_GLB = {
  Escena1_Nube: [1, 203],
  Escena2_Rio: [204, 311],
  Escena3_Lago: [312, 527],
  Escena4_Entrada: [528, 791],
  Escena5_Llenado: [792, 1055],
  Escena6_Salida: [1056, 1211],
  Escena7_Vaciado: [1212, 1535],
  Escena8_Cierre: [3064, 3171],
  Escena9_Rebobinado: [1553, 2384],
  barco_entrar: [577, 739],
  compuerta_mar_cerrar: [746, 936],
  valvulas_abrir: [936, 955],
  camara_llenar: [953, 1056],
  barco_subir: [953, 1056],
  compuerta_lago_abrir: [1057, 1104],
  barco_salir: [1105, 1177],
  camara_vaciar: [1356, 1476],
  esclusaje_1914: [577, 1177],
  esclusaje_2016: [1800, 2399],
  ancon: [2544, 3063]
};

// Subclips (rangos 1-based de Blender) del clip maestro en modelos/historia.glb.
export const SUBCLIPS_HISTORIA_GLB = {
  derrumbe: [1, 130],
  inundacion: [131, 251]
};

// Cambios de cámara del recorrido en Blender (ordenados por fotograma 1-based).
export const CAMARAS_VIAJE = [
  { desde: 1, camara: 'luis' },
  { desde: 145, camara: 'recorrido' },
  { desde: 312, camara: 'luis' },
  { desde: 457, camara: 'recorrido' },
  { desde: 792, camara: 'luis' },
  { desde: 937, camara: 'recorrido' },
  { desde: 1212, camara: 'luis' },
  { desde: 1357, camara: 'recorrido' },
  { desde: 1656, camara: 'luis' },
  { desde: 1800, camara: 'recorrido' },
  { desde: 2400, camara: 'luis' },
  { desde: 2545, camara: 'recorrido' },
  { desde: 3064, camara: 'luis' }
];

// Nombres de clips NLA esperados en los modelos .glb de simulador y comparación.
export const CLIPS_SIMULADOR = {
  cerrarMar: 'compuerta_mar_cerrar',
  abrirValvulas: 'valvulas_abrir',
  llenarCamara: 'camara_llenar',
  subirBarco: 'barco_subir',
  abrirLago: 'compuerta_lago_abrir',
  salirBarco: 'barco_salir',
  vaciarCamara: 'camara_vaciar'
};
