import * as THREE from "three";
import { initAudio, setMasterGain, setMacro, trigger } from "./rnbo.js";
import { Input } from "./playerInput.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";


const canvas = document.getElementById("c");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
const input = new Input(canvas);

renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

const scene = new THREE.Scene();

const loader = new GLTFLoader();

let character = null;

function loadCharacter() {
  
loader.load("/models/bottle.glb", (gltf) => {
  const model = gltf.scene;

  // Wrapper becomes the clean pivot/origin
  character = new THREE.Group();
  character.add(model);

  // --- 1) Compute bounds BEFORE changes ---
  model.updateWorldMatrix(true, true);
  let box = new THREE.Box3().setFromObject(model);
  let center = box.getCenter(new THREE.Vector3());
  let size = box.getSize(new THREE.Vector3());

  console.log("BEFORE size:", size, "center:", center);

  // --- 2) Recenter geometry so its center is at wrapper origin ---
  // (move the child, not the wrapper)
  model.position.sub(center);

  // Force matrix update after moving it
  model.updateWorldMatrix(true, true);

  // --- 3) Recompute bounds to VERIFY ---
  box = new THREE.Box3().setFromObject(model);
  center = box.getCenter(new THREE.Vector3());
  size = box.getSize(new THREE.Vector3());

  console.log("AFTER size:", size, "center:", center); // should be ~ (0,0,0)

  // --- 4) Scale to a target height (optional but very useful) ---
  const TARGET_HEIGHT = 1.8; // “human-ish”
  const s = TARGET_HEIGHT / (size.y || 1);
  character.scale.setScalar(s);

  // Attach exactly at player origin (not random)
  player.add(character);
  character.position.set(0, 0, 0);

  const GLOW_COLOR = new THREE.Color(0x66ccff); // pick any color
const GLOW_INTENSITY = 0.3;                  // 0.5–10

model.traverse((o) => {
  if (!o.isMesh) return;

  const mats = Array.isArray(o.material) ? o.material : [o.material];
  for (const m of mats) {
    if (!m) continue;

    // Most GLB materials are MeshStandardMaterial (supports emissive)
    if ("emissive" in m) {
      m.emissive = GLOW_COLOR;
      m.emissiveIntensity = GLOW_INTENSITY;

      // Optional: if your texture is dark, this helps it still read
      // m.color.set(0xffffff);
    } else {
      // If it's some odd material type, force a standard material
      o.material = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: GLOW_COLOR,
        emissiveIntensity: GLOW_INTENSITY,
      });
    }

    m.needsUpdate = true;
  }
});


  // If you want, hide capsule mesh only (doesn't hide child)
  // player.material.visible = false;
});

}


