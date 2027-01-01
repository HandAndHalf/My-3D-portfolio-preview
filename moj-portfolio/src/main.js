import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// ====== TUTAJ WPISUJE SWOJE PROJEKTY ======
const projects = [
  { file: 'First few.glb',  title: 'My first low-poly models',  desc: 'These are my first models done from an Udemy course' },
  { file: 'FlameFinal.glb',  title: 'Real dungeon',  desc: 'After getting confident with the basics I jumped straight into creating a full dungeon scene with a sort of Excalibur in the middle' },
  { file: 'NewDino.glb',  title: 'Low poly dinosaur and simple scene',  desc: 'My first 3D scene with a low-poly dinosaur using a reference' },
  { file: 'HP_Coffe_Grinder_WIP-web.glb',  title: 'High Polygon Coffee Grinder',  desc: 'WIP Peugeot coffee grinder.', scale: 0.6, offsetX: 6 },
  { file: 'Plejnglb-web.glb', title: 'Spitfire plane model', desc: "Using real picture as a texture reference for this low poly Spitfire.", scale: 0.65, offsetX: 7.5 },
  { file: 'Golfik.glb', title: 'Turned my own car into a low poly one', desc: 'My first low poly model of a car', scale: 0.6, offsetX: 7, rotationY: -28 },
  { file: 'Miecz.glb', title: 'Excalibur', desc: 'Ready to have me by your side?', offsetZ: -15, offsetX: -35, scale: 0.6 },
];
const SPACING = 10;      // odstęp między modelami
const ROW_CENTER = 2.5;  // środek rzędu: stały, żeby dodanie modelu nie przesuwało pozostałych
const MODEL_SIZE = 14; // każdy model skalujemy do tego rozmiaru
const MODELS_SCALE = 1.2; // powiększenie wszystkich modeli naraz (razem z odstępami)
// =========================================

// Scena, kamera, renderer
const scene = new THREE.Scene();
// Niebo: gradient od granatowego horyzontu do prawie czarnego zenitu
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(900, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color(0x000005) },
      bottom: { value: new THREE.Color(0x151b36) },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 top; uniform vec3 bottom; varying vec3 vPos;
      void main() {
        float h = clamp(normalize(vPos).y, 0.0, 1.0);
        gl_FragColor = vec4(mix(bottom, top, pow(h, 0.6)), 1.0);
      }`,
  })
);
scene.add(sky);

// Gwiazdy
const starPos = [];
for (let i = 0; i < 1500; i++) {
  const v = new THREE.Vector3().randomDirection().multiplyScalar(750); // gwiazdy za księżycem
  v.y = Math.abs(v.y); // tylko nad horyzontem
  starPos.push(v.x, v.y, v.z);
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
  color: 0xffffff, size: 1.2, sizeAttenuation: false, fog: false,
}));
scene.add(stars);


const MOON_DIR = new THREE.Vector3(176, 60, -322).normalize(); 
const MOON_SIZE = 37.6;       // średnica księżyca
const MOON_GLOW = 0.225;      // siła poświaty wokół księżyca
const MOON_LIGHT = 0.1;       // siła światła księżyca na wodzie, podłodze i modelach
const CLOUD_SPEED = 0.04;     // tempo płynięcia chmur (z prawej do lewej)
const CLOUD_AMOUNT = 0.45;    // ile chmur (0 = czyste niebo, 1 = całkiem pochmurno)


const farSky = new THREE.Group();
farSky.add(sky, stars);
scene.add(farSky);

const skyLoader = new THREE.TextureLoader();
const moonTexture = skyLoader.load('/textures/ksiezyc-web.png');
moonTexture.colorSpace = THREE.SRGBColorSpace;
const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTexture, fog: false, depthWrite: false }));
moon.position.copy(MOON_DIR).multiplyScalar(620);
moon.scale.setScalar(MOON_SIZE);
moon.renderOrder = -3;
farSky.add(moon);


const moonGlowCanvas = document.createElement('canvas');
moonGlowCanvas.width = moonGlowCanvas.height = 64;
const mctx = moonGlowCanvas.getContext('2d');
const moonGradient = mctx.createRadialGradient(32, 32, 0, 32, 32, 32);
moonGradient.addColorStop(0, 'rgba(190,210,255,1)');
moonGradient.addColorStop(0.22, 'rgba(160,188,255,.55)');
moonGradient.addColorStop(0.5, 'rgba(120,155,240,.16)');
moonGradient.addColorStop(1, 'rgba(90,120,220,0)');
mctx.fillStyle = moonGradient;
mctx.fillRect(0, 0, 64, 64);
const moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({
  map: new THREE.CanvasTexture(moonGlowCanvas),
  blending: THREE.AdditiveBlending,
  opacity: MOON_GLOW,
  fog: false,
  depthWrite: false,
}));
moonGlow.position.copy(moon.position);
moonGlow.scale.setScalar(MOON_SIZE * 4.6);
moonGlow.renderOrder = -4;
farSky.add(moonGlow);


const cloudTexture = skyLoader.load('/textures/chmury.png');
cloudTexture.wrapS = THREE.RepeatWrapping;
cloudTexture.wrapT = THREE.MirroredRepeatWrapping;
const cloudUniforms = {
  map: { value: cloudTexture },
  time: { value: 0 },
  moonDir: { value: MOON_DIR },
};
const clouds = new THREE.Mesh(
  new THREE.SphereGeometry(560, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), // okno, przez które widać warstwę chmur
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    uniforms: cloudUniforms,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D map; uniform float time; uniform vec3 moonDir;
      varying vec3 vDir;
      void main() {
        vec3 dir = normalize(vDir);
        // punkt na płaskiej warstwie chmur, w który patrzymy (przy horyzoncie dalej i ciaśniej)
        vec2 p = dir.xz / (max(dir.y, 0.0) + 0.16);
        float wind = time * ${CLOUD_SPEED.toFixed(4)}; // wiatr wieje w lewo, po linii prostej
        float big = texture2D(map, vec2((p.x + wind) / 9.0, p.y / 5.5)).r;
        float small = texture2D(map, vec2((p.x + wind) / 5.0 + 0.37, p.y / 3.6 + 0.2)).r;
        float n = big * 0.66 + small * 0.34;
        float cover = mix(0.95, 0.25, ${CLOUD_AMOUNT.toFixed(2)});
        float body = smoothstep(cover, cover + 0.2, n);

        // brzegi chmur świecą, gdy są blisko księżyca
        float angle = acos(clamp(dot(dir, moonDir), -1.0, 1.0));
        float lit = exp(-angle * 3.6);
        float rim = body * (1.0 - body) * 4.0;
        vec3 color = vec3(0.055, 0.075, 0.135) + vec3(0.04, 0.05, 0.08) * rim + vec3(0.20, 0.24, 0.32) * lit * (0.28 + 0.60 * rim);

        float fade = smoothstep(0.01, 0.07, dir.y);
        gl_FragColor = vec4(floor(color * 48.0 + 0.5) / 48.0, body * mix(0.8, 0.62, lit) * fade); // mało odcieni, jak na PS2
      }`,
  })
);
clouds.renderOrder = -2;
farSky.add(clouds);


const moonLight = new THREE.DirectionalLight(0xa9c4ff, MOON_LIGHT);
moonLight.position.set(176, 55, -322);
scene.add(moonLight);

function updateMoon(t) {
  farSky.position.copy(camera.position);
  cloudUniforms.time.value = t;
}

const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 1000);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

// Światła
scene.add(new THREE.AmbientLight(0xffffff, 0.6));
const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(5, 10, 7);
scene.add(sun);


const FLOOR_WIDTH = 150;   // szerokość 
const FLOOR_DEPTH = 90;    // głębokość 
const FLOOR_TILE = 30;     // ile jednostek zajmuje jedno powtórzenie tekstury (mniej = drobniejsze deski)
const FLOOR_BRIGHTNESS = 0.32;
const FLOOR_SHINE = 0.2;      

const floorLoader = new THREE.TextureLoader();
function floorTexture(file) {
  const tex = floorLoader.load(`/textures/${file}`);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(FLOOR_WIDTH / FLOOR_TILE, FLOOR_DEPTH / FLOOR_TILE);
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy(); 
  return tex;
}
const floorColor = floorTexture('podloga_kolor.jpg');
floorColor.colorSpace = THREE.SRGBColorSpace;


const pmrem = new THREE.PMREMGenerator(renderer);
const floorReflections = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();


const floorSurface = floorTexture('podloga_szorstkosc.jpg');

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(FLOOR_WIDTH, FLOOR_DEPTH),
  new THREE.MeshStandardMaterial({
    color: new THREE.Color().setScalar(FLOOR_BRIGHTNESS),
    map: floorColor,
    normalMap: floorTexture('podloga_normal.jpg'),
    roughnessMap: floorSurface,
    aoMap: floorSurface,
    envMap: floorReflections,
    envMapIntensity: FLOOR_SHINE,
  })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.02;
scene.add(floor);


const floorSide = new THREE.Mesh(
  new THREE.BoxGeometry(FLOOR_WIDTH, 1, FLOOR_DEPTH),
  new THREE.MeshStandardMaterial({ color: 0x15110e, roughness: 0.7 })
);
floorSide.position.y = -0.56;
scene.add(floorSide);

// Woda
const WATER_LEVEL = -0.5;
const WATER_SIZE = 1200;
const WATER_SEGMENTS = 150; // mniej = większe fasety

scene.fog = new THREE.Fog(0x050a18, 120, 400);

const waterGeo = new THREE.PlaneGeometry(WATER_SIZE, WATER_SIZE, WATER_SEGMENTS, WATER_SEGMENTS);
waterGeo.setAttribute('color',
  new THREE.Float32BufferAttribute(new Float32Array(waterGeo.attributes.position.count * 3), 3));

const water = new THREE.Mesh(
  waterGeo,
  new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.4,
    metalness: 0.1,
    flatShading: true,
  })
);
water.rotation.x = -Math.PI / 2;
water.position.y = WATER_LEVEL;
scene.add(water);

const waterPos = waterGeo.attributes.position;
const waterCol = waterGeo.attributes.color;
const deepColor = new THREE.Color(0x030d1f);  // doliny: prawie czarny granat
const crestColor = new THREE.Color(0x14407a); // grzbiety: ciemny niebieski
const tmpColor = new THREE.Color();

function animateWater(t) {
  for (let i = 0; i < waterPos.count; i++) {
    const x = waterPos.getX(i);
    const y = waterPos.getY(i);

    const dx = Math.max(Math.abs(x) - FLOOR_WIDTH / 2, 0);
    const dy = Math.max(Math.abs(y) - FLOOR_DEPTH / 2, 0);
    const edge = Math.hypot(dx, dy);
    const amp = Math.min(edge / 6, 1);

    const h =
      (Math.sin(x * 0.18 + t * 0.9) * 0.6 +
       Math.cos(y * 0.15 + t * 0.7) * 0.5 +
       Math.sin((x + y) * 0.3 + t * 1.4) * 0.25) * amp;
    waterPos.setZ(i, h);

    const k = THREE.MathUtils.clamp((h + 1) / 2, 0, 1);
    tmpColor.copy(deepColor).lerp(crestColor, k);
    waterCol.setXYZ(i, tmpColor.r, tmpColor.g, tmpColor.b);
  }
  waterPos.needsUpdate = true;
  waterCol.needsUpdate = true;
  waterGeo.computeVertexNormals();
}

