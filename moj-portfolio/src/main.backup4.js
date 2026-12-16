import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// ====== TUTAJ WPISUJE SWOJE PROJEKTY ======
const projects = [
  { file: 'First few.glb',  title: 'My first low-poly models',  desc: 'These are my first models done from an Udemy course' },
  { file: 'FlameFinal.glb',  title: 'Real dungeon',  desc: 'After getting confident with the basics I jumped straight into creating a full dungeon scene with a sort of Excalibur in the middle' },
  { file: 'NewDino.glb',  title: 'Low poly dinosaur and simple scene',  desc: 'My first 3D scene with a low-poly dinosaur using a reference' },
  { file: 'HP_Coffe_Grinder_WIP.glb',  title: 'High Polygon Coffee Grinder',  desc: 'WIP Peugeot coffee grinder.', scale: 0.6, offsetX: 6 },
  { file: 'Plejnglb.glb', title: 'Spitfire plane model', desc: "Using real picture as a texture reference for this low poly Spitfire.", scale: 0.5, offsetX: 6 },
  { file: 'Miecz.glb', title: 'Excalibur', desc: 'Ready to have me by your side?', offsetZ: -15, offsetX: -25, scale: 0.6 },
];
const SPACING = 10;      // odstęp między modelami
const MODEL_SIZE = 14; // każdy model skalujemy do tego rozmiaru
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
  const v = new THREE.Vector3().randomDirection().multiplyScalar(350);
  v.y = Math.abs(v.y); // tylko nad horyzontem
  starPos.push(v.x, v.y, v.z);
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
  color: 0xffffff, size: 1.2, sizeAttenuation: false, fog: false,
}));
scene.add(stars);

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

// Podłoga (czarna płyta z cienkimi białymi liniami) i woda dookoła
const FLOOR_WIDTH = 100;
const FLOOR_DEPTH = 60;
const CELL = 1; // 1 pole = 1 jednostka (łatwa weryfikacja skali)

// Czarne podłoże
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(FLOOR_WIDTH, FLOOR_DEPTH),
  new THREE.MeshBasicMaterial({ color: 0x1c1c20 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.02;
scene.add(floor);

// Cienkie białe linie siatki (co CELL), osie głównych linii co 5 trochę jaśniejsze
const gridPts = [];
const gridCols = [];
const lineDim = new THREE.Color(0x4a4a52);
const lineMain = new THREE.Color(0x9a9aa5);

function addLine(x1, z1, x2, z2, c) {
  gridPts.push(x1, 0, z1, x2, 0, z2);
  gridCols.push(c.r, c.g, c.b, c.r, c.g, c.b);
}
for (let x = -FLOOR_WIDTH / 2; x <= FLOOR_WIDTH / 2 + 0.001; x += CELL) {
  addLine(x, -FLOOR_DEPTH / 2, x, FLOOR_DEPTH / 2, Math.round(x) % 5 === 0 ? lineMain : lineDim);
}
for (let z = -FLOOR_DEPTH / 2; z <= FLOOR_DEPTH / 2 + 0.001; z += CELL) {
  addLine(-FLOOR_WIDTH / 2, z, FLOOR_WIDTH / 2, z, Math.round(z) % 5 === 0 ? lineMain : lineDim);
}
const gridGeo = new THREE.BufferGeometry();
gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridPts, 3));
gridGeo.setAttribute('color', new THREE.Float32BufferAttribute(gridCols, 3));
scene.add(new THREE.LineSegments(gridGeo, new THREE.LineBasicMaterial({
  vertexColors: true,
  transparent: true,
  opacity: 0.35,
  depthWrite: false,
})));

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
controls.maxPolarAngle = Math.PI / 2 - 0.02; // kamera nie wejdzie pod podłogę

// ---------- Interfejs (tworzony z JS, bez ruszania HTML) ----------
const panel = document.createElement('div');
panel.style.cssText = `
  position:fixed; left:24px; bottom:24px; max-width:320px; padding:16px 20px;
  background:rgba(20,20,28,.85); color:#fff; font-family:system-ui,sans-serif;
  border-radius:12px; opacity:0; transition:opacity .3s; pointer-events:none;`;
document.body.appendChild(panel);

const hint = document.createElement('div');
hint.innerHTML = `Click the model to zoom and preview it. Esc to leave the preview<br><br>
                  Shift and left click allows to move the camera freely`;
