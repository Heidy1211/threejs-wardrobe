import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js';

const STORAGE_KEY = 'wearmuse-wardrobe-demo-v1';
const STARTING_COINS = 1200;

const outfits = [
  {
    id: 'sunset',
    name: 'Sunset Runner',
    category: 'ACTIVE · 01',
    price: 0,
    color: '#e98262',
    accent: '#f4c77c',
    description: 'A warm-toned training set, ready for the first look.',
  },
  {
    id: 'midnight',
    name: 'Midnight Studio',
    category: 'STREET · 02',
    price: 360,
    color: '#475a8a',
    accent: '#90a9e3',
    description: 'Deep indigo layers with a clean, sculpted silhouette.',
  },
  {
    id: 'moss',
    name: 'Moss Garden',
    category: 'EARTH · 03',
    price: 520,
    color: '#698c6b',
    accent: '#c4b878',
    description: 'Soft natural shades for a slower kind of day.',
  },
  {
    id: 'violet',
    name: 'Violet Current',
    category: 'STUDIO · 04',
    price: 740,
    color: '#8a65a7',
    accent: '#d8a6c8',
    description: 'A bold, playful two-piece with a little extra energy.',
  },
];

const $ = (selector) => document.querySelector(selector);
const ui = {
  viewport: $('#viewport'),
  coins: $('#coin-count'),
  list: $('#outfit-list'),
  details: $('#item-details'),
  owned: $('#owned-count'),
  mainAction: $('#main-action'),
  preview: $('#preview-button'),
  unequip: $('#unequip-button'),
  status: $('#preview-status'),
  characterLabel: $('#character-label'),
  toast: $('#toast'),
};

if (!ui.viewport) {
  throw new Error('Wardrobe demo markup is missing #viewport.');
}

function readSaved() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

const saved = readSaved();
let coins = Number.isFinite(saved.coins)
  ? Math.max(0, saved.coins)
  : STARTING_COINS;

let purchased = new Set(
  Array.isArray(saved.purchased)
    ? saved.purchased.filter((id) => outfits.some((item) => item.id === id))
    : ['sunset'],
);
purchased.add('sunset');

let equippedId =
  outfits.some((item) => item.id === saved.equipped) &&
  purchased.has(saved.equipped)
    ? saved.equipped
    : 'sunset';

let selectedId = equippedId;
const garmentUrls =
  saved.garmentUrls && typeof saved.garmentUrls === 'object'
    ? { ...saved.garmentUrls }
    : {};

let activeGarment = null;
let characterRoot = null;
let toastTimer;

function persist() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        coins,
        purchased: [...purchased],
        equipped: equippedId,
        garmentUrls,
      }),
    );
  } catch (error) {
    console.warn('Could not save wardrobe state:', error);
    notify('Browser storage is unavailable; changes may not persist.');
  }
}

function money(value) {
  return new Intl.NumberFormat().format(value);
}

function notify(message) {
  if (!ui.toast) return;

  ui.toast.textContent = message;
  ui.toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.remove('visible'), 2600);
}

// Three.js fitting-room scene.
const scene = new THREE.Scene();
scene.background = new THREE.Color('#d7d9d4');
scene.fog = new THREE.Fog('#d7d9d4', 7, 16);

const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
camera.position.set(0, 1.65, 5.2);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
ui.viewport.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.35, 0);
controls.enableDamping = true;
controls.minDistance = 3.2;
controls.maxDistance = 8;
controls.maxPolarAngle = Math.PI * 0.53;

scene.add(new THREE.HemisphereLight('#fff8eb', '#7b8290', 2.1));

const keyLight = new THREE.DirectionalLight('#fff1d8', 3.2);
keyLight.position.set(-3, 6, 4);
keyLight.castShadow = true;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight('#b7c8f2', 1.5);
fillLight.position.set(4, 3, -2);
scene.add(fillLight);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(5, 64),
  new THREE.MeshStandardMaterial({ color: '#c7cac5', roughness: 0.9 }),
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.02;
floor.receiveShadow = true;
scene.add(floor);