// Sterowanie
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxDistance = 130; // nie da się oddalić poza scenę
controls.maxPolarAngle = Math.PI / 2 - 0.02; // kamera nie wejdzie pod podłogę

// ---------- Interfejs (tworzony z JS, bez ruszania HTML) ----------
// Wspólny wygląd paneli: zmiana tutaj działa na wszystkie naraz
const uiStyle = document.createElement('style');
uiStyle.textContent = `
  /* Wielkość całego UI: 1 = duże, 0.8 = o 20% mniejsze */
  .ui-box, .ui-hint { zoom: 0.8; }

  .ui-box {
    --ui-bg: rgba(7, 9, 14, .96);       /* tło paneli */
    --ui-line: rgba(255, 255, 255, .13); /* ramki i linie */
    --ui-text: #f2f4f8;
    --ui-muted: #a3abba;
    position: fixed; box-sizing: border-box;
    background: var(--ui-bg); border: 1px solid var(--ui-line); border-radius: 0;
    color: var(--ui-text); font: 14px/1.5 system-ui, sans-serif;
  }

  .model-panel {
    left: 16px; bottom: 16px; width: 380px; padding: 18px 20px 20px;
    opacity: 0; transition: opacity .3s; pointer-events: none;
  }
  .model-panel h2 { margin: 0 0 6px; font-size: 19px; line-height: 1.3; font-weight: 600; }
  .model-panel p { margin: 0; color: var(--ui-muted); }
  /* Autor muzyki: wielkość jak podpis na pasku muzyki (15px x zoom 0.8 = 12px) */
  .model-panel .music-by { color: var(--ui-muted); font-size: 15px; line-height: 1.3; letter-spacing: .03em; }
  /* Opis gry: kim byłem ma się rzucać w oczy */
  .model-panel .role {
    margin-top: 12px; padding-top: 14px; border-top: 1px solid var(--ui-line);
    color: #ffc678; font-size: 25px; line-height: 1.2; font-weight: 700;
  }
  .model-panel .role.second { margin-top: 5px; padding-top: 0; border-top: 0; font-size: 18px; font-weight: 600; }
  .model-panel a {
    pointer-events: auto; color: inherit; padding: 6px 0;
    text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 4px;
    transition: color .2s;
  }
  .model-panel a:hover { color: #fff; text-decoration-thickness: 2px; }
  .model-panel a:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
  .model-panel .dates { margin-top: 6px; font-size: 17px; font-weight: 500; }
  .model-panel .dates + p { margin-top: 12px; }

  /* Muzyka: bez tła i ramki, przygaszona, rozjaśnia się po najechaniu */
  .music-panel {
    position: fixed; left: 50%; bottom: 14px; transform: translateX(-50%);
    display: flex; align-items: center; gap: 10px;
    color: #dfe6f2; font: 12px/1 system-ui, sans-serif; letter-spacing: .03em; white-space: nowrap;
    text-shadow: 0 0 6px rgba(3, 8, 20, .9);
    --visible: .5; /* zwykła widoczność paska */
    opacity: var(--visible); transition: opacity .3s;
  }
  .music-panel.idle { opacity: calc(var(--visible) * .5); transition-duration: 1.5s; } /* nieużywany: o połowę słabszy */
  .music-panel:has(:focus-visible) { opacity: .95; }
  @media (hover: hover) { .music-panel:hover { opacity: .95; transition-duration: .3s; } }
  .music-panel.away, .music-panel.away:has(:focus-visible) { opacity: 0; pointer-events: none; transition-duration: .4s; } /* schowany przy zdjęciach */
  .music-panel button {
    display: grid; place-items: center; width: 32px; height: 32px; padding: 0;
    background: none; border: 0; color: inherit; cursor: pointer;
  }
  .music-panel button svg { width: 11px; height: 11px; fill: currentColor; }
  .music-panel input {
    -webkit-appearance: none; appearance: none; width: 64px; height: 32px; margin: 0 0 0 6px;
    background: none; cursor: pointer;
  }
  .music-panel input::-webkit-slider-runnable-track {
    height: 1px;
    background: linear-gradient(90deg, #dfe6f2 var(--level), rgba(223, 230, 242, .35) var(--level));
  }
  .music-panel input::-webkit-slider-thumb {
    -webkit-appearance: none; width: 7px; height: 7px; margin-top: -3px;
    background: #dfe6f2; border: 0; border-radius: 50%;
  }
  .music-panel input::-moz-range-track { height: 1px; background: rgba(223, 230, 242, .35); }
  .music-panel input::-moz-range-progress { height: 1px; background: #dfe6f2; }
  .music-panel input::-moz-range-thumb {
    width: 7px; height: 7px; background: #dfe6f2; border: 0; border-radius: 50%;
  }
  .music-panel button:focus-visible, .music-panel input:focus-visible {
    outline: 1px solid #8fdcff; outline-offset: -2px;
  }

  .welcome-box { top: 16px; right: 16px; width: 320px; padding: 16px 20px; }

  /* Węższe okno: opis modelu nad paskiem muzyki, żeby się nie nakładały */
  @media (max-width: 1000px) { .model-panel { bottom: 72px; } }

  /* Telefon: panele na całą szerokość, opis modelu nad muzyką */
  @media (max-width: 760px) {
    .ui-box, .ui-hint { zoom: 1; } /* na telefonie zostaje większe, żeby dało się trafić palcem */
    .model-panel, .welcome-box { left: 12px; right: 12px; width: auto; }
    .music-panel { bottom: 8px; --visible: .7; }
    .music-panel button, .music-panel input { height: 44px; }
    .music-panel button { width: 44px; }
    .model-panel { bottom: 60px; }
    .model-panel .music-by { font-size: 12px; }
    .welcome-box { top: 128px; }
  }
`;
document.head.appendChild(uiStyle);

const panel = document.createElement('div');
panel.className = 'ui-box model-panel';
document.body.appendChild(panel);

const hint = document.createElement('div');
hint.innerHTML = `Click the model to zoom and preview it. Esc to leave the preview<br><br>
                  Shift and left click allows to move the camera freely`;
hint.style.cssText = `position:fixed; top:16px; left:16px; text-align:left;
  color:#ddd; font:15px/1.4 system-ui,sans-serif; pointer-events:none;`;
hint.className = 'ui-hint';
document.body.appendChild(hint);

const loadingEl = document.createElement('div');
loadingEl.style.cssText = `position:fixed; inset:0; display:grid; place-items:center;
  background:#111; color:#fff; font:20px system-ui,sans-serif; transition:opacity .5s;`;
loadingEl.textContent = 'Loading…';
document.body.appendChild(loadingEl);

const welcomeBox = document.createElement('div');
welcomeBox.innerHTML = `I'm glad you entered my small page! These are only few of my models
  (and frankly I don't know JavaScript enough to make it look prettier) but I hope you enjoy`;
welcomeBox.className = 'ui-box welcome-box';
document.body.appendChild(welcomeBox);

const WELCOME_TIME = 15; // ile sekund notatka jest w pełni widoczna
const WELCOME_FADE = 4;  // ile sekund powoli wygasa

function hideWelcomeLater() {
  setTimeout(() => {
    welcomeBox.style.transition = `opacity ${WELCOME_FADE}s ease`;
    welcomeBox.style.opacity = 0;
    welcomeBox.style.pointerEvents = 'none';
    setTimeout(() => welcomeBox.remove(), WELCOME_FADE * 1000);
  }, WELCOME_TIME * 1000);
}

// ---------- Ładowanie modeli ----------
const manager = new THREE.LoadingManager();
manager.onProgress = (_, loaded, total) => {
  loadingEl.textContent = `Loading… ${loaded}/${total}`;
};
manager.onLoad = () => {
  loadingEl.style.opacity = 0;
  setTimeout(() => loadingEl.remove(), 600);
  audio.preload = 'auto';
  dimMusicLater();
  hideWelcomeLater(); // odliczanie rusza dopiero, gdy strona się wczyta
};

const loader = new GLTFLoader(manager);
const groups = []; // grupy po jednej na projekt

projects.forEach((p, i) => {
  loader.load(
    `/models/${p.file}`,
    (gltf) => {
      const model = gltf.scene;

      // Przeskaluj i wyśrodkuj, żeby każdy model był podobnej wielkości
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      model.scale.setScalar((MODEL_SIZE * MODELS_SCALE * (p.scale ?? 1)) / Math.max(size.x, size.y, size.z));
      box.setFromObject(model);
      const center = box.getCenter(new THREE.Vector3());
      model.position.x -= center.x;
      model.position.z -= center.z;
      model.position.y -= box.min.y; // stoi na podłodze

      if (p.file === SWORD_FILE) setupSword(model);

      const group = new THREE.Group();
      group.add(model);
      group.position.x = ((i - ROW_CENTER) * SPACING + (p.offsetX ?? 0)) * MODELS_SCALE;
      group.position.z = (p.offsetZ ?? 0) * MODELS_SCALE;
      group.rotation.y = THREE.MathUtils.degToRad(p.rotationY ?? 0);
      group.userData = { project: p, index: i };
      scene.add(group);
      groups[i] = group;
    },
    undefined,
    (err) => console.error(`Błąd ładowania ${p.file}:`, err)
  );
});

// ---------- Latający samolot (dekoracyjny, krąży nad wyspą) ----------
const PLANE_FILE = 'Plejnglb-web.glb';
const PLANE_SCALE = 8 * MODELS_SCALE;      // rozmiar latającego samolotu
const ORBIT_RADIUS = 30 * MODELS_SCALE;    // promień okrążania
const ORBIT_HEIGHT = 12 * MODELS_SCALE;    // wysokość lotu
const ORBIT_SPEED = 0.20;   // szybkość okrążania

const planeGroup = new THREE.Group();
let currentBank = 0;
let propeller = null;

// ------ Ustawienia animacji samolotu (zmieniaj śmiało) ------
const PROPELLER_SPEED = 36;  // obroty śmigła (radiany na sekundę)
const ROLL_TIME = 1.8;       // ile sekund trwa beczka
const ROLL_LIFT = 2;         // jak wysoko samolot unosi się w trakcie beczki
const BURST_TIME = 1.2;      // ile sekund trwa seria z karabinów
const FIRE_RATE = 10;        // strzały na sekundę
const BULLET_SPEED = 90;     // prędkość pocisków
const BULLET_LIFE = 1.1;     // po ilu sekundach pocisk znika
const PAUSE_MIN = 4;         // najkrótsza przerwa między akcjami
const PAUSE_MAX = 8;         // najdłuższa przerwa

new GLTFLoader(manager).load(`/models/${PLANE_FILE}`, (gltf) => {
  const model = gltf.scene;

  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  model.scale.setScalar(PLANE_SCALE / Math.max(size.x, size.y, size.z));
  box.setFromObject(model);
  model.position.sub(box.getCenter(new THREE.Vector3()));

  // Śmigło to osobny obiekt w Blenderze ("Kontroler silnik"); three.js zamienia spację na _
  propeller = model.getObjectByName('Kontroler_silnik');

  // Lufy na przedniej krawędzi skrzydeł (współrzędne z modelu w Blenderze)
  const body = model.getObjectByName('Kontroler_samolot');
  for (const x of [-0.95, -0.75, 0.75, 0.95]) {
    const gun = new THREE.Object3D();
    gun.position.set(x, -0.15, 1.02);
    const flash = new THREE.Sprite(flashMaterial);
    flash.visible = false;
    gun.add(flash);
    body.add(gun);
    guns.push({ gun, flash });
  }

  planeGroup.add(model);
  scene.add(planeGroup);
});