hint.style.cssText = `position:fixed; top:16px; left:16px; text-align:left;
  color:#ddd; font:15px/1.4 system-ui,sans-serif; pointer-events:none;`;
document.body.appendChild(hint);

const loadingEl = document.createElement('div');
loadingEl.style.cssText = `position:fixed; inset:0; display:grid; place-items:center;
  background:#111; color:#fff; font:20px system-ui,sans-serif; transition:opacity .5s;`;
loadingEl.textContent = 'Loading…';
document.body.appendChild(loadingEl);

const welcomeBox = document.createElement('div');
welcomeBox.innerHTML = `I'm glad you entered my small page! These are only few of my models
  (and frankly I don't know JavaScript enough to make it look prettier) but I hope you enjoy`;
welcomeBox.style.cssText = `position:fixed; top:16px; right:16px; max-width:280px;
  padding:14px 18px; background:rgba(20,20,28,.75); color:#ddd;
  font:14px/1.5 system-ui,sans-serif; border-radius:10px;`;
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
  loadingEl.textContent = `Ładowanie… ${loaded}/${total}`;
};
manager.onLoad = () => {
  loadingEl.style.opacity = 0;
  setTimeout(() => loadingEl.remove(), 600);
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
      model.scale.setScalar((MODEL_SIZE * (p.scale ?? 1)) / Math.max(size.x, size.y, size.z));
      box.setFromObject(model);
      const center = box.getCenter(new THREE.Vector3());
      model.position.x -= center.x;
      model.position.z -= center.z;
      model.position.y -= box.min.y; // stoi na podłodze

      if (p.file === SWORD_FILE) setupSword(model);

      const group = new THREE.Group();
      group.add(model);
      group.position.x = (i - (projects.length - 1) / 2) * SPACING + (p.offsetX ?? 0);
      group.position.z = p.offsetZ ?? 0;
      group.userData = { project: p, index: i };
      scene.add(group);
      groups[i] = group;
    },
    undefined,
    (err) => console.error(`Błąd ładowania ${p.file}:`, err)
  );
});

// ---------- Latający samolot (dekoracyjny, krąży nad wyspą) ----------
const PLANE_FILE = 'Plejnglb.glb';
const PLANE_SCALE = 8;      // rozmiar latającego samolotu
const ORBIT_RADIUS = 30;    // promień okrążania
const ORBIT_HEIGHT = 12;    // wysokość lotu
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
const SHOT_VOLUME = 1;       // głośność strzałów względem suwaka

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
  playShot();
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

// ---------- Magiczny miecz: trzymak, aura, iskry ----------
const SWORD_FILE = 'Miecz.glb';

// ------ Ustawienia miecza (zmieniaj śmiało) ------
const SWORD_SCALE = 1.5;     // półtorak, więc półtora raza większy :)
const SWORD_TILT = 28;       // nachylenie na stojaku (stopnie)
const AURA_SIZE = 0.38;      // grubość aury
const AURA_POWER = 1;        // siła aury
const AURA_DEEP = 0x1e62ff;  // kolor aury na zewnątrz
const AURA_LIGHT = 0x8fdcff; // kolor aury przy ostrzu
const SPARKS = 70;           // liczba iskier
const MAGIC_NEAR = 12;       // bliżej niż tyle: pełny efekt i dźwięk
const MAGIC_FAR = 30;        // dalej niż tyle: cisza
const MAGIC_VOLUME = 1.2;    // głośność magii względem suwaka