loader.load(
  "/models/scene.glb",
  (gltf) => {
    console.log("✅ LOADED GLB");

    const level = gltf.scene;
    scene.add(level);

    // Make sure it renders even if lights/materials are weird
    level.traverse((o) => {
      if (o.isMesh) {
        o.frustumCulled = false;
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    level.scale.set(0.001, 0.0013, 0.0029);
    level.position.set(0, 0, 0);
    level.rotation.set(0, 3.142, 0);




    // Compute bounds
    const box = new THREE.Box3().setFromObject(level);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    console.log("size:", size);
    console.log("center:", center);

    // Center it at origin so it can't be “somewhere else”
    // level.position.sub(center);

    // Add a visible helper around it
    const helper = new THREE.Box3Helper(new THREE.Box3().setFromObject(level), 0xffff00);
    scene.add(helper);

    // Put camera so it MUST see it
    const maxDim = Math.max(size.x, size.y, size.z) || 10;
    camera.position.set(0, maxDim * 0.8, maxDim * 1.8);
    camera.lookAt(0, maxDim * 0.2, 0);

    // Optional: make it huge just to test
    // level.scale.set(10, 10, 10);
  },
  undefined,
  (err) => {
    console.error("❌ FAILED TO LOAD GLB", err);
  }
);



scene.fog = new THREE.Fog(0x07070b, 6, 34);

const camera = new THREE.PerspectiveCamera(60, 2, 0.1, 200);
camera.position.set(0, 2, 6);

const lightA = new THREE.DirectionalLight(0xffffff, 1.0);
lightA.position.set(3, 6, 2);
scene.add(lightA);

const lightB = new THREE.AmbientLight(0xffffff, 0.35);
scene.add(lightB);


// Ground-level moving light
        const groundLight = new THREE.SpotLight(
          0xffffff, // color
          10.2,      // intensity
          60,       // distance
          Math.PI / 6, // angle
          0.3,      // penumbra
          0.2       // decay
        );

        groundLight.position.set(5, 1.2, 5); // near the ground
        scene.add(groundLight);

        // Aim it at the house center
        const groundTarget = new THREE.Object3D();
        groundTarget.position.set(0, 2, 0); // adjust to center of house
        scene.add(groundTarget);
        groundLight.target = groundTarget;



let yVel = 0;
let grounded = true;

const GRAVITY = 30;     // tune
const JUMP_VEL = 10;    // tune
const GROUND_Y = 1.0;   // IMPORTANT: your current “floor” is y = 1.0


// Floor
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 40),
  new THREE.MeshStandardMaterial({ color: 0x13131b, roughness: 0.95, metalness: 0.1 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// Room shell (an interior-ish box)
const room = new THREE.Mesh(
  new THREE.BoxGeometry(40, 15, 40),
  new THREE.MeshStandardMaterial({ color: 0x0f0f16, roughness: 0.98, metalness: 0.05, side: THREE.BackSide })
);
room.position.y = 3;
scene.add(room);

// Obstacles
const obstacles = [];
function addBox(x, y, z, sx, sy, sz) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(sx, sy, sz),
    new THREE.MeshStandardMaterial({ color: 0x1a1a25, roughness: 0.9, metalness: 0.15 })
  );
  m.position.set(x, y + sy/2, z);
  scene.add(m);
  obstacles.push({ mesh: m, half: new THREE.Vector3(sx/2, sy/2, sz/2) });
}
// addBox(0, 0, 0, 3, 2.2, 3);
// addBox(-5, 0, 3, 2, 3.0, 6);
// addBox(5, 0, -4, 2, 2.0, 7);
// addBox(-2, 0, -6, 5, 1.4, 2);

// Player
const player = new THREE.Mesh(
  new THREE.CapsuleGeometry(0.35, 1.0, 6, 12),
  new THREE.MeshStandardMaterial({ color: 0xe9e9f2, roughness: 0.7, metalness: 0.05 })
);
player.position.set(0, 1.0, 7);
scene.add(player);

loadCharacter();

// UI wiring


const master = document.getElementById("master");
const masterVal = document.getElementById("masterVal");
const macro = document.getElementById("macro");
const macroVal = document.getElementById("macroVal");

window.addEventListener(
  "pointerdown",
  async () => {
    await initAudio();
    const hz = Number(macro.value);
    setMacro(hz);
    if (macroVal) macroVal.textContent = Math.round(hz);
  },
  { once: true }
);

macro.addEventListener("input", () => {
  const v = Number(macro.value);      // 0..1
  macroVal.textContent = v.toFixed(3);
  setMacro(v);
});



// Simple collision helpers
function aabbIntersects(p, half, bPos, bHalf) {
  return Math.abs(p.x - bPos.x) <= (half.x + bHalf.x) &&
         Math.abs(p.y - bPos.y) <= (half.y + bHalf.y) &&
         Math.abs(p.z - bPos.z) <= (half.z + bHalf.z);
}

const playerHalf = new THREE.Vector3(0.35, 1.0, 0.35);
const velocity = new THREE.Vector3();
const forward = new THREE.Vector3();
const right = new THREE.Vector3();

let lastT = performance.now();
let macroSmoothed = 0;

function resize() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== w || canvas.height !== h) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
}
window.addEventListener("resize", resize);