// ---------- Strzelanie ----------
const guns = [];
const bullets = []; // stała pula pocisków, używana w kółko
let nextBullet = 0;

// Błysk z lufy: miękka, świecąca kropka
const flashCanvas = document.createElement('canvas');
flashCanvas.width = flashCanvas.height = 64;
const fctx = flashCanvas.getContext('2d');
const glow = fctx.createRadialGradient(32, 32, 0, 32, 32, 32);
glow.addColorStop(0, 'rgba(255,255,230,1)');
glow.addColorStop(0.3, 'rgba(255,190,70,.9)');
glow.addColorStop(1, 'rgba(255,90,0,0)');
fctx.fillStyle = glow;
fctx.fillRect(0, 0, 64, 64);
const flashMaterial = new THREE.SpriteMaterial({
  map: new THREE.CanvasTexture(flashCanvas),
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

const bulletGeo = new THREE.BoxGeometry(0.12, 0.12, 3);
const bulletMat = new THREE.MeshBasicMaterial({ color: 0xffd070 });
for (let i = 0; i < 64; i++) {
  const mesh = new THREE.Mesh(bulletGeo, bulletMat);
  mesh.visible = false;
  scene.add(mesh);
  bullets.push({ mesh, dir: new THREE.Vector3(), life: 0 });
}

function fireGuns() {
  planeGroup.updateMatrixWorld(true);
  for (const { gun } of guns) {
    const b = bullets[nextBullet];
    nextBullet = (nextBullet + 1) % bullets.length;
    gun.getWorldPosition(b.mesh.position);
    b.mesh.quaternion.copy(planeGroup.quaternion);
    b.dir.set(0, 0, 1).applyQuaternion(planeGroup.quaternion); // przód samolotu
    b.life = BULLET_LIFE;
    b.mesh.visible = true;
  }
}

function updateBullets(dt) {
  for (const b of bullets) {
    if (b.life <= 0) continue;
    b.life -= dt;
    b.mesh.position.addScaledVector(b.dir, BULLET_SPEED * dt);
    if (b.life <= 0) b.mesh.visible = false;
  }
}

// ---------- Akcje samolotu: na zmianę beczka i seria ----------
let action = 'lot';      // 'lot' | 'beczka' | 'strzelanie'
let nextAction = 'beczka';
let actionTime = 0;      // ile trwa obecna akcja
let pause = PAUSE_MIN;   // ile czekać do następnej
let shotTimer = 0;

function updateAction(dt) {
  actionTime += dt;
  if (action === 'lot' && actionTime >= pause) {
    action = nextAction;
    nextAction = action === 'beczka' ? 'strzelanie' : 'beczka';
    actionTime = 0;
    shotTimer = 0;
  } else if (
    (action === 'beczka' && actionTime >= ROLL_TIME) ||
    (action === 'strzelanie' && actionTime >= BURST_TIME)
  ) {
    action = 'lot';
    actionTime = 0;
    pause = THREE.MathUtils.randFloat(PAUSE_MIN, PAUSE_MAX);
  }
}

function updatePlane(t, dt) {
  if (!planeGroup.children.length) return;

  updateAction(dt);
  const angle = t * ORBIT_SPEED;
  planeGroup.position.set(
    Math.cos(angle) * ORBIT_RADIUS,
    ORBIT_HEIGHT,
    Math.sin(angle) * ORBIT_RADIUS
  );

  const ahead = angle + 0.01;
  planeGroup.lookAt(
    Math.cos(ahead) * ORBIT_RADIUS,
    ORBIT_HEIGHT,
    Math.sin(ahead) * ORBIT_RADIUS
  );
  const targetBank = 0.7 * Math.sin(t * 0.9); // przechylanie skrzydeł w górę/dół
  currentBank += (targetBank - currentBank) * 0.02;

  // Beczka: pełny obrót, łagodny start i koniec, lekkie uniesienie w połowie
  let roll = 0;
  if (action === 'beczka') {
    const p = Math.min(actionTime / ROLL_TIME, 1);
    roll = THREE.MathUtils.smoothstep(p, 0, 1) * Math.PI * 2;
    planeGroup.position.y += Math.sin(p * Math.PI) ** 2 * ROLL_LIFT;
  }
  planeGroup.rotateZ(currentBank + roll);

  if (propeller) propeller.rotateZ(PROPELLER_SPEED * dt);

  const shooting = action === 'strzelanie';
  if (shooting) {
    shotTimer -= dt;
    if (shotTimer <= 0) {
      shotTimer += 1 / FIRE_RATE;
      fireGuns();
    }
  }
  for (const { flash } of guns) {
    flash.visible = shooting && Math.random() > 0.4; // migotanie
    flash.scale.setScalar(THREE.MathUtils.randFloat(0.35, 0.7));
  }
}

// ---------- Jeżdżący Golf (dekoracyjny, krąży po podłodze wokół modeli) ----------
const CAR_FILE = 'Golfik.glb';

// ------ Ustawienia jazdy Golfa (zmieniaj śmiało) ------
const CAR_LENGTH = 8.4 * MODELS_SCALE; // długość jeżdżącego samochodu
const CAR_TOP_SPEED = 23;    // największa prędkość (na krótkich prostych jej nie osiąga)
const CAR_POWER = 4.5;       // jak szybko się rozpędza: mniej = wolniej i spokojniej
const CAR_CORNER_SPEED = 10.5; // prędkość w zwykłym zakręcie
const DRIFT_ENTRY_SPEED = 15;  // prędkość, z jaką wpada w drift
const DRIFT_CORNERS = [2, 4];  // na których zakrętach driftuje: 1 = lewy przód, 2 = prawy przód, 3 = prawy tył, 4 = lewy tył
const DRIFT_ANGLE = 30;      // jak mocno zarzuca bokiem (stopnie)
const DRIFT_SWAY = 0.5;      // jak mocno zakołysze po drifcie: 1 = wcale, 0.5 = delikatnie, 0.3 = mocno
const SMOKE_AMOUNT = 1;      // ilość dymu: 0 = brak, 1 = normalnie, 2 = dużo

const HEADLIGHT_POWER = 1;   // reflektory: 0 = wyłączone, 1 = delikatnie, 2 = mocno
const TAILLIGHT_POWER = 1;   // tylne lampy: 0 = wyłączone, 1 = delikatnie, 2 = mocno
const TIRE_MARKS = 1;        // ślady opon tam, gdzie driftuje: 0 = brak, 1 = normalnie, 2 = mocno

// Narożniki trasy [x, z]: z dodatnie = bliżej widza. Zakręty zaokrąglają się same.
const CAR_ROUTE = [[-43, 20], [43, 20], [61, -34], [-61, -34]];
const CORNER_SIZE = 18;      // ile przed narożnikiem zaczyna się zakręt

// Trasa: proste odcinki połączone łukami
const carTrack = new THREE.CurvePath();
const carCorners = []; // { start, length, turn, drift } w jednostkach drogi; turn: 1 = w lewo, -1 = w prawo
{
  const points = CAR_ROUTE.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const towards = (a, b) => a.clone().add(b.clone().sub(a).setLength(CORNER_SIZE));
  let road = 0;
  points.forEach((corner, i) => {
    const prev = points[(i + points.length - 1) % points.length];
    const next = points[(i + 1) % points.length];
    const bend = new THREE.QuadraticBezierCurve3(towards(corner, prev), corner, towards(corner, next));
    const straight = new THREE.LineCurve3(towards(corner, next), towards(next, corner));
    const turn = Math.sign(corner.clone().sub(prev).cross(next.clone().sub(corner)).y);
    carCorners.push({ start: road, length: bend.getLength(), turn, drift: DRIFT_CORNERS.includes(i + 1) });
    road += bend.getLength() + straight.getLength();
    carTrack.add(bend);
    carTrack.add(straight);
  });
}
const CAR_LAP = carTrack.getLength();

const carGroup = new THREE.Group(); // pozycja i kierunek jazdy
const carBody = new THREE.Group();  // nadwozie: przechyla się na zakrętach
const carWheels = [];               // { steer, spin, front }
let carWheelRadius = 1;
let carWheelBase = 1;
carGroup.add(carBody);

new GLTFLoader(manager).load(`/models/${CAR_FILE}`, (gltf) => {
  const model = gltf.scene;
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  model.scale.setScalar(CAR_LENGTH / Math.max(size.x, size.y, size.z));
  box.setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  model.position.set(-center.x, -box.min.y, -center.z);
  carBody.add(model);
  carGroup.updateMatrixWorld(true);

  // Koła to w Blenderze Felga_obrecz, .001, .002 i .003
  const found = [];
  model.traverse((o) => { if (o.userData.name?.startsWith('Felga_obrecz')) found.push(o); });
  for (const wheel of found) {
    const wheelBox = new THREE.Box3().setFromObject(wheel, true);
    const steer = new THREE.Group(); // skręt w lewo i w prawo
    const spin = new THREE.Group();  // toczenie
    wheelBox.getCenter(steer.position);
    carGroup.add(steer);
    steer.add(spin);
    steer.updateMatrixWorld(true);
    spin.attach(wheel);
    carWheelRadius = (wheelBox.max.y - wheelBox.min.y) / 2;
    carWheels.push({ steer, spin, front: steer.position.z > 0 });
  }
  if (carWheels.length) {
    const z = carWheels.map((w) => w.steer.position.z);
    carWheelBase = Math.max(...z) - Math.min(...z);
  }
  setupCarLights(model);
  scene.add(carGroup);
  if (TIRE_MARKS > 0) addTireMarks();
});

// ---------- Światła Golfa ----------
// Miękka, okrągła poświata przy lampach
const haloCanvas = document.createElement('canvas');
haloCanvas.width = haloCanvas.height = 128;
const hctx = haloCanvas.getContext('2d');
const haloGradient = hctx.createRadialGradient(64, 64, 0, 64, 64, 64);
haloGradient.addColorStop(0, 'rgba(255,255,255,1)');
haloGradient.addColorStop(0.12, 'rgba(255,255,255,.55)');
haloGradient.addColorStop(0.4, 'rgba(255,255,255,.14)');
haloGradient.addColorStop(1, 'rgba(255,255,255,0)');
hctx.fillStyle = haloGradient;
hctx.fillRect(0, 0, 128, 128);
const haloTexture = new THREE.CanvasTexture(haloCanvas);
const haloMaterial = (color) => new THREE.SpriteMaterial({
  map: haloTexture, color, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0,
});
const headHalo = haloMaterial(0xffefc4);
const tailHalo = haloMaterial(0xff2a18);

// Smuga światła w powietrzu przed reflektorem
const BEAM_LENGTH = 13;
const beamGeo = new THREE.ConeGeometry(1.7, BEAM_LENGTH, 32, 1, true);
beamGeo.translate(0, -BEAM_LENGTH / 2, 0); // wierzchołek stożka w lampie
beamGeo.rotateX(-Math.PI / 2);             // świeci do przodu
const beamMaterial = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  uniforms: { power: { value: 0.24 * HEADLIGHT_POWER } },
  vertexShader: `
    varying float vFar;
    varying vec3 vNormalV;
    varying vec3 vView;
    void main() {
      vFar = position.z / ${BEAM_LENGTH.toFixed(1)};
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vNormalV = normalMatrix * normal;
      vView = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    uniform float power;
    varying float vFar;
    varying vec3 vNormalV;
    varying vec3 vView;
    void main() {
      float edge = abs(dot(normalize(vNormalV), normalize(vView))); // miękkie brzegi smugi
      float fade = (1.0 - vFar) * (1.0 - vFar) * smoothstep(0.0, 0.06, vFar);
      gl_FragColor = vec4(vec3(1.0, 0.93, 0.76) * power * fade * edge * edge, 1.0);
    }`,
});