const plinth = new THREE.Mesh(
  new THREE.CylinderGeometry(0.82, 0.94, 0.16, 48),
  new THREE.MeshStandardMaterial({ color: '#f1eee7', roughness: 0.55 }),
);
plinth.position.y = 0.08;
plinth.castShadow = true;
plinth.receiveShadow = true;
scene.add(plinth);

function makeMaterial(color, roughness = 0.76) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.02,
  });
}

function addCapsule(parent, radius, length, color, position, rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(radius, length, 4, 8),
    makeMaterial(color),
  );

  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeDemoCharacter() {
  const root = new THREE.Group();
  const skin = makeMaterial('#bc9076');

  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.28, 0.65, 6, 12),
    makeMaterial('#e7dfd1'),
  );
  body.position.y = 1.42;
  body.castShadow = true;
  root.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 18), skin);
  head.position.y = 2.17;
  head.scale.set(0.88, 1.18, 0.9);
  head.castShadow = true;
  root.add(head);

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.11, 0.15, 16),
    skin,
  );
  neck.position.y = 1.95;
  root.add(neck);

  addCapsule(root, 0.105, 0.47, '#e7dfd1', [-0.39, 1.48, 0], [0, 0, -0.13]);
  addCapsule(root, 0.105, 0.47, '#e7dfd1', [0.39, 1.48, 0], [0, 0, 0.13]);
  addCapsule(root, 0.13, 0.62, '#d6c9b8', [-0.16, 0.58, 0]);
  addCapsule(root, 0.13, 0.62, '#d6c9b8', [0.16, 0.58, 0]);

  for (const x of [-0.39, 0.39]) {
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), skin);
    hand.position.set(x, 1.16, 0);
    hand.castShadow = true;
    root.add(hand);
  }

  for (const x of [-0.16, 0.16]) {
    const shoe = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 16, 12),
      makeMaterial('#343638'),
    );
    shoe.position.set(x, 0.17, 0.1);
    shoe.scale.set(0.85, 0.55, 1.35);
    shoe.castShadow = true;
    root.add(shoe);
  }

  root.name = 'demo-character';
  scene.add(root);
  return root;
}

function makeDemoGarment(item) {
  const root = new THREE.Group();
  root.name = `demo-outfit-${item.id}`;

  const top = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.305, 0.50, 5, 12),
    makeMaterial(item.color),
  );
  top.position.y = 1.45;
  top.scale.set(1.16, 1, 0.83);
  top.castShadow = true;
  root.add(top);

  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.105, 0.025, 8, 24),
    makeMaterial(item.accent),
  );
  collar.position.set(0, 1.79, 0.018);
  collar.rotation.x = Math.PI / 2;
  root.add(collar);

  for (const x of [-0.39, 0.39]) {
    const sleeve = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.108, 0.35, 4, 9),
      makeMaterial(item.color),
    );
    sleeve.position.set(x, 1.49, 0);
    sleeve.rotation.z = x < 0 ? 0.17 : -0.17;
    sleeve.castShadow = true;
    root.add(sleeve);
  }

  const waist = new THREE.Mesh(
    new THREE.CylinderGeometry(0.235, 0.28, 0.12, 16),
    makeMaterial(item.accent),
  );
  waist.position.y = 1.115;
  waist.castShadow = true;
  root.add(waist);

  for (const x of [-0.155, 0.155]) {
    const leg = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.142, 0.48, 5, 10),
      makeMaterial(item.color),
    );
    leg.position.set(x, 0.61, 0);
    leg.scale.set(0.97, 1.08, 0.9);
    leg.castShadow = true;
    root.add(leg);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.34, 0.012),
      makeMaterial(item.accent),
    );
    stripe.position.set(x + (x < 0 ? -0.12 : 0.12), 0.63, 0.13);
    root.add(stripe);
  }

  return root;
}

