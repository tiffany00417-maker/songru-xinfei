/* =========================================================
   mimi3d.js：主畫面的 3D 米米（models/mimi.glb）
   - 平常輕輕呼吸、左右擺動；點一下會跳起來轉一圈（app.js 呼叫 Mimi3D.jump）
   - 手指左右拖曳可以轉米米看背面，放開會慢慢轉回來
   - 穿上的衣服（data.js 的 wear3d）貼在模型上，跟著米米一起動
   - 手機不支援 3D 或模型載不到時，保留原本的 2D 米米
   ========================================================= */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const box = document.getElementById('mimi3d');
const home = document.getElementById('s-home');
const H = 1.9;                       // 模型縮放後的高度（公尺），衣服座標用這個尺度
const Mimi3D = { ok:false, start, stop, jump, setWear };
window.Mimi3D = Mimi3D;

let renderer, scene, camera, root, model, wearGroup, running = false, raf = 0;
let jumpT = -1, dragRot = 0, dragging = false, dragX = 0, moved = 0, wearList = [];
const texLoader = new THREE.TextureLoader();

function init(){
  try{
    renderer = new THREE.WebGLRenderer({ alpha:true, antialias:true, powerPreference:'low-power' });
  }catch(e){ return; }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  box.appendChild(renderer.domElement);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(30, 1, .1, 50);
  camera.position.set(0, 1.05, 4.6);
  camera.lookAt(0, 1.05, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 2.1));
  const sun = new THREE.DirectionalLight(0xffffff, 1.3); sun.position.set(1.2, 2.5, 3); scene.add(sun);
  root = new THREE.Group(); scene.add(root);
  wearGroup = new THREE.Group(); root.add(wearGroup);

  new GLTFLoader().load('models/mimi.glb', g => {
    model = g.scene;
    // 置中、腳貼地、縮放成固定高度
    const b = new THREE.Box3().setFromObject(model), size = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
    const k = H / size.y;
    model.scale.setScalar(k);
    model.position.set(-c.x * k, -b.min.y * k, -c.z * k);
    root.add(model);
    Mimi3D.ok = true;
    home.classList.add('m3d');
    resize();
    buildWear();
    window.dispatchEvent(new Event('mimi3d-ready'));
    if(home.classList.contains('on')) start();
  }, undefined, () => { Mimi3D.ok = false; });

  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => { if(document.hidden) cancelAnimationFrame(raf); else if(running) loop(); });

  // 拖曳轉身（移動很少就當作點一下，交給 app.js 的 click）
  box.addEventListener('pointerdown', e => { dragging = true; dragX = e.clientX; moved = 0; box.setPointerCapture && box.setPointerCapture(e.pointerId); });
  box.addEventListener('pointermove', e => {
    if(!dragging) return;
    const dx = e.clientX - dragX; dragX = e.clientX; moved += Math.abs(dx);
    dragRot += dx / Math.max(120, box.clientWidth) * Math.PI * 1.6;
  });
  const up = () => { dragging = false; };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  box.addEventListener('click', e => { if(moved > 10){ e.stopImmediatePropagation(); e.preventDefault(); } }, true);
}

function resize(){
  if(!renderer) return;
  const w = box.clientWidth, h = box.clientHeight;
  if(!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}

/* ---------- 衣服：一張貼圖一片小板子，貼在米米前面 ---------- */
function setWear(list){ wearList = list || []; buildWear(); }
function buildWear(){
  if(!wearGroup) return;
  wearGroup.children.slice().forEach(m => { wearGroup.remove(m); m.geometry.dispose(); m.material.map && m.material.map.dispose(); m.material.dispose(); });
  wearList.forEach((w, i) => {
    const [x, y, z, width] = w.at;
    const tex = texLoader.load(w.src, () => render());
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map:tex, transparent:true, depthTest:false, depthWrite:false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width * w.aspect), mat);
    mesh.position.set(x, y, z); mesh.renderOrder = 10 + i;
    wearGroup.add(mesh);
  });
  render();
}

/* ---------- 動畫 ---------- */
function jump(){ jumpT = performance.now(); if(!running) start(); }
function start(){ if(!Mimi3D.ok || running) return; running = true; resize(); loop(); }
function stop(){ running = false; cancelAnimationFrame(raf); }
function render(){ if(renderer && Mimi3D.ok) renderer.render(scene, camera); }
function loop(now = performance.now()){
  if(!running) return;
  raf = requestAnimationFrame(loop);
  const t = now / 1000;
  if(!dragging) dragRot *= .9;                          // 放開後慢慢轉回正面
  let y = 0, spin = 0, sq = 1;
  if(jumpT > 0){
    const p = (now - jumpT) / 700;
    if(p >= 1) jumpT = -1;
    else { y = Math.sin(p * Math.PI) * .28; spin = p * Math.PI * 2; sq = 1 + Math.sin(p * Math.PI * 2) * .04; }
  }
  root.position.y = y;
  root.rotation.y = Math.sin(t * .7) * .22 + dragRot + spin;
  root.rotation.z = Math.sin(t * 1.1) * .025;
  root.scale.set(1 / Math.sqrt(sq), (1 + Math.sin(t * 2.2) * .012) * sq, 1 / Math.sqrt(sq));
  // 轉到背面時衣服先藏起來（衣服是貼在正面的）
  wearGroup.visible = Math.cos(root.rotation.y) > .25;
  render();
}

init();