// Dwa osobne reflektory, każdy świeci ze swojej lampy
const headLights = [0, 1].map(() => new THREE.SpotLight(0xffefcc, 0, 40, 0.42, 0.8, 1.2));
const tailLight = new THREE.SpotLight(0xff2412, 0, 13, 1.0, 1, 1.2);
const HEAD_POWER = 26;  // siła światła jednego reflektora na podłodze i modelach
const TAIL_POWER = 7;
const tailMaterials = [];
let carBrakeGlow = 0;   // 1 = światła stopu

// Lampy znajduje po materiałach z Blendera: Material.001 = reflektory, Material.004 = tylne
function setupCarLights(model) {
  const lamps = { 'Material.001': [], 'Material.004': [] };
  const v = new THREE.Vector3();
  model.traverse((o) => {
    const found = o.isMesh && lamps[o.material.name];
    if (!found) return;
    const sides = [new THREE.Box3(), new THREE.Box3()];
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      sides[v.x > 0 ? 0 : 1].expandByPoint(v);
    }
    found.push(...sides);
    if (o.material.name === 'Material.004') {
      o.material.emissive.set(0xff1206);
      tailMaterials.push(o.material);
    }
  });

  const addHalo = (box, material, size, front) => {
    const halo = new THREE.Sprite(material);
    box.getCenter(halo.position);
    halo.position.z = front ? box.max.z + 0.1 : box.min.z - 0.1;
    halo.scale.setScalar(size);
    halo.renderOrder = 4;
    carBody.add(halo);
    return halo.position;
  };
  for (const box of lamps['Material.001']) {
    const spot = addHalo(box, headHalo, 4.2, true);
    if (!HEADLIGHT_POWER) continue;
    const beam = new THREE.Mesh(beamGeo, beamMaterial);
    beam.position.copy(spot);
    beam.rotation.x = 0.07; // lekko w dół
    beam.renderOrder = 4;
    carBody.add(beam);
  }
  for (const box of lamps['Material.004']) addHalo(box, tailHalo, 2.6, false);

  const back = lamps['Material.004'][0];
  if (HEADLIGHT_POWER) {
    lamps['Material.001'].forEach((box, i) => {
      const light = headLights[i];
      box.getCenter(light.position);
      light.position.z = box.max.z;
      // równolegle, żeby z przodu było widać dwa równe odbicia
      light.target.position.set(light.position.x, -0.6, box.max.z + 12);
      carBody.add(light, light.target);
    });
  }
  if (back && TAILLIGHT_POWER) {
    tailLight.position.set(0, back.max.y, back.min.z - 0.1);
    tailLight.target.position.set(0, -0.5, back.min.z - 4);
    carBody.add(tailLight, tailLight.target);
  }
}

const toCamera = new THREE.Vector3();
function updateCarLights(dt) {
  // Poświaty widać tylko od strony lamp, nie przez nadwozie
  toCamera.copy(camera.position).sub(carGroup.position).setY(0).normalize();
  const facing = toCamera.x * Math.sin(carGroup.rotation.y) + toCamera.z * Math.cos(carGroup.rotation.y);
  const { damp, smoothstep } = THREE.MathUtils;
  carBrakeGlow = damp(carBrakeGlow, carPush < -1.5 ? 1 : 0, 10, dt);
  const tail = TAILLIGHT_POWER * (1 + 0.9 * carBrakeGlow);
  headHalo.opacity = Math.min(0.85 * HEADLIGHT_POWER * smoothstep(facing, -0.25, 0.6), 1);
  tailHalo.opacity = Math.min(0.5 * tail * smoothstep(-facing, -0.05, 0.75), 1);
  for (const light of headLights) light.intensity = HEAD_POWER * HEADLIGHT_POWER;
  tailLight.intensity = TAIL_POWER * tail;
  for (const m of tailMaterials) m.emissiveIntensity = 0.45 * tail;
}

// ---------- Dym spod opon ----------
const SMOKE_MAX = 260; // stała pula kłębów, używana w kółko
const SMOKE_LIFE = 1.7; // po ilu sekundach kłąb znika
const smokePuffs = Array.from({ length: SMOKE_MAX }, () => (
  { pos: new THREE.Vector3(), vel: new THREE.Vector3(), age: SMOKE_LIFE, size: 1, angle: 0, spin: 0 }
));
let nextPuff = 0;

const smokeGeo = new THREE.InstancedBufferGeometry();
smokeGeo.index = new THREE.PlaneGeometry(1, 1).index;
smokeGeo.setAttribute('position', new THREE.PlaneGeometry(1, 1).attributes.position);
const smokeCenter = new THREE.InstancedBufferAttribute(new Float32Array(SMOKE_MAX * 3), 3);
const smokeLook = new THREE.InstancedBufferAttribute(new Float32Array(SMOKE_MAX * 4), 4); // rozmiar, krycie, obrót, ziarno
smokeCenter.setUsage(THREE.DynamicDrawUsage);
smokeLook.setUsage(THREE.DynamicDrawUsage);
smokeGeo.setAttribute('center', smokeCenter);
smokeGeo.setAttribute('look', smokeLook);
smokeGeo.instanceCount = 0;

const smoke = new THREE.Mesh(smokeGeo, new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexShader: `
    attribute vec3 center;
    attribute vec4 look;
    varying vec2 vPos;
    varying float vAlpha;
    varying float vSeed;
    void main() {
      vPos = position.xy * 2.0;
      vAlpha = look.y;
      vSeed = look.w;
      float c = cos(look.z), s = sin(look.z);
      vec4 mv = viewMatrix * vec4(center, 1.0); // kłąb zawsze przodem do kamery
      mv.xy += mat2(c, s, -s, c) * position.xy * look.x;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    varying vec2 vPos;
    varying float vAlpha;
    varying float vSeed;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
                 mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }
    void main() {
      vec2 p = vPos * 1.7 + vSeed * 40.0;
      float n = noise(p) * 0.65 + noise(p * 2.3) * 0.35;
      float puff = smoothstep(1.0, 0.15, length(vPos) + (n - 0.5) * 0.75) * smoothstep(1.0, 0.8, length(vPos));
      vec3 color = mix(vec3(0.46, 0.50, 0.58), vec3(0.80, 0.83, 0.90), n); // szary z chłodnym światłem księżyca
      gl_FragColor = vec4(color, puff * vAlpha);
    }`,
}));
smoke.frustumCulled = false;
smoke.renderOrder = 3;
scene.add(smoke);

const wheelSpot = new THREE.Vector3();
function addSmoke(strength) {
  for (const { steer, front } of carWheels) {
    if (front) continue; // dymią tylne opony
    const p = smokePuffs[nextPuff];
    nextPuff = (nextPuff + 1) % SMOKE_MAX;
    steer.getWorldPosition(wheelSpot);
    p.pos.set(
      wheelSpot.x + THREE.MathUtils.randFloatSpread(0.8),
      0.35,
      wheelSpot.z + THREE.MathUtils.randFloatSpread(0.8)
    );
    p.vel.copy(carVelocity).multiplyScalar(0.18);
    p.vel.x += THREE.MathUtils.randFloatSpread(2.4);
    p.vel.z += THREE.MathUtils.randFloatSpread(2.4);
    p.vel.y = THREE.MathUtils.randFloat(0.7, 1.9);
    p.age = 0;
    p.size = THREE.MathUtils.randFloat(0.75, 1.25) * (0.6 + 0.4 * strength);
    p.angle = Math.random() * Math.PI * 2;
    p.spin = THREE.MathUtils.randFloatSpread(1.6);
  }
}

function updateSmoke(dt) {
  let n = 0;
  smokePuffs.forEach((p, i) => {
    if (p.age >= SMOKE_LIFE) return;
    p.age += dt;
    const life = Math.min(p.age / SMOKE_LIFE, 1);
    p.vel.multiplyScalar(Math.exp(-1.6 * dt)); // powietrze hamuje dym
    p.pos.addScaledVector(p.vel, dt);
    const size = p.size * (1.3 + 5.2 * Math.sqrt(life));
    const alpha = 0.34 * Math.min(p.age / 0.12, 1) * (1 - life) ** 1.4;
    smokeCenter.setXYZ(n, p.pos.x, p.pos.y + size * 0.3, p.pos.z);
    smokeLook.setXYZW(n, size, alpha, p.angle + p.spin * p.age, (i % 37) / 37);
    n++;
  });
  smokeGeo.instanceCount = n;
  smokeCenter.needsUpdate = smokeLook.needsUpdate = true;
}

// ---------- Jazda ----------
const carVelocity = new THREE.Vector3();
const carFront = new THREE.Vector3(); // punkt trasy pod przednią osią
const carRear = new THREE.Vector3();  // punkt trasy pod tylną osią
const carTangent = new THREE.Vector3();
let carRoad = carCorners[0].start + carCorners[0].length; // start z miejsca, na początku przedniej prostej
let carSpeed = 0;
let carPush = 0;      // aktualne przyspieszenie (+) lub hamowanie (-)
let carBraking = false;
let carSlip = 0;      // o ile nadwozie jest zarzucone względem kierunku jazdy
let carSlipSpeed = 0;
let carSteer = 0;
let carRoll = 0;
let carPitch = 0;
let smokeTimer = 0;
let carRehearsal = false; // true = próbny przejazd do narysowania śladów opon

const onLap = (road) => ((road % CAR_LAP) + CAR_LAP) % CAR_LAP;
function roadAngle(road) {
  carTrack.getTangent(onLap(road) / CAR_LAP, carTangent);
  return Math.atan2(carTangent.x, carTangent.z);
}

