/* Interactive 3D Ultrasound Console (User Interface (UI) > Interactive 3D Ultrasound Console)
   Loaded on demand by main.js and removed when another part is selected.
   Uses the same Three.js + OrbitControls (importmap in index.html), the same console layout/materials as
   console3d.js, and the existing CSS classes (has-3d, us-ui, us-tooltip, is-full). No new libraries. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createUltrasoundConsole, makeStudioEnv, keyGeometry } from './usconsole-model.js';

let app = null;
export function mount(container, opts) { if (!app) app = build(container, opts); }
export function unmount() { if (app) { app.destroy(); app = null; } }

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const MODE_NAME = { B: "B-MODE", M: "M-MODE", D: "DOPPLER" };

function build(container, opts) {
  /* opts.test is set only by the maintenance "Test Function" (steps3d.js); the normal UI section passes nothing and behaves as before */
  const T = opts && opts.test;
  const ev = (t, d) => { if (T && T.onEvent) T.onEvent(t, d); };
  const blockMsg = (kind) => (T && T.blocked ? T.blocked(kind) : "");
  container.classList.add("has-3d");

  /* ---------- scene / camera / renderer ---------- */
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x030507);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const dom = renderer.domElement;
  dom.tabIndex = 0; dom.style.outline = "none"; dom.style.cursor = "grab";
  container.appendChild(dom);

  const controls = new OrbitControls(camera, dom);
  controls.enableDamping = true; controls.dampingFactor = 0.06;
  controls.minDistance = 3; controls.maxDistance = 45; controls.maxPolarAngle = Math.PI * 0.49;

  scene.add(new THREE.AmbientLight(0xffffff, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.position.set(5, 10, 7); sun.castShadow = true;
  const coarse = !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, far: 45 });
  scene.add(sun);
  const blueLight = new THREE.PointLight(0x159bc8, 25, 15);
  blueLight.position.set(-5, 4, -3); scene.add(blueLight);

  const buttonMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f7, roughness: 0.3, metalness: 0.18 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x168dbb, roughness: 0.3, metalness: 0.25 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x34434d, roughness: 0.35, metalness: 0.5 });
  const group = new THREE.Group(); scene.add(group);
  function box(parent, w, h, d, x, y, z, m) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  }
  /* Console body, tilted monitor, knob row, trackball, TGC sliders and probe holders come from the shared design
     (usconsole-model.js). This call builds a brand-new, independent instance of that design. */
  const cons = createUltrasoundConsole();
  group.add(cons.root);
  const envTex = makeStudioEnv(renderer);
  cons.setEnvMap(envTex);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0x050608, roughness: 0.85 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -4.85; ground.receiveShadow = true; scene.add(ground);

  /* ---------- simulator state ---------- */
  const P = { mode: "B", frozen: false, gain: 60, depth: 10, focus: 5, zoom: 1, tgc: [50, 50, 50, 50, 50, 50],
    cursor: false, caliper: false, A: null, cx: 0.5, cy: 0.45, note: "", toast: "", toastUntil: 0, dirty: true };
  const toast = (t) => { P.toast = t; P.toastUntil = performance.now() + 1600; P.dirty = true; };
  const items = [];   /* everything the user can touch */
  P.sel = "";

  /* ---------- 3D monitor (canvas texture) ---------- */
  const W = 1024, H = 640, IX = 16, IY = 58, IW = 660, IH = 500;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d");
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  /* frame, housing and hinge are part of the shared console model; only the live screen texture goes on its face */
  const mon = cons.monitor.group;
  const face = cons.monitor.face;
  face.material.dispose();
  face.material = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });

  /* strip buffer for M-mode / Doppler (scrolls while live, stops when frozen) */
  const sc = document.createElement("canvas"); sc.width = IW; sc.height = 170;
  const sg = sc.getContext("2d");
  let frame = 0, ph = 0, seed = 1, lastDraw = 0;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const mono = (px) => "bold " + px + "px ui-monospace, Consolas, monospace";
  const ACC = "#2fb8c4", GRN = "#3ddc97", AMB = "#e0a64a";
  const gainF = () => 0.25 + P.gain / 100 * 1.5;
  const tgcF = (i) => 0.35 + 1.3 * P.tgc[clamp(i, 0, 5)] / 100;
  const effD = () => P.depth / P.zoom;   /* ZOOM magnifies: shows a shallower field of view */
  /* the structures drawn on the image (vessel, cyst) in screen pixels: used to select them with the cursor in the test */
  function anat() {
    const sh = P.mode === "B" ? 0 : 170, R = IH - 30 - sh, ax = IX + IW / 2, ay = IY + 14, D = effD(), k = R / D, o = {};
    if (5 - 0.9 < D) o.vessel = { x: ax, y: ay + 5 * k, r: 0.9 * k };
    if (8 - 0.8 < D) o.cyst = { x: ax - 2.8 * k, y: ay + 8 * k, r: 0.8 * k };
    return o;
  }

  function sector(ax, ay, R, half, n) {
    const D = effD(), k = R / D;
    g.save(); g.beginPath(); g.moveTo(ax, ay); g.arc(ax, ay, R, Math.PI / 2 - half, Math.PI / 2 + half); g.closePath(); g.clip();
    g.fillStyle = "#04080b"; g.fillRect(ax - R, ay, R * 2, R + 2);
    seed = frame * 977 + 13;
    const gf = gainF();
    for (let i = 0; i < n; i++) {
      const r = 14 + rnd() * (R - 14), th = Math.PI / 2 + (rnd() * 2 - 1) * half, dcm = r / k;
      const fb = 1 + 0.6 * Math.exp(-Math.pow(dcm - P.focus, 2) / 3);
      const v = clamp((25 + rnd() * 120) * gf * tgcF(Math.floor(r / R * 6)) * fb * (1 - r / R * 0.35), 0, 255) | 0;
      g.fillStyle = "rgb(" + v + "," + v + "," + v + ")";
      g.fillRect(ax + Math.cos(th) * r, ay + Math.sin(th) * r, 2.6, 2.6);
    }
    /* anatomy (positions in cm -> pixels): vessel on the central line, cyst, diaphragm */
    const rv = 0.9 * (1 + 0.15 * Math.sin(ph)), yv = ay + 5 * k;
    if (5 - rv < D) {
      g.fillStyle = "#010203"; g.beginPath(); g.arc(ax, yv, rv * k, 0, 7); g.fill();
      g.strokeStyle = "rgba(235,235,235," + clamp(0.25 + gf * 0.35, 0, 0.9) + ")"; g.lineWidth = 3; g.stroke();
      if (P.mode === "D") {   /* colour flow: red toward / blue away, pulsating */
        const a = clamp(0.35 + 0.5 * Math.max(0, Math.sin(ph)), 0, 0.9);
        g.globalAlpha = a; g.fillStyle = "#ff4030"; g.beginPath(); g.arc(ax, yv - rv * k * 0.25, rv * k * 0.7, 0, 7); g.fill();
        g.fillStyle = "#2a6bff"; g.beginPath(); g.arc(ax, yv + rv * k * 0.3, rv * k * 0.55, 0, 7); g.fill(); g.globalAlpha = 1;
      }
    }
    if (8 - 0.8 < D) {
      const cx = ax - 2.8 * k, cy = ay + 8 * k, gr = g.createRadialGradient(cx, cy, 1, cx, cy, 0.8 * k);
      gr.addColorStop(0, "#000"); gr.addColorStop(0.85, "#020405"); gr.addColorStop(1, "rgba(220,220,220,.55)");
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 0.8 * k, 0, 7); g.fill();
    }
    if (13 < D) {
      g.strokeStyle = "rgba(235,235,235," + clamp(0.2 + gf * 0.3, 0, 0.85) + ")"; g.lineWidth = 4;
      g.beginPath(); g.arc(ax, ay, 13 * k, Math.PI / 2 - half, Math.PI / 2 + half); g.stroke();
    }
    if (P.mode === "M" || P.mode === "D") {   /* M-line / Doppler beam + gate */
      g.strokeStyle = "rgba(255,213,74,.8)"; g.setLineDash([6, 5]); g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax, ay + R); g.stroke(); g.setLineDash([]);
      if (P.mode === "D") { g.strokeStyle = "#ffd54a"; g.strokeRect(ax - 9, yv - 5, 18, 10); }
    }
    g.restore();
    g.strokeStyle = "rgba(47,184,196,.35)"; g.lineWidth = 1;
    g.beginPath(); g.moveTo(ax, ay); g.arc(ax, ay, R, Math.PI / 2 - half, Math.PI / 2 + half); g.closePath(); g.stroke();
    return k;
  }

  /* advance the scrolling strip by a few columns (only called while live) */
  function stripStep(h) {
    const dx = 6, D = effD(), k = h / D, gf = gainF();
    sg.drawImage(sc, -dx, 0);
    sg.fillStyle = "#010304"; sg.fillRect(IW - dx, 0, dx, h);
    for (let c = 0; c < dx; c++) {
      const x = IW - dx + c, t = ph + c * 0.04;
      if (P.mode === "M") {
        for (let i = 0; i < 16; i++) {   /* speckle along the beam */
          const y = Math.random() * h, v = clamp((20 + Math.random() * 70) * gf * tgcF(Math.floor(y / h * 6)), 0, 255) | 0;
          sg.fillStyle = "rgb(" + v + "," + v + "," + v + ")"; sg.fillRect(x, y, 1, 2);
        }
        const rv = 0.9 * (1 + 0.15 * Math.sin(t)), a = clamp(0.3 + gf * 0.5, 0, 1);
        sg.fillStyle = "rgba(240,240,240," + a + ")";
        sg.fillRect(x, (5 - rv) * k - 1, 1, 3); sg.fillRect(x, (5 + rv) * k - 1, 1, 3);
        sg.fillRect(x, (13 + 0.4 * Math.sin(t * 0.4)) * k - 1, 1, 3); sg.fillRect(x, 0.6 * k, 1, 3);
      } else {
        const base = h * 0.62, env = Math.pow(Math.max(0, Math.sin(t)), 2) * 0.55 + 0.06 * Math.sin(t * 3) + 0.1;
        const top = base - clamp(env, 0, 0.6) * h;
        for (let y = top; y < base; y += 2) {
          const v = clamp((90 + Math.random() * 120) * gf * 0.8, 0, 255) | 0;
          sg.fillStyle = "rgb(" + v + "," + v + "," + v + ")"; sg.fillRect(x, y, 1, 2);
        }
        sg.fillStyle = "#fff"; sg.fillRect(x, top, 1, 2);
      }
    }
  }

  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.lineWidth = 1; g.textBaseline = "alphabetic";
    g.fillStyle = "#02070a"; g.fillRect(0, 0, W, H);
    g.fillStyle = "#0b1a22"; g.fillRect(0, 0, W, 46);
    g.textAlign = "left"; g.fillStyle = ACC; g.font = mono(22); g.fillText("MODE: " + MODE_NAME[P.mode], 18, 31);
    g.textAlign = "center"; g.fillStyle = "#93a4b5"; g.font = mono(18); g.fillText("PROBE C5-2   3.5 MHz", W / 2, 30);
    g.textAlign = "right"; g.fillStyle = P.frozen ? AMB : GRN; g.font = mono(22); g.fillText(P.frozen ? "FROZEN" : "LIVE", W - 18, 31);

    g.fillStyle = "#010304"; g.fillRect(IX, IY, IW, IH);
    const sh = P.mode === "B" ? 0 : 170, R = IH - 30 - sh, ax = IX + IW / 2, ay = IY + 14;
    const k = sector(ax, ay, R, 0.7, P.mode === "B" ? 2400 : 1500);
    if (sh) {
      const y0 = IY + IH - sh;
      g.fillStyle = "#020608"; g.fillRect(IX, y0, IW, sh); g.drawImage(sc, 0, 0, IW, sh, IX, y0, IW, sh);
      g.strokeStyle = "rgba(47,184,196,.4)"; g.strokeRect(IX, y0, IW, sh);
      g.fillStyle = ACC; g.font = mono(13); g.textAlign = "left"; g.fillText(P.mode === "M" ? "M-MODE  (depth vs time)" : "SPECTRAL DOPPLER  (velocity vs time)", IX + 8, y0 + 16);
      if (P.mode === "D") { g.strokeStyle = "rgba(47,184,196,.5)"; g.beginPath(); g.moveTo(IX, y0 + sh * 0.62); g.lineTo(IX + IW, y0 + sh * 0.62); g.stroke(); }
    }
    /* depth ruler + focus marker */
    g.font = mono(13); g.textAlign = "right"; g.fillStyle = "#6f8896";
    const D = effD(), step = D > 12 ? 4 : 2;
    for (let d = 0; d <= D; d += step) { g.fillRect(IX + IW - 14, ay + d * k, 6, 1); g.fillText(d.toFixed(0), IX + IW - 18, ay + d * k + 4); }
    g.fillStyle = AMB; const fy = ay + Math.min(P.focus, D) * k;
    g.beginPath(); g.moveTo(IX + 6, fy); g.lineTo(IX + 20, fy - 7); g.lineTo(IX + 20, fy + 7); g.fill();
    g.font = mono(13); g.textAlign = "left"; g.fillText("F " + P.focus, IX + 24, fy + 4);
    if (P.zoom > 1) { g.fillStyle = ACC; g.font = mono(15); g.fillText("ZOOM x" + P.zoom.toFixed(1), IX + 10, IY + 22); }

    /* cursor + caliper */
    const cx = IX + IW * P.cx, cy = IY + IH * P.cy;
    if (P.caliper && P.A) {
      const px = IX + IW * P.A.x, py = IY + IH * P.A.y;
      g.strokeStyle = "#ffd54a"; g.lineWidth = 1.5; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(px, py); g.lineTo(cx, cy); g.stroke(); g.setLineDash([]);
      g.fillStyle = "#ffd54a"; g.fillRect(px - 3, py - 3, 6, 6);
      g.font = mono(16); g.textAlign = "left"; g.fillText("D = " + (Math.hypot(cx - px, cy - py) / k).toFixed(2) + " cm", Math.min(cx, px) + 10, Math.min(cy, py) - 8);
    }
    if (P.cursor) {
      g.strokeStyle = "#ffd54a"; g.lineWidth = 1.5; g.beginPath();
      g.moveTo(cx - 11, cy); g.lineTo(cx + 11, cy); g.moveTo(cx, cy - 11); g.lineTo(cx, cy + 11); g.stroke();
    }
    if (T && P.sel && anat()[P.sel]) {
      const a = anat()[P.sel];
      g.strokeStyle = "#3ddc97"; g.lineWidth = 2.5; g.setLineDash([6, 4]); g.beginPath(); g.arc(a.x, a.y, a.r + 8, 0, 7); g.stroke(); g.setLineDash([]);
      g.fillStyle = "#3ddc97"; g.font = mono(15); g.textAlign = "left"; g.fillText("SELECTED: " + P.sel.toUpperCase(), Math.max(IX + 6, Math.min(a.x - 60, IX + IW - 190)), Math.max(IY + 40, a.y - a.r - 14));
    }
    g.strokeStyle = "#1d3340"; g.lineWidth = 1; g.strokeRect(IX, IY, IW, IH);

    /* parameters + TGC bars */
    const LX = 692, LW = 316;
    g.fillStyle = "#07131a"; g.fillRect(LX, IY, LW, IH); g.strokeStyle = "#1d3340"; g.strokeRect(LX, IY, LW, IH);
    g.fillStyle = ACC; g.textAlign = "left"; g.font = mono(15); g.fillText("PARAMETERS", LX + 12, IY + 24);
    const rows = [["MODE", MODE_NAME[P.mode]], ["GAIN", P.gain + " %"], ["DEPTH", P.depth + " cm"], ["FOCUS", P.focus + " cm"],
      ["ZOOM", "x" + P.zoom.toFixed(1)], ["IMAGE", P.frozen ? "FROZEN" : "LIVE"]];
    rows.forEach((r, i) => {
      const y = IY + 54 + i * 28;
      g.textAlign = "left"; g.font = mono(16); g.fillStyle = "#93a4b5"; g.fillText(r[0], LX + 14, y);
      g.textAlign = "right"; g.fillStyle = r[0] === "IMAGE" && P.frozen ? AMB : "#e8eef4"; g.fillText(r[1], LX + LW - 14, y);
    });
    g.fillStyle = ACC; g.textAlign = "left"; g.font = mono(15); g.fillText("TGC (near > far)", LX + 12, IY + 252);
    for (let i = 0; i < 6; i++) {
      const bx = LX + 22 + i * 48, bh = P.tgc[i] / 100 * 150;
      g.fillStyle = "#0e222c"; g.fillRect(bx, IY + 270, 28, 150);
      g.fillStyle = ACC; g.fillRect(bx, IY + 420 - bh, 28, bh);
      g.fillStyle = "#93a4b5"; g.font = mono(12); g.textAlign = "center"; g.fillText(P.tgc[i], bx + 14, IY + 438);
    }
    g.textAlign = "left"; g.fillStyle = "#6f8896"; g.font = mono(12);
    g.fillText(P.caliper ? "CALIPER ON" : P.cursor ? "CURSOR ON" : "", LX + 14, IY + 484);

    /* note line (typed on the 3D keyboard) + toast */
    g.fillStyle = "#07131a"; g.fillRect(IX, 568, W - 2 * IX, 56); g.strokeStyle = "#1d3340"; g.strokeRect(IX, 568, W - 2 * IX, 56);
    g.textAlign = "left"; g.fillStyle = "#6f8896"; g.font = mono(14); g.fillText("NOTE", IX + 12, 590);
    g.fillStyle = "#fff"; g.font = mono(22);
    g.fillText(P.note + (Math.floor(performance.now() / 500) % 2 ? "_" : " "), IX + 12, 614);
    if (performance.now() < P.toastUntil) {
      g.font = mono(24); g.textAlign = "center";
      const tw = g.measureText(P.toast).width + 40;
      g.fillStyle = "rgba(10,26,34,.94)"; g.fillRect(IX + IW / 2 - tw / 2, IY + 14, tw, 40);
      g.strokeStyle = ACC; g.strokeRect(IX + IW / 2 - tw / 2, IY + 14, tw, 40);
      g.fillStyle = "#fff"; g.fillText(P.toast, IX + IW / 2, IY + 42);
    }
  }

  /* ---------- controls: buttons, keys ---------- */
  function addBtn(name, x, z, w, d, o = {}) {
    const grp = new THREE.Group(); grp.position.set(x, 0.22, z); group.add(grp);
    const mat = (o.blue ? blueMat : buttonMat).clone();
    const mesh = new THREE.Mesh(keyGeometry(w, 0.18, d), mat); mesh.position.set(0, 0.12, 0); mesh.castShadow = true; mesh.receiveShadow = true; grp.add(mesh);
    const lc = document.createElement("canvas"); lc.width = Math.round(w * 180); lc.height = Math.round(d * 180);
    const lg = lc.getContext("2d"), lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace;
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.94, d * 0.94), new THREE.MeshBasicMaterial({ map: lt, transparent: true, depthWrite: false }));
    lab.rotation.x = -Math.PI / 2; lab.position.y = 0.215; grp.add(lab);
    const it = { kind: o.kind || "btn", name, mesh, grp, mat, hint: o.hint || "", on: o.on || (() => {}),
      setText(t) {
        lg.clearRect(0, 0, lc.width, lc.height); lg.fillStyle = o.blue ? "#fff" : "#263b48"; lg.textAlign = "center"; lg.textBaseline = "middle";
        lg.font = "bold " + Math.min(lc.height * 0.4, lc.width / (t.length * 0.66)) + "px Arial"; lg.fillText(t, lc.width / 2, lc.height / 2); lt.needsUpdate = true;
      },
      glow(on, col) { mat.emissive.set(on ? (col || 0x168dbb) : 0x000000); mat.emissiveIntensity = on ? 0.8 : 0; } };
    it.setText(o.text || name); items.push(it); return it;
  }
  function label(text, x, z, w = 1.2) {
    const c = document.createElement("canvas"); c.width = 256; c.height = 64;
    const t = c.getContext("2d"); t.font = "bold 34px Arial"; t.textAlign = "center"; t.textBaseline = "middle"; t.fillStyle = "#344b5a"; t.fillText(text, 128, 32);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.225, z); group.add(m);
  }

  const btn = {};
  const setMode = (m) => {
    P.mode = m; sg.clearRect(0, 0, IW, 170); sg.fillStyle = "#010304"; sg.fillRect(0, 0, IW, 170);
    ["B", "M", "D"].forEach((k) => btn[k].glow(k === m)); syncHud(); toast("MODE: " + MODE_NAME[m]);
  };
  function toggleFreeze() {
    P.frozen = !P.frozen; btn.F.setText(P.frozen ? "RESUME" : "FREEZE"); btn.F.glow(P.frozen, 0xe0a64a);
    syncHud(); toast(P.frozen ? "IMAGE FROZEN" : "LIVE RESUMED");
  }
  btn.B = addBtn("B-MODE", -3.9, -1.3, 1.0, 0.62, { text: "B-MODE", hint: "Switch to B-Mode (2D grey-scale image)", on: () => setMode("B") });
  btn.M = addBtn("M-MODE", -2.8, -1.3, 1.0, 0.62, { text: "M-MODE", hint: "Switch to M-Mode (motion over time)", on: () => { setMode("M"); window.CardioLab?.open("mmode"); } });
  btn.D = addBtn("DOPPLER", -1.7, -1.3, 1.0, 0.62, { text: "DOPPLER", hint: "Switch to Doppler (colour flow + spectrum)", on: () => setMode("D") });
  btn.F = addBtn("FREEZE", -0.2, -1.3, 1.4, 0.62, { blue: true, text: "FREEZE", hint: "Freeze / Resume the live image", on: toggleFreeze });
  btn.Z = addBtn("ZOOM", 1.3, -1.3, 0.95, 0.62, { hint: "Magnify the image (x1.0 / x1.8 / x2.6)", on: () => {
    P.zoom = P.zoom === 1 ? 1.8 : P.zoom === 1.8 ? 2.6 : 1; btn.Z.glow(P.zoom > 1); toast("ZOOM x" + P.zoom.toFixed(1)); } });
  btn.C = addBtn("CURSOR", 2.35, -1.3, 0.95, 0.62, { hint: "Show / hide the cursor (move it with the trackball)", on: () => {
    P.cursor = !P.cursor; if (!P.cursor) { P.caliper = false; P.A = null; btn.K.glow(false); } btn.C.glow(P.cursor); toast(P.cursor ? "CURSOR ON" : "CURSOR OFF"); } });
  btn.K = addBtn("CALIPER", 3.4, -1.3, 0.95, 0.62, { hint: "Measure a distance: press, move the trackball, read D on screen", on: () => {
    P.caliper = !P.caliper; P.A = P.caliper ? { x: P.cx, y: P.cy } : null;
    if (P.caliper) { P.cursor = true; btn.C.glow(true); } btn.K.glow(P.caliper); toast(P.caliper ? "CALIPER: move trackball" : "CALIPER OFF"); } });
  addBtn("CLEAR", 2.35, -0.5, 0.95, 0.62, { hint: "Clear measurements and the note", on: () => {
    P.caliper = false; P.A = null; P.cursor = false; P.note = ""; btn.K.glow(false); btn.C.glow(false); toast("CLEARED"); } });
  addBtn("SAVE", 3.4, -0.5, 0.95, 0.62, { blue: true, hint: "Save the current image", on: () => toast("IMAGE SAVED") });
  btn.B.glow(true);

  /* ---------- rotary knobs (drag, or tap to step) ---------- */
  function addKnob(name, slot, t0, apply) {
    const k = cons.knobs[slot], grp = k.group, mesh = k.body;
    const it = { kind: "knob", name, mesh, grp, t: t0, hint: "Drag to turn (or tap to step)",
      setT(t) { this.t = clamp(t, 0, 1); grp.rotation.y = -(this.t - 0.5) * Math.PI * 1.5; apply(this.t); P.dirty = true; } };
    items.push(it); label(name, k.x, k.z + 0.75, 1.0); it.setT(t0); return it;
  }
  addKnob("GAIN", 1, 0.6, (t) => { P.gain = Math.round(t * 100); toast("GAIN " + P.gain + " %"); });
  addKnob("DEPTH", 2, 0.375, (t) => { P.depth = 4 + Math.round(t * 16); toast("DEPTH " + P.depth + " cm"); });
  addKnob("FOCUS", 3, 0.286, (t) => { P.focus = 1 + Math.round(t * 14); toast("FOCUS " + P.focus + " cm"); });

  /* ---------- TGC sliders (hardware from the shared model, right side) ---------- */
  for (let i = 0; i < 6; i++) {
    const sl = cons.sliders[i], grp = sl.group, handle = sl.handle;
    items.push({ kind: "slider", name: "TGC " + (i + 1), mesh: handle, grp, handle, i, hint: "Drag along the slot to change this depth band",
      setT(t) { P.tgc[this.i] = Math.round(clamp(t, 0, 1) * 100); handle.position.z = 0.45 - clamp(t, 0, 1) * 0.9; toast("TGC " + (this.i + 1) + " = " + P.tgc[this.i] + " %"); } });
  }
  label("TGC", 3.65, 1.05, 0.9);

  /* ---------- trackball (hardware from the shared model, left side) ---------- */
  const tb = cons.trackball.group, ball = cons.trackball.ball;
  items.push({ kind: "ball", name: "TRACKBALL", mesh: ball, grp: tb, hint: "Drag to move the cursor on the image" });
  label("TRACKBALL", -3.65, 1.2, 1.3);

  /* ---------- keyboard (3D keys; physical keys also work while the 3D view has focus) ---------- */
  function typeKey(ch) {
    const bm = blockMsg("key"); if (bm) { toast(bm); return; }
    ev("key", ch);
    if (ch === "BKSP") P.note = P.note.slice(0, -1); else if (P.note.length < 34) P.note += ch;
    P.dirty = true; toast(ch === "BKSP" ? "DELETE" : "KEY " + (ch === " " ? "SPACE" : ch));
  }
  const kbd = [["QWERTYUIOP", -2.35, 2.35], ["ASDFGHJKL", -2.09, 2.9], ["ZXCVBNM", -1.83, 3.45]];
  kbd.forEach(([row, x0, z]) => [...row].forEach((ch, i) => addBtn(ch, x0 + i * 0.52, z, 0.46, 0.46, { kind: "key", hint: "Types '" + ch + "' in the NOTE line", on: () => typeKey(ch) })));
  addBtn("SPACE", 2.9, 3.45, 1.2, 0.46, { kind: "key", hint: "Space", on: () => typeKey(" ") });
  addBtn("BKSP", 1.85, 3.45, 0.62, 0.46, { kind: "key", text: "DEL", hint: "Delete the last character", on: () => typeKey("BKSP") });
  label("KEYBOARD", 0, 1.85, 1.3);
  dom.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (T && T.drop) { const dm = T.drop("key"); if (dm && (/^[a-z0-9]$/i.test(e.key) || e.key === " " || e.key === "Backspace")) { toast(dm); e.preventDefault(); return; } }
    if (/^[a-z0-9]$/i.test(e.key)) typeKey(e.key.toUpperCase());
    else if (e.key === " ") typeKey(" "); else if (e.key === "Backspace") typeKey("BKSP"); else return;
    e.preventDefault();
  });

  /* ---------- pointer interaction (mouse + touch) ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), slidePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.4);
  function aim(e) {
    const r = dom.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
  }
  function pick(e) { aim(e); const h = ray.intersectObjects(items.map((i) => i.mesh), false); return h.length ? items.find((i) => i.mesh === h[0].object) : null; }
  function slideTo(it, e) {
    aim(e); const p = new THREE.Vector3();
    if (ray.ray.intersectPlane(slidePlane, p)) it.setT((0.45 - clamp(p.z - it.grp.position.z, -0.45, 0.45)) / 0.9);
  }
  let drag = null;
  /* capture phase on the container: runs before OrbitControls, so dragging a control does not orbit the camera */
  container.addEventListener("pointerdown", (e) => {
    if (e.target !== dom) return;
    tween = null; viewName = null; setOn();
    if (drag || e.button > 0) return;
    const it = pick(e); if (!it) return;
    const bm = blockMsg(it.kind); if (bm) { toast(bm); return; }
    dom.focus({ preventScroll: true });
    drag = { it, id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false };
    controls.enabled = false; try { dom.setPointerCapture(e.pointerId); } catch (_) {}
    dom.style.cursor = "grabbing"; tip.style.display = "none";
    if (it.kind === "btn" || it.kind === "key") it.mesh.position.y = 0.07;
    if (it.kind === "slider") { slideTo(it, e); ev("slider", it.i); }
  }, true);
  dom.addEventListener("pointermove", (e) => {
    if (drag) {
      if (e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y, it = drag.it; drag.x = e.clientX; drag.y = e.clientY;
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) drag.moved = true;
      if (!drag.moved) return;
      if (it.kind === "knob") { it.setT(it.t + (dx - dy) / 180); ev("knob", it.name); }
      else if (it.kind === "slider") { slideTo(it, e); ev("slider", it.i); }
      else if (it.kind === "ball") {
        let mx = dx, my = dy;
        if (T && T.tb) { const f = T.tb(); if (f.dirty && Math.random() < 0.55) { mx = my = 0; } if (f.loose) { mx += (Math.random() - 0.5) * 90; my += (Math.random() - 0.5) * 90; } }
        ball.rotation.y += dx * 0.05; ball.rotation.x += dy * 0.05;
        P.cx = clamp(P.cx + mx / 400, 0.03, 0.97); P.cy = clamp(P.cy + my / 400, 0.04, 0.96);
        ev("move", { dx: mx / 400, dy: my / 400 });
        if (!P.cursor) { P.cursor = true; btn.C.glow(true); }
        P.dirty = true;
      }
      return;
    }
    if (e.pointerType === "touch") return;
    const it = pick(e);
    if (it) {
      const r = container.getBoundingClientRect();
      tip.firstChild.textContent = it.name; tip.lastChild.textContent = it.hint;
      tip.style.display = "block"; tip.style.left = e.clientX - r.left + "px"; tip.style.top = e.clientY - r.top + "px"; dom.style.cursor = "pointer";
    } else { tip.style.display = "none"; dom.style.cursor = "grab"; }
  });
  function release(e, cancelled) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag, it = d.it; drag = null; controls.enabled = true; dom.style.cursor = "grab";
    if (it.kind === "btn" || it.kind === "key") {
      it.mesh.position.y = 0.12;
      if (!cancelled && !d.moved) {
        const dm = T && T.drop ? T.drop(it.kind) : "";
        if (dm) toast(dm); else { it.on(); if (it.kind === "btn") ev("btn", it.name); }
      }
    }
    else if (!d.moved && !cancelled) {   /* a simple tap on a rotary / ball still gives feedback */
      if (it.kind === "knob") { it.setT(it.t >= 0.99 ? 0 : it.t + 0.1); ev("knob", it.name); }
      else if (it.kind === "ball" && T) {   /* test: a tap is a click; on an object it selects it */
        P.cursor = true; btn.C.glow(true); ball.rotation.x += 0.2;
        const a = anat(), cx = IX + IW * P.cx, cy = IY + IH * P.cy; let hit = "";
        for (const n in a) if (Math.hypot(cx - a[n].x, cy - a[n].y) <= a[n].r + 8) hit = n;
        if (hit) { P.sel = hit; toast("SELECTED: " + hit.toUpperCase()); } else toast("CLICK");
        P.dirty = true; ev("click", { hit });
      }
      else if (it.kind === "ball") { ball.rotation.x += 0.7; P.cx = clamp(P.cx + 0.08, 0.03, 0.97); P.cursor = true; btn.C.glow(true); toast("TRACKBALL: drag to move the cursor"); }
    }
  }
  dom.addEventListener("pointerup", (e) => release(e, false));
  dom.addEventListener("pointercancel", (e) => release(e, true));
  dom.addEventListener("wheel", () => { tween = null; viewName = null; setOn(); }, { passive: true });

  const tip = document.createElement("div"); tip.className = "us-tooltip"; tip.innerHTML = "<strong></strong><span></span>"; container.appendChild(tip);

  /* ---------- camera views, zoom, fullscreen, HUD ---------- */
  const FOV = 40 * Math.PI / 180;
  const VIEWS = { all: { t: [0, 0.7, -0.2], dir: [0.45, 0.55, 1], w: 15.2, h: 13.2 }, screen: { t: [0, 3.95, -3.4], dir: [0, 0.22, 1], w: 8.4, h: 5.9 },
    panel: { t: [0, 0, 0.6], dir: [0, 1.3, 1], w: 12.2, h: 8.8 } };
  let tween = null, viewName = "all", ready = false;
  function goView(name, instant) {
    const v = VIEWS[name], k = Math.tan(FOV / 2), a = camera.aspect || 1;
    const ch = container.clientHeight || 1, f = ch / Math.max(1, ch - ui.offsetHeight);   /* keep the console clear of the HUD buttons */
    const dist = Math.max((v.h / 2) / k * f, (v.w / 2) / (k * a)) * 1.08;
    const toT = new THREE.Vector3(...v.t), toP = toT.clone().addScaledVector(new THREE.Vector3(...v.dir).normalize(), dist);
    viewName = name; setOn();
    if (instant) { tween = null; camera.position.copy(toP); controls.target.copy(toT); }
    else tween = { fp: camera.position.clone(), ft: controls.target.clone(), tp: toP, tt: toT, t0: performance.now(), t: 0 };
  }
  function dolly(f) {
    tween = null; viewName = null; setOn();
    const off = camera.position.clone().sub(controls.target);
    camera.position.copy(controls.target).add(off.setLength(clamp(off.length() * f, controls.minDistance, controls.maxDistance)));
  }
  const ui = document.createElement("div"); ui.className = "us-ui us-ui3";
  const hud = {};
  function hb(key, text, fn, cls) {
    const b = document.createElement("button"); b.type = "button"; b.textContent = text; if (cls) b.className = cls; b.onclick = fn; ui.appendChild(b); hud[key] = b; return b;
  }
  hb("B", "B-Mode", () => setMode("B")); hb("M", "M-Mode", () => setMode("M")); hb("D", "Doppler", () => setMode("D"));
  hb("F", "❄ Freeze", toggleFreeze);
  hb("all", "Reset view", () => goView("all")); hb("screen", "Screen", () => goView("screen")); hb("panel", "Panel", () => goView("panel"));
  hb("zi", "Zoom +", () => dolly(0.8)); hb("zo", "Zoom −", () => dolly(1.25));
  const fullBtn = hb("full", "⛶ Fullscreen", () => setFull(!full), "us-full");
  container.appendChild(ui);
  function setOn() { ["all", "screen", "panel"].forEach((k) => hud[k] && hud[k].classList.toggle("on", k === viewName)); }
  function syncHud() {
    ["B", "M", "D"].forEach((k) => hud[k].classList.toggle("on", k === P.mode));
    hud.F.textContent = P.frozen ? "▶ Resume" : "❄ Freeze"; hud.F.classList.toggle("on", P.frozen);
  }
  syncHud();
  if (T) ["B", "M", "D", "F"].forEach((k) => { hud[k].style.display = "none"; });   /* test: only the real keys / controls count */

  let full = false;
  function setFull(on) {
    full = on; container.classList.toggle("is-full", on); document.body.classList.toggle("us-noscroll", on);
    fullBtn.textContent = on ? "✕ Close" : "⛶ Fullscreen";
    if (on) { if (container.requestFullscreen) container.requestFullscreen().catch(() => {}); }
    else if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    resize(); requestAnimationFrame(resize);
  }
  const onKey = (e) => { if (e.key === "Escape" && full) setFull(false); };
  const onFs = () => { if (!document.fullscreenElement && full) setFull(false); };
  document.addEventListener("keydown", onKey); document.addEventListener("fullscreenchange", onFs);

  function resize() {
    const w = container.clientWidth, h = container.clientHeight; if (!w || !h) return;
    camera.aspect = w / h; camera.setViewOffset(w, h, 0, Math.round(ui.offsetHeight / 2), w, h); renderer.setSize(w, h);
    if (ready && viewName) goView(viewName, true);
  }
  const ro = new ResizeObserver(resize); ro.observe(container); resize();
  goView("all", true); ready = true;

  /* ---------- loop ---------- */
  let raf = 0, alive = true;
  function animate() {
    if (!alive) return;
    raf = requestAnimationFrame(animate);
    if (tween) {
      tween.t = Math.min(1, (performance.now() - tween.t0) / 700); const k = 1 - Math.pow(1 - tween.t, 3);
      camera.position.lerpVectors(tween.fp, tween.tp, k); controls.target.lerpVectors(tween.ft, tween.tt, k); if (tween.t >= 1) tween = null;
    }
    controls.update();
    const now = performance.now();
    if (now - lastDraw > (P.frozen ? 50 : 80)) {
      if (!P.frozen) { frame++; ph += 0.22; if (P.mode !== "B") stripStep(170); }
      if (!P.frozen || P.dirty || now < P.toastUntil + 60) { P.dirty = false; lastDraw = now; draw(); tex.needsUpdate = true; }
    }
    renderer.render(scene, camera);
  }
  animate();

  function destroy() {
    alive = false; cancelAnimationFrame(raf); ro.disconnect(); controls.dispose();
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
    });
    envTex.dispose(); renderer.dispose();
    document.removeEventListener("keydown", onKey); document.removeEventListener("fullscreenchange", onFs);
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    document.body.classList.remove("us-noscroll"); container.classList.remove("is-full", "has-3d");
    dom.remove(); tip.remove(); ui.remove();
  }
  return { destroy };
}