const AURA_LAYERS = 7;
const auraUniforms = {
  time: { value: 0 },
  power: { value: 0 },
  size: { value: AURA_SIZE },
  deep: { value: new THREE.Color(AURA_DEEP) },
  light: { value: new THREE.Color(AURA_LIGHT) },
  pixels: { value: innerHeight * renderer.getPixelRatio() },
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
  buildSparks(model);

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

// Iskry: unoszą się z ostrza i gasną (cały ruch liczy karta graficzna)
function buildSparks(model) {
  swordPivot.updateMatrix();
  const pos = [], seed = [];
  for (let i = 0; i < SPARKS; i++) {
    const v = new THREE.Vector3(
      THREE.MathUtils.randFloatSpread(0.12),
      THREE.MathUtils.randFloat(-1.8, 0),
      THREE.MathUtils.randFloatSpread(0.12)
    ).applyMatrix4(swordPivot.matrix);
    pos.push(v.x, v.y, v.z);
    seed.push(Math.random());
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1));

  const sparks = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: auraUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float seed; uniform float time, pixels; varying float vFade;
      void main() {
        float life = fract(time * (0.18 + seed * 0.2) + seed * 13.0);
        vec3 p = position;
        p.y += life * 0.9;
        p.x += sin(time * 1.3 + seed * 40.0) * 0.07 * life;
        p.z += cos(time * 1.1 + seed * 60.0) * 0.07 * life;
        vFade = sin(life * 3.1416) * (0.6 + 0.4 * sin(time * 9.0 + seed * 90.0));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (0.14 + seed * 0.16) * pixels / -mv.z;
      }`,
    fragmentShader: `
      uniform vec3 light; uniform float power; varying float vFade;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(light, pow(max(1.0 - d, 0.0), 2.5) * vFade * power);
      }`,
  }));
  sparks.frustumCulled = false;
  sparks.raycast = () => {};
  model.add(sparks);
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
const nameCanvas = document.createElement('canvas');
nameCanvas.width = 2048;
nameCanvas.height = 512;
const nctx = nameCanvas.getContext('2d');
nctx.textAlign = 'center';
nctx.textBaseline = 'middle';
nctx.fillStyle = 'rgba(175, 175, 192, 0.87)';

const nameText = 'Szymon Półtorak - your new Excalibur for your team';
let fontSize = 140;
do {
  fontSize -= 4;
  nctx.font = `bold ${fontSize}px system-ui, sans-serif`;
} while (nctx.measureText(nameText).width > nameCanvas.width * .92 && fontSize > 20);

nctx.fillText(nameText, nameCanvas.width / 2, nameCanvas.height / 2);

const nameTexture = new THREE.CanvasTexture(nameCanvas);
const namePlane = new THREE.Mesh(
  new THREE.PlaneGeometry(260, 65),
  new THREE.MeshBasicMaterial({ map: nameTexture, transparent: true, depthWrite: false })
);
namePlane.position.set(0, 65, -180); // daleko za wodą, wysoko

scene.add(namePlane);
// ---------- Zrzuty ekranu gier (nad napisem z imieniem) ----------
const screenshots = [
  { file: 'cod6.jpg' },
  { file: 'light.jpg' },
  { file: 'mw3.jpg' },
];
const SCREENSHOT_WIDTH = 65;
const SCREENSHOT_HEIGHT = 35.5; // proporcja 16:9, dostosuj jeśli inna
const SCREENSHOT_SPACING = 98;
const SCREENSHOT_Y =95; // wyżej niż napis z imieniem (który jest na y=40)
const SCREENSHOT_Z = -180; // ta sama głębokość co napis

screenshots.forEach((s, i) => {
  new THREE.TextureLoader().load(`/images/${s.file}`, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(SCREENSHOT_WIDTH, SCREENSHOT_HEIGHT),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    plane.position.set(
      (i - (screenshots.length - 1) / 2) * SCREENSHOT_SPACING,
      SCREENSHOT_Y,
      SCREENSHOT_Z
    );
    scene.add(plane);
  });
});
// ---------- Certyfikaty (pod napisem z imieniem) ----------
const certificates = [
  { file: 'certyfikat.jpg' },
  { file: 'certyfikat2.jpg' },
];
const CERT_TARGET_WIDTH = 75; // szerokość certyfikatu w scenie
const CERT_SPACING = 95;
const CERT_Y = 30; // niżej niż napis (który jest na y=40)
const CERT_Z = -180; // ta sama głębokość co napis i zrzuty ekranu

// ------ Ustawienia złotych promieni za certyfikatami (zmieniaj śmiało) ------
const GLOW_COLOR = 0xffbc65; // złoto wyciągnięte ze zdjęcia First Light
const GLOW_POWER = 0.2;      // siła promieni
const GLOW_SIZE = 32;        // jak daleko sięgają
const GLOW_RAYS = 0.8;       // wyrazistość promieni (0 = gładka poświata)
const GLOW_SPEED = 1.5;      // tempo pulsowania
const GLOW_PULSE = 0.45;     // jak mocno pulsują (0 = świecą stale)
const glowTime = { value: 0 };

function addGlow(position, width, height, phase) {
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
        photo: { value: new THREE.Vector2(width / 2, height / 2) },
      },
      vertexShader: `
        varying vec2 vPos;
        void main() {
          vPos = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float time, phase; uniform vec3 color; uniform vec2 photo; varying vec2 vPos;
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
          gl_FragColor = vec4(color, fade * power);
        }`,
    })
  );
  glow.position.copy(position);
  glow.position.z -= 0.5; // tuż za certyfikatem
  scene.add(glow);
}

certificates.forEach((c, i) => {
  new THREE.TextureLoader().load(`/images/${c.file}`, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy(); // maksymalna ostrość tekstu
    tex.minFilter = THREE.LinearMipmapLinearFilter;

    // Prawdziwe proporcje obrazka, żeby tekst się nie rozciągnął
    const aspect = tex.image.width / tex.image.height;
    const width = CERT_TARGET_WIDTH;
    const height = width / aspect;

    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    plane.position.set(
      (i - (certificates.length - 1) / 2) * CERT_SPACING,
      CERT_Y,
      CERT_Z
    );
    scene.add(plane);
    addGlow(plane.position, width, height, i * 2.6);
  });
});

// ---------- Płynny przelot kamery ----------
const goalPos = new THREE.Vector3();
const goalTarget = new THREE.Vector3();
let flying = false;
let current = -1;

function showOverview() {
  current = -1;
  const width = Math.max(projects.length * SPACING, 80);
  goalPos.set(0, width * 0.2, width * 0.9);
  goalTarget.set(0, MODEL_SIZE * 0.8, 0);
  flying = true;
  panel.style.opacity = 0;
}

function focusOn(i) {
  const g = groups[i];
  if (!g) return;
  current = i;
  goalTarget.set(g.position.x, MODEL_SIZE * 0.35, g.position.z);
  goalPos.set(g.position.x + MODEL_SIZE * 0.35, MODEL_SIZE * 0.5, g.position.z + MODEL_SIZE * 1.1);
  flying = true;
  panel.innerHTML = `<h2 style="margin:0 0 6px">${g.userData.project.title}</h2>
                     <p style="margin:0;color:#ccc">${g.userData.project.desc}</p>`;
  panel.style.opacity = 1;
}

controls.addEventListener('start', () => { flying = false; });

showOverview();
camera.position.copy(goalPos).add(new THREE.Vector3(0, 6, 10)); // wlot na starcie

// ---------- Klikanie w modele ----------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downX = 0, downY = 0;

renderer.domElement.addEventListener('pointerdown', (e) => { downX = e.clientX; downY = e.clientY; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) return; // to było przeciąganie
  pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
const hits = raycaster.intersectObjects(groups.filter(Boolean), true);
if (!hits.length) return;
let obj = hits[0].object;
while (obj && obj.userData.index === undefined) obj = obj.parent;
if (obj) focusOn(obj.userData.index);
});
// ---------- Klawiatura ----------
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') showOverview();
  if (e.key === 'ArrowRight') focusOn((current + 1) % projects.length);
  if (e.key === 'ArrowLeft') focusOn((current - 1 + projects.length) % projects.length);
});

// ---------- Resize i pętla ----------
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  auraUniforms.pixels.value = innerHeight * renderer.getPixelRatio();
});

let lastTime = performance.now() / 1000;
renderer.setAnimationLoop(() => {
  const now = performance.now() / 1000;
  const dt = Math.min(now - lastTime, 0.1); // bez skoku po powrocie do karty
  lastTime = now;

  animateWater(now);
  updatePlane(now, dt);
  updateBullets(dt);
  updateSword(now);
  glowTime.value = now;
  stars.rotation.y += dt * 0.01;

  if (flying) {
    camera.position.lerp(goalPos, 0.06);
    controls.target.lerp(goalTarget, 0.06);
    if (camera.position.distanceTo(goalPos) < 0.01) flying = false;
  }
  controls.update();
  renderer.render(scene, camera);
});

// ---------- Muzyka ----------
const MUSIC_CREDIT = 'Music: Paul Anthony Romeo';

const audio = new Audio('/music/WaterTheme.mp3');
audio.loop = true;

const MUSIC_LEVEL = 0.8; // głośność samej muzyki: 0.8 = 20% ciszej
let volume = 0.25;       // głośność ogólna (suwak), wspólna dla muzyki i efektów
audio.volume = volume * MUSIC_LEVEL;

const musicBox = document.createElement('div');
musicBox.style.cssText = `position:fixed; right:16px; bottom:16px; text-align:right;
  font:12px system-ui,sans-serif; color:#aaa;`;