function updateCar(dt) {
  if (!carGroup.parent || dt <= 0) return;
  const { damp, clamp, degToRad } = THREE.MathUtils;

  // W którym zakręcie jest (progress 0-1) i ile brakuje do następnego
  const corner = carCorners.find((c) => onLap(carRoad - c.start) < c.length);
  const progress = corner ? onLap(carRoad - corner.start) / corner.length : 0;
  let next = null;
  let toNext = Infinity;
  for (const c of carCorners) {
    const d = onLap(c.start - carRoad);
    if (c !== corner && d < toNext) { next = c; toNext = d; }
  }

  // Gaz i hamulec. Im szybciej jedzie, tym słabiej przyspiesza, jak prawdziwe auto.
  const gas = CAR_POWER * (1 - (carSpeed / CAR_TOP_SPEED) ** 2);
  const entry = next.drift ? DRIFT_ENTRY_SPEED : CAR_CORNER_SPEED;
  const needed = (carSpeed ** 2 - entry ** 2) / (2 * Math.max(toNext, 0.5)); // hamowanie potrzebne, żeby zdążyć zwolnić
  carBraking = needed > (carBraking ? 2 : 5);
  let pushGoal = gas;
  if (corner && progress < 0.6) pushGoal = clamp((CAR_CORNER_SPEED - carSpeed) * 2, -4, gas); // w zakręcie trzyma prędkość
  else if (carBraking) pushGoal = -clamp(needed * 1.2, 3, 12);
  carPush = damp(carPush, pushGoal, pushGoal < carPush || carPush < 0 ? 6 : 2, dt); // gaz dodaje stopniowo
  carSpeed = Math.max(carSpeed + carPush * dt, 0);
  carRoad = onLap(carRoad + carSpeed * dt);

  // Obie osie jadą po trasie, więc nadwozie skręca płynnie
  const half = carWheelBase / 2;
  carTrack.getPoint(onLap(carRoad + half) / CAR_LAP, carFront);
  carTrack.getPoint(onLap(carRoad - half) / CAR_LAP, carRear);
  const heading = Math.atan2(carFront.x - carRear.x, carFront.z - carRear.z);
  const bend = roadAngle(carRoad + half) - roadAngle(carRoad - half);
  const curve = Math.atan2(Math.sin(bend), Math.cos(bend)) / carWheelBase; // jak ciasno skręca, + = w lewo

  // Drift działa jak sprężyna: tył ucieka na zewnątrz, a na wyjściu auto
  // lekko zakołysze w drugą stronę i się prostuje
  const fullSlip = degToRad(DRIFT_ANGLE);
  const sliding = corner?.drift && progress > 0.08 && progress < 0.72;
  const slipGoal = sliding ? fullSlip * corner.turn : 0;
  const spring = sliding ? 3.6 : 2.7; // powrót jest wolniejszy niż wejście w drift
  const damping = sliding ? 1 : DRIFT_SWAY;
  carSlipSpeed += (spring * spring * (slipGoal - carSlip) - 2 * damping * spring * carSlipSpeed) * dt;
  carSlip += carSlipSpeed * dt;
  const turn = Math.sign(curve) || 1;
  const drift = fullSlip ? clamp((carSlip * turn) / fullSlip, 0, 1) : 0;

  // Zarzuca tyłem, przód zostaje na trasie
  const swing = Math.sin(carSlip) * half;
  carGroup.rotation.y = heading + carSlip;
  carGroup.position.set(
    (carFront.x + carRear.x) / 2 - Math.cos(heading) * swing,
    0,
    (carFront.z + carRear.z) / 2 + Math.sin(heading) * swing
  );
  carVelocity.set(Math.sin(heading), 0, Math.cos(heading)).multiplyScalar(carSpeed);

  // Nadwozie: przechył na zewnątrz zakrętu, przysiad przy gazie, nurkowanie przy hamowaniu
  carRoll = damp(carRoll, clamp(carSpeed ** 2 * curve * 0.006 + carSlipSpeed * 0.025, -0.09, 0.09), 6, dt);
  carPitch = damp(carPitch, clamp(-carPush * 0.004, -0.03, 0.04), 6, dt);
  carBody.rotation.set(carPitch, 0, carRoll);

  // Koła: przednie skręcają w tę samą stronę co auto, tylne w drifcie buksują
  const steerGoal = Math.atan(carWheelBase * curve) * (1 + 0.35 * drift);
  carSteer = damp(carSteer, clamp(steerGoal, -0.6, 0.6), 7, dt);
  for (const { steer, spin, front } of carWheels) {
    if (front) steer.rotation.y = carSteer;
    spin.rotation.x += (carSpeed / carWheelRadius) * (front ? 1 : 1 + drift) * dt;
  }

  updateCarLights(dt);

  // Dym
  if (drift > 0.3 && SMOKE_AMOUNT > 0 && !carRehearsal) {
    carGroup.updateMatrixWorld(true);
    smokeTimer += dt * 36 * SMOKE_AMOUNT * drift;
    for (; smokeTimer >= 1; smokeTimer--) addSmoke(drift);
  }
}

// ---------- Ślady opon i wytarta podłoga w miejscach driftu ----------
// Przy wczytaniu Golf przejeżdża trasę "na próbę" i po torze jego kół
// rysowane są ślady z kilku przejazdów. Zmiana trasy lub driftu sama je przesunie.
const MARK_PASSES = 4; // z ilu przejazdów są ślady

function rehearseLap() {
  const samples = [];
  const start = carRoad;
  carRehearsal = true;
  let driven = 0;
  for (let i = 0; i < 12000 && driven < CAR_LAP * 2; i++) {
    const before = carRoad;
    updateCar(1 / 60);
    driven += onLap(carRoad - before);
    if (driven < CAR_LAP) continue; // pierwsze okrążenie to rozpędzanie się z miejsca
    const heading = carGroup.rotation.y - carSlip;
    const swing = Math.sin(carSlip) * carWheelBase / 2;
    samples.push({
      road: carRoad,
      heading,
      slip: carSlip,
      x: carGroup.position.x + Math.cos(heading) * swing, // punkt na trasie, bez zarzucenia
      z: carGroup.position.z - Math.sin(heading) * swing,
    });
  }
  carRehearsal = false;
  carRoad = start;
  carSpeed = carPush = carSlip = carSlipSpeed = carSteer = carRoll = carPitch = carBrakeGlow = 0;
  carBraking = false;
  return samples;
}

function markMaterial(color, tire) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -4,
    uniforms: { color: { value: new THREE.Color(color) } },
    vertexShader: `
      attribute vec4 mark; // w poprzek (-1..1), wzdłuż, siła, ziarno
      varying vec4 vMark;
      void main() {
        vMark = mark;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 color;
      varying vec4 vMark;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
                   mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        float u = vMark.x, along = vMark.y, seed = vMark.w * 57.0;
        float patches = smoothstep(0.2, 0.7, noise(vec2(along * 0.4, seed)));      // miejscami bardziej starte
        float streaks = noise(vec2(u * 6.0 + seed, along * 0.3));                  // smugi wzdłuż śladu
        ${tire ? `
        float edge = smoothstep(1.0, 0.6, abs(u) + (noise(vec2(along * 2.0, seed + 9.0)) - 0.5) * 0.35);
        float groove = 1.0 - 0.35 * smoothstep(0.16, 0.0, abs(abs(u) - 0.35));     // rowki bieżnika
        float a = edge * groove * mix(0.45, 1.0, streaks) * mix(0.4, 1.0, patches);
        ` : `
        float grain = noise(vec2(u * 26.0 + seed, along * 0.7));                   // drobne rysy
        float edge = smoothstep(1.0, 0.2, abs(u));
        float a = edge * mix(0.35, 1.0, patches) * mix(0.3, 1.0, grain * streaks * 1.6);
        `}
        gl_FragColor = vec4(color, clamp(a * vMark.z, 0.0, 0.92));
      }`,
  });
}

// Wstęga leżąca na podłodze; points: { x, z, width, power }
function addRibbon(data, points, seed) {
  let along = 0;
  points.forEach((p, i) => {
    const a = points[Math.max(i - 1, 0)];
    const b = points[Math.min(i + 1, points.length - 1)];
    const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const nx = -(b.z - a.z) / length;
    const nz = (b.x - a.x) / length;
    if (i) along += Math.hypot(p.x - points[i - 1].x, p.z - points[i - 1].z);
    for (const side of [-1, 1]) {
      data.position.push(p.x + nx * side * p.width / 2, 0.01, p.z + nz * side * p.width / 2);
      data.mark.push(side, along, p.power, seed);
    }
    if (i) {
      const n = data.position.length / 3;
      data.index.push(n - 4, n - 3, n - 2, n - 3, n - 1, n - 2);
    }
  });
}

function addMarkMesh(data, material, order) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(data.position, 3));
  geo.setAttribute('mark', new THREE.Float32BufferAttribute(data.mark, 4));
  geo.setIndex(data.index);
  const mesh = new THREE.Mesh(geo, material);
  mesh.renderOrder = order;
  scene.add(mesh);
}

function addTireMarks() {
  const { smoothstep, randFloat, randFloatSpread } = THREE.MathUtils;
  const lap = rehearseLap();
  const fullSlip = THREE.MathUtils.degToRad(DRIFT_ANGLE) || 1;
  const empty = () => ({ position: [], mark: [], index: [] });
  const tires = empty();
  const worn = empty();

  // Ślad jest tylko tam, gdzie auto naprawdę sunie bokiem: 0 = jedzie prosto, 1 = pełny drift
  const slideAt = (slip) => smoothstep(Math.abs(slip) / fullSlip, 0.3, 0.85);

  for (const corner of carCorners) {
    if (!corner.drift) continue; // zwykłe zakręty zostają czyste
    const before = 2;
    const after = 6;
    const total = before + corner.length + after;
    const part = [];
    for (const s of lap) {
      const at = onLap(s.road - corner.start + before);
      if (at < total) part.push({ ...s, at });
    }
    part.sort((a, b) => a.at - b.at);
    const path = part.filter((s, i) => i % 3 === 0);

    // Szeroki, lekko wytarty pas podłogi
    addRibbon(worn, path.map((s) => ({
      x: s.x - Math.cos(s.heading) * Math.sin(s.slip) * 2,
      z: s.z + Math.sin(s.heading) * Math.sin(s.slip) * 2,
      width: 7.5 + 4 * Math.abs(Math.sin(s.slip)),
      power: 0.16 * TIRE_MARKS * slideAt(s.slip),
    })), Math.random());

    for (let pass = 0; pass < MARK_PASSES; pass++) {
      // Pierwszy przejazd idealnie po torze Golfa, kolejne trochę obok
      const offset = pass ? randFloatSpread(1.8) : 0;
      const drift = pass ? randFloat(0.7, 1.2) : 1;
      const strength = pass ? randFloat(0.3, 0.8) : 0.9;
      for (const { steer, front } of carWheels) {
        const seed = Math.random();
        addRibbon(tires, path.map((s) => {
          const slip = s.slip * drift;
          const angle = s.heading + slip;
          const swing = Math.sin(slip) * carWheelBase / 2 + offset;
          const cx = s.x - Math.cos(s.heading) * swing;
          const cz = s.z + Math.sin(s.heading) * swing;
          const { x, z } = steer.position;
          const power = (front ? 0.22 : 0.8) * slideAt(s.slip); // najmocniej trą tylne opony
          return {
            x: cx + Math.cos(angle) * x + Math.sin(angle) * z,
            z: cz - Math.sin(angle) * x + Math.cos(angle) * z,
            width: 0.5 * (1 + (front ? 0.4 : 0.9) * Math.sin(Math.abs(slip))),
            power: power * strength * TIRE_MARKS,
          };
        }), seed);
      }
    }
  }
  addMarkMesh(worn, markMaterial(0x8d857a, false), 1);
  addMarkMesh(tires, markMaterial(0x050505, true), 2);
}

// ---------- Magiczny miecz: trzymak i aura ----------
const SWORD_FILE = 'Miecz.glb';

// ------ Ustawienia miecza (zmieniaj śmiało) ------
const SWORD_SCALE = 1.5;     // półtorak, więc półtora raza większy :)
const SWORD_TILT = 28;       // nachylenie na stojaku (stopnie)
const AURA_SIZE = 0.38;      // grubość aury
const AURA_POWER = 1;        // siła aury
const AURA_DEEP = 0x1e62ff;  // kolor aury na zewnątrz
const AURA_LIGHT = 0x8fdcff; // kolor aury przy ostrzu
const MAGIC_NEAR = 12;       // bliżej niż tyle: pełny efekt i dźwięk
const MAGIC_FAR = 30;        // dalej niż tyle: cisza
const MAGIC_VOLUME = 0.5;    // głośność dźwięku aury względem suwaka
const MAGIC_FADE_IN = 0.4;   // jak szybko dźwięk narasta przy zbliżaniu
const MAGIC_FADE_OUT = 1.3;  // jak powoli cichnie przy oddalaniu (więcej = dłużej)