characterRoot = makeDemoCharacter();

function disposeObject(object) {
  object.traverse((node) => {
    if (!node.isMesh) return;

    node.geometry?.dispose();
    const materials = Array.isArray(node.material)
      ? node.material
      : [node.material];

    for (const material of materials) material?.dispose();
  });
}

function removeCurrentGarment() {
  if (!activeGarment) return;
  scene.remove(activeGarment);
  disposeObject(activeGarment);
  activeGarment = null;
}

function applyDemoOutfit(item) {
  removeCurrentGarment();
  activeGarment = makeDemoGarment(item);
  scene.add(activeGarment);
  ui.characterLabel.textContent = `Muse / ${item.name}`;
}

function fileExtension(value) {
  try {
    return new URL(value, window.location.href).pathname.split('.').pop().toLowerCase();
  } catch {
    return String(value).split('?')[0].split('.').pop().toLowerCase();
  }
}

function configureShadows(object) {
  object.traverse((node) => {
    if (node.isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
    }
  });
  return object;
}

function loadModel(url, extension, onLoaded, options = {}) {
  const ext = (extension || fileExtension(url)).replace(/^\./, '').toLowerCase();
  const manager = options.manager || new THREE.LoadingManager();

  const fail = (error) => {
    console.error('Model loading failed:', error);
    ui.status.textContent = '3D FITTING ROOM';
    notify('Could not load model. Check the URL/file and browser console.');
  };

  const finish = (object) => {
    onLoaded(configureShadows(object));
    ui.status.textContent = options.status || '3D FITTING ROOM';
  };

  ui.status.textContent = 'LOADING MODEL…';

  if (ext === 'glb' || ext === 'gltf') {
    new GLTFLoader(manager).load(url, (gltf) => finish(gltf.scene), undefined, fail);
    return;
  }

  if (ext === 'obj') {
    const loadObj = (materials) => {
      const loader = new OBJLoader(manager);
      if (materials) {
        materials.preload();
        loader.setMaterials(materials);
      }
      loader.load(url, finish, undefined, fail);
    };

    if (options.mtlUrl) {
      new MTLLoader(manager).load(options.mtlUrl, loadObj, undefined, fail);
    } else {
      loadObj(null);
    }
    return;
  }

  ui.status.textContent = '3D FITTING ROOM';
  notify('Choose a .glb, .gltf, or .obj model.');
}

function loadCharacter(object) {
  if (characterRoot) {
    scene.remove(characterRoot);
    if (characterRoot.name !== 'demo-character') disposeObject(characterRoot);
  }

  characterRoot = object;
  characterRoot.name = 'custom-character';

  const box = new THREE.Box3().setFromObject(object);
  if (!box.isEmpty()) {
    const size = box.getSize(new THREE.Vector3());
    object.scale.multiplyScalar(2.35 / Math.max(size.y, 0.001));

    const scaledBox = new THREE.Box3().setFromObject(object);
    object.position.y -= scaledBox.min.y;

    const center = new THREE.Box3().setFromObject(object).getCenter(new THREE.Vector3());
    object.position.x -= center.x;
    object.position.z -= center.z;
  }

  scene.add(object);
  ui.characterLabel.textContent = 'Custom character';
  notify('Character model loaded.');
}

function showGarment(object, label = 'Custom garment') {
  removeCurrentGarment();
  activeGarment = object;
  activeGarment.name = 'custom-garment';
  scene.add(activeGarment);
  ui.characterLabel.textContent = `Muse / ${label}`;
}

function resize() {
  const width = ui.viewport.clientWidth || 1;
  const height = ui.viewport.clientHeight || 1;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}

if ('ResizeObserver' in window) {
  new ResizeObserver(resize).observe(ui.viewport);
} else {
  window.addEventListener('resize', resize);
}
resize();

(function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
})();

