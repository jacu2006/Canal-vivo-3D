// Visor 3D con Three.js.
// Mientras los GLB de Blender no estén listos, cada visor arma un modelo provisional con cajas.
// Cuando pongan el archivo en modelos/ (por ejemplo modelos/esclusa.glb), el visor lo carga
// solo y reproduce sus clips por nombre. Ver modelos/LEEME.txt.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { PIEZAS_3D, FPS_GLB, SUBCLIPS_GLB, SUBCLIPS_HISTORIA_GLB, CAMARAS_VIAJE, PUNTOS } from './datos.js';

const C = {
  mar: 0x3d7fb0, lago: 0x2f8a86, concreto: 0xcfcabd, borde: 0xa59f90, tierra: 0xc2ad84, selva: 0x3e7f55,
  casco: 0x1f2b35, puente: 0xf2f0ea, compuerta: 0x46525d, gota: 0x4fb0ff, roca: 0x8d7b60, alcantarilla: 0x3e8e7e,
  contenedores: [0xc0563a, 0x1f5f8b, 0xe8b931, 0x3e8e7e]
};

THREE.Cache.enabled = true;
const draco = new DRACOLoader();
draco.setDecoderPath('./js/vendor/draco/');
const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(draco);

const cacheGLB = new Map();
const MAPAS_TEXTURA = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap', 'bumpMap', 'displacementMap', 'lightMap', 'envMap'];

function liberarMaterial(mat) {
  if (!mat) return;
  for (const k of MAPAS_TEXTURA) {
    if (mat[k] && typeof mat[k].dispose === 'function') mat[k].dispose();
  }
  if (typeof mat.dispose === 'function') mat.dispose();
}

function liberarArbol(raiz) {
  if (!raiz) return;
  const geos = new Set();
  const mats = new Set();
  raiz.traverse((o) => {
    if (o.geometry) geos.add(o.geometry);
    if (o.material) {
      if (Array.isArray(o.material)) o.material.forEach((m) => m && mats.add(m));
      else mats.add(o.material);
    }
  });
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => liberarMaterial(m));
}

function obtenerBufferGLB(url, alProgreso) {
  const existente = cacheGLB.get(url);
  if (existente) {
    if (existente.buffer) return Promise.resolve(existente.buffer);
    if (alProgreso) existente.oyentes.add(alProgreso);
    return existente.promesa;
  }
  const entrada = { buffer: null, promesa: null, oyentes: new Set() };
  if (alProgreso) entrada.oyentes.add(alProgreso);
  const notificar = (cargado, total) => {
    for (const fn of entrada.oyentes) fn(cargado, total);
  };
  entrada.promesa = fetch(url).then(async (resp) => {
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const total = Number(resp.headers.get('content-length') || 0);
    if (resp.body && typeof resp.body.getReader === 'function') {
      const lector = resp.body.getReader();
      const trozos = [];
      let cargado = 0;
      for (;;) {
        const { done, value } = await lector.read();
        if (done) break;
        trozos.push(value);
        cargado += value.byteLength;
        notificar(cargado, total);
      }
      const unido = new Uint8Array(cargado);
      let offset = 0;
      for (const t of trozos) { unido.set(t, offset); offset += t.byteLength; }
      entrada.buffer = unido.buffer;
    } else {
      entrada.buffer = await resp.arrayBuffer();
      notificar(entrada.buffer.byteLength, total || entrada.buffer.byteLength);
    }
    entrada.oyentes.clear();
    return entrada.buffer;
  }).catch((err) => {
    cacheGLB.delete(url);
    entrada.oyentes.clear();
    throw err;
  });
  cacheGLB.set(url, entrada);
  return entrada.promesa;
}

function normalizarNombre(s) {
  return String(s || '').toLowerCase().replace(/[\s_-]+/g, '');
}
function normalizarPrefijo(s) {
  return String(s || '').toLowerCase().replace(/[\s_.-]+/g, '');
}
const PIEZAS_ENTRIES = Object.entries(PIEZAS_3D)
  .map(([clave, info]) => ({ clave, bajo: clave.toLowerCase(), norm: normalizarNombre(clave), info }))
  .sort((a, b) => b.norm.length - a.norm.length);
function esVisible(obj) {
  let cur = obj;
  while (cur) { if (!cur.visible) return false; cur = cur.parent; }
  return true;
}
function perteneceA(obj, raiz) {
  let cur = obj;
  while (cur) { if (cur === raiz) return true; cur = cur.parent; }
  return false;
}
function buscarPieza(nombreRaw) {
  if (!nombreRaw) return null;
  const limpio = String(nombreRaw).replace(/\.\d+$/, '');
  const exacto = PIEZAS_3D[nombreRaw] || PIEZAS_3D[limpio];
  if (exacto) return exacto;
  const bajo = limpio.toLowerCase();
  const norm = normalizarNombre(limpio);
  const hit = PIEZAS_ENTRIES.find((p) => bajo.startsWith(p.bajo) || norm.startsWith(p.norm));
  return hit ? hit.info : null;
}
function describirPieza(nombreRaw, nombrePadre) {
  const encontrada = buscarPieza(nombreRaw) || buscarPieza(nombrePadre);
  if (encontrada) return encontrada;
  const limpio = String(nombreRaw || nombrePadre || '').replace(/\.\d+$/, '');
  return { titulo: limpio.replace(/_/g, ' ').trim() || 'Pieza', descripcion: '' };
}
function obtenerInfoMarcador(objeto, limite = null) {
  let cur = objeto;
  let hallado = null;
  while (cur && cur !== limite) {
    const m = String(cur.name || '').match(/marker[\s_-]*0?(10|[1-9])(?=$|[^0-9])/i);
    if (m) hallado = { indice: parseInt(m[1], 10) - 1, raiz: cur };
    cur = cur.parent;
  }
  return hallado;
}
function obtenerIndiceMarcador(objeto) {
  const info = obtenerInfoMarcador(objeto);
  return info ? info.indice : -1;
}

function mat(color, extra = {}) { return new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.02, ...extra }); }
function caja(w, h, d, color, extra) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, extra)); m.castShadow = true; m.receiveShadow = true; return m; }
const lerp = (a, b, t) => a + (b - a) * t;
const acercar = (v, meta, paso) => (Math.abs(meta - v) <= paso ? meta : v + Math.sign(meta - v) * paso);

// Posiciones de cámara [posición, a dónde mira]
const CAMARAS = {
  nube: [[70, 48, 62], [36, 14, 0]],
  rio: [[96, 22, 44], [58, 6, 0]],
  lago: [[58, 24, 40], [30, 8, 0]],
  lateral: [[-6, 18, 58], [-6, 4, 0]],
  corte: [[0, 8, 46], [0, 3, 0]],
  detras: [[-40, 22, 22], [10, 8, 0]],
  general: [[-30, 70, 92], [6, 2, 0]],
  orbita: [[-38, 34, 52], [0, 4, 0]],
  // historia
  h_derrumbe: [[0, 26, 50], [0, 6, 0]],
  h_inundacion: [[-30, 30, 46], [0, 4, 0]],
  h_ancon: [[-20, 14, 40], [-20, 4, 0]]
};

export class Visor {
  constructor(el, { tipo = 'esclusa', variante = '1914', glb = null, girar = false, usarCamaraGLB = false, enfoqueNodos = null, seguimiento = null, soloGLB = false, esMapa = false, esCuenca = false, onGLBCargado = null, onGLBError = null, onMarcadorClick = null, alListo = null } = {}) {
    this.el = el; this.tipo = tipo; this.variante = variante; this.girar = girar;
    this.usarCamaraGLB = !!usarCamaraGLB;
    this.enfoqueNodos = Array.isArray(enfoqueNodos) ? [...enfoqueNodos] : null;
    this.seguimiento = seguimiento ? { ...seguimiento } : null;
    this._nodoSeguido = null;
    this._usuarioMovioCam = false;
    this._finSeguimientoHandler = null;
    this._tmpSegPos = new THREE.Vector3();
    this._tmpSegMira = new THREE.Vector3();
    this._tmpSegCam = new THREE.Vector3();
    this.soloGLB = !!soloGLB;
    this.esMapa = !!esMapa;
    this.esCuenca = !!esCuenca;
    this.esBajoDemanda = this.esMapa || this.esCuenca;
    this.aguaLago = null;
    this.aguaLagoYBase = 0;
    this.barcosCuenca = [];
    this._cuencaAnim = null;
    this._vistaCuencaBase = null;
    this.onGLBCargado = onGLBCargado;
    this.onGLBError = onGLBError;
    this.onMarcadorClick = onMarcadorClick;
    this.reloj = new THREE.Clock(); this.visible = true; this.oscuro = false;
    this.destruido = false;
    this.rafId = null;
    this._enBucle = false;
    this._ultimoHover = 0;
    this.necesitaRender = true;
    this._hastaRender = 0;
    this._enInteraccion = false;
    this._prevCamPos = new THREE.Vector3();
    this._prevCtrlTgt = new THREE.Vector3();
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.5, 3000);
    const pocoPoder = matchMedia('(max-width: 600px)').matches;
    this.renderer = new THREE.WebGLRenderer({ antialias: !pocoPoder, alpha: false, preserveDrawingBuffer: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pocoPoder ? 1 : 1.5));
    this.renderer.shadowMap.enabled = !pocoPoder;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(this.renderer.domElement);
    this.renderer.domElement.setAttribute('aria-hidden', 'true');

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true; this.controls.maxPolarAngle = this.esBajoDemanda ? Math.PI * 0.46 : Math.PI * 0.49;
    this.controls.minDistance = 12; this.controls.maxDistance = 220;
    this.controls.autoRotate = girar; this.controls.autoRotateSpeed = 0.6;
    this.controls.addEventListener('start', () => {
      this.camMeta = null;
      this._usuarioMovioCam = true;
      this._enInteraccion = true;
      if (this.esBajoDemanda) this.solicitarRender();
    });
    this.controls.addEventListener('end', () => {
      this._enInteraccion = false;
      if (this.esBajoDemanda) this.solicitarRender(350);
    });
    this.controls.addEventListener('change', () => {
      if (this.esBajoDemanda && !this._enBucle) this.solicitarRender(320);
    });
    this.camMeta = null; // animación de cámara

    this.camarasGLB = [];
    this.camaraLuis = null;
    this.camaraRecorrido = null;
    this.rangosSubclips = {};
    this.accionActiva = null;
    this.clipActualNombre = null;
    this.frameActual = null;
    this.pausadoGLB = false;
    this.urlGLBActual = null;
    this.urlGLBFallida = null;
    this._cargaToken = 0;
    this._pendienteGLB = null;
    this._vistaPendienteGLB = null;
    this._ultimaVistaGLB = null;
    this._ultimaVistaNodos = null;
    this._ultimaCamaraNombre = null;
    this._humoGrupo = null;
    this._humoBocanadas = [];
    this._emisorHumo = null;
    this._vaporAncon = null;
    this._tmpHumoOrigen = new THREE.Vector3();
    this.marcadoresMapa = new Map();
    this.nodosMarcadores = new Map();
    this.marcadorActivo = -1;