const AURA_LAYERS = 7;
const auraUniforms = {
  time: { value: 0 },
  power: { value: 0 },
  size: { value: AURA_SIZE },
  deep: { value: new THREE.Color(AURA_DEEP) },
  light: { value: new THREE.Color(AURA_LIGHT) },
};
let swordPivot = null;
let swordLight = null;
let magicLevel = 0; // 0 = kamera daleko, 1 = kamera przy mieczu
const swordCenter = new THREE.Vector3();

function setupSword(model) {
  const sword = model.getObjectByName('Plane017'); // miecz bez podestu
  const tilt = THREE.MathUtils.degToRad(SWORD_TILT);

  // Środek i wierzch podestu oraz miejsca podparcia (współrzędne z Blendera)
  const cx = 0.18, cz = -0.12, top = 0.82;
  const half = 0.42;      // odległość widełek od środka
  const gripY = 2.05;     // wysokość wyższego podparcia

  // Punkt obrotu leży na ostrzu, tuż pod jelcem
  swordPivot = new THREE.Group();
  swordPivot.position.set(cx + half, gripY, cz);
  swordPivot.rotation.z = tilt - Math.PI / 2;
  swordPivot.scale.setScalar(SWORD_SCALE);
  sword.position.sub(new THREE.Vector3(0.181, 1.8, -0.121));
  swordPivot.add(sword);
  model.add(swordPivot);

  buildStand(model, { cx, cz, top, half, gripY, tilt });
  buildAura(sword);

  swordLight = new THREE.PointLight(0x4a9bff, 0, 16, 1.6);
  swordLight.position.set(cx - 0.8, 1.5, cz + 0.7);
  model.add(swordLight);
}

function buildStand(model, { cx, cz, top, half, gripY, tilt }) {
  const metal = new THREE.MeshStandardMaterial({
    color: 0x8a6a35, metalness: 0.35, roughness: 0.5, flatShading: true,
  });
  const add = (geo, parent, x, y, z) => {
    const m = new THREE.Mesh(geo, metal);
    m.position.set(x, y, z);
    parent.add(m);
  };

  add(new THREE.BoxGeometry(half * 2 + 0.26, 0.05, 0.26), model, cx, top + 0.025, cz);

  for (const side of [-1, 1]) {
    const x = cx + side * half;
    const bladeY = gripY + (side - 1) * half * Math.tan(tilt);
    const width = side === 1 ? 0.058 : 0.052; // połowa szerokości ostrza

    // Widełki nachylone tak samo jak miecz
    const fork = new THREE.Group();
    fork.position.set(x, bladeY, cz);
    fork.rotation.z = tilt;
    const floorY = -width * SWORD_SCALE - 0.025;
    add(new THREE.BoxGeometry(0.11, 0.05, 0.17), fork, 0, floorY, 0);
    add(new THREE.BoxGeometry(0.11, 0.17, 0.035), fork, 0, floorY + 0.07, 0.067);
    add(new THREE.BoxGeometry(0.11, 0.17, 0.035), fork, 0, floorY + 0.07, -0.067);
    model.add(fork);

    const postTop = bladeY + floorY;
    const height = postTop - top;
    add(new THREE.CylinderGeometry(0.035, 0.055, height, 6), model, x, top + height / 2, cz);
    add(new THREE.CylinderGeometry(0.075, 0.095, 0.08, 6), model, x, top + 0.09, cz);
  }
}

// Aura: kilka coraz większych, przezroczystych kapsuł z płynącym szumem (jak płomień)
function buildAura(sword) {
  // Wymiary z Blendera: ostrze leży wzdłuż osi Z, od czubka (-2.54) do jelca (2.35)
  const geo = new THREE.CapsuleGeometry(0.1, 4.7, 10, 24, 48).rotateX(Math.PI / 2).translate(0, 0, -0.1);
  for (let i = 0; i < AURA_LAYERS; i++) {
    const shell = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: {
        ...auraUniforms,
        layer: { value: (i + 1) / AURA_LAYERS },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform float layer, size, time;
        varying vec3 vWorld, vNormal, vView; varying float vAlong;
        void main() {
          vec3 p = position + normal * layer * size;
          vAlong = p.z;
          vec4 w = modelMatrix * vec4(p, 1.0);
          // płomień faluje i ciągnie się do góry
          w.y += layer * layer * (0.16 + 0.12 * sin(w.x * 2.6 + time * 3.1));
          vWorld = w.xyz;
          vNormal = mat3(modelMatrix) * normal;
          vView = cameraPosition - w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `
        uniform float layer, time, power; uniform vec3 deep, light;
        varying vec3 vWorld, vNormal, vView; varying float vAlong;
        float hash(vec3 p) {
          p = fract(p * 0.3183 + 0.1); p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float noise(vec3 x) {
          vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
                mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        void main() {
          float soft = pow(abs(dot(normalize(vNormal), normalize(vView))), 1.6); // miękki brzeg
          vec3 q = vWorld * vec3(2.6, 1.5, 2.6) - vec3(0.0, time * 1.6, 0.0);
          float n = noise(q) * 0.6 + noise(q * 2.4 + 7.0) * 0.4;
          float flame = smoothstep(layer * 0.5, layer * 0.5 + 0.4, n);
          float shine = pow(0.5 + 0.5 * sin(vAlong * 1.3 + time * 2.2), 10.0); // błysk biegnący po mieczu
          float blade = 1.0 - smoothstep(2.15, 2.4, vAlong); // aura gaśnie przed jelcem
          float a = blade * soft * flame * (0.1 + 0.09 * layer + 0.13 * shine) * power;
          gl_FragColor = vec4(mix(light, deep, clamp(layer * 1.7 - 0.1, 0.0, 1.0)), a);
        }`,
    }));
    shell.frustumCulled = false;
    shell.raycast = () => {};
    sword.add(shell);
  }
}

function updateSword(t) {
  if (!swordPivot) return;
  swordPivot.getWorldPosition(swordCenter);
  const distance = camera.position.distanceTo(swordCenter);
  magicLevel = 1 - THREE.MathUtils.smoothstep(distance, MAGIC_NEAR, MAGIC_FAR);

  const pulse = 1 + 0.12 * Math.sin(t * 2.1) + 0.06 * Math.sin(t * 5.3);
  const strength = AURA_POWER * (0.7 + 0.3 * magicLevel) * pulse; // z bliska mocniej
  auraUniforms.time.value = t;
  auraUniforms.power.value = strength;
  swordLight.intensity = 22 * strength;
  updateMagicSound();
}

// ---------- Odległy napis w tle ----------
const NAME_TEXT = 'Your new Excalibur for your team';
const NAME_SIZE = 168;               // wielkość liter
const NAME_COLOR = '#dfe3ee';        // kolor liter
const NAME_OUTLINE = '#02040c';      // ciemny obrys, dzięki któremu krawędzie są ostre
const NAME_OUTLINE_WIDTH = 16;       // grubość obrysu

const nameCanvas = document.createElement('canvas');
nameCanvas.width = 4096; // duża rozdzielczość = ostre krawędzie
nameCanvas.height = 512;
const nctx = nameCanvas.getContext('2d');
nctx.textAlign = 'center';
nctx.textBaseline = 'middle';
nctx.lineJoin = 'round';
let nameSize = NAME_SIZE;
do { // za długi tekst sam się zmniejszy
  nctx.font = `bold ${nameSize}px system-ui, sans-serif`;
  nameSize -= 4;
} while (nctx.measureText(NAME_TEXT).width > nameCanvas.width * 0.96 && nameSize > 20);
nctx.strokeStyle = NAME_OUTLINE;
nctx.lineWidth = NAME_OUTLINE_WIDTH;
nctx.strokeText(NAME_TEXT, nameCanvas.width / 2, nameCanvas.height / 2);
nctx.fillStyle = NAME_COLOR;
nctx.fillText(NAME_TEXT, nameCanvas.width / 2, nameCanvas.height / 2);

const nameTexture = new THREE.CanvasTexture(nameCanvas);
nameTexture.colorSpace = THREE.SRGBColorSpace;
nameTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
const namePlane = new THREE.Mesh(
  new THREE.PlaneGeometry(260, 32.5),
  new THREE.MeshBasicMaterial({ map: nameTexture, transparent: true, depthWrite: false, fog: false }) // bez mgły, żeby nie bladł
);
namePlane.position.set(0, 65, -180); // daleko za wodą, wysoko

scene.add(namePlane);
// ---------- Stosiki zdjęć: gry QA (nad napisem) i certyfikaty (pod napisem) ----------
// Klik w stosik rozkłada zdjęcia i przybliża kamerę, klik w zdjęcie pokazuje jego opis.
// TUTAJ WPISUJE TEKSTY. Każda linijka jest nieobowiązkowa:
//   role = kim byłem (duże, złote), role2 = druga rola, link = adres, który otwiera klik w role2,
//   dates = lata, desc = dopisek na dole, music = plik z public/music, który gra cicho w zbliżeniu,
//   musicBy = autor tej muzyki (mały podpis pod tytułem)
const screenshots = [
  {
    file: 'cod6-web.jpg', title: 'Call of Duty: Black Ops 6',
    music: 'game-cod6.mp3', musicBy: 'Jack Wall',
    role: 'QA Assistant Team Leader',
    dates: '2023 – 2024',
    desc: 'With post-release support afterwards',
  },
  {
    file: 'light.jpg', title: '007 First Light',
    music: 'game-firstlight.mp3', musicBy: 'The Flight',
    role: 'Senior Game QA Tester',
    role2: 'Mission Owner of the final chapter',
    dates: '2025 – 2026',
    desc: 'With post-release support afterwards',
  },
  {
    file: 'mw3.jpg', title: 'Call of Duty: Modern Warfare III',
    music: 'game-mw3.mp3', musicBy: 'Walter Mair',
    role: 'QA Assistant Team Leader',
    dates: '2023',
    desc: 'With post-release support afterwards',
  },
  {
    file: 'lethal.jpg', title: 'Lethal Company',
    music: 'game-lethal.mp3', musicBy: 'Zeekerss',
    role: 'Mod Creator',
    role2: 'Cruiser GT, my own published mod',
    link: 'https://thunderstore.io/c/lethal-company/p/MeOnly/Cruiser_GT/', // robi z role2 klikalny link
    dates: 'December 2026',
    desc: 'Personal project: my real car turned into a drivable in-game vehicle',
  },
];
const certificates = [
  { file: 'certyfikat.jpg', title: 'Creating 3D models for games – Blender', dates: 'Skvot, October 2026' },
  { file: 'certyfikat2.jpg', title: 'Narrative Designer', dates: 'Skvot, April 2024' },
  { file: 'certyfikat3.jpg', title: 'Complete Blender Creator: 3D Modelling', dates: 'Udemy, December 2026' },
];