function renderList() {
  ui.list.replaceChildren();

  for (const item of outfits) {
    const owned = purchased.has(item.id);
    const button = document.createElement('button');
    button.className = `outfit-card${selectedId === item.id ? ' selected' : ''}`;
    button.type = 'button';
    button.setAttribute('role', 'option');
    button.setAttribute('aria-selected', String(selectedId === item.id));

    const swatch = document.createElement('span');
    swatch.className = 'swatch';
    swatch.style.setProperty('--swatch', item.color);
    swatch.style.setProperty('--accent', item.accent);

    const copy = document.createElement('span');
    copy.className = 'outfit-copy';

    const category = document.createElement('span');
    category.className = 'outfit-category';
    category.textContent = item.category;

    const name = document.createElement('strong');
    name.textContent = item.name;

    const price = document.createElement('span');
    price.className = 'outfit-price';
    price.textContent = owned ? 'OWNED' : `◈ ${money(item.price)}`;

    copy.append(category, name, price);

    const chevron = document.createElement('span');
    chevron.className = 'card-chevron';
    chevron.textContent = '›';

    button.append(swatch, copy, chevron);
    button.addEventListener('click', () => {
      selectedId = item.id;
      renderList();
      renderDetails();
    });
    ui.list.append(button);
  }

  ui.coins.textContent = money(coins);
  ui.owned.textContent = `${purchased.size} owned`;
}

function renderDetails() {
  const item = outfits.find((entry) => entry.id === selectedId) || outfits[0];
  const owned = purchased.has(item.id);
  const equipped = equippedId === item.id;

  ui.details.replaceChildren();

  const category = document.createElement('p');
  category.className = 'detail-category';
  category.textContent = item.category;

  const name = document.createElement('h3');
  name.textContent = item.name;

  const description = document.createElement('p');
  description.textContent = item.description;

  const meta = document.createElement('div');
  meta.className = 'detail-meta';

  const label = document.createElement('span');
  label.textContent = owned ? 'IN YOUR WARDROBE' : 'ONE-TIME PURCHASE';

  const state = document.createElement('strong');
  state.textContent = owned
    ? equipped
      ? 'EQUIPPED'
      : 'OWNED'
    : `◈ ${money(item.price)}`;

  meta.append(label, state);
  ui.details.append(category, name, description, meta);

  ui.mainAction.disabled = !owned && coins < item.price;
  ui.mainAction.textContent = !owned
    ? coins < item.price
      ? 'Not enough coins'
      : `Buy · ◈ ${money(item.price)}`
    : equipped
      ? 'Equipped'
      : 'Equip outfit';

  ui.mainAction.classList.toggle('is-equipped', owned && equipped);
  ui.unequip.disabled = !equippedId;
}

function previewSelected() {
  const item = outfits.find((entry) => entry.id === selectedId);
  if (!item) return;

  const url = garmentUrls[item.id];
  if (url) {
    loadModel(url, fileExtension(url), (object) => showGarment(object, item.name), {
      status: 'OUTFIT PREVIEW',
    });
  } else {
    applyDemoOutfit(item);
    ui.status.textContent = 'OUTFIT PREVIEW';
  }
}

function equip(item) {
  if (!purchased.has(item.id)) return;

  const finishEquip = (object) => {
    equippedId = item.id;
    showGarment(object, item.name);
    persist();
    renderList();
    renderDetails();
    notify(`${item.name} equipped.`);
  };

  const url = garmentUrls[item.id];
  if (url) {
    loadModel(url, fileExtension(url), finishEquip, { status: 'EQUIPPED' });
  } else {
    equippedId = item.id;
    applyDemoOutfit(item);
    persist();
    renderList();
    renderDetails();
    notify(`${item.name} equipped.`);
  }
}

ui.preview.addEventListener('click', previewSelected);