function animate() {
  requestAnimationFrame(animate);
  resize();




  const now = performance.now();
  const dt = Math.min((now - lastT) / 1000, 0.033);
  lastT = now;

  // Movement direction relative to camera yaw (orbit)
  const yaw = input.yaw;
  forward.set(Math.sin(yaw), 0, Math.cos(yaw)).normalize().multiplyScalar(-1);
  right.set(Math.cos(yaw), 0, -Math.sin(yaw)).normalize();

  const wish = new THREE.Vector3();
  if (input.keys["KeyW"]) wish.add(forward);
  if (input.keys["KeyS"]) wish.sub(forward);
  if (input.keys["KeyD"]) wish.add(right);
  if (input.keys["KeyA"]) wish.sub(right);
  if (wish.lengthSq() > 0) wish.normalize();

  const speed = (input.keys["ShiftLeft"] || input.keys["ShiftRight"]) ? 4.0 : 2.3;
  velocity.copy(wish).multiplyScalar(speed);

            // --- WASD movement drives macro strongly ---
          const sprintMax = 4.0; // your sprint speed
          let norm = THREE.MathUtils.clamp(velocity.length() / sprintMax, 0, 1);

          // Boost walking so it reaches higher macro
          norm = THREE.MathUtils.clamp(norm * 2.8, 0, 2);

          if (norm > 1.9) norm = 1.0 + (norm - 1.0) * 0.75; 

          // Curve to make low speeds more audible
          const macroTarget = Math.pow(norm, 10.65);

          // Smooth
          const smoothing = 1 - Math.pow(0.0015, dt);
          macroSmoothed += (macroTarget - macroSmoothed) * smoothing;

          // Send to RNBO
          setMacro(macroSmoothed);

          // OPTIONAL: update the UI so you can SEE it changing
          macro.value = String(macroSmoothed);
          macroVal.textContent = macroSmoothed.toFixed(3);



  // Attempt move with naive collision
          const next = player.position.clone().addScaledVector(velocity, dt);

          // --- JUMP / GRAVITY ---
          if (input.consumeTrigger() && grounded) {
            yVel = JUMP_VEL;
            grounded = false;
            // optional: also trigger sound
            // trigger();
          }

          // gravity
          yVel -= GRAVITY * dt;
          next.y = player.position.y + yVel * dt;

          // ground collision
          if (next.y <= GROUND_Y) {
            next.y = GROUND_Y;
            yVel = 0;
            grounded = true;
          }

          // Room bounds (inside box)
          next.x = THREE.MathUtils.clamp(next.x, -28.2, 28.2);
          next.z = THREE.MathUtils.clamp(next.z, -28.2, 28.2);


  // // Attempt move with naive collision
  // const next = player.position.clone().addScaledVector(velocity, dt);

  // // Room bounds (inside box)
  // next.x = THREE.MathUtils.clamp(next.x, -8.2, 8.2);
  // next.z = THREE.MathUtils.clamp(next.z, -8.2, 8.2);
  // next.y = 1.0;

  let blocked = false;
  for (const o of obstacles) {
    if (aabbIntersects(next, playerHalf, o.mesh.position, o.half)) {
      blocked = true;
      break;
    }
  }
  if (!blocked) player.position.copy(next);

  // Camera orbit around player (third-person)
  const camDist = 7.5;
  const camHeight = 2.1;
  const pitch = input.pitch;
  const offset = new THREE.Vector3(
    Math.sin(yaw) * camDist * Math.cos(pitch),
    camHeight + Math.sin(pitch) * 1.2,
    Math.cos(yaw) * camDist * Math.cos(pitch)
  );
  camera.position.copy(player.position).add(offset);
  camera.lookAt(player.position.x, player.position.y + 0.9, player.position.z);

  // Macro mapping from speed (smooth)
  const speedNorm = THREE.MathUtils.clamp(velocity.length() / 4.0, 0, 1);
  macroSmoothed += (speedNorm - macroSmoothed) * (1 - Math.pow(0.001, dt)); // smooth
  setMacro(macroSmoothed);

  // Trigger (space) -> RNBO event if available
    // if (input.consumeTrigger()) trigger();

  // Some visual response to macro (fog)
  scene.fog.near = 5 + macroSmoothed * 3;
  scene.fog.far = 28 - macroSmoothed * 6;

        const t = performance.now() * 0.001;

        // Slow horizontal sweep near the ground
        groundLight.position.x = Math.cos(t * 0.6) * 8;
        groundLight.position.z = Math.sin(t * 0.6) * 8;

        // Optional subtle vertical motion (still near ground)
        groundLight.position.y = 1.0 + Math.sin(t * 1.3) * 0.3;


  renderer.render(scene, camera);
}
animate();