// Ustawienia stosików (zmieniaj śmiało)
const gamesStack = {
  items: screenshots,
  width: 65, height: 35.5, // rozmiar zdjęcia w scenie
  y: 95,          // wysokość nad wodą
  stackX: 22,     // o ile kolejne zdjęcie wystaje w prawo
  stackY: 1.8,    // o ile kolejne zdjęcie wystaje w dół
  spacing: 72,    // odstęp po rozłożeniu
  spacingY: 40,   // odstęp po rozłożeniu na telefonie (tam są jedno pod drugim)
  closeUp: 0.62,  // jaką część wysokości okna zajmuje zdjęcie w zbliżeniu
  glowStacked: 0, // poświata na stosiku (0 = brak, 1 = pełna)
  glowOpen: 1,    // poświata po rozłożeniu
};
const certsStack = {
  items: certificates,
  width: 75, height: 53,
  y: 30,
  stackX: 26,
  stackY: 1.4,
  spacing: 88,
  spacingY: 60,
  closeUp: 0.64,
  glowStacked: 0.6,
  glowOpen: 1,
};
const STACK_Z = -180;    // ta sama głębokość co napis
const STACK_HOVER = 1.15; // jak bardzo stosik się rozchyla po najechaniu myszką
const STACK_PHONE = 0.55; // na telefonie stosik jest ciaśniejszy, żeby zmieścił się w oknie
const STACK_SPEED = 6;   // tempo rozkładania
const CARD_FRAME = 0.35; // grubość jasnej ramki, żeby zdjęcia się nie zlewały

const stacks = [gamesStack, certsStack];
let openStack = null;  // który stosik jest rozłożony
let hoverStack = null; // nad którym stosikiem jest myszka
let currentCard = -1;  // które zdjęcie jest w zbliżeniu
const isPhone = () => camera.aspect < 1; // okno wyższe niż szersze

// Gdzie ma być zdjęcie nr i
function cardSpot(stack, i, out) {
  const last = stack.items.length - 1;
  if (stack === openStack && isPhone()) return out.set(0, stack.y + (last - i) * stack.spacingY, STACK_Z);
  if (stack === openStack) return out.set((i - last / 2) * stack.spacing, stack.y, STACK_Z);
  const spread = (stack === hoverStack ? STACK_HOVER : 1) * (isPhone() ? STACK_PHONE : 1);
  return out.set((i - last / 2) * stack.stackX * spread, stack.y - i * stack.stackY, STACK_Z - i * 0.6);
}

stacks.forEach((stack) => {
  stack.cards = stack.items.map((item, i) => {
    const card = new THREE.Group();
    card.userData.card = i;
    card.userData.stack = stack;
    cardSpot(stack, i, card.position);
    scene.add(card);

    new THREE.TextureLoader().load(`/images/${item.file}`, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy(); // maksymalna ostrość tekstu
      // Certyfikaty mają prawdziwe proporcje obrazka, żeby tekst się nie rozciągnął
      const height = stack === certsStack ? stack.width * tex.image.height / tex.image.width : stack.height;

      const frame = new THREE.Mesh(
        new THREE.PlaneGeometry(stack.width + CARD_FRAME * 2, height + CARD_FRAME * 2),
        new THREE.MeshBasicMaterial({ color: 0x9aa3b5 })
      );
      frame.position.z = -0.2;
      const photo = new THREE.Mesh(
        new THREE.PlaneGeometry(stack.width, height),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      card.add(frame, photo);

      const glow = addGlow(new THREE.Vector3(0, 0, -3), stack.width, height, i * 2.6, card); // za całym stosikiem
      glow.raycast = () => {}; // poświata nie łapie kliknięć
      card.userData.glow = glow.material.uniforms.strength;
      card.userData.glow.value = stack.glowStacked;
    });
    return card;
  });
});

const cardGoal = new THREE.Vector3();
function updateCards(dt) {
  const k = 1 - Math.exp(-dt * STACK_SPEED);
  stacks.forEach((stack) => stack.cards.forEach((card, i) => {
    card.position.lerp(cardSpot(stack, i, cardGoal), k);
    card.visible = !(isPhone() && openStack && openStack !== stack); // na telefonie drugi stosik nie zasłania
    const glow = card.userData.glow;
    if (glow) glow.value += ((stack === openStack ? stack.glowOpen : stack.glowStacked) - glow.value) * k * 0.5;
  }));
  // Napis znika, gdy wchodziłby na zdjęcia albo pod opis
  const hideName = currentCard >= 0 || (isPhone() && openStack);
  namePlane.material.opacity += ((hideName ? 0 : 1) - namePlane.material.opacity) * k;
}

// ------ Ustawienia złotych promieni za zdjęciami (zmieniaj śmiało) ------
const GLOW_COLOR = 0xffbc65; // złoto wyciągnięte ze zdjęcia First Light
const GLOW_POWER = 0.2;      // siła promieni
const GLOW_SIZE = 32;        // jak daleko sięgają
const GLOW_RAYS = 0.8;       // wyrazistość promieni (0 = gładka poświata)
const GLOW_SPEED = 1.5;      // tempo pulsowania
const GLOW_PULSE = 0.45;     // jak mocno pulsują (0 = świecą stale)
const glowTime = { value: 0 };

function addGlow(position, width, height, phase, parent = scene) {
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(width + GLOW_SIZE * 2, height + GLOW_SIZE * 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        time: glowTime,
        color: { value: new THREE.Color().setHex(GLOW_COLOR, THREE.LinearSRGBColorSpace) },
        phase: { value: phase },
        strength: { value: 1 },
        photo: { value: new THREE.Vector2(width / 2, height / 2) },
      },
      vertexShader: `
        varying vec2 vPos;
        void main() {
          vPos = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float time, phase, strength; uniform vec3 color; uniform vec2 photo; varying vec2 vPos;
        float hash(vec3 p) {
          p = fract(p * 0.3183 + 0.1); p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float noise(vec3 x) {
          vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
                mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        void main() {
          float pulse = 0.5 + 0.5 * sin(time * ${GLOW_SPEED.toFixed(2)} + phase);
          vec2 e = max(abs(vPos) - photo, 0.0);
          e.y *= 1.65; // w pionie krócej, żeby nie wchodziły na napis i zdjęcia
          float d = length(e) / ${GLOW_SIZE.toFixed(2)}; // 0 przy certyfikacie, 1 na końcu

          // Promienie: szum zależny tylko od kierunku, powoli płynący w czasie
          vec2 dir = normalize(vPos * vec2(0.75, 1.0));
          float rays = noise(vec3(dir * 6.0, time * 0.22 + phase)) * 0.6
                     + noise(vec3(dir * 15.0, time * 0.35 - phase)) * 0.4;
          rays = smoothstep(0.28, 0.78, rays);

          float soft = exp(-d * 6.5) * 0.7;                                   // delikatna poświata przy krawędzi
          float beam = exp(-d * mix(3.8, 2.3, pulse)) * rays;                 // promienie, dłuższe przy każdym pulsie
          float fade = mix(exp(-d * 3.0), soft + beam, ${GLOW_RAYS.toFixed(2)}) * (1.0 - smoothstep(0.45, 1.0, d));
          float power = ${GLOW_POWER.toFixed(2)} * (1.0 - ${GLOW_PULSE.toFixed(2)} * (1.0 - pulse));
          gl_FragColor = vec4(color, fade * power * strength);
        }`,
    })
  );
  glow.position.copy(position);
  parent.add(glow);
  return glow;
}

// ---------- Płynny przelot kamery ----------
const goalPos = new THREE.Vector3();
const goalTarget = new THREE.Vector3();
let flying = false;
let current = -1;

function showPanel(visible) {
  panel.style.opacity = visible ? 1 : 0;
  panel.inert = !visible; // w schowanym panelu nie da się kliknąć linku
}

function showOverview() {
  current = -1;
  currentCard = -1;
  const width = Math.max(projects.length * SPACING, 80);
  goalPos.set(0, width * 0.2, width * 0.9);
  goalTarget.set(0, MODEL_SIZE * 0.8, 0);
  flying = true;
  showPanel(false);
}

function focusOn(i) {
  const g = groups[i];
  if (!g) return;
  current = i;
  currentCard = -1;
  openStack = null; // oglądamy model, więc zdjęcia wracają na stosik
  goalTarget.set(g.position.x, MODEL_SIZE * 0.35, g.position.z);
  goalPos.set(g.position.x + MODEL_SIZE * 0.35, MODEL_SIZE * 0.5, g.position.z + MODEL_SIZE * 1.1);
  if (g.rotation.y) { // obrócony model: kamera podlatuje dokładnie od przodu
    goalPos.x = g.position.x + Math.sin(g.rotation.y) * MODEL_SIZE * 1.15;
    goalPos.z = g.position.z + Math.cos(g.rotation.y) * MODEL_SIZE * 1.15;
  }
  flying = true;
  panel.innerHTML = `<h2>${g.userData.project.title}</h2>
                     <p>${g.userData.project.desc}</p>`;
  showPanel(g.userData.project.title || g.userData.project.desc); // bez tekstu nie ma ramki
}

// Przelot przed zdjęcia: (x, y) to punkt na środku ekranu, distance to odległość od zdjęć
function flyToCards(x, y, distance) {
  goalPos.set(x, y + distance * 0.03, STACK_Z + distance);
  const ahead = Math.min(distance, 100); // punkt obrotu kamery bliżej niż zdjęcia, bo controls.maxDistance to 130
  goalTarget.set(x, goalPos.y - ahead * 0.03, goalPos.z - ahead);
  flying = true;
}
// Z jakiej odległości prostokąt width x height zajmie podaną część okna
function fitDistance(width, height, partX, partY) {
  const view = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); // ile sceny widać z odległości 1
  return Math.max(height / partY / view, width / partX / (view * camera.aspect));
}

// Cały rozłożony stosik na środku ekranu
function showStack(stack) {
  current = -1;
  currentCard = -1;
  openStack = stack;
  const last = stack.items.length - 1;
  if (isPhone()) {
    const distance = fitDistance(stack.width, last * stack.spacingY + stack.height, 0.9, 0.7);
    flyToCards(0, stack.y + last * stack.spacingY / 2, distance);
  } else {
    flyToCards(0, stack.y, fitDistance(last * stack.spacing + stack.width, stack.height, 0.92, 0.6));
  }
  showPanel(false);
}

// Zdjęcia wracają na stosik, kamera do całej sceny
function closeStack() {
  openStack = null;
  showOverview();
}

// Zbliżenie na jedno zdjęcie z opisem
function focusCard(stack, i) {
  current = -1;
  currentCard = i;
  openStack = stack;
  playGameMusic(stack.items[i].music);
  const spot = cardSpot(stack, i, new THREE.Vector3());
  const distance = fitDistance(stack.width, stack.height, 0.92, stack.closeUp);
  flyToCards(spot.x, spot.y - distance * 0.06, distance); // zdjęcie trochę wyżej, na dole miejsce na opis
  const { title, role, role2, link, dates, desc, musicBy } = stack.items[i];
  panel.innerHTML = `
    <h2>${title}</h2>
    ${musicBy ? `<div class="music-by">Music by ${musicBy}</div>` : ''}
    ${role ? `<div class="role">${role}</div>` : ''}
    ${role2 ? `<div class="role second">${link
      ? `<a href="${link}" target="_blank" rel="noopener">${role2}&nbsp;↗</a>` : role2}</div>` : ''}
    ${dates ? `<div class="dates">${dates}</div>` : ''}
    ${desc ? `<p>${desc}</p>` : ''}`;
  showPanel(true);
}

