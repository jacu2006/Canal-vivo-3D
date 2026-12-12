// Canal Vivo 3D · lógica de la página
import { ETAPAS, ESCENAS, PASOS, ERRORES, PALABRAS, PUNTOS, LLUVIAS, HISTORICO, FECHAS, CLIPS_HISTORIA, AUDIOS_HISTORIA, GALERIA, PREGUNTAS, DATOS_CURIOSOS, SECCIONES, CLIPS_SIMULADOR } from './datos.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const html = (s) => s; // solo para leer mejor las plantillas
const guardar = (k, v) => { try { localStorage.setItem('cv3d-' + k, JSON.stringify(v)); } catch (e) {} };
const leer = (k, d) => { try { const v = localStorage.getItem('cv3d-' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const sinMovimiento = () => document.documentElement.classList.contains('a11y-movimiento') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt = (n) => Math.round(n).toLocaleString('es-PA');

function avisar(texto, ms = 3200) {
  const t = $('#toast'); t.textContent = texto; t.hidden = false;
  clearTimeout(avisar.t); avisar.t = setTimeout(() => (t.hidden = true), ms);
}

// ================= VISOR 3D (carga diferida) =================
let moduloVisor = null;
async function visor3d() {
  if (moduloVisor !== null) return moduloVisor;
  try { moduloVisor = await import('./visor3d.js'); } catch (e) { moduloVisor = false; console.warn('No se pudo cargar Three.js', e); }
  return moduloVisor;
}
const visores = {};
const tiempos = {};
const VISORES_POR_VISTA = {
  viaje: ['visor-viaje'],
  'como-funciona': ['visor-sim'],
  recorrido: ['visor-mapa'],
  agua: ['visor-agua'],
  'antes-y-ahora': ['visor-1914', 'visor-2016'],
  historia: ['visor-historia']
};
let simIntervalo = null;
let aguaIntervalo = null;

function liberarVisoresInactivos(vistaActiva) {
  const activos = new Set(VISORES_POR_VISTA[vistaActiva] || []);
  for (const [id, visor] of Object.entries(visores)) {
    if (activos.has(id)) continue;
    if (tiempos[id]) { tiempos[id].forEach(clearTimeout); delete tiempos[id]; }
    visor?.destruir?.();
    delete visores[id];
  }
}

async function crearVisor(id, opciones) {
  if (visores[id]) return visores[id];
  const el = document.getElementById(id); const m = await visor3d();
  const activos = VISORES_POR_VISTA[vistaActual] || [];
  if (!activos.includes(id)) return null;
  if (visores[id]) return visores[id];
  if (!m) { el.insertAdjacentHTML('beforeend', '<p class="visor-fallo">No se pudo cargar el visor 3D. Recarga la página.</p>'); return null; }
  el.querySelectorAll('.visor-pista, .visor-reencuadrar').forEach((n) => n.remove());
  visores[id] = new m.Visor(el, opciones);
  // Pista sobre el visor que se va al primer toque
  const pista = document.createElement('span'); pista.className = 'visor-pista';
  const txtPista = opciones?.usarCamaraGLB ? 'Toca una pieza para ver su nombre' : 'Arrastra para girar · toca una pieza';
  pista.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7M21 4v5h-5"/></svg>${txtPista}`;
  el.appendChild(pista); el.addEventListener('pointerdown', () => pista.classList.add('fuera'), { once: true });
  if (!opciones?.usarCamaraGLB) {
    const btnReenc = document.createElement('button');
    btnReenc.type = 'button';
    btnReenc.className = 'visor-reencuadrar';
    btnReenc.setAttribute('aria-label', 'Reencuadrar cámara');
    btnReenc.title = 'Reencuadrar cámara';
    btnReenc.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3"/><circle cx="12" cy="12" r="2.2"/></svg><span>Reencuadrar</span>';
    btnReenc.addEventListener('pointerdown', (e) => e.stopPropagation());
    btnReenc.addEventListener('click', (e) => { e.stopPropagation(); visores[id]?.reencuadrar(); });
    el.appendChild(btnReenc);
  }
  visores[id].fondo(document.documentElement.classList.contains('a11y-oscuro'));
  return visores[id];
}

// ================= NAVEGACIÓN =================
const VISTAS = $$('.vista').map((s) => s.dataset.vista);
const menu = $('#menu');
menu.innerHTML = SECCIONES.map(([id, n]) => `<a href="#${id}" data-ir="${id}">${n}</a>`).join('');
const visitadas = new Set(leer('visitadas', []));
let vistaActual = null;

function mostrar(nombre) {
  if (!VISTAS.includes(nombre)) nombre = 'inicio';
  detenerAudio();
  if (vistaActual === 'viaje' && nombre !== 'viaje') alEntrar.viajeSalir?.();
  if (vistaActual === 'inicio' && nombre !== 'inicio') detenerPerfilCanal?.();
  if (vistaActual === 'historia' && nombre !== 'historia') clearTimeout(clipFin);
  if (nombre !== 'como-funciona' && simIntervalo) { clearInterval(simIntervalo); simIntervalo = null; }
  if (nombre !== 'agua' && aguaIntervalo) { clearInterval(aguaIntervalo); aguaIntervalo = null; }
  vistaActual = nombre;
  liberarVisoresInactivos(nombre);
  for (const s of $$('.vista')) s.hidden = s.dataset.vista !== nombre;
  $$('a', menu).forEach((a) => a.dataset.ir === nombre ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  cerrarMenu();
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (SECCIONES.some(([id]) => id === nombre)) { visitadas.add(nombre); guardar('visitadas', [...visitadas]); }
  pintarMedidor(); pintarListaSecciones();
  document.title = nombre === 'inicio' ? 'Canal Vivo 3D' : `${$(`[data-vista="${nombre}"] h1`).textContent} · Canal Vivo 3D`;
  alEntrar[nombre]?.();
}
window.addEventListener('hashchange', () => mostrar(location.hash.slice(1)));

function cerrarMenu() { menu.classList.remove('abierto'); $('#btn-menu').setAttribute('aria-expanded', 'false'); }
$('#btn-menu').addEventListener('click', () => {
  const abierto = menu.classList.toggle('abierto'); $('#btn-menu').setAttribute('aria-expanded', String(abierto));
});

// Medidor de la gota (idea v4 · 01): cuántas secciones ha explorado
function pintarMedidor() {
  const n = visitadas.size, total = SECCIONES.length;
  $('#medidor-txt').textContent = `${n}/${total}`;
  $('#medidor-agua').setAttribute('y', String(36 - (36 * n) / total));
}
$('#medidor').addEventListener('click', () => {
  const faltan = SECCIONES.filter(([id]) => !visitadas.has(id)).map(([, n]) => n);
  avisar(faltan.length ? `Tu gota va en ${visitadas.size} de ${SECCIONES.length}. Te falta: ${faltan.join(', ')}.` : '¡Exploraste todo el Canal! Ahora prueba el Reto final.', 5000);
});

// Sombra de la barra al bajar
addEventListener('scroll', () => $('.barra').classList.toggle('bajando', scrollY > 8), { passive: true });

// ================= INICIO =================
const LISTA = [
  ['viaje', 'El viaje de la gota', 'Sigue una gota de lluvia desde la selva hasta el océano.', '3 min', 'Recomendado'],
  ['como-funciona', '¿Cómo funciona una esclusa?', 'Abre válvulas y compuertas tú mismo, paso a paso.', '4 min', 'Interactivo'],
  ['recorrido', 'Recorrido del Canal', 'Mapa del Atlántico al Pacífico con cada punto importante.', '2 min'],
  ['agua', 'El agua del Canal', 'Simula lluvia o sequía y mira cuántos barcos pueden cruzar.', '3 min', 'Interactivo'],
  ['antes-y-ahora', 'Antes y ahora', 'Esclusas de 1914 frente a las ampliadas de 2016.', '2 min'],
  ['historia', 'Historia', 'Ocho fechas clave, del intento francés a la sequía.', '2 min'],
  ['reto', 'Reto final', 'Cinco preguntas y una insignia de práctico honorario.', '2 min', 'Nuevo']
];
const ICONOS = {
  viaje: '<path d="M12 3s-6 7-6 11a6 6 0 0 0 12 0c0-4-6-11-6-11z"/>',
  'como-funciona': '<path d="M3 20h5v-5h5v-5h5V5h3"/>',
  recorrido: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.2"/>',
  agua: '<path d="M3 14c2 0 2-2 4.5-2s2.5 2 4.5 2 2-2 4.5-2 2.5 2 4.5 2M3 19c2 0 2-2 4.5-2s2.5 2 4.5 2 2-2 4.5-2 2.5 2 4.5 2M12 3v6"/>',
  'antes-y-ahora': '<rect x="3.5" y="5" width="7" height="14" rx="1.5"/><rect x="13.5" y="5" width="7" height="14" rx="1.5"/>',
  historia: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  reto: '<path d="M8.5 3h7l-2 5h-3z"/><circle cx="12" cy="15" r="5.5"/>'
};
const icono = (id) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONOS[id]}</svg>`;
function pintarListaSecciones() {
  $('#lista-secciones').innerHTML = LISTA.map(([id, t, d, min, chip], i) => html(`
    <li><a href="#${id}"><span class="num">${icono(id)}</span>
      <span><b>${t}</b><small>${d}</small></span>
      ${visitadas.has(id) ? '<span class="visto">✓ Visto</span>' : chip ? `<span class="chip ${chip === 'Recomendado' ? 'chip-amarillo' : 'chip-azul'}">${chip}</span>` : '<span></span>'}
      <span class="min">${min}</span><span class="flecha" aria-hidden="true">→</span></a></li>`)).join('');
}
const EQUIPO = [
  ['Javier Acuña', 'Coordinación e integración', 'Programó la página, Three.js y la interactividad.', 'imagenes/equipo/javier.webp'],
  ['Elvis Li', 'Esclusas y diseño web', 'Modeló la esclusa, las compuertas y la tina; animó el esclusaje y diseñó la página.', 'imagenes/equipo/elvis.webp'],
  ['Julián Mosquera', 'Buques y materiales', 'Modeló los barcos, el remolcador y la mula; hizo materiales y UV.', 'imagenes/equipo/julian.webp'],
  ['Wilson Wu', 'Entorno y cámaras', 'Hizo la cuenca, el mapa, la gota, la iluminación y las cámaras.', 'imagenes/equipo/wilson.webp'],
  ['Calvin Zheng', 'Personaje, sonido y física', 'Creó y rigueó al guía, el sonido y el derrumbe con Rigid Body.', 'imagenes/equipo/calvin.webp']
];
const iniciales = (n) => n.split(' ').map((p) => p[0]).join('');
const fotoEquipo = (src) => `<img src="${src}" alt="" loading="lazy" onerror="this.remove()">`;
$('#equipo-mini').innerHTML = EQUIPO.map(([n, , , f]) => `<li><span aria-hidden="true">${iniciales(n)}${fotoEquipo(f)}</span>${n.split(' ')[0]}</li>`).join('');
$('#equipo').innerHTML = EQUIPO.map(([n, r, d, f]) => `<li><span class="ini" aria-hidden="true">${iniciales(n)}${fotoEquipo(f)}</span><b>${n}</b><span class="rol">${r}</span><p>${d}</p></li>`).join('');

// Las cifras cuentan desde 0 al aparecer
const obsCifras = new IntersectionObserver((entradas) => {
  for (const e of entradas) {
    if (!e.isIntersecting) continue; obsCifras.unobserve(e.target);
    const el = e.target, fin = +el.dataset.contar, pre = el.dataset.prefijo || '', suf = el.dataset.sufijo || '';
    if (sinMovimiento()) continue;
    const t0 = performance.now();
    const paso = (t) => { const u = Math.min(1, (t - t0) / 1100); el.textContent = pre + Math.round(fin * (1 - Math.pow(1 - u, 3))) + suf; if (u < 1) requestAnimationFrame(paso); };
    requestAnimationFrame(paso);
  }
}, { threshold: 0.6 });
$$('[data-contar]').forEach((el) => obsCifras.observe(el));

// Perfil hidráulico 2D interactivo ("Así se ve el Canal de lado")
let detenerPerfilCanal = null;
function iniciarPerfilCanal() {
  const svg = $('#svg-perfil-canal');
  const barco = $('#perfil-barco');
  const btn = $('#perfil-simular');
  const lblAltura = $('#perfil-altura');
  if (!svg || !barco || !btn || !lblAltura) return;

  const RUTA = [
    { x: 54,  y: 200, metros: 0,    tramo: 1, etiqueta: 'Atlántico',         dur: 0 },
    { x: 140, y: 200, metros: 0,    tramo: 1, etiqueta: 'Esclusas de Gatún', dur: 0.75 },
    { x: 140, y: 157, metros: 8.7,  tramo: 1, etiqueta: 'Esclusas de Gatún', dur: 0.85 },
    { x: 176, y: 157, metros: 8.7,  tramo: 1, etiqueta: 'Esclusas de Gatún', dur: 0.50 },
    { x: 176, y: 114, metros: 17.3, tramo: 1, etiqueta: 'Esclusas de Gatún', dur: 0.85 },
    { x: 212, y: 114, metros: 17.3, tramo: 1, etiqueta: 'Esclusas de Gatún', dur: 0.50 },
    { x: 212, y: 70,  metros: 26,   tramo: 1, etiqueta: 'Esclusas de Gatún', dur: 0.85 },
    { x: 349, y: 70,  metros: 26,   tramo: 2, etiqueta: 'Lago Gatún',        dur: 1.40 },
    { x: 460, y: 70,  metros: 26,   tramo: 2, etiqueta: 'Corte Culebra',     dur: 1.05 },
    { x: 490, y: 70,  metros: 26,   tramo: 3, etiqueta: 'Pedro Miguel',      dur: 0.45 },
    { x: 490, y: 118, metros: 16.5, tramo: 3, etiqueta: 'Pedro Miguel',      dur: 0.85 },
    { x: 571, y: 118, metros: 16.5, tramo: 3, etiqueta: 'Lago Miraflores',   dur: 0.80 },
    { x: 571, y: 159, metros: 8.25, tramo: 4, etiqueta: 'Miraflores',        dur: 0.80 },
    { x: 609, y: 159, metros: 8.25, tramo: 4, etiqueta: 'Miraflores',        dur: 0.50 },
    { x: 609, y: 200, metros: 0,    tramo: 4, etiqueta: 'Miraflores',        dur: 0.80 },
    { x: 706, y: 200, metros: 0,    tramo: 4, etiqueta: 'Pacífico',          dur: 0.85 }
  ];
  const TOTAL_DUR = RUTA.reduce((acc, p) => acc + p.dur, 0);
  const TRAMOS = {
    1: { x: 176, y: 114, metros: 17.3, tramo: 1, etiqueta: 'Esclusas de Gatún' },
    2: { x: 349, y: 70,  metros: 26,   tramo: 2, etiqueta: 'Lago Gatún' },
    3: { x: 510, y: 118, metros: 16.5, tramo: 3, etiqueta: 'Pedro Miguel' },
    4: { x: 571, y: 159, metros: 8.25, tramo: 4, etiqueta: 'Miraflores' }
  };

  let rafId = null;
  let corriendo = false;
  let tSim = 0;
  let posActual = { ...TRAMOS[2] };
  let ultimoT = 0;
  let transManual = null;

  const fmtMetros = (m) => {
    const r = Math.round(m * 10) / 10;
    return Number.isInteger(r) ? `${r} m` : `${r.toFixed(1)} m`;
  };
  const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);

  function pintarEstado(p) {
    posActual = { ...p };
    barco.setAttribute('transform', `translate(${p.x.toFixed(1)}, ${p.y.toFixed(1)})`);
    lblAltura.textContent = `${p.etiqueta} · ${fmtMetros(p.metros)}`;
    $$('.perfil-marcador', svg).forEach((g) => g.classList.toggle('activo', +g.dataset.tramo === p.tramo));
    $$('.perfil-paso').forEach((b) => {
      const act = +b.dataset.tramo === p.tramo;
      b.classList.toggle('activo', act);
      b.setAttribute('aria-pressed', String(act));
    });
  }

  function muestrearRuta(t) {
    let acum = 0;
    for (let i = 1; i < RUTA.length; i++) {
      const prev = RUTA[i - 1], curr = RUTA[i];
      if (t <= acum + curr.dur || i === RUTA.length - 1) {
        const u = curr.dur > 0 ? Math.max(0, Math.min(1, (t - acum) / curr.dur)) : 1;
        const k = ease(u);
        return {
          x: prev.x + (curr.x - prev.x) * k,
          y: prev.y + (curr.y - prev.y) * k,
          metros: prev.metros + (curr.metros - prev.metros) * k,
          tramo: curr.tramo,
          etiqueta: curr.etiqueta
        };
      }
      acum += curr.dur;
    }
    return RUTA[RUTA.length - 1];
  }

  function cancelarAnim() {
    if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
    corriendo = false;
    transManual = null;
  }

  function tick(ahora) {
    rafId = null;
    if (vistaActual !== 'inicio') { cancelarAnim(); return; }
    const dt = Math.min((ahora - ultimoT) / 1000, 0.05);
    ultimoT = ahora;
    if (transManual) {
      transManual.u = Math.min(1, transManual.u + dt / 0.55);
      const k = ease(transManual.u);
      const a = transManual.desde, b = transManual.hacia;
      pintarEstado({
        x: a.x + (b.x - a.x) * k,
        y: a.y + (b.y - a.y) * k,
        metros: a.metros + (b.metros - a.metros) * k,
        tramo: b.tramo,
        etiqueta: b.etiqueta
      });
      if (transManual.u < 1) rafId = requestAnimationFrame(tick);
      else transManual = null;
      return;
    }
    if (!corriendo) return;
    tSim += dt;
    if (tSim >= TOTAL_DUR) {
      tSim = TOTAL_DUR;
      pintarEstado(RUTA[RUTA.length - 1]);
      corriendo = false;
      btn.textContent = '↺ Repetir cruce';
      return;
    }
    pintarEstado(muestrearRuta(tSim));
    rafId = requestAnimationFrame(tick);
  }

  detenerPerfilCanal = () => {
    const estabaCorriendo = corriendo;
    cancelarAnim();
    if (estabaCorriendo && tSim > 0 && tSim < TOTAL_DUR) btn.textContent = '▶ Continuar';
  };

  btn.addEventListener('click', () => {
    if (corriendo) {
      cancelarAnim();
      btn.textContent = '▶ Continuar';
      return;
    }
    transManual = null;
    if (tSim <= 0 || tSim >= TOTAL_DUR) {
      tSim = 0;
      pintarEstado(RUTA[0]);
    }
    if (sinMovimiento()) {
      tSim = TOTAL_DUR;
      pintarEstado(RUTA[RUTA.length - 1]);
      btn.textContent = '↺ Repetir cruce';
      return;
    }
    corriendo = true;
    btn.textContent = '⏸ Pausar';
    ultimoT = performance.now();
    rafId = requestAnimationFrame(tick);
  });

  function irTramo(num) {
    const destino = TRAMOS[num];
    if (!destino) return;
    cancelarAnim();
    tSim = 0;
    btn.textContent = '▶ Simular cruce';
    if (sinMovimiento()) {
      pintarEstado(destino);
      return;
    }
    transManual = { desde: { ...posActual }, hacia: destino, u: 0 };
    ultimoT = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  $$('.perfil-marcador', svg).forEach((g) => {
    g.addEventListener('click', () => irTramo(+g.dataset.tramo));
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); irTramo(+g.dataset.tramo); }
    });
  });
  $$('.perfil-paso').forEach((b) => {
    b.addEventListener('click', () => irTramo(+b.dataset.tramo));
  });

  pintarEstado(TRAMOS[2]);
}
iniciarPerfilCanal();

// ================= EL VIAJE DE LA GOTA =================
let escena = 0, expoTimer = null, expoActivo = false, expoPausado = false, rebobinadoT = null;
$('#etapas').innerHTML = ETAPAS.map((e, i) => `<li data-etapa="${i}"><button type="button" aria-label="Ir a la etapa ${e}"><span>${i + 1}</span>${e}</button></li>`).join('');
$$('#etapas button').forEach((b, i) => b.addEventListener('click', () => irEscena(ESCENAS.findIndex((s) => s.etapa === i))));
function pintarTablaEscenas() {
  $('#tabla-escenas').innerHTML = ESCENAS.map((s, i) => {
    const est = i < escena ? '<span class="est vista-ok">Vista</span>' : i === escena ? '<span class="est ahora">Ahora</span>' : '<span class="est">Pendiente</span>';
    return `<li class="${i === escena ? 'actual' : ''}"><button type="button" data-escena="${i}"><span class="g">${String(i + 1).padStart(2, '0')}</span><b>${s.titulo}</b><span class="g">${s.corto}</span>${est}</button></li>`;
  }).join('');
}
$('#tabla-escenas').addEventListener('click', (e) => { const b = e.target.closest('[data-escena]'); if (b) { irEscena(+b.dataset.escena); $('#visor-viaje').scrollIntoView({ behavior: sinMovimiento() ? 'auto' : 'smooth', block: 'center' }); } });

async function irEscena(i) {
  escena = Math.max(0, Math.min(ESCENAS.length - 1, i));
  const escenaObjetivo = escena;
  const s = ESCENAS[escena];
  clearTimeout(expoTimer); expoTimer = null;
  detenerAudio();
  $('#viaje-titulo').textContent = `Escena ${escena + 1} de ${ESCENAS.length} · ${s.titulo}`;
  $('.luis')?.classList.toggle('es-nota', !s.luis);
  $('#luis-dice').textContent = s.luis || s.nota || '';
  $$('#etapas li').forEach((li, k) => { li.classList.toggle('hecho', k < s.etapa); li.classList.toggle('actual', k === s.etapa); });
  $('#ant').disabled = escena === 0;
  $('#sig').textContent = escena === ESCENAS.length - 1 ? 'Ir a la Historia →' : 'Siguiente →';
  pintarTablaEscenas();
  const v = await crearVisor('visor-viaje', { tipo: 'esclusa', glb: 'modelos/esclusa.glb', usarCamaraGLB: true });
  if (vistaActual !== 'viaje' || escena !== escenaObjetivo) return;
  if (v) { v.pausarGLB(expoPausado); if (escena === 0) v.saltar({ ...s.estado, camara: undefined }); v.estado({ ...s.estado, clip: s.clip }); }
  rebobinar(!!s.estado.rebobinar);
  narrar(s.luis, escena);
  if (expoActivo && !expoPausado) programarAvanceExpo();
}
function rebobinar(activo) {
  const caja = $('#visor-viaje'), anio = $('#anio-rebobinado');
  clearInterval(rebobinadoT);
  caja.classList.remove('sepia');
  anio.hidden = !activo;
  if (!activo) return;
  let a = 2026; anio.textContent = a;
  const pasoAnio = () => {
    a -= sinMovimiento() ? 120 : 2;
    if (a <= 1906) {
      a = 1906;
      clearInterval(rebobinadoT);
      caja.classList.add('sepia');
    }
    anio.textContent = a;
  };
  if (sinMovimiento()) pasoAnio();
  else rebobinadoT = setInterval(pasoAnio, 50);
}
$('#ant').addEventListener('click', () => irEscena(escena - 1));
$('#sig').addEventListener('click', () => (escena === ESCENAS.length - 1 ? (location.hash = 'historia') : irEscena(escena + 1)));
$('#op-subtitulos').addEventListener('change', (e) => $('#luis-dice').classList.toggle('oculto', !e.target.checked));

// Gestor único de audio para El viaje de la gota e Historia
let audioActual = null;
let audioAmbienteActual = null;
let audioActivo = !!$('#op-audio')?.checked;
let historiaAudioActivo = true;
let reintentoAudio = null;
let pausadoPorVisibilidad = false;

function detenerAudio() {
  reintentoAudio = null;
  pausadoPorVisibilidad = false;
  if (audioActual) {
    audioActual.onended = null;
    audioActual.onerror = null;
    audioActual.pause();
    try { audioActual.currentTime = 0; } catch (e) {}
    audioActual = null;
  }
  if (audioAmbienteActual) {
    audioAmbienteActual.onended = null;
    audioAmbienteActual.onerror = null;
    audioAmbienteActual.pause();
    try { audioAmbienteActual.currentTime = 0; } catch (e) {}
    audioAmbienteActual = null;
  }
  try { speechSynthesis.cancel(); } catch (e) {}
}

function hablarFallback(texto) {
  if (!texto) return;
  const limpio = texto.replace(/[“”"]/g, '');
  try {
    const u = new SpeechSynthesisUtterance(limpio); u.lang = 'es-MX'; u.rate = 1;
    const v = speechSynthesis.getVoices().find((x) => /^es(-|_)(MX|US|419|PA)/i.test(x.lang)) || speechSynthesis.getVoices().find((x) => x.lang.startsWith('es'));
    if (v) u.voice = v; speechSynthesis.speak(u);
  } catch (e) {}
}

function intentarReproducir(a, escenaId) {
  const p = a.play();
  if (p && typeof p.catch === 'function') {
    p.catch((err) => {
      if (a !== audioActual) return;
      if (err?.name === 'NotAllowedError' || err?.name === 'AbortError') {
        reintentoAudio = { escena: escenaId, audio: a };
      }
    });
  }
}

function reintentarAudioPendiente() {
  if (!reintentoAudio || vistaActual !== 'viaje' || !audioActivo || expoPausado) return;
  const { escena: escenaId, audio: a } = reintentoAudio;
  if (escenaId !== escena || a !== audioActual) { reintentoAudio = null; return; }
  reintentoAudio = null;
  intentarReproducir(a, escenaId);
  if (audioAmbienteActual && audioAmbienteActual.paused && !audioAmbienteActual.ended) {
    audioAmbienteActual.play().catch(() => {});
  }
}

function narrar(texto, i) {
  detenerAudio();
  if (!audioActivo || vistaActual !== 'viaje') return;
  const src = ESCENAS[i]?.audio || `./audio/escena-${String(i + 1).padStart(2, '0')}.mp3`;
  const a = new Audio(src);
  audioActual = a;
  a.onerror = () => {
    if (a !== audioActual) return;
    audioActual = null;
    reintentoAudio = null;
    if (audioActivo && vistaActual === 'viaje') {
      hablarFallback(texto);
      if (expoActivo && !expoPausado) programarAvanceExpo();
    }
  };
  a.onended = () => {
    if (a !== audioActual) return;
    reintentoAudio = null;
    if (expoActivo && !expoPausado && vistaActual === 'viaje') {
      clearTimeout(expoTimer);
      expoTimer = setTimeout(() => {
        if (expoActivo && !expoPausado && vistaActual === 'viaje') irEscena((escena + 1) % ESCENAS.length);
      }, 600);
    }
  };
  const ambSrc = ESCENAS[i]?.audioAmbiente;
  if (ambSrc) {
    const amb = new Audio(ambSrc);
    amb.volume = 0.45;
    audioAmbienteActual = amb;
    amb.onerror = () => { if (amb === audioAmbienteActual) audioAmbienteActual = null; };
    amb.onended = () => { if (amb === audioAmbienteActual) audioAmbienteActual = null; };
    if (!expoPausado) amb.play().catch(() => {});
  }
  if (!expoPausado) intentarReproducir(a, i);
}

function reproducirAudioHistoria(clip) {
  detenerAudio();
  const src = AUDIOS_HISTORIA[clip];
  if (!src || !historiaAudioActivo || vistaActual !== 'historia') return;
  const a = new Audio(src);
  audioActual = a;
  a.onerror = () => { if (a === audioActual) audioActual = null; };
  a.onended = () => { if (a === audioActual) audioActual = null; };
  a.play().catch(() => { if (a === audioActual) audioActual = null; });
}

$('#op-audio').addEventListener('change', (e) => {
  audioActivo = e.target.checked;
  if (audioActivo) {
    if (vistaActual === 'viaje') {
      narrar(ESCENAS[escena].luis, escena);
      if (expoActivo && !expoPausado) programarAvanceExpo();
    }
  } else {
    detenerAudio();
    if (expoActivo && !expoPausado) programarAvanceExpo();
  }
});

$('[data-vista="viaje"]')?.addEventListener('click', reintentarAudioPendiente);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (audioActual && !audioActual.paused && !audioActual.ended) {
      audioActual.pause();
      pausadoPorVisibilidad = true;
    }
    if (audioAmbienteActual && !audioAmbienteActual.paused && !audioAmbienteActual.ended) {
      audioAmbienteActual.pause();
      pausadoPorVisibilidad = true;
    }
  } else if (pausadoPorVisibilidad) {
    pausadoPorVisibilidad = false;
    const permitido = vistaActual === 'historia' ? historiaAudioActivo : audioActivo;
    if (audioActual && permitido && !expoPausado && !audioActual.ended) {
      audioActual.play().catch(() => {});
    }
    if (audioAmbienteActual && permitido && !expoPausado && !audioAmbienteActual.ended) {
      audioAmbienteActual.play().catch(() => {});
    }
  }
});

// Modo exposición: pantalla completa y avance automático (espera al audio si está activo, o 14 s sin audio)
function programarAvanceExpo() {
  clearTimeout(expoTimer); expoTimer = null;
  if (!expoActivo || expoPausado || vistaActual !== 'viaje') return;
  if (audioActivo === true && audioActual && !audioActual.ended) return;
  expoTimer = setTimeout(() => {
    if (expoActivo && !expoPausado && vistaActual === 'viaje') irEscena((escena + 1) % ESCENAS.length);
  }, 14000);
}
function salirExpo() {
  const e = $('#viaje-escenario'); if (!e.classList.contains('expo')) return;
  e.classList.remove('expo');
  const estabaPausado = expoPausado;
  expoActivo = false; expoPausado = false;
  clearTimeout(expoTimer); expoTimer = null;
  visores['visor-viaje']?.pausarGLB(false);
  if (estabaPausado && audioActual && audioActivo && !audioActual.ended) intentarReproducir(audioActual, escena);
  if (estabaPausado && audioAmbienteActual && audioActivo && !audioAmbienteActual.ended) audioAmbienteActual.play().catch(() => {});
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  $('#btn-expo').textContent = '▶ Modo exposición (pantalla completa y avance solo)';
}
function pausarExpo() {
  if (!expoActivo || !$('#viaje-escenario').classList.contains('expo')) return;
  const v = visores['visor-viaje'];
  if (!expoPausado) {
    expoPausado = true;
    clearTimeout(expoTimer); expoTimer = null;
    v?.pausarGLB(true);
    if (audioActual && !audioActual.paused) audioActual.pause();
    if (audioAmbienteActual && !audioAmbienteActual.paused) audioAmbienteActual.pause();
    avisar('Pausado. Espacio para seguir.');
  } else {
    expoPausado = false;
    v?.pausarGLB(false);
    if (audioActual && audioActivo && audioActual.paused && !audioActual.ended) intentarReproducir(audioActual, escena);
    if (audioAmbienteActual && audioActivo && audioAmbienteActual.paused && !audioAmbienteActual.ended) audioAmbienteActual.play().catch(() => {});
    programarAvanceExpo();
    avisar('Avance automático activado.');
  }
}
$('#btn-expo').addEventListener('click', () => {
  const e = $('#viaje-escenario');
  if (e.classList.contains('expo')) return salirExpo();
  e.classList.add('expo'); e.requestFullscreen?.().catch(() => {});
  expoActivo = true; expoPausado = false;
  reintentarAudioPendiente();
  programarAvanceExpo();
  $('#btn-expo').textContent = '■ Salir del modo exposición (Esc)';
  avisar('Modo exposición activado. Espacio pausa, Esc sale.');
});
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) salirExpo(); });

// ================= ¿CÓMO FUNCIONA? =================
let paso = 0;
const INICIO_SIM = { nivel: 0, compMar: 1, compLago: 0, barcoX: 0, gotaRuta: null, camara: 'orbita' };
const CAMARAS_SIM = {
  inicio:      { pos: [-24.0, 15.5, 27.0],  mira: [0.8, 2.0, 1.5],   dur: 1.4 },
  cerrarMar:   { pos: [-4.8, 4.2, 26.5],    mira: [0.6, 1.8, 14.5],  dur: 1.3 },
  llenarBarco: { pos: [-15.5, 11.5, 16.5],  mira: [0.5, 2.6, 1.5],   dur: 1.4 },
  niveles:     { pos: [-14.0, 12.2, 13.0],  mira: [0.2, 3.2, -1.5],  dur: 1.1 },
  abrirLago:   { pos: [9.5, 8.8, -32.0],    mira: [0.4, 2.5, -13.5], dur: 1.6 },
  salirBarco:  { pos: [11.5, 11.5, -56.0],  mira: [-0.5, 2.6, -21.0], dur: 2.2 }
};
function enfocarCamSim(v, clave, inmediato = false) {
  const c = CAMARAS_SIM[clave];
  if (v && c) v.moverCamaraGLB(c.pos, c.mira, { dur: c.dur, inmediato });
}
$('#pasos-sim').innerHTML = PASOS.map((p, i) => `<li><button class="paso" type="button" data-paso="${i}"><span class="caja" aria-hidden="true"></span><span><b>${p.titulo}</b><small>${p.ayuda}</small></span></button></li>`).join('');
$('#palabras').innerHTML = PALABRAS.map(([p, d]) => `<div><dt>${p}</dt><dd>${d}</dd></div>`).join('');
function pintarPasos() {
  $$('.paso').forEach((b, i) => { b.classList.remove('error'); b.classList.toggle('hecho', i < paso); b.classList.toggle('siguiente', i === paso); b.querySelector('.caja').textContent = i < paso ? '✓' : ''; b.setAttribute('aria-pressed', String(i < paso)); });
  const nombres = ['Compuerta del mar abierta', 'Compuerta del mar cerrada', 'Válvulas abiertas', 'Niveles iguales', 'Compuerta del lago abierta', 'El barco sale al lago'];
  $('#sim-titulo').textContent = paso < 5 ? `Paso ${paso + 1} de 5 · ${nombres[paso]}` : '¡Listo! · ' + nombres[5];
}
function mensaje(texto, bien = false) { const a = $('#sim-aviso'); a.textContent = texto; a.classList.toggle('bien', bien); a.hidden = !texto; }
$('#pasos-sim').addEventListener('click', (e) => {
  const b = e.target.closest('[data-paso]'); if (!b) return; const i = +b.dataset.paso; const v = visores['visor-sim'];
  if (i < paso) return;
  if (i > paso) { $$('.paso').forEach((x) => x.classList.remove('error')); void b.offsetWidth; b.classList.add('error'); return mensaje(ERRORES[i]); }
  if (!v) return;
  if (i === 2 && v.s.nivel < 0.99) return mensaje(`Todavía no: el agua va en ${Math.round(v.s.nivel * 100)} %. En la vida real esto tarda de 8 a 10 minutos; aquí, unos segundos.`);
  mensaje('');
  if (i === 0) { v.estado({ compMar: 0, clip: CLIPS_SIMULADOR.cerrarMar }); enfocarCamSim(v, 'cerrarMar'); }
  if (i === 1) { v.velocidad = 1.8; v.estado({ compMar: 0, valvula: 1, nivel: 1, gotaRuta: 'llenado', camara: 'corte', clips: [CLIPS_SIMULADOR.abrirValvulas, CLIPS_SIMULADOR.llenarCamara] }); enfocarCamSim(v, 'llenarBarco'); }
  if (i === 2) { v.estado({ compMar: 0, nivel: 1, gotaRuta: null, camara: 'orbita', clip: CLIPS_SIMULADOR.subirBarco }); enfocarCamSim(v, 'niveles'); }
  if (i === 3) { v.estado({ compMar: 0, nivel: 1, compLago: 1, clip: CLIPS_SIMULADOR.abrirLago }); enfocarCamSim(v, 'abrirLago'); }
  if (i === 4) { v.estado({ compMar: 0, nivel: 1, compLago: 1, barcoX: 44, camara: 'detras', clips: [CLIPS_SIMULADOR.salirBarco, CLIPS_SIMULADOR.vaciarCamara] }); enfocarCamSim(v, 'salirBarco'); mensaje('¡Lo lograste! El barco subió 26 metros sin una sola bomba: solo con el agua del lago.', true); }
  paso = i + 1; pintarPasos();
});
$('#sim-reiniciar').addEventListener('click', () => {
  paso = 0; pintarPasos(); mensaje('');
  const v = visores['visor-sim'];
  if (v) { v.reiniciarClipsGLB(); v.saltar(INICIO_SIM); v.posicionarClipGLB(CLIPS_SIMULADOR.cerrarMar, 0); enfocarCamSim(v, 'inicio'); }
});
function sincronizarSimulador(v) {
  if (!v) return;
  if (paso === 0) { v.saltar(INICIO_SIM); v.posicionarClipGLB(CLIPS_SIMULADOR.cerrarMar, 0); enfocarCamSim(v, 'inicio', true); }
  else if (paso === 1) { v.saltar({ ...INICIO_SIM, compMar: 0 }); v.posicionarClipGLB(CLIPS_SIMULADOR.abrirValvulas, 0); enfocarCamSim(v, 'cerrarMar', true); }
  else if (paso === 2) { v.saltar({ ...INICIO_SIM, compMar: 0, valvula: 1, nivel: 1 }); v.posicionarClipGLB(CLIPS_SIMULADOR.subirBarco, 0); enfocarCamSim(v, 'llenarBarco', true); }
  else if (paso === 3) { v.saltar({ ...INICIO_SIM, compMar: 0, nivel: 1 }); v.posicionarClipGLB(CLIPS_SIMULADOR.abrirLago, 0); enfocarCamSim(v, 'niveles', true); }
  else if (paso === 4) { v.saltar({ ...INICIO_SIM, compMar: 0, nivel: 1, compLago: 1 }); v.posicionarClipGLB(CLIPS_SIMULADOR.salirBarco, 0); enfocarCamSim(v, 'abrirLago', true); }
  else { v.saltar({ ...INICIO_SIM, compMar: 0, nivel: 1, compLago: 1, barcoX: 44 }); v.posicionarClipGLB(CLIPS_SIMULADOR.vaciarCamara, 999); enfocarCamSim(v, 'salirBarco', true); }
}
function actualizarEstadoSim() {
  const v = visores['visor-sim']; if (!v || vistaActual !== 'como-funciona') return;
  const s = v.s, t = v.t;
  const estadoTxt = (x, meta) => (x > 0.98 ? 'Abierta' : x < 0.02 ? 'Cerrada' : meta > x ? 'Abriendo…' : 'Cerrando…');
  $('#e-mar').textContent = estadoTxt(s.compMar, t.compMar); $('#e-lago').textContent = estadoTxt(s.compLago, t.compLago);
  $('#e-valv').textContent = t.valvula ? 'Abiertas' : 'Cerradas'; $('#e-valv').className = t.valvula ? 'on' : '';
  const pct = Math.round(s.nivel * 100);
  $('#e-nivel').textContent = pct >= 100 ? 'Igual al lago · 100 %' : pct === 0 ? 'Bajo · 0 %' : `Subiendo · ${pct} %`;
  $('#e-nivel').className = pct > 0 && pct < 100 ? 'mov' : '';
  if (paso === 2 && pct >= 100 && $('#sim-aviso').hidden) mensaje('Los niveles ya son iguales. Marca el paso 3.', true);
}

// ================= RECORRIDO =================
let punto = 5; // Miraflores, como en el boceto
$('#mapa-puntos').innerHTML = PUNTOS.map((p, i) => `<g class="punto" data-punto="${i}" tabindex="0" role="button" aria-label="${p.n}. ${p.lugar}" transform="translate(${p.x} ${p.y})"><circle r="10"/><text y="3.5">${p.n}</text></g>`).join('');
$('#tabla-puntos tbody').innerHTML = PUNTOS.map((p, i) => `<tr data-punto="${i}" tabindex="0"><td>${p.n}</td><td><b>${p.lugar}</b></td><td>${p.tipo}</td><td>${p.saber}</td></tr>`).join('');
function irPunto(i) {
  punto = (i + PUNTOS.length) % PUNTOS.length; const p = PUNTOS[punto];
  const ant = PUNTOS[(punto - 1 + PUNTOS.length) % PUNTOS.length], sig = PUNTOS[(punto + 1) % PUNTOS.length];
  $('#ficha').innerHTML = `
    <div class="ficha-nav"><button type="button" data-mover="-1">‹ ${ant.n} · ${ant.lugar}</button><button type="button" data-mover="1">${sig.n} · ${sig.lugar} ›</button></div>
    <h2><i>${p.n}</i>${p.tipo === 'Esclusa' ? 'Esclusas de ' : ''}${p.lugar}</h2>
    <span class="chip chip-azul" style="justify-self:start">${p.tipo}</span>
    <dl><div><dt>Escalones</dt><dd>${p.escalones}</dd></div><div><dt>Conecta</dt><dd>${p.conecta}</dd></div><div><dt>${p.tipo === 'Puente' ? 'Abierto desde' : 'Abiertas desde'}</dt><dd>${p.desde}</dd></div><div><dt>Para visitar</dt><dd>${p.visitar}</dd></div></dl>
    ${p.tipo === 'Esclusa' ? `<a class="btn btn-primario" href="#${p.desde === '2016' ? 'antes-y-ahora' : 'como-funciona'}">Ver la esclusa en 3D</a>` : p.tipo === 'Lago' ? '<a class="btn btn-primario" href="#agua">Simular el nivel del lago</a>' : ''}`;
  $$('.punto').forEach((g) => g.classList.toggle('activo', +g.dataset.punto === punto));
  $$('#tabla-puntos tbody tr').forEach((tr) => tr.classList.toggle('activo', +tr.dataset.punto === punto));
  if (visores['visor-mapa']?.glb) visores['visor-mapa'].resaltarMarcador(punto, { enfocar: true });
}
$('#ficha').addEventListener('click', (e) => { const b = e.target.closest('[data-mover]'); if (b) irPunto(punto + +b.dataset.mover); });
for (const sel of ['#mapa-puntos', '#tabla-puntos tbody']) {
  $(sel).addEventListener('click', (e) => { const el = e.target.closest('[data-punto]'); if (el) irPunto(+el.dataset.punto); });
  $(sel).addEventListener('keydown', (e) => { const el = e.target.closest('[data-punto]'); if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); irPunto(+el.dataset.punto); } });
}
irPunto(punto);

// ================= EL AGUA DEL CANAL =================
let lluvia = 'sequia';
const ALTURAS_CUENCA = {
  mucha:  { altura: 2.32, barcos: 3 },
  normal: { altura: 2.10, barcos: 3 },
  poca:   { altura: 1.78, barcos: 2 },
  sequia: { altura: 1.45, barcos: 1 }
};
function datosCuencaActual() {
  const base = ALTURAS_CUENCA[lluvia] || ALTURAS_CUENCA.normal;
  const tinas = $('#op-tinas').checked;
  const l = LLUVIAS[lluvia];
  const castigo = tinas ? 0 : { mucha: 0, normal: 0, poca: 2, sequia: 3 }[lluvia];
  const transitos = l.transitos - castigo;
  const bonusTinas = tinas && (lluvia === 'poca' || lluvia === 'sequia') ? 0.08 : 0;
  const barcosVisibles = lluvia === 'sequia' ? (transitos > 28 ? 2 : 1) : base.barcos;
  return { nivelAltura: base.altura + bonusTinas, barcosVisibles };
}
$('#lluvias').innerHTML = Object.entries(LLUVIAS).map(([k, l]) => `<label class="radio"><input type="radio" name="lluvia" value="${k}" id="ll-${k}"${k === lluvia ? ' checked' : ''}>${l.nombre}</label>`).join('');
function calcularAgua() {
  const l = LLUVIAS[lluvia]; const tinas = $('#op-tinas').checked;
  const castigo = tinas ? 0 : { mucha: 0, normal: 0, poca: 2, sequia: 3 }[lluvia];
  const barcos = l.transitos - castigo;
  $('#r-nivel').textContent = `≈${l.nivel} pies`; $('#r-nivel').classList.toggle('malo', l.nivel < 84);
  $('#r-barcos').textContent = `${barcos} por día`; $('#r-barcos').classList.toggle('malo', barcos < 30);
  $('#r-agua-nota').textContent = tinas ? 'No cambia: cada esclusaje usa lo mismo. Las tinas reutilizan parte en las esclusas nuevas.' : 'Sin tinas, las esclusas nuevas mandan más agua al mar: caben menos barcos.';
  $('#explica').hidden = barcos >= 34;
  const y = 132 + (87.5 - l.nivel) * (28 / 6.5);
  $('#lago-agua').setAttribute('y', y); $('#lago-linea').setAttribute('y1', y); $('#lago-linea').setAttribute('y2', y);
  $('#lago-txt').setAttribute('y', y - 6); $('#lago-txt').textContent = `Nivel actual · ≈${l.nivel} pies`;
  const espera = l.espera + (castigo ? 2 : 0);
  $('#cola').innerHTML = Array.from({ length: espera }, (_, i) => `<rect x="${60 + (i % 12) * 40}" y="${56 + Math.floor(i / 12) * 14}" width="30" height="7" rx="1.5" fill="var(--tinta)"/>`).join('');
  if (visores['visor-agua']?.glb) visores['visor-agua'].actualizarCuenca(datosCuencaActual());
}
$('#lluvias').addEventListener('change', (e) => { lluvia = e.target.value; calcularAgua(); });
$('#op-tinas').addEventListener('change', calcularAgua);
$('#volver-normal').addEventListener('click', () => { lluvia = 'normal'; $('#ll-normal').checked = true; calcularAgua(); });
calcularAgua();
const maxB = 40;
$('#barras').innerHTML = HISTORICO.map(([m, v]) => `<div class="barra-col"><b>${v}</b><div class="b ${v <= 24 ? 'rojo' : ''}" style="height:${(v / maxB) * 100}%"></div><span>${m}</span></div>`).join('');
// Contador en vivo (idea v4 · 04)
const t0 = Date.now();
function actualizarContadorAgua() {
  if (vistaActual === 'agua') $('#contador').textContent = fmt(((Date.now() - t0) / 1000) * 83000);
}

// ================= ANTES Y AHORA =================
$$('[data-esclusaje]').forEach((b) => b.addEventListener('click', () => {
  const id = 'visor-' + b.dataset.esclusaje; const v = visores[id]; if (!v) return;
  (tiempos[id] || []).forEach(clearTimeout); v.controls.autoRotate = false;
  v.reiniciarClipsGLB();
  const clipComp = b.dataset.esclusaje === '2016' ? 'esclusaje_2016' : 'esclusaje_1914';
  if (v.buscarClipGLB(clipComp)) {
    v.reactivarSeguimiento();
    v.reproducirClipGLB(clipComp);
    return;
  }
  v.saltar({ nivel: 0, compMar: 1, compLago: 0, barcoX: -60, valvula: 0, gotaRuta: null }); v.ponerCamara('orbita');
  v.velocidad = 1.6;
  const tieneGranular = Object.values(CLIPS_SIMULADOR).some((c) => v.buscarClipGLB(c));
  const clipUnico = !tieneGranular && v.tieneGLB() ? (v.buscarClipGLB('esclusaje')?.name || v.clipsGLB[0]?.name) : null;
  const plan = [
    [300, { barcoX: 0, ...(clipUnico ? { clip: clipUnico } : { clip: 'barco_entrar' }) }],
    [6000, { compMar: 0, ...(tieneGranular ? { clip: CLIPS_SIMULADOR.cerrarMar } : {}) }],
    [8500, { valvula: 1, nivel: 1, ...(tieneGranular ? { clips: [CLIPS_SIMULADOR.abrirValvulas, CLIPS_SIMULADOR.llenarCamara, CLIPS_SIMULADOR.subirBarco] } : {}) }],
    [14500, { valvula: 0, nivel: 1, compLago: 1, ...(tieneGranular ? { clip: CLIPS_SIMULADOR.abrirLago } : {}) }],
    [17500, { nivel: 1, compLago: 1, barcoX: 60, ...(tieneGranular ? { clip: CLIPS_SIMULADOR.salirBarco } : {}) }],
    [22500, { valvula: 0, nivel: 0, compLago: 0, barcoX: 60, ...(tieneGranular ? { clip: CLIPS_SIMULADOR.vaciarCamara } : {}) }]
  ];
  tiempos[id] = plan.map(([ms, e]) => setTimeout(() => v.estado(e), ms));
}));

// ================= HISTORIA =================
let clipActual = 'derrumbe', clipFin = null;
$('#linea-tiempo').innerHTML = FECHAS.map((f) => `
  <li class="${f.alerta ? 'alerta' : ''}" data-anio="${f.anio}"><span class="anio">${f.anio}</span><div>
    <h3>${f.titulo}</h3>${f.etiqueta ? `<span class="chip chip-azul">${f.etiqueta}</span>` : ''}
    <p>${f.texto}</p>
    ${f.escena ? `<button class="btn btn-enlace" type="button" data-clip="${f.escena}">▶ ${f.boton}</button>` : ''}
    ${f.enlace ? `<a class="btn btn-enlace" href="${f.enlace[1]}">${f.enlace[0]} →</a>` : ''}
  </div></li>`).join('');
const ENFOQUE_ANCON = ['Agua Camara 1914 Via2', 'Entrada Hoja izquierda Via2', 'Bita Ancon'];
const CAMARAS_HISTORIA = {
  derrumbe:   { pos: [0, 9.5, 16.5],  mira: [0, 1.5, 0.5], dur: 1.0 },
  inundacion: { pos: [0, 11.5, 19.5], mira: [0, 2.2, 0.0], dur: 1.2 }
};
async function reproducirClip(nombre) {
  clipActual = nombre; const c = CLIPS_HISTORIA[nombre];
  detenerAudio();
  $('#h-titulo').textContent = c.titulo; $('#h-anio').textContent = c.anio; $('#h-texto').textContent = c.texto;
  $$('#linea-tiempo li').forEach((li) => li.classList.toggle('activo', !!li.querySelector(`[data-clip="${nombre}"]`)));
  $('#h-sig').hidden = true; clearTimeout(clipFin);
  const v = await crearVisor('visor-historia', { tipo: 'corte', usarCamaraGLB: false });
  if (vistaActual !== 'historia' || clipActual !== nombre) return;
  if (v) {
    const esAncon = nombre === 'ancon';
    const url = esAncon ? 'modelos/esclusa.glb' : 'modelos/historia.glb';
    const enfoqueNodos = esAncon ? ENFOQUE_ANCON : null;
    const eraMismoGLB = v.urlGLBActual === url && !!v.glb;
    await v.cambiarGLB(url, { enfoqueNodos });
    if (vistaActual !== 'historia' || clipActual !== nombre) return;
    v.clipHistoria(nombre);
    if (esAncon && v.glb) {
      v.configurarSeguimiento({
        nodo: 'Vapor Ancon',
        focoBase: [5.16, 1.8, 0],
        offset: [-14.5, 9.5, 14.5],
        clampZ: null,
        seguirX: true,
        bloquearControles: true
      }, { inmediato: true });
    } else if (!esAncon && v.glb && CAMARAS_HISTORIA[nombre]) {
      v.configurarSeguimiento(null);
      const cam = CAMARAS_HISTORIA[nombre];
      v.moverCamaraGLB(cam.pos, cam.mira, { dur: cam.dur, inmediato: !eraMismoGLB });
    }
  }
  reproducirAudioHistoria(nombre);
  clipFin = setTimeout(() => { if (c.siguiente) { $('#h-sig').hidden = false; $('#h-sig').textContent = `Siguiente: ${CLIPS_HISTORIA[c.siguiente].titulo} →`; } }, c.dura * 1000);
}
$('#linea-tiempo').addEventListener('click', (e) => { const b = e.target.closest('[data-clip]'); if (b) { reproducirClip(b.dataset.clip); if (innerWidth < 900) $('#visor-historia').scrollIntoView({ behavior: 'smooth', block: 'center' }); } });
$('#h-play').addEventListener('click', () => reproducirClip(clipActual));
$('#h-sig').addEventListener('click', () => reproducirClip(CLIPS_HISTORIA[clipActual].siguiente));
const ICONO_BOCINA_ON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg>';
const ICONO_BOCINA_OFF = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
function pintarBocinaHistoria() {
  const b = $('#h-audio'); if (!b) return;
  b.setAttribute('aria-pressed', String(historiaAudioActivo));
  const txt = historiaAudioActivo ? 'Silenciar sonido' : 'Activar sonido';
  b.setAttribute('aria-label', txt); b.title = txt;
  b.innerHTML = historiaAudioActivo ? ICONO_BOCINA_ON : ICONO_BOCINA_OFF;
}
$('#h-audio')?.addEventListener('click', () => {
  historiaAudioActivo = !historiaAudioActivo;
  pintarBocinaHistoria();
  if (historiaAudioActivo) reproducirAudioHistoria(clipActual);
  else detenerAudio();
});
pintarBocinaHistoria();

// ================= GALERÍA =================
let filtro = 'Todo', fotos = GALERIA, foto = 0;
const etapas = ['Todo', ...new Set(GALERIA.map((g) => g.etapa))];
$('#filtros').innerHTML = etapas.map((e) => `<button class="filtro" type="button" data-filtro="${e}" aria-pressed="${e === filtro}">${e} (${e === 'Todo' ? GALERIA.length : GALERIA.filter((g) => g.etapa === e).length})</button>`).join('');
const marco = (g) => `<div class="marco vacio"><span>Pegar captura aquí</span><img src="${g.archivo}" alt="${g.titulo}" loading="lazy" onload="this.parentNode.classList.remove('vacio')" onerror="this.remove()"></div>`;
function pintarGaleria() {
  fotos = filtro === 'Todo' ? GALERIA : GALERIA.filter((g) => g.etapa === filtro);
  $('#galeria').innerHTML = fotos.map((g, i) => `<li><button type="button" data-foto="${i}">${marco(g)}<span class="pie-img"><b>${g.titulo}</b><span>${g.autor} · ${g.etapa}</span></span></button></li>`).join('');
}
$('#filtros').addEventListener('click', (e) => { const b = e.target.closest('[data-filtro]'); if (!b) return; filtro = b.dataset.filtro; $$('.filtro').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); pintarGaleria(); });
$('#galeria').addEventListener('click', (e) => { const b = e.target.closest('[data-foto]'); if (b) abrirFoto(+b.dataset.foto); });
function abrirFoto(i) {
  foto = (i + fotos.length) % fotos.length; const g = fotos[foto];
  $('#lb-img').innerHTML = `<span>Pegar captura aquí</span><img src="${g.archivo}" alt="${g.titulo}" onerror="this.remove()" style="position:absolute;inset:0">`;
  $('#lb-pie').textContent = `${foto + 1} / ${fotos.length} · ${g.titulo} · ${g.autor}`;
  $('#lightbox').hidden = false; $('#lb-cerrar').focus();
}
const cerrarFoto = () => { $('#lightbox').hidden = true; };
$('#lb-cerrar').addEventListener('click', cerrarFoto);
$('#lb-ant').addEventListener('click', () => abrirFoto(foto - 1));
$('#lb-sig').addEventListener('click', () => abrirFoto(foto + 1));
$('#lightbox').addEventListener('click', (e) => { if (e.target.id === 'lightbox') cerrarFoto(); });
pintarGaleria();

// ================= RETO FINAL =================
let preg = 0, aciertos = 0, respuestas = [], insigniaGanada = false;
function pintarReto() {
  const caja = $('#reto-caja');
  const barra = `<div class="progreso">${PREGUNTAS.map((_, i) => `<i class="${respuestas[i] === true ? 'ok' : respuestas[i] === false ? 'mal' : i === preg ? 'ahora' : ''}"></i>`).join('')}</div>`;
  if (preg >= PREGUNTAS.length) {
    const gano = aciertos >= 4;
    if (gano) insigniaGanada = true;
    caja.innerHTML = `${barra}<p class="antetitulo">Resultado</p><h2>${aciertos} de ${PREGUNTAS.length}</h2><p class="gris">${gano ? '¡Felicidades! Ya puedes explicar cómo funciona el Canal. Escribe tu nombre y descarga tu insignia.' : 'Casi. Repasa El viaje de la gota y ¿Cómo funciona? e inténtalo otra vez.'}</p><div class="fila-botones"><button class="btn btn-secundario" id="reto-otra" type="button">Intentar de nuevo</button>${gano ? '' : '<a class="btn btn-enlace" href="#viaje">Repasar el viaje →</a>'}</div>`;
    $('#reto-otra').addEventListener('click', () => { preg = 0; aciertos = 0; respuestas = []; pintarReto(); });
    $('#reto-descargar').disabled = !(gano || insigniaGanada);
    $('#reto-nota').textContent = (gano || insigniaGanada) ? 'Si la descarga no empieza, mantén presionada la imagen (o clic derecho) para guardarla.' : 'Se desbloquea al acertar 4 de 5.';
    dibujarInsignia(gano || insigniaGanada); return;
  }
  const q = PREGUNTAS[preg];
  caja.innerHTML = `<p class="antetitulo">Pregunta ${preg + 1} de ${PREGUNTAS.length}</p>${barra}<h2 class="h3">${q.p}</h2>
    ${q.o.map((o, i) => `<button class="opcion" type="button" data-op="${i}">${o}</button>`).join('')}<p class="nota" id="reto-por" hidden></p>`;
}
$('#reto-caja').addEventListener('click', (e) => {
  const b = e.target.closest('[data-op]'); if (!b || b.disabled) return;
  const q = PREGUNTAS[preg], i = +b.dataset.op, ok = i === q.r;
  $$('.opcion').forEach((x, k) => { x.disabled = true; if (k === q.r) { x.classList.add('bien'); x.insertAdjacentHTML('beforeend', '<b>✓ Correcto</b>'); } });
  if (!ok) b.classList.add('mal');
  respuestas[preg] = ok; if (ok) aciertos++;
  const por = $('#reto-por'); por.hidden = false; por.textContent = q.por;
  setTimeout(() => { preg++; pintarReto(); }, 1800);
});
function dibujarInsignia(gano) {
  const c = $('#insignia'), x = c.getContext('2d'); const nombre = $('#reto-nombre').value.trim() || 'Tu nombre';
  x.fillStyle = '#003359'; x.fillRect(0, 0, 600, 760);
  x.strokeStyle = 'rgba(230,242,248,.28)'; x.lineWidth = 2; x.strokeRect(24, 24, 552, 712);
  x.save(); x.translate(300, 250); x.globalAlpha = gano ? 1 : 0.35;
  x.beginPath(); x.arc(0, 0, 150, 0, Math.PI * 2); x.fillStyle = '#D99B26'; x.fill(); x.lineWidth = 10; x.strokeStyle = '#E6F2F8'; x.stroke();
  x.beginPath(); x.moveTo(0, -95); x.bezierCurveTo(55, -25, 75, 10, 75, 40); x.arc(0, 40, 75, 0, Math.PI); x.bezierCurveTo(-75, 10, -55, -25, 0, -95); x.fillStyle = '#0077B6'; x.fill();
  x.fillStyle = '#2E7D6B'; x.fillRect(-60, 50, 120, 22); x.fillStyle = '#12212E'; x.fillRect(-28, 34, 56, 16); x.fillRect(4, 22, 14, 12);
  x.restore();
  x.textAlign = 'center'; x.fillStyle = '#D99B26'; x.font = '600 26px system-ui, -apple-system, sans-serif'; x.fillText('PRÁCTICO HONORARIO DEL CANAL', 300, 475);
  x.fillStyle = '#FFFFFF'; x.font = '700 46px system-ui, -apple-system, sans-serif'; x.fillText(nombre, 300, 545, 520);
  x.fillStyle = '#E6F2F8'; x.font = '400 22px system-ui, -apple-system, sans-serif';
  x.fillText(gano ? `Cruzó el Canal Vivo 3D · ${aciertos}/5` : 'Acierta 4 de 5 para ganarla', 300, 595);
  x.fillText(new Date().toLocaleDateString('es-PA', { day: 'numeric', month: 'long', year: 'numeric' }), 300, 632);
  x.fillStyle = 'rgba(230,242,248,.7)'; x.font = '400 18px system-ui, -apple-system, sans-serif'; x.fillText('Animación Digital · UTP · II Semestre 2026', 300, 700);
}
$('#reto-nombre').addEventListener('input', () => dibujarInsignia(insigniaGanada || (aciertos >= 4 && preg >= PREGUNTAS.length)));
$('#reto-descargar').addEventListener('click', () => {
  $('#insignia').toBlob((b) => {
    if (!b) return;
    const url = URL.createObjectURL(b);
    const a = document.createElement('a'); a.href = url; a.download = 'insignia-practico-canal.png';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
});

// ================= ACCESIBILIDAD (idea v4 · 06) =================
const a11y = leer('a11y', {});
if (matchMedia('(prefers-reduced-motion: reduce)').matches && a11y.movimiento === undefined) a11y.movimiento = true;
function aplicarA11y() {
  for (const k of ['movimiento', 'contraste', 'texto', 'oscuro']) document.documentElement.classList.toggle('a11y-' + k, !!a11y[k]);
  $$('[data-a11y]').forEach((i) => (i.checked = !!a11y[i.dataset.a11y]));
  Object.values(visores).forEach((v) => v.fondo(!!a11y.oscuro));
}
$('#panel-a11y').addEventListener('change', (e) => { const k = e.target.dataset.a11y; if (!k) return; a11y[k] = e.target.checked; guardar('a11y', a11y); aplicarA11y(); });
$('#btn-a11y').addEventListener('click', () => { const p = $('#panel-a11y'); p.hidden = !p.hidden; $('#btn-a11y').setAttribute('aria-expanded', String(!p.hidden)); });
aplicarA11y();

// ================= TECLADO =================
document.addEventListener('keydown', (e) => {
  if (e.target.matches('input[type="text"], textarea')) return;
  const vista = location.hash.slice(1) || 'inicio';
  if (e.key === 'Escape') { cerrarFoto(); $('#atajos').hidden = true; $('#panel-a11y').hidden = true; cerrarMenu(); salirExpo(); return; }
  if (!$('#lightbox').hidden) { if (e.key === 'ArrowLeft') abrirFoto(foto - 1); if (e.key === 'ArrowRight') abrirFoto(foto + 1); return; }
  if (e.key === '?') { $('#atajos').hidden = !$('#atajos').hidden; return; }
  if (vista === 'viaje') {
    if (e.key === 'ArrowRight') { e.preventDefault(); irEscena(escena + 1); return; }
    if (e.key === 'ArrowLeft') { e.preventDefault(); irEscena(escena - 1); return; }
    if (e.key === ' ' && $('#viaje-escenario').classList.contains('expo')) { e.preventDefault(); pausarExpo(); return; }
  }
  if (vista === 'recorrido' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) irPunto(punto + (e.key === 'ArrowRight' ? 1 : -1));
  if (/^[1-9]$/.test(e.key) && !e.target.closest('.visor')) { location.hash = SECCIONES[+e.key - 1][0]; return; }
  if (vista === 'viaje') reintentarAudioPendiente();
});

// ================= AL ENTRAR A CADA SECCIÓN =================
const alEntrar = {
  viaje: () => irEscena(escena),
  'como-funciona': async () => {
    const v = await crearVisor('visor-sim', {
      tipo: 'esclusa',
      glb: 'modelos/esclusa.glb',
      usarCamaraGLB: false,
      enfoqueNodos: ['Agua Camara 1914', 'Entrada Hoja', 'Salida Hoja', 'Valvula']
    });
    if (v) sincronizarSimulador(v);
    pintarPasos();
    actualizarEstadoSim();
    if (!simIntervalo && vistaActual === 'como-funciona') simIntervalo = setInterval(actualizarEstadoSim, 200);
  },
  agua: () => {
    actualizarContadorAgua();
    if (!aguaIntervalo && vistaActual === 'agua') aguaIntervalo = setInterval(actualizarContadorAgua, 120);
    if (visores['visor-agua']) return;
    crearVisor('visor-agua', {
      tipo: 'cuenca',
      glb: 'modelos/cuenca.glb',
      soloGLB: true,
      esCuenca: true,
      usarCamaraGLB: false,
      onGLBCargado: (v) => {
        $('#lago-svg')?.classList.add('oculto');
        $('#visor-agua')?.classList.remove('oculto');
        const badge = $('#agua-badge');
        if (badge) badge.textContent = 'Lago Gatún 3D';
        v.ajustar();
        v.enfocarCuenca();
        v.actualizarCuenca({ ...datosCuencaActual(), inmediato: true });
      },
      onGLBError: () => {
        $('#visor-agua')?.classList.add('oculto');
        $('#lago-svg')?.classList.remove('oculto');
      }
    });
  },
  recorrido: () => {
    if (visores['visor-mapa']) return;
    crearVisor('visor-mapa', {
      tipo: 'mapa',
      glb: 'modelos/mapa.glb',
      soloGLB: true,
      esMapa: true,
      usarCamaraGLB: false,
      onGLBCargado: (v) => {
        $('#mapa')?.classList.add('oculto');
        $('#visor-mapa')?.classList.remove('oculto');
        const badge = $('#mapa-badge');
        if (badge) badge.textContent = 'Mapa 3D interactivo';
        const ley = $('#mapa-leyenda');
        if (ley) ley.textContent = 'Arrastra para girar · haz clic en un marcador numerado del 1 al 10';
        v.ajustar();
        v.enfocarMapa();
        v.resaltarMarcador(punto, { enfocar: false });
      },
      onGLBError: () => {
        $('#visor-mapa')?.classList.add('oculto');
        $('#mapa')?.classList.remove('oculto');
      },
      onMarcadorClick: (idx) => irPunto(idx)
    });
  },
  'antes-y-ahora': () => {
    crearVisor('visor-1914', {
      tipo: 'esclusa',
      variante: '1914',
      girar: false,
      glb: 'modelos/esclusa.glb',
      usarCamaraGLB: false,
      enfoqueNodos: ['Agua Camara 1914', 'Entrada Hoja'],
      seguimiento: { nodo: 'Panamax.001', focoBase: [0.0, 2.2, 0.0], offset: [-17.5, 11.5, 17.5], clampZ: [-16, 16] }
    }).then((v) => {
      if (!v) return;
      v.saltar({ barcoX: 0, compMar: 0, camara: 'orbita' });
      v.reproducirClipGLB('esclusaje_1914');
    });
    crearVisor('visor-2016', {
      tipo: 'esclusa',
      variante: '2016',
      girar: false,
      glb: 'modelos/esclusa.glb',
      usarCamaraGLB: false,
      enfoqueNodos: ['Agua camara.001', 'Agua Tina 1', 'Agua Tina 3', 'Compuerta mar'],
      seguimiento: { nodo: 'Neopanamax Recorrido', focoBase: [24.8, 2.3, 0.0], offset: [22.0, 13.0, 18.5], clampZ: [-16, 16] }
    }).then((v) => {
      if (!v) return;
      v.saltar({ barcoX: 0, compMar: 0, camara: 'orbita' });
      v.reproducirClipGLB('esclusaje_2016');
    });
  },
  historia: () => { if (!visores['visor-historia']) reproducirClip(clipActual); },
  reto: () => { if (preg === 0 && !respuestas.length) pintarReto(); dibujarInsignia(insigniaGanada); },
  viajeSalir: () => { detenerAudio(); rebobinar(false); salirExpo(); }
};

// ================= PANTALLA DE CARGA (idea v4 · 03) =================
$('#carga-dato').textContent = '¿Sabías que? ' + DATOS_CURIOSOS[Math.floor(Math.random() * DATOS_CURIOSOS.length)];
(async function cargar() {
  let pct = 0; const pintar = (p) => { $('#carga-agua').style.height = p + '%'; $('#carga-pct').textContent = Math.round(p) + ' %'; };
  const timer = setInterval(() => { pct = Math.min(90, pct + 6); pintar(pct); }, 80);
  const espera = sinMovimiento() ? 0 : 1300;
  await Promise.all([document.fonts?.ready, visor3d(), new Promise((r) => setTimeout(r, espera))]);
  clearInterval(timer); pintar(100);
  setTimeout(() => { $('#carga').classList.add('fuera'); setTimeout(() => $('#carga').remove(), 600); }, 250);
})();

pintarListaSecciones();
mostrar(location.hash.slice(1) || 'inicio');