    this.luces();
    this.crearMarInfinito();
    this.fondo(false);
    this.piezas = {}; this.seleccionables = [];
    this.acciones = new Map(); this._secuenciaHandler = null;
    this.s = { nivel: 0, compMar: 0, compLago: 0, barcoX: -44, nube: 0, valvula: 0, agua: 0, rebobinar: 0 };
    this.t = { ...this.s };
    this.gota = { ruta: null, u: 0 };
    this.clip = null; this.clipT = 0;

    if (!this.soloGLB) {
      if (tipo === 'esclusa') this.armarEsclusa(variante);
      if (tipo === 'corte') this.armarCorte();
    }
    this._seleccionablesProvisional = [...this.seleccionables];
    this.ponerCamara(tipo === 'corte' ? 'h_derrumbe' : 'orbita', true);

    this.barraCarga = document.createElement('div');
    this.barraCarga.className = 'visor-carga';
    this.barraCarga.setAttribute('aria-live', 'polite');
    this.barraCarga.hidden = true;
    this.barraCarga.innerHTML = '<span class="visor-carga-txt">Cargando modelo 3D…</span><div class="visor-carga-barra"><span></span></div>';
    el.appendChild(this.barraCarga);

    this.etiqueta = document.createElement('div');
    this.etiqueta.className = 'visor-etiqueta'; this.etiqueta.hidden = true; el.appendChild(this.etiqueta);
    this.raycaster = new THREE.Raycaster(); this.puntero = new THREE.Vector2();
    this._onPointerMove = (e) => this.apuntar(e, false);
    this._onClick = (e) => this.apuntar(e, true);
    this.renderer.domElement.addEventListener('pointermove', this._onPointerMove);
    this.renderer.domElement.addEventListener('click', this._onClick);

    this.bucle = this.bucle.bind(this);
    this._onVisibility = () => {
      if (document.hidden) this.pausar();
      else if (this.visible) {
        if (this.esBajoDemanda) this.solicitarRender();
        else this.reanudar();
      }
    };
    document.addEventListener('visibilitychange', this._onVisibility);