musicBox.innerHTML = `
  <div style="display:flex; align-items:center; gap:10px; justify-content:flex-end">
    <button id="music-btn" style="padding:8px 14px;border:0;border-radius:8px;
      background:rgba(255,255,255,.15);color:#fff;cursor:pointer;font:14px system-ui">▶ Turn on music</button>
    <input id="vol-slider" type="range" min="0" max="1" step="0.01" value="0.4"
      style="width:90px; accent-color:#fff; cursor:pointer" aria-label="Volume">
  </div>
  <div style="margin-top:6px">${MUSIC_CREDIT}</div>`;
document.body.appendChild(musicBox);

const musicBtn = document.getElementById('music-btn');
const volSlider = document.getElementById('vol-slider');

// Efekty dźwiękowe liczone w kodzie, bez dodatkowych plików.
// Przeglądarka pozwala na dźwięk dopiero po pierwszym kliknięciu lub klawiszu.
let sfx = null;
let shotBuffer = null;
let magicGain = null;
let magicBus = null;
let nextChime = 0;

function initSound() {
  if (sfx) return;
  sfx = new AudioContext();
  initMagicSound();

  // Strzał: krótki szum, gra tylko przy włączonej muzyce
  const length = Math.floor(sfx.sampleRate * 0.12);
  shotBuffer = sfx.createBuffer(1, length, sfx.sampleRate);
  const data = shotBuffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 4;
  }
}

