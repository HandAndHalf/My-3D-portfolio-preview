import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// ====== TUTAJ WPISUJE SWOJE PROJEKTY ======
const projects = [
  { file: 'First few.glb',  title: 'My first low-poly models',  desc: 'These are my first models done from an Udemy course' },
  { file: 'FlameFinal.glb',  title: 'Real dungeon',  desc: 'After getting confident with the basics I jumped straight into creating a full dungeon scene with a sort of Excalibur in the middle' },
  { file: 'Dino.glb',  title: 'Low poly dinosaur and simple scene',  desc: 'My first 3D scene with a low-poly dinosaur using a reference' },
  { file: 'HP_Coffe_Grinder_WIP.glb',  title: 'High Polygon Coffee Grinder',  desc: 'WIP Peugeot coffee grinder.' },
];
const SPACING = 9;      // odstęp między modelami
const MODEL_SIZE = 12; // każdy model skalujemy do tego rozmiaru
// =========================================

// Scena, kamera, renderer
const scene = new THREE.Scene();
// Niebo: gradient od granatowego horyzontu do prawie czarnego zenitu
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(400, 32, 16),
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
scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({
  color: 0xffffff, size: 1.2, sizeAttenuation: false, fog: false,
})));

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

// Podłoga
scene.add(new THREE.GridHelper(100, 100, 0x444455, 0x2a2a35));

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
hint.textContent = 'Kliknij model · ← → przełączanie · Esc powrót';
hint.style.cssText = `position:fixed; top:16px; width:100%; text-align:center;
  color:#aaa; font:14px system-ui,sans-serif; pointer-events:none;`;
document.body.appendChild(hint);

const loadingEl = document.createElement('div');
loadingEl.style.cssText = `position:fixed; inset:0; display:grid; place-items:center;
  background:#111; color:#fff; font:20px system-ui,sans-serif; transition:opacity .5s;`;
loadingEl.textContent = 'Ładowanie…';
document.body.appendChild(loadingEl);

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
      model.scale.setScalar(MODEL_SIZE / Math.max(size.x, size.y, size.z));
      box.setFromObject(model);
      const center = box.getCenter(new THREE.Vector3());
      model.position.x -= center.x;
      model.position.z -= center.z;
      model.position.y -= box.min.y; // stoi na podłodze

      const group = new THREE.Group();
      group.add(model);
      group.position.x = (i - (projects.length - 1) / 2) * SPACING;
      group.userData = { project: p, index: i };
      scene.add(group);
      groups[i] = group;
    },
    undefined,
    (err) => console.error(`Błąd ładowania ${p.file}:`, err)
  );
});

// ---------- Płynny przelot kamery ----------
const goalPos = new THREE.Vector3();
const goalTarget = new THREE.Vector3();
let flying = false;
let current = -1;

function showOverview() {
  current = -1;
  const width = Math.max(projects.length * SPACING, 16);
  goalPos.set(0, width * 0.3, width * 0.55);
  goalTarget.set(0, MODEL_SIZE * 0.4, 0);
  flying = true;
  panel.style.opacity = 0;
}

function focusOn(i) {
  const g = groups[i];
  if (!g) return;
  current = i;
  goalTarget.set(g.position.x, MODEL_SIZE * 0.5, 0);
  goalPos.set(g.position.x + MODEL_SIZE * 0.6, MODEL_SIZE * 0.9, MODEL_SIZE * 2.2);
  flying = true;
  panel.innerHTML = `<h2 style="margin:0 0 6px">${g.userData.project.title}</h2>
                     <p style="margin:0;color:#ccc">${g.userData.project.desc}</p>`;
  panel.style.opacity = 1;
}

controls.addEventListener('start', () => { flying = false; }); // użytkownik przejmuje kamerę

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

renderer.setAnimationLoop(() => {
  if (flying) {
    camera.position.lerp(goalPos, 0.06);
    controls.target.lerp(goalTarget, 0.06);
    if (camera.position.distanceTo(goalPos) < 0.01) flying = false;
  }
  controls.update();
  renderer.render(scene, camera);
});

// ---------- Muzyka ----------
const MUSIC_CREDIT = 'Muzyka: Paul Anthony Romeo';

const audio = new Audio('/music/WaterTheme.mp3');
audio.loop = true;
audio.volume = 0.4;

const musicBox = document.createElement('div');
musicBox.style.cssText = `position:fixed; right:16px; bottom:16px; text-align:right;
  font:12px system-ui,sans-serif; color:#aaa;`;
musicBox.innerHTML = `
  <div style="display:flex; align-items:center; gap:10px; justify-content:flex-end">
    <button id="music-btn" style="padding:8px 14px;border:0;border-radius:8px;
      background:rgba(255,255,255,.15);color:#fff;cursor:pointer;font:14px system-ui">▶ Turn on music</button>
    <input id="vol-slider" type="range" min="0" max="1" step="0.01" value="0.4"
      style="width:90px; accent-color:#fff; cursor:pointer" aria-label="Głośność">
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