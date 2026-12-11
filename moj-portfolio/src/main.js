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

// ---------- Ładowanie modeli ----------
const manager = new THREE.LoadingManager();
manager.onProgress = (_, loaded, total) => {
  loadingEl.textContent = `Ładowanie… ${loaded}/${total}`;
};
manager.onLoad = () => {
  loadingEl.style.opacity = 0;
  setTimeout(() => loadingEl.remove(), 600);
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
let propellerPivot = null;

new GLTFLoader(manager).load(`/models/${PLANE_FILE}`, (gltf) => {
  const model = gltf.scene;

  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  model.scale.setScalar(PLANE_SCALE / Math.max(size.x, size.y, size.z));
  box.setFromObject(model);
  model.position.sub(box.getCenter(new THREE.Vector3()));

  planeGroup.add(model);
  scene.add(planeGroup);
});

function updatePlane(t) {
  if (!planeGroup.children.length) return;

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
  planeGroup.quaternion.multiply(
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), currentBank)
  );
  if (propellerPivot) propellerPivot.rotation.x += 0.6;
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
  goalTarget.set(g.position.x, MODEL_SIZE * 0.35, 0);
  goalPos.set(g.position.x + MODEL_SIZE * 0.35, MODEL_SIZE * 0.5, MODEL_SIZE * 1.1);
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
});

let lastTime = performance.now() / 1000;
renderer.setAnimationLoop(() => {
  const now = performance.now() / 1000;
  const dt = now - lastTime;
  lastTime = now;

  animateWater(now);
  updatePlane(now);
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
audio.volume = 0.25;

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

musicBtn.addEventListener('click', () => {
  if (audio.paused) {
    audio.play();
    musicBtn.textContent = '⏸ Turn off music';
  } else {
    audio.pause();
    musicBtn.textContent = '▶ Turn on music';
  }
});

volSlider.addEventListener('input', () => {
  audio.volume = parseFloat(volSlider.value);
});