function playShot() {
  if (!sfx || audio.paused) return;
  const src = sfx.createBufferSource();
  src.buffer = shotBuffer;
  src.playbackRate.value = THREE.MathUtils.randFloat(0.85, 1.1);
  const filter = sfx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1400;
  const gain = sfx.createGain();
  gain.gain.value = volume * SHOT_VOLUME;
  src.connect(filter).connect(gain).connect(sfx.destination);
  src.start();
}

// Magia miecza: wysoki, falujący dźwięk z pogłosem i dzwoneczkami
function initMagicSound() {
  magicGain = sfx.createGain();
  magicGain.gain.value = 0;
  magicGain.connect(sfx.destination);

  // Pogłos z wygasającego szumu
  const length = sfx.sampleRate * 2.5;
  const impulse = sfx.createBuffer(2, length, sfx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = impulse.getChannelData(c);
    for (let i = 0; i < length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  }
  const reverb = sfx.createConvolver();
  reverb.buffer = impulse;
  reverb.connect(magicGain);
  magicBus = reverb; // tu wpadają też dzwoneczki

  // [częstotliwość, głośność, szybkość falowania]
  const tones = [
    [220, 0.10, 0.13], [329.6, 0.07, 0.19],
    [880, 0.05, 0.31], [883, 0.05, 0.23],
    [1318.5, 0.035, 0.41], [1322, 0.035, 0.29],
    [1975.5, 0.018, 0.53], [2637, 0.010, 0.67],
  ];
  for (const [freq, volume, speed] of tones) {
    const osc = sfx.createOscillator();
    osc.frequency.value = freq;
    const gain = sfx.createGain();
    gain.gain.value = volume * 0.6;
    const lfo = sfx.createOscillator();
    lfo.frequency.value = speed;
    const depth = sfx.createGain();
    depth.gain.value = volume * 0.4;
    lfo.connect(depth).connect(gain.gain);
    osc.connect(gain);
    gain.connect(magicGain);
    gain.connect(reverb);
    osc.start();
    lfo.start();
  }
}

function playChime() {
  const notes = [1760, 1975.5, 2349.3, 2637, 3136, 3520];
  const osc = sfx.createOscillator();
  osc.frequency.value = notes[Math.floor(Math.random() * notes.length)];
  const gain = sfx.createGain();
  const now = sfx.currentTime;
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.06, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
  osc.connect(gain).connect(magicBus);
  osc.start(now);
  osc.stop(now + 1.25);
}

function updateMagicSound() {
  if (!sfx || sfx.state !== 'running') return;
  const now = sfx.currentTime;
  magicGain.gain.setTargetAtTime(magicLevel * volume * MAGIC_VOLUME, now, 0.15);
  if (magicLevel > 0.05 && now > nextChime) {
    playChime();
    nextChime = now + THREE.MathUtils.randFloat(0.25, 0.9);
  }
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
    musicBtn.textContent = '⏸ Turn off music';
  } else {
    audio.pause();
    musicBtn.textContent = '▶ Turn on music';
  }
});

volSlider.addEventListener('input', () => {
  volume = parseFloat(volSlider.value);
  audio.volume = volume * MUSIC_LEVEL;
});