ui.mainAction.addEventListener('click', () => {
  const item = outfits.find((entry) => entry.id === selectedId);
  if (!item) return;

  if (!purchased.has(item.id)) {
    if (coins < item.price) return;

    coins -= item.price;
    purchased.add(item.id);
    persist();
    renderList();
    renderDetails();
    notify(`${item.name} added to your wardrobe.`);
  } else if (equippedId !== item.id) {
    equip(item);
  }
});

ui.unequip.addEventListener('click', () => {
  equippedId = null;
  removeCurrentGarment();

  ui.characterLabel.textContent =
    characterRoot?.name === 'demo-character' ? 'Muse / Base look' : 'Custom character';

  persist();
  renderList();
  renderDetails();
  notify('Outfit unequipped.');
});

$('#reset-camera')?.addEventListener('click', () => {
  camera.position.set(0, 1.65, 5.2);
  controls.target.set(0, 1.35, 0);
  controls.update();
});

$('#reset-demo')?.addEventListener('click', () => {
  localStorage.removeItem(STORAGE_KEY);
  location.reload();
});

function handleFiles(fileList, target) {
  const files = [...(fileList || [])];
  const modelFile = files.find((file) => /\.(glb|gltf|obj)$/i.test(file.name));
  if (!modelFile) {
    notify('Choose a .glb, .gltf, or .obj model file.');
    return;
  }

  const fileUrls = new Map(
    files.map((file) => [file.name.toLowerCase(), URL.createObjectURL(file)]),
  );

  // Map companion files (such as MTL textures) to their local object URLs.
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((requestedUrl) => {
    const name = decodeURIComponent(requestedUrl).split(/[\\/]/).pop().toLowerCase();
    return fileUrls.get(name) || requestedUrl;
  });

  const mtlFile = modelFile.name.toLowerCase().endsWith('.obj')
    ? files.find((file) => file.name.toLowerCase() ===
        `${modelFile.name.replace(/\.obj$/i, '').toLowerCase()}.mtl`)
    : null;

  const options = {
    manager,
    mtlUrl: mtlFile ? fileUrls.get(mtlFile.name.toLowerCase()) : undefined,
  };

  loadModel(
    fileUrls.get(modelFile.name.toLowerCase()),
    modelFile.name,
    (object) => {
      if (target === 'character') loadCharacter(object);
      else showGarment(object, 'Custom garment');
    },
    options,
  );
}

$('#character-file')?.addEventListener('change', (event) => {
  handleFiles(event.target.files, 'character');
});

$('#garment-file')?.addEventListener('change', (event) => {
  handleFiles(event.target.files, 'garment');
});

$('#load-character-url')?.addEventListener('click', () => {
  const url = $('#character-url')?.value.trim();
  if (!url) return notify('Enter a character model URL.');
  loadModel(url, fileExtension(url), loadCharacter);
});

$('#load-garment-url')?.addEventListener('click', () => {
  const url = $('#garment-url')?.value.trim();
  if (!url) return notify('Enter a garment model URL.');
  loadModel(url, fileExtension(url), (object) => showGarment(object, 'Custom garment'));
});

$('#save-garment-url')?.addEventListener('click', () => {
  const url = $('#garment-url')?.value.trim();
  if (!url) return notify('Enter a garment model URL first.');

  garmentUrls[selectedId] = url;
  persist();
  notify(`Model URL saved to ${outfits.find((item) => item.id === selectedId)?.name}.`);
});

ui.list.addEventListener('keydown', (event) => {
  if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;

  event.preventDefault();
  const index = outfits.findIndex((item) => item.id === selectedId);
  const offset = event.key === 'ArrowDown' ? 1 : -1;
  selectedId = outfits[(index + offset + outfits.length) % outfits.length].id;

  renderList();
  renderDetails();
  ui.list.querySelector('.selected')?.focus();
});

renderList();
renderDetails();

const initialOutfit = outfits.find((item) => item.id === equippedId);
if (initialOutfit && purchased.has(initialOutfit.id)) {
  equip(initialOutfit);
}