    this._ro = new ResizeObserver(() => this.ajustar());
    this._ro.observe(el);
    this._io = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting;
      if (this.visible && !document.hidden) {
        if (this.esBajoDemanda) this.solicitarRender();
        else this.reanudar();
      } else {
        this.pausar();
      }
    });
    this._io.observe(el);
    this.ajustar();
    if (this.esBajoDemanda) this.solicitarRender();
    else this.reanudar();

    if (glb) this.cargarGLB(glb).finally(() => !this.destruido && alListo && alListo());
    else if (alListo) alListo();
  }

  luces() {
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7f66, 1.1));
    const sol = new THREE.DirectionalLight(0xffffff, 1.6);
    sol.position.set(-40, 80, 50); sol.castShadow = true;
    sol.shadow.mapSize.set(1024, 1024);
    Object.assign(sol.shadow.camera, { left: -90, right: 90, top: 60, bottom: -60, near: 1, far: 260 });
    this.scene.add(sol); this.sol = sol;
  }

  crearMarInfinito() {
    const geo = new THREE.PlaneGeometry(4000, 4000);
    geo.rotateX(-Math.PI / 2);
    this.marInfinitoMat = new THREE.MeshStandardMaterial({
      color: 0x4b87a8,
      roughness: 0.9,
      metalness: 0.0
    });
    this.colorMarClaro = null;
    this.marInfinito = new THREE.Mesh(geo, this.marInfinitoMat);
    this.marInfinito.name = 'MarInfinito';
    this.marInfinito.castShadow = false;
    this.marInfinito.receiveShadow = false;
    this.marInfinito.visible = false;
    this.scene.add(this.marInfinito);
  }

  fondo(oscuro) {
    this.oscuro = oscuro;
    const c = this.glb
      ? (oscuro ? 0x081926 : 0xddebf3)
      : (oscuro ? 0x081926 : 0xeef3f7);
    this.scene.background = new THREE.Color(c);
    this.scene.fog = this.glb
      ? new THREE.Fog(c, 250, 1400)
      : new THREE.Fog(c, 150, 380);
    if (this.marInfinitoMat) {
      if (oscuro) this.marInfinitoMat.color.setHex(0x102a3d);
      else if (this.colorMarClaro) this.marInfinitoMat.color.copy(this.colorMarClaro);
      else this.marInfinitoMat.color.setHex(0x4b87a8);
    }
    if (this.esBajoDemanda) this.solicitarRender();
  }

  marcar(obj, nombre, texto) { obj.userData.nombre = nombre; obj.userData.texto = texto; this.seleccionables.push(obj); return obj; }

  // ---------- Modelo provisional: esclusa ----------
  armarEsclusa(variante) {
    const g = new THREE.Group(); this.provisional = g; this.scene.add(g);
    const nueva = variante === '2016';
    const L = nueva ? 26 : 20;          // media longitud de la cámara
    const A = nueva ? 9 : 6;            // medio ancho
    this.dim = { L, A, bajo: 2, alto: 10 };
    // fondo y orillas
    const suelo = caja(260, 1, 120, C.tierra); suelo.position.set(0, -4.5, 0); g.add(suelo);
    const piso = caja(2 * L + 4, 1, 2 * A, C.borde); piso.position.set(0, -0.5, 0); g.add(piso);
    for (const lado of [-1, 1]) {
      // El lado cercano (lado = 1) va recortado y semitransparente para ver el agua por dentro (vista en corte).
      const cerca = lado === 1;
      const muro = caja(2 * L + 6, 13, 3, C.concreto, cerca ? { transparent: true, opacity: 0.32, depthWrite: false } : {}); muro.position.set(0, 2.5, lado * (A + 1.5)); g.add(muro);
      if (cerca) muro.castShadow = false;
      this.marcar(muro, 'Muro de la esclusa', 'Concreto. Las esclusas de 1914 usaron unos 3.4 millones de m³.');
      const hOr = cerca ? 1 : 13;
      const orillaMar = caja(110, cerca ? 1 : 6, 50, C.selva); orillaMar.position.set(-L - 58, cerca ? -3.5 : -1, lado * (A + 28)); g.add(orillaMar);
      const orillaLago = caja(110, hOr, 50, C.selva); orillaLago.position.set(L + 58, cerca ? -3.5 : 2.5, lado * (A + 28)); g.add(orillaLago);
      const orillaCam = caja(2 * L + 6, hOr, 50, C.selva); orillaCam.position.set(0, cerca ? -3.5 : 2.5, lado * (A + 28)); g.add(orillaCam);
    }
    // agua del mar y del lago
    const aguaMar = caja(110, 2, 2 * A + 30, C.mar, { transparent: true, opacity: 0.85, roughness: 0.2 });
    aguaMar.position.set(-L - 57, 1 - 0.5, 0); aguaMar.castShadow = false; g.add(aguaMar);
    this.marcar(aguaMar, 'Mar', 'Nivel del mar. El barco llega desde aquí.');
    const aguaLago = caja(110, 10.5, 2 * A + 30, C.lago, { transparent: true, opacity: 0.85, roughness: 0.2 });
    aguaLago.position.set(L + 57, 5.25 - 0.5, 0); aguaLago.castShadow = false; g.add(aguaLago);
    this.marcar(aguaLago, 'Lago Gatún', '26 m sobre el nivel del mar. Guarda el agua de todas las esclusas.');
    this.piezas.aguaLago = aguaLago;
    // agua de la cámara
    const aguaCam = caja(2 * L, 1, 2 * A, C.mar, { transparent: true, opacity: 0.8, roughness: 0.2 });
    aguaCam.castShadow = false; g.add(aguaCam); this.piezas.aguaCam = aguaCam;
    this.marcar(aguaCam, 'Cámara', 'El espacio entre las dos compuertas. Aquí el barco sube o baja.');
    // compuertas
    this.piezas.compMar = this.compuerta(g, -L, 11, nueva, 'Compuerta del mar');
    this.piezas.compLago = this.compuerta(g, L, 12.5, nueva, 'Compuerta del lago');
    // alcantarilla
    const tubo = caja(2 * L + 16, 1.4, 1.4, C.alcantarilla); tubo.position.set(0, -2.2, A + 1.5); g.add(tubo);
    this.marcar(tubo, 'Alcantarilla', 'Túnel dentro del muro. El agua del lago baja por aquí sin bombas.');
    for (const x of [-L * 0.5, 0, L * 0.5]) { const b = caja(1.2, 1.6, 2.2, C.alcantarilla); b.position.set(x, -1.4, A + 0.6); g.add(b); }
    const valv = caja(1.6, 2.6, 2.4, 0xe8b931); valv.position.set(L + 6, -1.8, A + 1.5); g.add(valv); this.piezas.valvula = valv;
    this.marcar(valv, 'Válvula', 'Cuando se abre, el agua pasa por la alcantarilla.');
    // tinas de ahorro (2016)
    if (nueva) {
      for (let i = 0; i < 3; i++) {
        const t = caja(2 * L * 0.28, 3 + i * 2.6, 12, C.concreto); t.position.set(-L * 0.62 + i * L * 0.62, (3 + i * 2.6) / 2 - 1, -(A + 12)); g.add(t);
        const w = caja(2 * L * 0.26, 0.6, 10.5, C.lago, { transparent: true, opacity: 0.85 }); w.position.set(t.position.x, 3 + i * 2.6 - 1.2, t.position.z); g.add(w);
        this.marcar(t, 'Tina de ahorro ' + (i + 1), 'Guarda parte del agua de la cámara para usarla en el siguiente esclusaje.');
      }
    }
    // barco
    this.piezas.barco = this.barco(g, nueva ? 1.35 : 1);
    // gota
    const gota = new THREE.Mesh(new THREE.SphereGeometry(1.1, 20, 16), mat(C.gota, { emissive: 0x1a6fb0, emissiveIntensity: 0.9, roughness: 0.1 }));
    gota.scale.set(1, 1.35, 1); g.add(gota); this.piezas.gota = gota;
    this.marcar(gota, 'La gota', 'Nuestra gota de lluvia. Síguela en todo el viaje.');
    // nube y río
    const nube = new THREE.Group();
    for (const [x, y, z, r] of [[0, 0, 0, 6], [6, 1, 2, 5], [-6, 0, -1, 4.5], [2, 3, -3, 4.5], [-3, 2, 3, 4]]) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), mat(0xffffff, { roughness: 1 })); s.position.set(x, y, z); nube.add(s);
    }
    nube.position.set(52, 42, 0); g.add(nube); this.piezas.nube = nube;
    const rio = caja(70, 0.6, 5, C.lago, { transparent: true, opacity: 0.9 }); rio.position.set(130, 9.4, 18); rio.rotation.y = -0.25; g.add(rio);
    // árboles de la selva
    const arbolGeo = new THREE.ConeGeometry(2.2, 6, 7); const arbolMat = mat(0x2f6b45);
    for (let i = 0; i < 60; i++) {
      const a = new THREE.Mesh(arbolGeo, arbolMat); a.castShadow = true;
      const x = -100 + Math.random() * 220; const lagoLado = x > -L - 3;
      a.position.set(x, (lagoLado ? 9 : 2) + 3, -(A + 8 + Math.random() * 40)); g.add(a);
    }
    // mulas (1914) o remolcador (2016)
    if (!nueva) {
      for (const lado of [-1, 1]) { const m = caja(4, 2.4, 2, 0xd9d4c7); m.position.set(0, 10.2, lado * (A + 1.5)); g.add(m); this.marcar(m, 'Locomotora “mula”', 'Guía al barco desde la orilla con cables.'); this.piezas['mula' + lado] = m; }
    } else {
      const r = caja(6, 2, 3.4, 0xc0563a); r.position.set(-12, 2.5, 0); g.add(r); this.piezas.remolcador = r; this.marcar(r, 'Remolcador', 'En las esclusas nuevas guía al barco desde el agua.');
    }
  }

  compuerta(g, x, alto, rodante, nombre) {
    const A = this.dim.A; const grupo = new THREE.Group(); g.add(grupo);
    if (rodante) {
      const h = caja(1.6, alto, 2 * A, C.compuerta); h.position.set(x, alto / 2 - 1, 0); grupo.add(h);
      this.marcar(h, nombre, 'Compuerta rodante: se desliza hacia un lado.');
      grupo.userData = { tipo: 'rodante', hoja: h, A };
    } else {
      const hojas = [];
      for (const lado of [-1, 1]) {
        const piv = new THREE.Group(); piv.position.set(x, 0, lado * A); grupo.add(piv);
        const hoja = caja(1.2, alto, A + 0.4, C.compuerta); hoja.position.set(0, alto / 2 - 1, -lado * (A + 0.4) / 2); piv.add(hoja);
        this.marcar(hoja, nombre, 'Compuerta de inglete: se abre como dos hojas de una puerta.');
        hojas.push({ piv, lado });
      }
      grupo.userData = { tipo: 'inglete', hojas, x };
    }
    return grupo;
  }

  ponerCompuerta(grupo, abierta, haciaLago) {
    const d = grupo.userData;
    if (d.tipo === 'rodante') { d.hoja.position.z = abierta * (2 * d.A + 2); return; }
    for (const { piv, lado } of d.hojas) {
      const cerrada = lado * (haciaLago ? -0.32 : 0.32);
      const abiertaAng = lado * (haciaLago ? 1.45 : -1.45);
      piv.rotation.y = lerp(cerrada, abiertaAng, abierta);
    }
  }

  barco(g, k) {
    const b = new THREE.Group();
    const casco = caja(22 * k, 3.4, 7 * k, C.casco); casco.position.y = 0.6; b.add(casco);
    const proa = new THREE.Mesh(new THREE.CylinderGeometry(3.5 * k, 3.5 * k, 3.4, 3, 1), mat(C.casco)); proa.rotation.y = Math.PI / 6; proa.scale.set(0.9, 1, 1); proa.position.set(11 * k, 0.6, 0); b.add(proa);
    const puente = caja(4 * k, 4.4, 6 * k, C.puente); puente.position.set(-7.5 * k, 4.5, 0); b.add(puente);
    for (let i = 0; i < 6; i++) { const c = caja(2.6 * k, 2, 5.6 * k, C.contenedores[i % 4]); c.position.set(-3 * k + i * 2.8 * k, 3.3, 0); b.add(c); }
    b.traverse((o) => { if (o.isMesh) this.marcar(o, 'Barco', 'Un portacontenedores. Las esclusas lo suben o lo bajan 26 metros.'); });
    g.add(b); return b;
  }

  // ---------- Modelo provisional: Corte Culebra (Historia) ----------
  armarCorte() {
    const g = new THREE.Group(); this.provisional = g; this.scene.add(g);
    const suelo = caja(200, 1, 120, C.tierra); suelo.position.set(0, -0.5, 0); g.add(suelo);
    for (const lado of [-1, 1]) {
      const cerca = lado === 1;
      const ladera = caja(200, 3, 34, 0xb79a6b, cerca ? { transparent: true, opacity: 0.18, depthWrite: false } : {}); ladera.position.set(0, 9, lado * 21); ladera.rotation.x = lado * 0.62; g.add(ladera);
      if (cerca) ladera.castShadow = false; else this.marcar(ladera, 'Ladera del corte', 'Tierra y roca blanda. Por eso se derrumbaba.');
      if (!cerca) { const arriba = caja(200, 4, 40, C.selva); arriba.position.set(0, 17, lado * 50); g.add(arriba); }
    }
    this.rocas = [];
    for (let i = 0; i < 26; i++) {
      const s = 1.2 + Math.random() * 2.4; const r = caja(s, s, s, C.roca);
      const x = -24 + Math.random() * 48; const zi = -(17 + Math.random() * 6);
      const ini = new THREE.Vector3(x, 12 + Math.random() * 4, zi);
      const fin = new THREE.Vector3(x + (Math.random() - 0.5) * 6, s / 2, -(2 + Math.random() * 7));
      r.position.copy(ini); r.userData.mov = { ini, fin, retraso: Math.random() * 2.5, giro: new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6) };
      g.add(r); this.rocas.push(r);
    }
    for (let i = 0; i < 3; i++) { // palas de vapor
      const p = new THREE.Group(); const base = caja(5, 3, 4, 0x4b4f52); base.position.y = 1.5; p.add(base);
      const brazo = caja(9, 0.8, 0.8, 0x2f3336); brazo.position.set(5, 4, 0); brazo.rotation.z = 0.6; p.add(brazo);
      p.position.set(-30 + i * 28, 0, -4 + i * 3); g.add(p);
      p.traverse((o) => o.isMesh && this.marcar(o, 'Pala de vapor', 'Máquina para excavar el corte. Sacaban la tierra en trenes.'));
    }
    const agua = caja(200, 1, 40, C.lago, { transparent: true, opacity: 0.85, roughness: 0.2 }); agua.castShadow = false; agua.visible = false; g.add(agua); this.piezas.aguaCorte = agua;
    const ancon = this.barco(g, 0.8); ancon.visible = false; this.piezas.ancon = ancon;
    ancon.traverse((o) => { if (o.isMesh) { o.userData.nombre = 'Vapor Ancón'; o.userData.texto = 'Hizo el primer tránsito oficial el 15 de agosto de 1914.'; } });
    const humo = new THREE.Group(); for (let i = 0; i < 6; i++) { const h = new THREE.Mesh(new THREE.SphereGeometry(1 + i * 0.3, 10, 8), mat(0xdedad2, { transparent: true, opacity: 0.6 })); h.position.set(-6 - i * 2, 7 + i * 1.2, 0); humo.add(h); }
    ancon.add(humo);
  }

  // ---------- GLB de Blender ----------
  limpiarGLB() {
    this.limpiarSecuenciaGLB();
    if (this.mixer) {
      this.mixer.stopAllAction();
      if (this.glb) this.mixer.uncacheRoot(this.glb);
      this.mixer = null;
    }
    this.limpiarHumoAncon();
    if (this.glb) {
      this.seleccionables = this.seleccionables.filter((o) => !perteneceA(o, this.glb));
      liberarArbol(this.glb);
      this.scene.remove(this.glb);
      this.glb = null;
    }
    this.clipsGLB = [];
    this.rangosSubclips = {};
    this.acciones.clear();
    this.accionActiva = null;
    this.clipActualNombre = null;
    this.frameActual = null;
    this.camarasGLB = [];
    this.camaraLuis = null;
    this.camaraRecorrido = null;
    this.urlGLBActual = null;
    this._pendienteGLB = null;
    this._vistaPendienteGLB = null;
    this._ultimaVistaGLB = null;
    this._ultimaVistaNodos = null;
    this.limpiarBloqueoSeguimiento();
    this._nodoSeguido = null;
    this._usuarioMovioCam = false;
    this.controls.enabled = true;
    this.aguaLago = null;
    this.aguaLagoYBase = 0;
    this.barcosCuenca = [];
    this._cuencaAnim = null;
    this._vistaCuencaBase = null;
    this.colorMarClaro = null;
    this.marcadoresMapa.clear();
    this.nodosMarcadores.clear();
    this.marcadorActivo = -1;
    if (this.marInfinito) this.marInfinito.visible = false;
    if (this.provisional) {
      this.provisional.visible = true;
      this.seleccionables = [...(this._seleccionablesProvisional || [])];
    }
    this.controls.minDistance = 12;
    this.controls.maxDistance = 220;
    this.camera.near = 0.5;
    this.camera.far = 3000;
    this.camera.updateProjectionMatrix();
    this.fondo(this.oscuro);
  }

  async cambiarGLB(url, { enfoqueNodos = undefined } = {}) {
    if (enfoqueNodos !== undefined) {
      this.enfoqueNodos = Array.isArray(enfoqueNodos) ? [...enfoqueNodos] : null;
    }
    if (url && this.urlGLBActual === url && this.glb) {
      if (this.enfoqueNodos?.length && !this.usarCamaraGLB) this.enfocarNodos(this.enfoqueNodos);
      return true;
    }
    if (url && this.urlGLBFallida === url && !this.glb) {
      return false;
    }
    this.limpiarGLB();
    if (!url) return false;
    return this.cargarGLB(url);
  }

  ubicarMarInfinito() {
    if (!this.glb || !this.marInfinito) return;
    this.glb.updateMatrixWorld(true);
    const boxGLB = new THREE.Box3().setFromObject(this.glb);
    const centroGLB = boxGLB.isEmpty() ? new THREE.Vector3() : boxGLB.getCenter(new THREE.Vector3());
    let yFondoMar = Infinity;
    let yMarMin = Infinity;
    let yAguaMin = Infinity;
    let yAgua1914 = Infinity;
    let colorFondoMar = null;
    let colorAguaMar = null;
    let colorMar = null;
    let colorCamara = null;
    let colorAgua = null;
    const tmp = new THREE.Box3();
    this.glb.traverse((o) => {
      if (!o.isMesh || o === this.marInfinito) return;
      const nom = normalizarNombre(`${o.name || ''} ${o.parent && o.parent !== this.glb ? o.parent.name || '' : ''}`);
      if (!nom || nom.includes('compuerta') || nom.includes('valvula') || nom.includes('gota') || nom.includes('bita')) return;
      if (nom === 'aguamar' && !o.userData._marExpandido) {
        // Expande el plano de mar hacia +Z (lado del océano) y ±X manteniendo intacto el borde junto a las esclusas (+15.3)
        o.geometry?.computeBoundingBox?.();
        const bb = o.geometry?.boundingBox;
        if (bb) {
          const bordeEsclusa = o.position.z + bb.min.z * o.scale.z;
          o.scale.x *= 4;
          o.scale.z *= 3.5;
          o.position.z = bordeEsclusa - bb.min.z * o.scale.z;
          o.updateMatrixWorld(true);
        }
        o.userData._marExpandido = true;
      }
      const esFondoMar = nom.includes('fondomapamar') || (nom.includes('fondomapa') && nom.includes('mar'));
      const esMar = esFondoMar || nom.includes('oceano') || nom === 'mar' || nom.includes('planomar') || nom.includes('aguamar')
        || (nom.includes('mar') && !nom.includes('camara') && !nom.includes('muro') && !nom.includes('marker'));
      const esAgua = esMar || nom.includes('agua') || nom.includes('lago');
      if (!esAgua) return;
      const matBase = Array.isArray(o.material) ? o.material[0] : o.material;
      if (matBase?.color) {
        if (esFondoMar && !colorFondoMar) colorFondoMar = matBase.color.clone();
        else if (nom === 'aguamar' && !colorAguaMar) colorAguaMar = matBase.color.clone();
        else if (esMar && !colorMar) colorMar = matBase.color.clone();
        else if (nom.includes('aguacamara') && !colorCamara) colorCamara = matBase.color.clone();
        else if (!colorAgua) colorAgua = matBase.color.clone();
      }
      tmp.setFromObject(o);
      if (tmp.isEmpty()) return;
      if (esFondoMar && tmp.min.y < yFondoMar) yFondoMar = tmp.min.y;
      if (esMar && tmp.min.y < yMarMin) yMarMin = tmp.min.y;
      if (tmp.min.y < yAguaMin) yAguaMin = tmp.min.y;
      if (nom.includes('aguacamara1914') && tmp.min.y < yAgua1914) yAgua1914 = tmp.min.y;
    });
    this.colorMarClaro = colorFondoMar || colorAguaMar || colorMar || colorCamara || colorAgua || null;
    const yRef = Number.isFinite(yFondoMar)
      ? yFondoMar
      : Number.isFinite(yMarMin)
        ? yMarMin
        : Number.isFinite(yAguaMin)
          ? yAguaMin
          : Number.isFinite(yAgua1914)
            ? yAgua1914
            : (boxGLB.isEmpty() ? 0 : boxGLB.min.y);
    this.marInfinito.position.set(centroGLB.x, yRef - 0.02, centroGLB.z);
    this.marInfinito.visible = true;
  }

  enfocarMapa() {
    if (!this.glb) return false;
    this.glb.updateMatrixWorld(true);
    const box = new THREE.Box3();
    let encontrados = 0;
    this.glb.traverse((o) => {
      if (!o.isMesh || o === this.marInfinito) return;
      const nom = normalizarNombre(`${o.name || ''} ${o.parent && o.parent !== this.glb ? o.parent.name || '' : ''}`);
      if (nom.includes('fondomapa') || nom.includes('marinfinito') || nom.includes('basediorama')) return;
      box.expandByObject(o);
      encontrados++;
    });
    if (!encontrados || box.isEmpty()) box.setFromObject(this.glb);
    if (box.isEmpty()) return false;

    const centro = box.getCenter(new THREE.Vector3());
    const tam = box.getSize(new THREE.Vector3());
    const radio = Math.max(tam.length() * 0.5, 1);
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const aspect = Math.max(1, this.camera.aspect || 1.6);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    const distX = (tam.x * 0.54) / Math.tan(hFov / 2);
    const distZ = (tam.z * 0.42) / Math.tan(vFov / 2);
    const dist = Math.max(distX, distZ, radio * 1.1);
    // Vista frontal-superior centrada sobre el istmo (~41° de elevación)
    const dir = new THREE.Vector3(0, 0.92, 1.05).normalize();

    this._vistaMapaBase = { centro: centro.clone(), dist, dir: dir.clone() };
    this.camMeta = null;
    this.controls.target.copy(centro);
    this.camera.position.copy(centro).addScaledVector(dir, dist);
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.minDistance = Math.max(2, radio * 0.25);
    this.controls.maxDistance = Math.max(dist * 2.8, radio * 4.5, 60);
    this.camera.near = Math.max(0.05, Math.min(0.5, radio * 0.01));
    this.camera.far = Math.max(3000, dist * 12);
    this.camera.updateProjectionMatrix();
    this.controls.update();
    if (this.esMapa) this.solicitarRender();
    return true;
  }

  enfocarMarcador(indice) {
    if (!this.esMapa || !this.glb) return false;
    const meshes = this.marcadoresMapa.get(indice);
    if (!meshes?.length) return false;
    this.glb.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const m of meshes) box.expandByObject(m);
    if (box.isEmpty()) return false;

    const mira = box.getCenter(new THREE.Vector3());
    mira.y = box.min.y + (box.max.y - box.min.y) * 0.35;
    const base = this._vistaMapaBase;
    const distZoom = Math.max((base ? base.dist : 12.5) * 0.58, 5.2);
    const dirActual = this.camera.position.clone().sub(this.controls.target);
    const dir = dirActual.lengthSq() > 0.01
      ? dirActual.normalize()
      : (base ? base.dir.clone() : new THREE.Vector3(0, 0.92, 1.05).normalize());
    if (dir.y < 0.48) { dir.y = 0.58; dir.normalize(); }
    const pos = mira.clone().addScaledVector(dir, distZoom);

    if (document.documentElement.classList.contains('a11y-movimiento')) {
      this.camera.position.copy(pos);
      this.controls.target.copy(mira);
      this.camMeta = null;
      this.controls.update();
    } else {
      this.camMeta = { pos, mira, desdeP: this.camera.position.clone(), desdeM: this.controls.target.clone(), u: 0, dur: 0.8 };
    }
    this.solicitarRender(900);
    return true;
  }

  resaltarMarcador(indice, { enfocar = false } = {}) {
    if (!this.esMapa || !this.marcadoresMapa.size) return;
    this.marcadorActivo = indice;
    for (const [idx, raices] of this.nodosMarcadores.entries()) {
      const activo = idx === indice;
      for (const raiz of raices) {
        if (!raiz.userData._escalaBase) raiz.userData._escalaBase = raiz.scale.clone();
        raiz.scale.copy(raiz.userData._escalaBase);
        if (activo) raiz.scale.multiplyScalar(1.22);
      }
    }
    for (const [idx, meshes] of this.marcadoresMapa.entries()) {
      const activo = idx === indice;
      for (const mesh of meshes) {
        if (!mesh.material) continue;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const bases = mesh.userData._emissiveBases || [];
        for (let k = 0; k < mats.length; k++) {
          const m = mats[k];
          const base = bases[k];
          if (!m || !base || !m.emissive) continue;
          if (activo) {
            m.emissive.setHex(0xd99b26);
            m.emissiveIntensity = Math.max(base.int, 0.45);
          } else {
            m.emissive.setRGB(base.r, base.g, base.b);
            m.emissiveIntensity = base.int;
          }
        }
      }
    }
    this.solicitarRender();
    if (enfocar) this.enfocarMarcador(indice);
  }

  configurarCuenca() {
    this.aguaLago = null;
    this.aguaLagoYBase = 0;
    this.barcosCuenca = [];
    this._cuencaAnim = null;
    if (!this.glb) return;

    let aguaPrioritaria = null;
    let aguaRespaldo = null;
    const barcosEncontrados = [];
    const yaEsBarco = (obj) => barcosEncontrados.some((b) => perteneceA(obj, b));

    this.glb.traverse((o) => {
      if (o === this.glb || !o.name) return;
      const nom = normalizarNombre(o.name);
      if (!aguaPrioritaria && nom.includes('agua') && (nom.includes('lago') || nom.includes('gatun'))) {
        aguaPrioritaria = o;
      } else if (!aguaRespaldo && nom.includes('agua') && !nom.includes('gota') && !nom.includes('particula') && !nom.includes('emisor')) {
        aguaRespaldo = o;
      }

      if (yaEsBarco(o)) return;
      const nomPadre = o.parent && o.parent !== this.glb ? normalizarNombre(o.parent.name) : '';
      const descartar = nom.includes('terreno') || nom.includes('selva') || nom.includes('arbol')
        || nom.includes('agua') || nom.includes('gota') || nom.includes('lluvia') || nom.includes('armature')
        || nom.includes('nube') || nom.includes('roca') || nom.includes('represa') || nom.includes('muelle');
      if (descartar) return;
      const esNombreBarco = nom.includes('barco') || nom.includes('panamax') || nom.includes('buque');
      const esHijoBarcos = (nomPadre.includes('barcos') || nomPadre.includes('maqueta')) && (o.isMesh || o.children?.length);
      if (esNombreBarco || esHijoBarcos) {
        barcosEncontrados.push(o);
      }
    });

    this.aguaLago = aguaPrioritaria || aguaRespaldo;
    if (this.aguaLago) this.aguaLagoYBase = this.aguaLago.position.y;

    barcosEncontrados.sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }));
    this.barcosCuenca = barcosEncontrados.slice(0, 3).map((nodo) => ({ nodo, yBase: nodo.position.y }));

    // Oculta nodos ajenos a la cuenca (como Armature/Luis o partículas sueltas fuera del diorama)
    this.glb.children.forEach((hijo) => {
      const n = normalizarNombre(hijo.name);
      if (n.includes('armature') || n.includes('particula') || n.includes('emisor')) hijo.visible = false;
    });
  }

  enfocarCuenca() {
    if (!this.glb) return false;
    this.glb.updateMatrixWorld(true);
    let raizCuenca = null;
    this.glb.traverse((o) => {
      if (raizCuenca || o === this.glb || !o.name) return;
      const n = normalizarNombre(o.name);
      if (n.includes('cuencaygota') || (n.includes('cuenca') && o.children?.length > 2)) raizCuenca = o;
    });
    const objetivo = raizCuenca || this.glb;
    const box = new THREE.Box3();
    let encontrados = 0;
    objetivo.traverse((o) => {
      if (!o.isMesh || !o.visible || o === this.marInfinito) return;
      const nom = normalizarNombre(`${o.name || ''} ${o.parent && o.parent !== this.glb ? o.parent.name || '' : ''}`);
      if (nom.includes('fondomapa') || nom.includes('marinfinito') || nom.includes('basediorama')
        || nom.includes('armature') || nom.includes('ch33') || nom.includes('luis') || nom.includes('casco')
        || nom.includes('gota') || nom.includes('lluvia') || nom.includes('emisor') || nom.includes('particula')) return;
      box.expandByObject(o);
      encontrados++;
    });
    if (!encontrados || box.isEmpty()) box.setFromObject(objetivo);
    if (box.isEmpty()) return false;

    const boxRef = this.aguaLago ? new THREE.Box3().setFromObject(this.aguaLago) : box;
    const centroAgua = !boxRef.isEmpty() ? boxRef.getCenter(new THREE.Vector3()) : box.getCenter(new THREE.Vector3());
    const tamAgua = !boxRef.isEmpty() ? boxRef.getSize(new THREE.Vector3()) : box.getSize(new THREE.Vector3());
    const centro = new THREE.Vector3(centroAgua.x - 1.2, centroAgua.y + 1.15, centroAgua.z);

    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const aspect = Math.max(1, this.camera.aspect || 1.6);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    const anchoLago = Math.max(tamAgua.z, tamAgua.x * 0.8, 10);
    const dist = Math.max((anchoLago * 0.72) / Math.tan(hFov / 2), 15.0);
    // Vista frontal-elevada desde la represa (+X) mirando hacia el Lago Gatún, el río y las colinas (-X)
    const dir = new THREE.Vector3(1.0, 0.50, 0.04).normalize();

    this._vistaCuencaBase = { centro: centro.clone(), dist, dir: dir.clone() };
    this.camMeta = null;
    this.controls.target.copy(centro);
    this.camera.position.copy(centro).addScaledVector(dir, dist);
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.minDistance = 6;
    this.controls.maxDistance = Math.max(dist * 3.2, 55);
    this.camera.near = 0.2;
    this.camera.far = Math.max(3000, dist * 12);
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.solicitarRender();
    return true;
  }

  actualizarCuenca({ nivelAltura = 2.10, barcosVisibles = 3, inmediato = false } = {}) {
    if (!this.esCuenca || !this.glb) return;
    for (let i = 0; i < this.barcosCuenca.length; i++) {
      this.barcosCuenca[i].nodo.visible = i < barcosVisibles;
    }
    if (!this.aguaLago) {
      this.solicitarRender();
      return;
    }
    const targetY = this.aguaLagoYBase + (nivelAltura - 2.10);
    const sinMov = inmediato || document.documentElement.classList.contains('a11y-movimiento');
    if (sinMov) {
      this._cuencaAnim = null;
      this.aguaLago.position.y = targetY;
      const deltaY = targetY - this.aguaLagoYBase;
      for (const b of this.barcosCuenca) b.nodo.position.y = b.yBase + deltaY;
      this.solicitarRender();
    } else {
      this._cuencaAnim = { yIni: this.aguaLago.position.y, yFin: targetY, u: 0, dur: 0.7 };
      this.solicitarRender(800);
    }
  }

  enfocarNodos(prefijos = this.enfoqueNodos, { forzar = false, factorDistancia = 1.15, factorLado = 1.25, dir = null } = {}) {
    if (!this.glb || !Array.isArray(prefijos) || !prefijos.length) return false;
    if (!forzar) {
      this.enfoqueNodos = [...prefijos];
      if (this.usarCamaraGLB) return false;
    }

    this.glb.updateMatrixWorld(true);
    const prefNorm = prefijos.map((p) => ({ raw: String(p).toLowerCase(), norm: normalizarPrefijo(p) }));
    const coincide = (nombre) => {
      if (!nombre) return false;
      const low = nombre.toLowerCase();
      const norm = normalizarPrefijo(nombre);
      return prefNorm.some((p) => low.startsWith(p.raw) || norm.startsWith(p.norm));
    };

    const box = new THREE.Box3();
    let encontrados = 0;
    this.glb.traverse((o) => {
      if (!o.isMesh || o === this.marInfinito) return;
      if (coincide(o.name) || (o.parent && o.parent !== this.glb && coincide(o.parent.name))) {
        box.expandByObject(o);
        encontrados++;
      }
    });
    if (!encontrados || box.isEmpty()) return false;

    const centro = box.getCenter(new THREE.Vector3());
    const tam = box.getSize(new THREE.Vector3());
    const radio = Math.max(tam.length() * 0.5, 1);
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const dist = Math.max((radio / Math.sin(fovRad / 2)) * factorDistancia, Math.max(tam.x, tam.y, tam.z) * factorLado);
    const dirNorm = (dir ? dir.clone() : new THREE.Vector3(-0.68, 0.52, 0.72)).normalize();

    this.camMeta = null;
    this._ultimaVistaGLB = null;
    this.controls.target.copy(centro);
    this.camera.position.copy(centro).addScaledVector(dirNorm, dist);
    this._ultimaVistaNodos = { pos: this.camera.position.clone(), mira: centro.clone() };
    this.controls.minDistance = Math.max(2, radio * 0.35);
    this.controls.maxDistance = Math.max(dist * 3.5, radio * 6, 120);
    this.camera.near = Math.max(0.1, Math.min(0.5, radio * 0.01));
    this.camera.far = Math.max(3000, dist * 10);
    this.camera.updateProjectionMatrix();
    this.controls.update();
    return true;
  }

  cargarGLB(url) {
    const token = ++this._cargaToken;
    const txt = this.barraCarga.querySelector('.visor-carga-txt');
    const relleno = this.barraCarga.querySelector('.visor-carga-barra span');
    const enCache = !!cacheGLB.get(url)?.buffer;
    txt.textContent = enCache ? 'Preparando modelo 3D…' : 'Cargando modelo 3D…';
    relleno.style.width = enCache ? '100%' : '0%';
    this.barraCarga.hidden = false;

    const alProgreso = (cargado, total) => {
      if (this.destruido || token !== this._cargaToken) return;
      if (total > 0) {
        const pct = Math.min(100, Math.round((cargado / total) * 100));
        txt.textContent = `Cargando modelo 3D… ${pct} %`;
        relleno.style.width = pct + '%';
      } else if (cargado > 0) {
        txt.textContent = `Cargando modelo 3D… ${Math.round(cargado / 1024)} KB`;
      }
    };

    const basePath = url.includes('/') ? url.slice(0, url.lastIndexOf('/') + 1) : '';
    return obtenerBufferGLB(url, alProgreso).then((buffer) => new Promise((resolve) => {
      if (this.destruido || token !== this._cargaToken) { resolve(false); return; }
      txt.textContent = 'Preparando modelo 3D…';
      relleno.style.width = '100%';
      gltfLoader.parse(
        buffer.slice(0),
        basePath,
        (gltf) => {
          if (this.destruido || token !== this._cargaToken) {
            liberarArbol(gltf.scene);
            resolve(false);
            return;
          }
          this.barraCarga.hidden = true;
          this.etiqueta.hidden = true;
          this.urlGLBActual = url;
          this.urlGLBFallida = null;
          if (this.provisional) {
            this.provisional.visible = false;
            this.seleccionables = this.seleccionables.filter((o) => !perteneceA(o, this.provisional));
          }
          this.glb = gltf.scene; this.scene.add(gltf.scene);
          this.marcadoresMapa.clear();
          this.nodosMarcadores.clear();
          this.marcadorActivo = -1;
          gltf.scene.traverse((o) => {
            if (!o.isMesh) return;
            o.castShadow = o.receiveShadow = true;
            if (this.esMapa) {
              const infoM = obtenerInfoMarcador(o, gltf.scene);
              if (infoM) {
                if (o.material) {
                  o.material = Array.isArray(o.material)
                    ? o.material.map((m) => m.clone())
                    : o.material.clone();
                  const mats = Array.isArray(o.material) ? o.material : [o.material];
                  o.userData._emissiveBases = mats.map((m) => (
                    m && 'emissive' in m && m.emissive
                      ? { r: m.emissive.r, g: m.emissive.g, b: m.emissive.b, int: m.emissiveIntensity ?? 1 }
                      : null
                  ));
                }
                if (!this.marcadoresMapa.has(infoM.indice)) this.marcadoresMapa.set(infoM.indice, []);
                this.marcadoresMapa.get(infoM.indice).push(o);
                if (!this.nodosMarcadores.has(infoM.indice)) this.nodosMarcadores.set(infoM.indice, new Set());
                this.nodosMarcadores.get(infoM.indice).add(infoM.raiz);
                if (!infoM.raiz.userData._escalaBase) infoM.raiz.userData._escalaBase = infoM.raiz.scale.clone();
                o.userData.marcadorIndice = infoM.indice;
                const pt = PUNTOS[infoM.indice];
                this.marcar(o, pt ? `${pt.n}. ${pt.lugar}` : `Punto ${infoM.indice + 1}`, pt ? pt.saber : '');
              }
              return;
            }
            const info = describirPieza(o.name, o.parent !== gltf.scene ? o.parent?.name : '');
            this.marcar(o, info.titulo, info.descripcion);
          });

          // Cámaras exportadas desde Blender
          this.camarasGLB = (gltf.cameras || []).filter((c) => c.isCamera);
          if (!this.camarasGLB.length) {
            gltf.scene.traverse((o) => { if (o.isCamera) this.camarasGLB.push(o); });
          }
          const nombreCam = (c) => normalizarNombre(`${c.name || ''} ${c.parent?.name || ''}`);
          this.camaraLuis = this.camarasGLB.find((c) => nombreCam(c).includes('luis')) || null;
          this.camaraRecorrido = this.camarasGLB.find((c) => nombreCam(c).includes('recorrido')) || this.camarasGLB[0] || null;
          this.ajustar();

          // Mixer y generación automática de subclips desde el clip maestro
          this.mixer = new THREE.AnimationMixer(gltf.scene);
          this.mixer.timeScale = this.pausadoGLB ? 0 : 1;
          const clipsBase = gltf.animations || [];
          this.clipsGLB = [...clipsBase];
          this.rangosSubclips = {};
          if (clipsBase.length) {
            const clipMaestro = clipsBase.reduce((max, c) => (c.duration > max.duration ? c : max), clipsBase[0]);
            const durMax = clipMaestro.duration;
            const esHistoria = /historia\.glb$/i.test(url) || normalizarNombre(clipMaestro.name).includes('historiacorte');
            const mapaSubclips = esHistoria ? SUBCLIPS_HISTORIA_GLB : SUBCLIPS_GLB;
            const existentes = new Set(clipsBase.map((c) => normalizarNombre(c.name)));
            const faltan = Object.keys(mapaSubclips).some((n) => !existentes.has(normalizarNombre(n)));
            if ((clipsBase.length === 1 || faltan) && durMax > 0) {
              for (const [nombre, [ini, fin]] of Object.entries(mapaSubclips)) {
                if (existentes.has(normalizarNombre(nombre))) {
                  this.rangosSubclips[nombre] = { ini, fin };
                  continue;
                }
                const fIni = Math.max(0, ini - 1);
                const fFin = Math.max(fIni + 1, fin - 1);
                if (fIni / FPS_GLB >= durMax) continue;
                const sub = THREE.AnimationUtils.subclip(clipMaestro, nombre, fIni, fFin, FPS_GLB);
                if (sub && sub.duration > 0) {
                  this.clipsGLB.push(sub);
                  this.rangosSubclips[nombre] = { ini, fin };
                }
              }
            }
          }
          this.acciones.clear();
          this.accionActiva = null;
          this.clipActualNombre = null;

          // Aplicar animación pendiente antes de encuadrar y ubicar el mar
          const pendiente = this._pendienteGLB;
          this._pendienteGLB = null;
          if (pendiente) {
            if (pendiente.tipo === 'clip') this.reproducirClipGLB(pendiente.nombre);
            else if (pendiente.tipo === 'secuencia') this.reproducirSecuenciaGLB(pendiente.nombres);
            else if (pendiente.tipo === 'posicionar') this.posicionarClipGLB(pendiente.nombre, pendiente.tiempo);
          }

          this.ubicarMarInfinito();
          this.iniciarHumoAncon();
          this.fondo(this.oscuro);
          if (this.esMapa) {
            this.enfocarMapa();
            this.solicitarRender();
          } else if (this.esCuenca) {
            this.configurarCuenca();
            this.enfocarCuenca();
            this.solicitarRender();
          } else if (this.seguimiento && !this.usarCamaraGLB) {
            this.iniciarSeguimiento(true);
          } else if (!this.usarCamaraGLB && this.enfoqueNodos?.length) {
            this.enfocarNodos(this.enfoqueNodos);
          }
          if (this._vistaPendienteGLB && !this.usarCamaraGLB) {
            const vp = this._vistaPendienteGLB;
            this._vistaPendienteGLB = null;
            this.moverCamaraGLB(vp.pos, vp.mira, { dur: vp.dur, inmediato: vp.inmediato });
          }
          this.onGLBCargado?.(this);
          resolve(true);
        },
        () => {
          if (this.destruido || token !== this._cargaToken) { resolve(false); return; }
          this.barraCarga.hidden = true;
          this.urlGLBFallida = url;
          this.onGLBError?.(this);
          resolve(false);
        }
      );
    })).catch(() => {
      if (this.destruido || token !== this._cargaToken) return false;
      this.barraCarga.hidden = true;
      this.urlGLBFallida = url;
      this.onGLBError?.(this);
      return false; // sin GLB todavía: se queda el modelo provisional
    });
  }

  pausarGLB(pausado) {
    this.pausadoGLB = !!pausado;
    if (this.mixer) this.mixer.timeScale = this.pausadoGLB ? 0 : 1;
  }

  obtenerFrameActual() {
    if (!this.accionActiva || !this.clipActualNombre) return null;
    const rango = this.rangosSubclips[this.clipActualNombre];
    if (!rango) return null;
    return rango.ini + this.accionActiva.time * FPS_GLB;
  }

  obtenerCamaraActiva(frame = this.obtenerFrameActual()) {
    if (this.usarCamaraGLB && this.camarasGLB.length && this.clipActualNombre !== 'Escena9_Rebobinado') {
      let tipoCam = 'luis';
      if (frame !== null) {
        for (const tramo of CAMARAS_VIAJE) {
          if (frame >= tramo.desde) tipoCam = tramo.camara;
          else break;
        }
      }
      const cam = tipoCam === 'luis'
        ? (this.camaraLuis || this.camaraRecorrido)
        : (this.camaraRecorrido || this.camaraLuis);
      if (cam) return cam;
    }
    return this.camera;
  }

  tieneGLB() {
    return !!(this.glb && this.clipsGLB?.length);
  }

  buscarClipGLB(nombre) {
    if (!this.clipsGLB?.length || !nombre) return null;
    const exacto = this.clipsGLB.find((c) => c.name === nombre);
    if (exacto) return exacto;
    const meta = normalizarNombre(nombre);
    return this.clipsGLB.find((c) => normalizarNombre(c.name) === meta) || null;
  }

  limpiarSecuenciaGLB() {
    if (this.mixer && this._secuenciaHandler) {
      this.mixer.removeEventListener('finished', this._secuenciaHandler);
      this._secuenciaHandler = null;
    }
  }

  detenerConflictosGLB(clip) {
    const tracks = new Set(clip.tracks.map((t) => t.name));
    const nodos = new Set(clip.tracks.map((t) => t.name.split('.')[0]));
    for (const [nombreAct, act] of this.acciones.entries()) {
      const choca = nombreAct === clip.name || act.getClip().tracks.some((t) => tracks.has(t.name) || nodos.has(t.name.split('.')[0]));
      if (choca) { act.stop(); this.acciones.delete(nombreAct); }
    }
  }

  actualizarVisibilidadBarcosAncon() {
    if (!this.glb || this.esMapa || this.esCuenca) return;
    const soloAncon = this.clipActualNombre === 'ancon';
    this.glb.traverse((o) => {
      if (!o.name) return;
      const n = normalizarNombre(o.name);
      if (n.startsWith('panamax') || n.startsWith('neopanamax') || n.startsWith('remolcador')) {
        o.visible = !soloAncon;
      }
    });
  }

  reproducirClipGLB(nombre, { limpiarSecuencia = true } = {}) {
    if (limpiarSecuencia) this.limpiarSecuenciaGLB();
    if (!this.mixer || !this.clipsGLB?.length) {
      if (limpiarSecuencia && nombre) this._pendienteGLB = { tipo: 'clip', nombre };
      return false;
    }
    const clip = this.buscarClipGLB(nombre);
    if (!clip) return false;
    this._pendienteGLB = null;
    this.detenerConflictosGLB(clip);
    const a = this.mixer.clipAction(clip);
    a.reset();
    a.timeScale = clip.name === 'Escena9_Rebobinado' ? 4 : 1;
    a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.play();
    this.acciones.set(clip.name, a);
    this.accionActiva = a;
    this.clipActualNombre = clip.name;
    this.actualizarVisibilidadBarcosAncon();
    this.mixer.update(0);
    this.reiniciarHumoAncon();
    if (this.usarCamaraGLB && clip.name === 'Escena9_Rebobinado') {
      this.enfocarNodos(['Agua Lago Gatun.001', 'Agua Lago Gatun', 'Terreno Cuenca'], {
        forzar: true,
        factorDistancia: 0.72,
        factorLado: 0.85,
        dir: new THREE.Vector3(-0.62, 0.68, 0.68)
      });
    }
    return a;
  }

  posicionarClipGLB(nombre, tiempo = 0) {
    this.limpiarSecuenciaGLB();
    if (!this.mixer || !this.clipsGLB?.length) {
      if (nombre) this._pendienteGLB = { tipo: 'posicionar', nombre, tiempo };
      return false;
    }
    const clip = this.buscarClipGLB(nombre);
    if (!clip) return false;
    this._pendienteGLB = null;
    this.mixer.stopAllAction();
    this.acciones.clear();
    const a = this.mixer.clipAction(clip);
    a.reset();
    a.setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = true;
    a.play();
    a.time = Math.max(0, Math.min(tiempo, clip.duration));
    a.paused = true;
    this.acciones.set(clip.name, a);
    this.accionActiva = a;
    this.clipActualNombre = clip.name;
    this.actualizarVisibilidadBarcosAncon();
    this.mixer.update(0);
    this.reiniciarHumoAncon();
    return a;
  }

  reproducirSecuenciaGLB(nombres) {
    this.limpiarSecuenciaGLB();
    if (!this.mixer || !this.clipsGLB?.length) {
      if (nombres?.length) this._pendienteGLB = { tipo: 'secuencia', nombres: [...nombres] };
      return false;
    }
    const cola = (nombres || []).filter((n) => this.buscarClipGLB(n));
    if (!cola.length) return false;
    this._pendienteGLB = null;
    let idx = 0;
    let accionActual = this.reproducirClipGLB(cola[idx], { limpiarSecuencia: false });
    if (cola.length === 1) return !!accionActual;
    this._secuenciaHandler = (ev) => {
      if (ev.action !== accionActual) return;
      idx++;
      if (idx >= cola.length) { this.limpiarSecuenciaGLB(); return; }
      accionActual = this.reproducirClipGLB(cola[idx], { limpiarSecuencia: false });
    };
    this.mixer.addEventListener('finished', this._secuenciaHandler);
    return true;
  }

  reiniciarClipsGLB() {
    this.limpiarSecuenciaGLB();
    this._pendienteGLB = null;
    this.accionActiva = null;
    this.clipActualNombre = null;
    this.frameActual = null;
    this.actualizarVisibilidadBarcosAncon();
    if (!this.mixer) return;
    this.mixer.stopAllAction();
    this.acciones.clear();
    this.mixer.update(0);
  }

  // ---------- Estado y cámara ----------
  estado(e) {
    Object.assign(this.t, { valvula: 0, rebobinar: 0, ...e });
    if (e.gotaRuta !== undefined && e.gotaRuta !== this.gota.ruta) this.gota = { ruta: e.gotaRuta, u: 0 };
    if (e.camara) this.ponerCamara(e.camara);
    if (Array.isArray(e.clips)) this.reproducirSecuenciaGLB(e.clips);
    else if (e.clip) this.reproducirClipGLB(e.clip);
  }

  saltar(e) { this.estado(e); Object.assign(this.s, this.t); }

  ponerCamara(nombre, inmediato = false) {
    this._ultimaCamaraNombre = nombre;
    if (this.glb && (this.usarCamaraGLB || this.esMapa || this.esCuenca || this.seguimiento || this.enfoqueNodos?.length)) return;
    const c = CAMARAS[nombre]; if (!c) return;
    const pos = new THREE.Vector3(...c[0]); const mira = new THREE.Vector3(...c[1]);
    if (inmediato || document.documentElement.classList.contains('a11y-movimiento')) {
      this.camera.position.copy(pos); this.controls.target.copy(mira); this.camMeta = null;
    } else this.camMeta = { pos, mira, desdeP: this.camera.position.clone(), desdeM: this.controls.target.clone(), u: 0 };
  }

  reencuadrar() {
    if (this.usarCamaraGLB || this.destruido) return;
    const sinMov = document.documentElement.classList.contains('a11y-movimiento');
    if (this.esMapa || this.esCuenca) {
      const base = this.esMapa ? this._vistaMapaBase : this._vistaCuencaBase;
      if (!base) {
        if (this.esMapa) this.enfocarMapa();
        else this.enfocarCuenca();
        return;
      }
      const pos = base.centro.clone().addScaledVector(base.dir, base.dist);
      const mira = base.centro.clone();
      if (sinMov) {
        this.camera.position.copy(pos); this.controls.target.copy(mira); this.camMeta = null; this.controls.update();
      } else {
        this.camMeta = { pos, mira, desdeP: this.camera.position.clone(), desdeM: this.controls.target.clone(), u: 0, dur: 0.85 };
      }
      this.solicitarRender(950);
      return;
    }
    if (this.seguimiento && this.glb) {
      this.reactivarSeguimiento();
      return;
    }
    if (this._ultimaVistaGLB && this.glb) {
      const v = this._ultimaVistaGLB;
      this.moverCamaraGLB(v.pos, v.mira, { dur: 0.9, inmediato: sinMov });
      return;
    }
    if (this._ultimaVistaNodos && this.glb) {
      const { pos, mira } = this._ultimaVistaNodos;
      if (sinMov) {
        this.camera.position.copy(pos); this.controls.target.copy(mira); this.camMeta = null; this.controls.update();
      } else {
        this.camMeta = { pos: pos.clone(), mira: mira.clone(), desdeP: this.camera.position.clone(), desdeM: this.controls.target.clone(), u: 0, dur: 0.9 };
      }
      return;
    }
    this.ponerCamara(this._ultimaCamaraNombre || (this.tipo === 'corte' ? 'h_derrumbe' : 'orbita'), sinMov);
  }

  iniciarSeguimiento(inmediato = false) {
    if (!this.glb || !this.seguimiento) return false;
    const meta = normalizarPrefijo(this.seguimiento.nodo);
    let hallado = null;
    this.glb.traverse((o) => {
      if (hallado || !o.name) return;
      if (o.name === this.seguimiento.nodo || normalizarPrefijo(o.name) === meta) hallado = o;
    });
    if (!hallado) {
      this.glb.traverse((o) => {
        if (hallado || !o.name) return;
        if (normalizarPrefijo(o.name).startsWith(meta)) hallado = o;
      });
    }
    this._nodoSeguido = hallado;
    this._usuarioMovioCam = false;
    this.controls.minDistance = 6;
    this.controls.maxDistance = 120;
    this.actualizarSeguimiento(0, inmediato);
    return !!hallado;
  }

  reactivarSeguimiento() {
    this._usuarioMovioCam = false;
    this.camMeta = null;
  }

  limpiarBloqueoSeguimiento() {
    if (this.mixer && this._finSeguimientoHandler) {
      this.mixer.removeEventListener('finished', this._finSeguimientoHandler);
      this._finSeguimientoHandler = null;
    }
  }

  configurarSeguimiento(cfg, { inmediato = true } = {}) {
    this.limpiarBloqueoSeguimiento();
    if (!cfg) {
      this.seguimiento = null;
      this._nodoSeguido = null;
      this.controls.enabled = true;
      return false;
    }
    this.seguimiento = { ...cfg };
    const ok = this.iniciarSeguimiento(inmediato);
    if (cfg.bloquearControles && this.mixer && this.accionActiva) {
      this.controls.enabled = false;
      const accionObjetivo = this.accionActiva;
      this._finSeguimientoHandler = (ev) => {
        if (ev.action !== accionObjetivo) return;
        this.limpiarBloqueoSeguimiento();
        this.controls.enabled = true;
        this._usuarioMovioCam = true;
      };
      this.mixer.addEventListener('finished', this._finSeguimientoHandler);
    } else {
      this.controls.enabled = true;
    }
    return ok;
  }

  actualizarSeguimiento(dt, inmediato = false) {
    if (!this.seguimiento || !this.glb) return;
    const { focoBase = [0, 2, 0], offset = [-18, 12, 18], clampZ = [-18, 18], seguirX = false } = this.seguimiento;
    let x = focoBase[0];
    let y = focoBase[1];
    let z = focoBase[2];
    if (this._nodoSeguido) {
      this._nodoSeguido.getWorldPosition(this._tmpSegPos);
      if (seguirX) x = this._tmpSegPos.x;
      z = Array.isArray(clampZ) ? Math.max(clampZ[0], Math.min(clampZ[1], this._tmpSegPos.z)) : this._tmpSegPos.z;
      y = Math.max(focoBase[1], this._tmpSegPos.y + 0.6);
    }
    this._tmpSegMira.set(x, y, z);
    this._tmpSegCam.set(x + offset[0], y + offset[1], z + offset[2]);
    if (inmediato || document.documentElement.classList.contains('a11y-movimiento')) {
      this.controls.target.copy(this._tmpSegMira);
      this.camera.position.copy(this._tmpSegCam);
      this.controls.update();
    } else {
      const k = 1 - Math.exp(-dt * 2.2);
      this.controls.target.lerp(this._tmpSegMira, k);
      this.camera.position.lerp(this._tmpSegCam, k);
    }
  }

  moverCamaraGLB(posArr, miraArr, { dur = 1.4, inmediato = false } = {}) {
    if (this.usarCamaraGLB) return false;
    this._ultimaVistaGLB = { pos: [...posArr], mira: [...miraArr] };
    if (!this.glb) {
      this._vistaPendienteGLB = { pos: posArr, mira: miraArr, dur, inmediato };
      return false;
    }
    this._vistaPendienteGLB = null;
    const pos = new THREE.Vector3(...posArr);
    const mira = new THREE.Vector3(...miraArr);
    this.controls.minDistance = Math.min(this.controls.minDistance, 4);
    this.controls.maxDistance = Math.max(this.controls.maxDistance, 140);
    if (inmediato || document.documentElement.classList.contains('a11y-movimiento')) {
      this.camera.position.copy(pos);
      this.controls.target.copy(mira);
      this.camMeta = null;
      this.controls.update();
    } else {
      this.camMeta = { pos, mira, desdeP: this.camera.position.clone(), desdeM: this.controls.target.clone(), u: 0, dur };
    }
    return true;
  }

  clipHistoria(nombre) { this.clip = nombre; this.clipT = 0; this.ponerCamara('h_' + nombre); this.reproducirClipGLB(nombre); }

  apuntar(e, clic) {
    if (!clic && this.esMapa) {
      if (this._enInteraccion) return;
      const ahora = performance.now();
      if (ahora - this._ultimoHover < 50) return;
      this._ultimoHover = ahora;
    }
    const r = this.renderer.domElement.getBoundingClientRect();
    this.puntero.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.puntero, this.obtenerCamaraActiva());
    const hit = this.raycaster.intersectObjects(this.seleccionables.filter((o) => esVisible(o)), false)[0];
    this.renderer.domElement.style.cursor = hit ? 'pointer' : '';
    if (!clic) return;
    if (!hit) { this.etiqueta.hidden = true; return; }
    const idxMarcador = this.esMapa ? (hit.object.userData.marcadorIndice ?? obtenerIndiceMarcador(hit.object)) : -1;
    let { nombre, texto } = hit.object.userData;
    if (idxMarcador >= 0) {
      const pt = PUNTOS[idxMarcador];
      if (pt) {
        nombre = `${pt.n}. ${pt.lugar}`;
        texto = pt.saber;
      }
      this.onMarcadorClick?.(idxMarcador);
    }
    if (!nombre && !texto) { this.etiqueta.hidden = true; return; }
    this.etiqueta.innerHTML = `<strong>${nombre}</strong>${texto ? `<span>${texto}</span>` : ''}`;
    this.etiqueta.style.left = Math.min(e.clientX - r.left + 12, r.width - 230) + 'px';
    this.etiqueta.style.top = Math.max(e.clientY - r.top - 10, 8) + 'px';
    this.etiqueta.hidden = false;
  }

  ajustar() {
    if (this.destruido) return;
    const w = this.el.clientWidth || 300, h = this.el.clientHeight || 200;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    for (const cam of this.camarasGLB) {
      cam.far = Math.max(cam.far || 1000, 3000);
      if (cam.isPerspectiveCamera) cam.aspect = w / h;
      cam.updateProjectionMatrix();
    }
    if (this.esBajoDemanda) this.solicitarRender();
  }

  pausar() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  programarBucle() {
    if (this.destruido || this.rafId !== null || this._enBucle || !this.visible || document.hidden) return;
    this.reloj.getDelta();
    this.rafId = requestAnimationFrame(this.bucle);
  }

  reanudar() {
    if (this.destruido || !this.visible || document.hidden) return;
    if (this.esBajoDemanda) this._hastaRender = Math.max(this._hastaRender, performance.now() + 320);
    this.programarBucle();
  }

  solicitarRender(durMs = 320) {
    if (this.destruido) return;
    this.necesitaRender = true;
    this._hastaRender = Math.max(this._hastaRender, performance.now() + durMs);
    this.programarBucle();
  }

  destruir() {
    if (this.destruido) return;
    this.destruido = true;
    this._cargaToken++;
    this.pausar();
    this.limpiarSecuenciaGLB();
    this.limpiarBloqueoSeguimiento();
    if (this.mixer) {
      this.mixer.stopAllAction();
      if (this.glb) this.mixer.uncacheRoot(this.glb);
      this.mixer = null;
    }
    this._ro?.disconnect(); this._ro = null;
    this._io?.disconnect(); this._io = null;
    document.removeEventListener('visibilitychange', this._onVisibility);
    if (this.renderer?.domElement) {
      this.renderer.domElement.removeEventListener('pointermove', this._onPointerMove);
      this.renderer.domElement.removeEventListener('click', this._onClick);
    }
    liberarArbol(this.scene);
    this.scene.clear();
    this.seleccionables = [];
    this._seleccionablesProvisional = [];
    this.acciones.clear();
    this.marcadoresMapa.clear();
    this.nodosMarcadores.clear();
    this.camarasGLB = [];
    this.camaraLuis = null;
    this.camaraRecorrido = null;
    this.glb = null;
    this.provisional = null;
    this.controls?.dispose();
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.domElement?.remove();
    }
    this.barraCarga?.remove();
    this.etiqueta?.remove();
    this.el.querySelectorAll('.visor-pista, .visor-reencuadrar').forEach((n) => n.remove());
  }

  // ---------- Bucle ----------
  bucle() {
    this.rafId = null;
    if (this.destruido) return;
    const dt = Math.min(this.reloj.getDelta(), 0.05);
    if (!this.visible || document.hidden || !this.el.offsetParent) return;
    this._enBucle = true;
    const sinMov = document.documentElement.classList.contains('a11y-movimiento');
    if (this.camMeta) {
      const m = this.camMeta; m.u = Math.min(1, m.u + dt / (m.dur || 1.6)); const k = m.u < 0.5 ? 2 * m.u * m.u : 1 - Math.pow(-2 * m.u + 2, 2) / 2;
      this.camera.position.lerpVectors(m.desdeP, m.pos, k); this.controls.target.lerpVectors(m.desdeM, m.mira, k);
      if (m.u >= 1) this.camMeta = null;
    }
    if (this._cuencaAnim && this.aguaLago) {
      const c = this._cuencaAnim;
      c.u = Math.min(1, c.u + dt / c.dur);
      const k = c.u < 0.5 ? 2 * c.u * c.u : 1 - Math.pow(-2 * c.u + 2, 2) / 2;
      const yActual = lerp(c.yIni, c.yFin, k);
      this.aguaLago.position.y = yActual;
      const deltaY = yActual - this.aguaLagoYBase;
      for (const b of this.barcosCuenca) b.nodo.position.y = b.yBase + deltaY;
      if (c.u >= 1) this._cuencaAnim = null;
    }
    if (this.mixer && !this.esCuenca) this.mixer.update(dt);
    this.frameActual = this.obtenerFrameActual();
    if (this.seguimiento && this.glb && !this._usuarioMovioCam && !this.usarCamaraGLB && !this.camMeta) {
      this.actualizarSeguimiento(dt, sinMov);
    }
    if (this._humoGrupo && this._emisorHumo) this.animarHumoAncon(sinMov ? 0 : dt);
    if (this.tipo === 'esclusa' && this.provisional) this.animarEsclusa(sinMov ? 10 : dt);
    if (this.tipo === 'corte' && this.provisional && this.provisional.visible) this.animarCorte(dt);
    const camActiva = this.obtenerCamaraActiva(this.frameActual);
    let movio = false;
    if (camActiva === this.camera) {
      if (this.esBajoDemanda) {
        this._prevCamPos.copy(this.camera.position);
        this._prevCtrlTgt.copy(this.controls.target);
      }
      this.controls.update();
      if (this.esBajoDemanda) {
        movio = this._prevCamPos.distanceToSquared(this.camera.position) > 1e-7
          || this._prevCtrlTgt.distanceToSquared(this.controls.target) > 1e-7;
        if (movio) this._hastaRender = Math.max(this._hastaRender, performance.now() + 300);
      }
    }
    this.necesitaRender = false;
    this.renderer.render(this.scene, camActiva);
    this._enBucle = false;

    if (!this.esBajoDemanda) {
      if (this.rafId === null) this.rafId = requestAnimationFrame(this.bucle);
    } else if (this.camMeta || this._cuencaAnim || this._enInteraccion || this.necesitaRender || movio || performance.now() < this._hastaRender) {
      if (this.rafId === null) this.rafId = requestAnimationFrame(this.bucle);
    }
  }

  limpiarHumoAncon() {
    if (this._humoGrupo) {
      this.scene.remove(this._humoGrupo);
      liberarArbol(this._humoGrupo);
      this._humoGrupo = null;
    }
    this._humoBocanadas = [];
    this._emisorHumo = null;
    this._vaporAncon = null;
  }

  reiniciarHumoAncon() {
    for (let i = 0; i < this._humoBocanadas.length; i++) {
      const p = this._humoBocanadas[i];
      p.u = i / this._humoBocanadas.length;
      p.iniciado = false;
      p.mesh.visible = false;
    }
  }

  iniciarHumoAncon() {
    this.limpiarHumoAncon();
    if (!this.glb || this.esMapa) return;
    let emisor = null;
    let vapor = null;
    let bocanadaSrc = null;
    this.glb.traverse((o) => {
      if (!o.name) return;
      const n = normalizarNombre(o.name);
      if (!emisor && n === 'anconhumoemisor') emisor = o;
      else if (!vapor && n === 'vaporancon') vapor = o;
      else if (!bocanadaSrc && o.isMesh && n === 'anconhumobocanada') bocanadaSrc = o;
    });
    if (!emisor) return;
    this._emisorHumo = emisor;
    this._vaporAncon = vapor;

    const geo = bocanadaSrc?.geometry ? bocanadaSrc.geometry.clone() : new THREE.IcosahedronGeometry(0.9, 1);
    const matSrc = bocanadaSrc ? (Array.isArray(bocanadaSrc.material) ? bocanadaSrc.material[0] : bocanadaSrc.material) : null;
    const colorBase = matSrc?.color ? matSrc.color.clone() : new THREE.Color(0xdcdcdc);

    const grupo = new THREE.Group();
    grupo.name = 'HumoAnconFX';
    grupo.visible = false;
    const total = 14;
    for (let i = 0; i < total; i++) {
      const m = new THREE.MeshStandardMaterial({
        color: colorBase,
        roughness: 0.95,
        metalness: 0,
        transparent: true,
        opacity: 0,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(geo, m);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.visible = false;
      grupo.add(mesh);
      this._humoBocanadas.push({
        mesh,
        mat: m,
        u: i / total,
        vida: 2.3 + (i % 5) * 0.22,
        dx: ((i % 3) - 1) * 0.45 + (Math.random() - 0.5) * 0.35,
        dz: 0.55 + Math.random() * 0.65,
        escala: 0.85 + (i % 4) * 0.14,
        giro: (Math.random() - 0.5) * 1.1,
        origen: new THREE.Vector3(),
        iniciado: false
      });
    }
    this._humoGrupo = grupo;
    this.scene.add(grupo);
  }

  animarHumoAncon(dt) {
    const activo = this._vaporAncon
      ? this._vaporAncon.scale.lengthSq() > 1e-4
      : this.clipActualNombre === 'ancon';
    if (!activo) {
      if (this._humoGrupo.visible) this._humoGrupo.visible = false;
      return;
    }
    this._humoGrupo.visible = true;
    this._emisorHumo.updateWorldMatrix(true, false);
    this._emisorHumo.getWorldPosition(this._tmpHumoOrigen);

    for (const p of this._humoBocanadas) {
      if (!this.pausadoGLB && dt > 0) p.u += dt / p.vida;
      if (!p.iniciado || p.u >= 1) {
        if (p.u >= 1) p.u %= 1;
        p.origen.copy(this._tmpHumoOrigen);
        p.origen.y += 0.15;
        p.iniciado = true;
      }
      const u = p.u;
      p.mesh.visible = true;
      p.mesh.position.set(
        p.origen.x + p.dx * u,
        p.origen.y + u * 2.7,
        p.origen.z + p.dz * u
      );
      const s = (0.16 + u * 0.46) * p.escala;
      p.mesh.scale.setScalar(s);
      if (!this.pausadoGLB && dt > 0) p.mesh.rotation.y += p.giro * dt;
      p.mat.opacity = 0.78 * Math.min(1, u * 5.5) * (1 - u);
    }
  }

  animarEsclusa(dt) {
    const s = this.s, t = this.t, p = this.piezas, { L, bajo, alto } = this.dim;
    s.nivel = acercar(s.nivel, t.nivel, dt * 0.16 * (this.velocidad || 1));
    s.compMar = acercar(s.compMar, t.compMar, dt * 0.45);
    s.compLago = acercar(s.compLago, t.compLago, dt * 0.45);
    s.barcoX = acercar(s.barcoX, t.barcoX, dt * 9);
    s.nube = acercar(s.nube, t.nube, dt * 0.8);
    s.valvula = acercar(s.valvula, t.valvula, dt * 1.5);
    const h = lerp(bajo, alto, s.nivel);
    p.aguaCam.scale.y = h; p.aguaCam.position.y = h / 2 - 0.5;
    this.ponerCompuerta(p.compMar, s.compMar, false);
    this.ponerCompuerta(p.compLago, s.compLago, true);
    p.valvula.position.y = -1.8 + s.valvula * 1.4;
    const x = s.barcoX; const yAgua = x < -L - 4 ? bajo : x > L + 4 ? alto : h;
    p.barco.position.set(x, yAgua - 0.9, 0);
    if (p.remolcador) p.remolcador.position.set(x - 20, yAgua, 0);
    for (const lado of [-1, 1]) if (p['mula' + lado]) p['mula' + lado].position.x = x;
    p.nube.visible = s.nube > 0.02; p.nube.scale.setScalar(Math.max(0.01, s.nube));
    // rebobinado: el lago se vacía
    s.rebobinar = acercar(s.rebobinar, t.rebobinar, dt * 0.12);
    const lagoH = 10.5 * (1 - s.rebobinar); p.aguaLago.scale.y = Math.max(0.01, lagoH / 10.5); p.aguaLago.position.y = lagoH / 2 - 0.5;
    // gota
    this.moverGota(dt);
  }

  moverGota(dt) {
    const g = this.piezas.gota, { L, A } = this.dim, h = lerp(this.dim.bajo, this.dim.alto, this.s.nivel);
    const r = this.gota.ruta; g.visible = !!r;
    if (!r) return;
    const dur = { caida: 4, rio: 6, lago: 3, llenado: 8, vaciado: 8 }[r] || 4;
    this.gota.u = Math.min(1, this.gota.u + dt / dur); const u = this.gota.u;
    const camino = {
      caida: [[52, 38, 0], [46, 10.6, 0]],
      rio: [[150, 10, 24], [100, 10, 12], [60, 10.6, 2]],
      lago: [[60, 10.6, 2], [L + 14, 10.6, 0]],
      llenado: [[L + 14, 10.6, 0], [L + 6, -2.2, A + 1.5], [0, -2.2, A + 1.5], [0, -1, A - 1], [0, h - 0.6, 3]],
      vaciado: [[0, h, 3], [0, -1, A - 1], [-L, -2.2, A + 1.5], [-L - 10, -2.2, A + 1.5], [-L - 18, 1.4, 4]]
    }[r];
    const n = camino.length - 1; const f = u * n; const i = Math.min(n - 1, Math.floor(f)); const k = f - i;
    const a = camino[i], b = camino[i + 1];
    g.position.set(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k));
    if (r === 'lago' && u >= 1) g.position.y = 10.6 + Math.sin(performance.now() / 400) * 0.3;
  }

  animarCorte(dt) {
    const p = this.piezas; if (!this.clip) { p.aguaCorte.visible = false; return; }
    this.clipT += dt; const t = this.clipT;
    if (this.clip === 'derrumbe') {
      p.aguaCorte.visible = false; p.ancon.visible = false;
      for (const r of this.rocas) {
        const m = r.userData.mov; const u = Math.max(0, Math.min(1, (t - m.retraso) / 2.2)); const e = u * u;
        r.position.set(lerp(m.ini.x, m.fin.x, u), lerp(m.ini.y, m.fin.y, e), lerp(m.ini.z, m.fin.z, u));
        r.rotation.set(m.giro.x * u, m.giro.y * u, m.giro.z * u); r.visible = true;
      }
    } else {
      for (const r of this.rocas) { r.position.copy(r.userData.mov.fin); r.visible = this.clip !== 'ancon'; }
      p.aguaCorte.visible = true;
      const nivel = this.clip === 'inundacion' ? Math.min(8, t * 1.1) : 8;
      p.aguaCorte.scale.y = Math.max(0.01, nivel); p.aguaCorte.position.y = nivel / 2;
      p.ancon.visible = this.clip === 'ancon';
      if (this.clip === 'ancon') {
        const x = -70 + Math.min(1, t / 13) * 140; p.ancon.position.set(x, 7.2, 0);
        this.controls.target.x = x; if (!this.camMeta) this.camera.position.x = x;
      }
    }
  }
}
