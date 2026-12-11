import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const canvas = document.getElementById("shirtCanvas");
const swatchesWrap = document.getElementById("swatches");

const COLORS = [
  { name: "বেগুনি", hex: 0x7c5cff },
  { name: "গোলাপি", hex: 0xff5c9d },
  { name: "নীল", hex: 0x3884ff },
  { name: "সবুজ", hex: 0x22c55e },
  { name: "কমলা", hex: 0xff8a3d },
  { name: "লাল", hex: 0xef4444 },
  { name: "সাদা", hex: 0xf5f5f7 },
  { name: "কালো", hex: 0x1d1d27 },
];

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
camera.position.set(0, 0.4, 6.2);

const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
keyLight.position.set(3, 5, 4);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x7c5cff, 1.4);
rimLight.position.set(-4, 2, -3);
scene.add(rimLight);

const fillLight = new THREE.DirectionalLight(0xff5c9d, 0.6);
fillLight.position.set(2, -3, 2);
scene.add(fillLight);

const ambient = new THREE.AmbientLight(0xffffff, 0.35);
scene.add(ambient);

function createShirtShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.32, 1.15);
  s.quadraticCurveTo(0, 0.82, 0.32, 1.15);
  s.lineTo(0.9, 0.95);
  s.lineTo(1.55, 0.5);
  s.lineTo(1.26, 0.1);
  s.lineTo(0.72, 0.38);
  s.lineTo(0.72, -1.25);
  s.quadraticCurveTo(0, -1.35, -0.72, -1.25);
  s.lineTo(-0.72, 0.38);
  s.lineTo(-1.26, 0.1);
  s.lineTo(-1.55, 0.5);
  s.lineTo(-0.9, 0.95);
  s.closePath();
  return s;
}

const shape = createShirtShape();
const geometry = new THREE.ExtrudeGeometry(shape, {
  depth: 0.34,
  bevelEnabled: true,
  bevelThickness: 0.09,
  bevelSize: 0.09,
  bevelSegments: 8,
  curveSegments: 32,
});
geometry.center();

const shirtMaterial = new THREE.MeshStandardMaterial({
  color: COLORS[0].hex,
  roughness: 0.62,
  metalness: 0.05,
});

const shirt = new THREE.Mesh(geometry, shirtMaterial);
shirt.castShadow = true;
scene.add(shirt);

const collar = new THREE.Mesh(
  new THREE.TorusGeometry(0.4, 0.06, 16, 48),
  new THREE.MeshStandardMaterial({
    color: 0x15151f,
    roughness: 0.5,
    metalness: 0.15,
  })
);
collar.position.set(0, 0.98, 0.26);
collar.scale.set(1, 0.55, 0.6);
collar.rotation.x = -0.12;
shirt.add(collar);

const print = new THREE.Mesh(
  new THREE.CircleGeometry(0.34, 48),
  new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.4,
    metalness: 0.1,
    transparent: true,
    opacity: 0.9,
  })
);
print.position.set(0, 0.15, 0.28);
shirt.add(print);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(3.4, 64),
  new THREE.ShadowMaterial({ opacity: 0.28 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -1.85;
ground.receiveShadow = true;
scene.add(ground);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.enablePan = false;
controls.minDistance = 4;
controls.maxDistance = 9;
controls.autoRotate = true;
controls.autoRotateSpeed = 2.2;

function resize() {
  const { clientWidth, clientHeight } = canvas.parentElement;
  renderer.setSize(clientWidth, clientHeight, false);
  camera.aspect = clientWidth / clientHeight;
  camera.updateProjectionMatrix();
}

window.addEventListener("resize", resize);
resize();

const clock = new THREE.Clock();

function animate() {
  const t = clock.getElapsedTime();
  shirt.position.y = Math.sin(t * 1.4) * 0.08;
  shirt.rotation.z = Math.sin(t * 0.9) * 0.03;
  print.material.opacity = 0.75 + Math.sin(t * 2) * 0.15;
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

animate();

COLORS.forEach((color, i) => {
  const swatch = document.createElement("button");
  swatch.className = `swatch${i === 0 ? " active" : ""}`;
  swatch.style.background = `#${color.hex.toString(16).padStart(6, "0")}`;
  swatch.title = color.name;
  swatch.setAttribute("aria-label", `রঙ: ${color.name}`);
  swatch.addEventListener("click", () => {
    shirtMaterial.color.setHex(color.hex);
    document
      .querySelectorAll(".swatch")
      .forEach((s) => s.classList.remove("active"));
    swatch.classList.add("active");
  });
  swatchesWrap.appendChild(swatch);
});

canvas.addEventListener("pointerdown", () => {
  controls.autoRotate = false;
  clearTimeout(canvas._resumeTimer);
  canvas._resumeTimer = setTimeout(() => {
    controls.autoRotate = true;
  }, 4000);
});