controls.addEventListener('start', () => { flying = false; });

showOverview();
camera.position.copy(goalPos).add(new THREE.Vector3(0, 6, 10)); // wlot na starcie

// ---------- Klikanie w modele ----------
const visibleCards = () => stacks.flatMap((stack) => stack.cards).filter((card) => card.visible);
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downX = 0, downY = 0;

renderer.domElement.addEventListener('pointerdown', (e) => { downX = e.clientX; downY = e.clientY; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) return; // to było przeciąganie
  pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects([...groups.filter(Boolean), ...visibleCards()], true);
  if (!hits.length) { // klik obok
    if (currentCard >= 0) showStack(openStack); // ze zbliżenia wracamy do wszystkich zdjęć
    else if (openStack) closeStack();           // a od zdjęć do całej sceny
    return;
  }
  let obj = hits[0].object;
  while (obj && obj.userData.index === undefined && obj.userData.card === undefined) obj = obj.parent;
  if (!obj) return;
  if (obj.userData.card === undefined) focusOn(obj.userData.index);
  else if (obj.userData.stack === openStack) focusCard(openStack, obj.userData.card);
  else showStack(obj.userData.stack);
});
// Myszka nad zdjęciami: łapka, a stosik lekko się rozchyla
renderer.domElement.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || e.buttons) return;
  pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  let hit = raycaster.intersectObjects(visibleCards(), true)[0]?.object;
  while (hit && !hit.userData.stack) hit = hit.parent;
  hoverStack = hit ? hit.userData.stack : null;
  renderer.domElement.style.cursor = hoverStack ? 'pointer' : '';
});
// ---------- Klawiatura ----------
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (currentCard >= 0) showStack(openStack); // pierwszy Esc wraca do wszystkich zdjęć, drugi składa stosik
    else closeStack();
  }
  const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  if (!step) return;
  const count = openStack ? openStack.items.length : 0;
  if (currentCard >= 0) focusCard(openStack, (currentCard + step + count) % count);
  else if (openStack) focusCard(openStack, step > 0 ? 0 : count - 1);
  else if (step > 0) focusOn((current + 1) % projects.length);
  else focusOn((current - 1 + projects.length) % projects.length);
});

// ---------- Resize i pętla ----------
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  if (openStack) currentCard >= 0 ? focusCard(openStack, currentCard) : showStack(openStack); // np. obrócony telefon
});

let lastTime = performance.now() / 1000;
renderer.setAnimationLoop(() => {
  const now = performance.now() / 1000;
  const dt = Math.min(now - lastTime, 0.1); // bez skoku po powrocie do karty
  lastTime = now;

  animateWater(now);
  updatePlane(now, dt);
  updateBullets(dt);
  updateCar(dt);
  updateSmoke(dt);
  updateSword(now);
  updateCards(dt);
  updateGameMusic(dt);
  updateMusicPanel();
  glowTime.value = now;
  stars.rotation.y += dt * 0.001; // ledwo widoczny ruch gwiazd

  if (flying) {
    camera.position.lerp(goalPos, 0.06);
    controls.target.lerp(goalTarget, 0.06);
    if (camera.position.distanceTo(goalPos) < 0.01) flying = false;
  }
  controls.update();
  updateMoon(now);
  renderer.render(scene, camera);
});

// ---------- Muzyka ----------
const MUSIC_CREDIT = 'Music: Marcin Przybyłowicz';

const audio = new Audio();
audio.preload = 'none'; // muzyka nie zabiera łącza modelom, pobiera się dopiero po wczytaniu strony
audio.src = '/music/VillageMusic.mp3';
audio.loop = true;

const MUSIC_LEVEL = 0.8; // głośność samej muzyki: 0.8 = 20% ciszej
let volume = 0.25;       // głośność ogólna (suwak), wspólna dla muzyki i efektów
let duck = 1;            // 1 = Village Music normalnie, mniej = ściszona pod muzyką gry
const applyMusicVolume = () => { audio.volume = volume * MUSIC_LEVEL * duck; };
applyMusicVolume();

const musicBox = document.createElement('div');
musicBox.className = 'music-panel';
musicBox.innerHTML = `
  <button id="music-btn" type="button"></button>
  <span>${MUSIC_CREDIT}</span>
  <input id="vol-slider" type="range" min="0" max="1" step="0.01" value="${volume}" aria-label="Volume">`;
document.body.appendChild(musicBox);

const musicBtn = document.getElementById('music-btn');
const volSlider = document.getElementById('vol-slider');

const PLAY_ICON = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 0l10 6-10 6z"/></svg>';
const PAUSE_ICON = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1 0h3.5v12H1zM7.5 0H11v12H7.5z"/></svg>';
function showMusicState(playing) {
  musicBtn.innerHTML = playing ? PAUSE_ICON : PLAY_ICON;
  musicBtn.setAttribute('aria-label', playing ? 'Pause music' : 'Play music');
}
function showVolume() {
  volSlider.style.setProperty('--level', `${volSlider.value * 100}%`); // wypełnienie suwaka
}
showMusicState(false);
showVolume();

// Efekt dźwiękowy: aura miecza z pliku.
// Przeglądarka pozwala na dźwięk dopiero po pierwszym kliknięciu lub klawiszu.
let sfx = null;
let magicGain = null;

function initSound() {
  if (sfx) return;
  sfx = new AudioContext();
  initMagicSound();
}

// Tutaj dźwięk aury 
const MAGIC_FILE = '/music/AuraMiecza.mp3';
const MAGIC_LOOP_START = 1;                    
const MAGIC_LOOP_END = MAGIC_LOOP_START + 11.30812; 

async function initMagicSound() {
  magicGain = sfx.createGain();
  magicGain.gain.value = 0;
  magicGain.connect(sfx.destination);
  try {
    const response = await fetch(MAGIC_FILE);
    const source = sfx.createBufferSource();
    source.buffer = await sfx.decodeAudioData(await response.arrayBuffer());
    source.loop = true;
    source.loopStart = MAGIC_LOOP_START;
    source.loopEnd = MAGIC_LOOP_END;
    source.connect(magicGain);
    source.start(0, MAGIC_LOOP_START);
  } catch (err) {
    console.error('Błąd ładowania dźwięku aury:', err);
  }
}

let lastMagicTarget = 0;
let magicFade = MAGIC_FADE_IN;
function updateMagicSound() {
  if (!sfx || sfx.state !== 'running') return;
  const target = magicLevel * volume * MAGIC_VOLUME;
  if (target > lastMagicTarget + 0.0001) magicFade = MAGIC_FADE_IN;
  else if (target < lastMagicTarget - 0.0001) magicFade = MAGIC_FADE_OUT;
  lastMagicTarget = target;
  magicGain.gain.setTargetAtTime(target, sfx.currentTime, magicFade);
}

addEventListener('pointerup', initSound);
addEventListener('keydown', initSound);
document.addEventListener('visibilitychange', () => {
  if (sfx) document.hidden ? sfx.suspend() : sfx.resume(); // cisza, gdy karta jest w tle
});

musicBtn.addEventListener('click', () => {
  initSound();
  if (audio.paused) {
    audio.play();
    showMusicState(true);
  } else {
    audio.pause();
    showMusicState(false);
  }
});

// Przy zdjęciach gier i certyfikatach pasek muzyki znika, wraca przy widoku wyspy
function updateMusicPanel() {
  const away = !!openStack;
  if (musicBox.inert === away) return;
  musicBox.inert = away; // schowanego nie da się kliknąć ani wybrać klawiaturą
  musicBox.classList.toggle('away', away);
}

// Pasek muzyki przygasa, gdy nikt go nie używa
const MUSIC_IDLE_TIME = 5; // po ilu sekundach bez kursora
let musicIdleTimer = 0;
function dimMusicLater() {
  clearTimeout(musicIdleTimer);
  musicIdleTimer = setTimeout(() => musicBox.classList.add('idle'), MUSIC_IDLE_TIME * 1000);
}
musicBox.addEventListener('pointerenter', () => {
  clearTimeout(musicIdleTimer);
  musicBox.classList.remove('idle');
});
musicBox.addEventListener('pointerleave', dimMusicLater);

volSlider.addEventListener('input', () => {
  volume = parseFloat(volSlider.value);
  showVolume();
  applyMusicVolume();
});

// ---------- Muzyka gier (gra cicho, gdy zdjęcie gry jest w zbliżeniu) ----------
const GAME_MUSIC_LEVEL = 0.45; // głośność muzyki gry (Village Music ma normalnie 0.8)
const MUSIC_DUCK = 0.12;       // ile zostaje z Village Music, gdy gra muzyka gry (0 = całkiem cicho)
const GAME_MUSIC_FADE = 0.7;   // jak łagodnie wchodzi i schodzi (większe = wolniej)

const gameTracks = {};   // plik -> { player, gain, level }, wczytywane dopiero po kliknięciu gry
let gameMusic = null;    // plik, który ma teraz grać

// Wołane prosto z kliknięcia, bo tylko wtedy przeglądarka pozwala włączyć dźwięk
function playGameMusic(file) {
  gameMusic = file || null;
  if (!gameMusic) return;
  initSound();
  if (sfx.state !== 'running' && !document.hidden) sfx.resume();
  let track = gameTracks[file];
  if (!track) {
    const player = new Audio(`/music/${file}`);
    player.loop = true;
    const gain = sfx.createGain();
    gain.gain.value = 0;
    sfx.createMediaElementSource(player).connect(gain).connect(sfx.destination);
    track = gameTracks[file] = { player, gain, level: 0 };
  }
  if (track.player.paused) track.player.play().catch((err) => {
    if (err.name !== 'AbortError') console.error('Nie udało się włączyć muzyki gry:', err);
  });
}

const volumeLocked = audio.volume === 1; // iPhone nie pozwala stronie zmieniać głośności
let villageWaits = false;

function updateGameMusic(dt) {
  if (currentCard < 0) gameMusic = null; // wyjście ze zbliżenia
  const k = 1 - Math.exp(-dt / GAME_MUSIC_FADE);
  let playing = false;
  for (const [file, track] of Object.entries(gameTracks)) {
    const on = file === gameMusic && !track.player.paused && track.player.readyState > 2;
    if (on) playing = true;
    track.level += ((on ? 1 : 0) - track.level) * k;
    track.gain.gain.value = track.level * volume * GAME_MUSIC_LEVEL;
    if (file !== gameMusic && track.level < 0.01 && !track.player.paused) {
      track.player.pause();
      track.player.currentTime = 0; // następnym razem od początku
    }
  }
  if (volumeLocked) { // iPhone: zamiast ściszać, zatrzymujemy Village Music na ten czas
    if (playing && !audio.paused) { audio.pause(); villageWaits = true; }
    else if (!gameMusic && villageWaits) { villageWaits = false; audio.play().catch(() => showMusicState(false)); }
    return;
  }
  const duckGoal = playing ? MUSIC_DUCK : 1;
  if (Math.abs(duckGoal - duck) < 0.0005) return;
  duck += (duckGoal - duck) * k;
  applyMusicVolume();
}

// Karta w tle: muzyka gry czeka i wraca razem z kartą
document.addEventListener('visibilitychange', () => {
  const track = gameTracks[gameMusic];
  if (!track) return;
  if (document.hidden) track.player.pause();
  else track.player.play().catch(() => {});
});
