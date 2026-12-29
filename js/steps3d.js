/* Interactive 3D steps for Keyboard (24) and Trackball (25) Maintenance.
   The 3D model is the SAME ultrasound console used by "User Interface (UI)" (js/ultrasoundui3d.js):
   createUltrasoundConsole() from js/usconsole-model.js builds the hardware (body, tilted monitor, knobs, trackball with
   retaining ring, TGC sliders, probe holders and probes), and the UI section's keycaps / buttons / labels are placed with
   the same keyGeometry(), sizes, positions and materials. Nothing in usconsole-model.js or ultrasoundui3d.js is changed.
   Each attach() builds its own independent instance, so the two maintenance sections never share state.
   Same public API as before (attach / detach); step texts and educational content are unchanged. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createUltrasoundConsole, makeStudioEnv, keyGeometry, SLOTS } from './usconsole-model.js';

/* Step texts follow the source guide (Keyboard: "Pre-cleaning safety protocol" + "Surface and keycap cleaning steps";
   Trackball: "Trackball disassembly and sensor care"). need = the parts that must be clicked to finish the step. */
const SETS = {
  keyboard: {
    done: "✔ All steps completed. Always verify exact wipe compatibility in your OEM Instructions for Use (IFU).",
    warn: "Never clean live: energized unsealed panels risk electric shock. Always verify exact wipe compatibility in your OEM Instructions for Use (IFU).",
    steps: [
      { k: "power", t: "Power off", d: "Shut down the system first. Pressing Power Off alone is not enough: the machine must also be physically disconnected from the mains in the next step.", h: "Click the power button (blue LED, lower-right of the monitor bezel).", need: ["power"] },
      { k: "ac", t: "Unplug the machine from the wall", d: "Shut down the system and disconnect AC power to prevent electric shock. Grasp the plug (not the cable) and pull it straight out of the wall socket.", h: "Click the glowing power plug in the wall socket (left of the machine).", need: ["ac"] },
      { k: "verifyac", t: "Verify electrical disconnection", d: "Confirm the machine is dead: the monitor is dark and the plug is clearly separated from the wall socket.", h: "Click the empty wall socket to check it.", need: ["acsocket"] },
      { k: "probe", t: "Disconnect transducers", d: "Remove probes so console disinfectants never contact delicate probe lenses. Every connected probe must be disconnected from its port, one by one.", h: "Click each glowing probe connector (or its probe) to pull it out of its port.", need: ["probe1", "probe2", "probe3"] },
      { k: "verifyprobes", t: "Verify all probes are disconnected", d: "Check every probe port: all three must be empty (red lamp) before cleaning can begin.", h: "Click each empty probe port (red lamp) to check it.", need: ["pchk1", "pchk2", "pchk3"] },
      { k: "gloves", t: "Wear medical gloves", d: "Protect skin from chemical disinfectants and residual bio-contaminants.", h: "Click the gloves.", need: ["gloves"] },
      { k: "gel", t: "Clear gel first", d: "Wipe residual coupling gel with a dry or mildly soapy gauze pad.", h: "Click the gel on the console.", need: ["gel"] },
      { k: "wipe", t: "Lightly dampened cloth", d: "Wring out excess liquid before touching keys.", h: "Click the keyboard keys to wipe them.", need: ["keys"] },
      { k: "seams", t: "Detail tight seams", d: "Wipe carefully around soft keys, rotary knobs, and TGC slots.", h: "Click the knobs and TGC sliders.", need: ["knobs"] },
      { k: "brush", t: "Brush I/O ports dry", d: "Use a soft dry brush for dust in probe sockets.", h: "Click the empty probe socket (back-right holder).", need: ["port"] },
      { k: "dry", t: "Dry thoroughly", d: "Observe contact time, then wipe off residue.", h: "Click the keyboard keys to dry them.", need: ["keys"] },
      { k: "inspect", t: "Verify cleaning completion", d: "Inspect the keyboard: the hands sweep over the keys to confirm they are clean and dry before anything is reconnected.", h: "Click the keyboard keys to inspect them.", need: ["keys"] },
      { k: "reprobe", t: "Reconnect the probes", d: "Restore connections in reverse order: plug every probe back into its port first.", h: "Click each loose probe connector to push it back into its port.", need: ["probe1", "probe2", "probe3"] },
      { k: "replug", t: "Reconnect the power plug", d: "Only now push the machine's power plug fully into the wall socket.", h: "Click the loose power plug to push it into the wall socket.", need: ["ac"] },
      { k: "poweron", t: "Power on", d: "Power is restored only after maintenance is complete and everything is reconnected.", h: "Click the power button (blue LED, lower-right of the monitor bezel).", need: ["power"] }
    ]
  },
  trackball: {
    done: "✔ Trackball maintenance complete – ring locked, sensors clean.",
    warn: "Never spray cleaner into the cavity; hard pressure can shift or scratch optical lenses.",
    steps: [
      { k: "power", t: "Power Off", d: "Shut down the system before opening the trackball.", h: "Click the Power button (blue LED, lower-right of the monitor bezel).", need: ["power"] },
      { k: "unlock", t: "Unlock Ring", d: "Twist the retaining ring counterclockwise to lift it out.", h: "Click the retaining ring.", need: ["ring"] },
      { k: "clean", t: "Clean Ball & Rim", d: "Wipe oil, dust, and gel from ball and inner ring.", h: "Click the ball and the ring to wipe each one.", need: ["ball", "ring"] },
      { k: "unplug", t: "Disconnect sensor cable", d: "With the ball and ring out, unplug the optical sensor cable so the lenses can be swabbed safely.", h: "Click the sensor cable connector (glowing plug inside the ball well) to pull it out of its port.", need: ["cable"] },
      { k: "swab", t: "Swab Sensors", d: "Gently swab the two optical lenses without pressing hard.", h: "Click each of the two optical lenses.", need: ["lensA", "lensB"] },
      { k: "plug", t: "Reconnect sensor cable", d: "Reassemble: align the connector with its port on the sensor board and push it fully in before reinstalling the ball.", h: "Click the loose sensor connector to plug it back into its port.", need: ["cable"] },
      { k: "lock", t: "Lock Clockwise", d: "Reseat ball and ring, then turn clockwise until locked.", h: "Click the ring to reseat it and lock.", need: ["ring"] }
    ]
  }
};
let stop = null, testTok = 0;
export function detach() { testTok++; if (stop) stop(); stop = null; }

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (p) => p * p * (3 - 2 * p);
const viewH = (w) => Math.round(Math.min(560, Math.max(380, w * 0.62)));   // 3D box height: 380 px on phones, up to 560 px on desktop

export function attach(viewer, kind, start = 0, resumeGot = []) {
  detach();
  const SET = SETS[kind], steps = SET.steps, wrap = document.createElement("div");
  viewer.classList.add("has-km");
  wrap.className = "km"; wrap.dir = "ltr";
  wrap.innerHTML = `<h3>Interactive 3D Maintenance Simulation</h3><div class="km-chips"></div><div class="km-card"></div>
    <div style="height:380px;touch-action:none;border-radius:10px;overflow:hidden"></div><p class="km-warn"></p>
    <div class="km-btns"><button data-a="prev">◀ Previous</button><button data-a="rs">Restart</button><button data-a="test" class="km-test-btn" disabled title="Enabled when every step is done">Test Function</button><button data-a="testnow" class="km-ghost" title="Skipped steps are reported as problems">Test now (skip the remaining steps)</button></div><p class="km-hint"></p>`;
  viewer.prepend(wrap);
  const chips = wrap.children[1], card = wrap.children[2], box = wrap.children[3], hint = wrap.children[5].nextElementSibling;
  wrap.children[4].textContent = "⚠ " + SET.warn;

  /* ---------- renderer / lighting: same set-up as the User Interface (UI) console view ---------- */
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x030507);
  const cam = new THREE.PerspectiveCamera(40, 1, .1, 100);
  const ren = new THREE.WebGLRenderer({ antialias: true });
  ren.setPixelRatio(Math.min(devicePixelRatio, 2));
  ren.outputColorSpace = THREE.SRGBColorSpace;
  ren.toneMapping = THREE.ACESFilmicToneMapping; ren.toneMappingExposure = 1.25;
  ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
  Object.assign(ren.domElement.style, { position: "static", display: "block", maxWidth: "100%" });   // overrides the global .viewer canvas { position:absolute; inset:0 } rule
  box.appendChild(ren.domElement);

  scene.add(new THREE.AmbientLight(0xffffff, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.position.set(5, 10, 7); sun.castShadow = true;
  const coarse = !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, far: 45 });
  scene.add(sun);
  const blueLight = new THREE.PointLight(0x159bc8, 25, 15); blueLight.position.set(-5, 4, -3); scene.add(blueLight);

  /* ---------- the shared console model (identical to the UI section) ---------- */
  const cons = createUltrasoundConsole();
  scene.add(cons.root);
  const envTex = makeStudioEnv(ren);
  cons.setEnvMap(envTex);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0x050608, roughness: .85 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -4.85; ground.receiveShadow = true; ground.raycast = () => {}; scene.add(ground);

  /* LARGER SCREEN (maintenance sections only): this instance's monitor group (bezel, housing, screen, power LED) is scaled
     uniformly, so the screen geometry itself is bigger with the same 16:10 proportions, bezel and materials. It is raised so
     its lower edge stays where the standard monitor's lower edge is (clear of the knob row, still resting on the hinge). */
  const MON_SCALE = 1.4;
  cons.monitor.group.scale.setScalar(MON_SCALE);
  cons.monitor.group.position.y += 2.65 * (MON_SCALE - 1) * Math.cos(0.22);

  /* monitor: the UI view puts its live image here; in maintenance mode it shows a simple system status
     (drawn at 1.5x resolution so it stays sharp on the larger screen) */
  const sc = document.createElement("canvas"); sc.width = 1536; sc.height = 960;
  const sg = sc.getContext("2d"); sg.setTransform(1.5, 0, 0, 1.5, 0, 0);
  const stex = new THREE.CanvasTexture(sc); stex.colorSpace = THREE.SRGBColorSpace;
  cons.monitor.face.material.dispose();
  cons.monitor.face.material = new THREE.MeshBasicMaterial({ map: stex, toneMapped: false });
  function screen(on) {
    sg.fillStyle = "#04080b"; sg.fillRect(0, 0, 1024, 640);
    if (on) {
      sg.strokeStyle = "#1d3340"; sg.lineWidth = 2; sg.strokeRect(16, 16, 992, 608);
      sg.textAlign = "center"; sg.fillStyle = "#2fb8c4"; sg.font = "bold 54px ui-monospace, Consolas, monospace";
      sg.fillText(kind === "trackball" ? "TRACKBALL MAINTENANCE" : "KEYBOARD MAINTENANCE", 512, 280);
      sg.fillStyle = "#e0a64a"; sg.font = "bold 34px ui-monospace, Consolas, monospace";
      sg.fillText("SYSTEM ON  –  power off before cleaning", 512, 360);
    }
    stex.needsUpdate = true;
  }
  screen(true);
  /* keyboard maintenance: shutdown / start-up sequence on the monitor (progress bar and status text) */
  function bootDraw(off, p) {
    sg.fillStyle = "#04080b"; sg.fillRect(0, 0, 1024, 640);
    sg.strokeStyle = "#1d3340"; sg.lineWidth = 2; sg.strokeRect(16, 16, 992, 608);
    sg.textAlign = "center"; sg.fillStyle = off ? "#e0a64a" : "#2fb8c4"; sg.font = "bold 46px ui-monospace, Consolas, monospace";
    sg.fillText(off ? (p < .55 ? "SHUTTING DOWN…" : p < .9 ? "CLOSING PATIENT DATA…" : "SAFE TO DISCONNECT") : (p < .5 ? "STARTING UP…" : "SELF-TEST…"), 512, 270);
    sg.strokeStyle = "#2c3a48"; sg.lineWidth = 2; sg.strokeRect(212, 330, 600, 26);
    sg.fillRect(214, 332, 596 * (off ? 1 - p : p), 22);
    stex.needsUpdate = true;
  }

  /* UI-section keycaps, buttons and labels: same keyGeometry, sizes, positions, materials and label style as ultrasoundui3d.js */
  const buttonMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f7, roughness: 0.3, metalness: 0.18 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x168dbb, roughness: 0.3, metalness: 0.25 });
  const keys = [], pressMap = new Map();
  function addBtn(name, x, z, w, d, o = {}) {
    const grp = new THREE.Group(); grp.position.set(x, 0.22, z); scene.add(grp);
    const mesh = new THREE.Mesh(keyGeometry(w, 0.18, d), (o.blue ? blueMat : buttonMat).clone()); mesh.position.set(0, 0.12, 0); mesh.castShadow = true; mesh.receiveShadow = true; grp.add(mesh);
    const lc = document.createElement("canvas"); lc.width = Math.round(w * 180); lc.height = Math.round(d * 180);
    const lg = lc.getContext("2d"), lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace;
    const t = o.text || name;
    lg.fillStyle = o.blue ? "#fff" : "#263b48"; lg.textAlign = "center"; lg.textBaseline = "middle";
    lg.font = "bold " + Math.min(lc.height * 0.4, lc.width / (t.length * 0.66)) + "px Arial"; lg.fillText(t, lc.width / 2, lc.height / 2); lt.needsUpdate = true;
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.94, d * 0.94), new THREE.MeshBasicMaterial({ map: lt, transparent: true, depthWrite: false }));
    lab.rotation.x = -Math.PI / 2; lab.position.y = 0.215; grp.add(lab);
    if (o.key) keys.push(mesh);
    pressMap.set(mesh, mesh); pressMap.set(lab, mesh);
    return mesh;
  }
  function label(text, x, z, w = 1.2) {
    const c = document.createElement("canvas"); c.width = 256; c.height = 64;
    const t = c.getContext("2d"); t.font = "bold 34px Arial"; t.textAlign = "center"; t.textBaseline = "middle"; t.fillStyle = "#344b5a"; t.fillText(text, 128, 32);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.225, z); m.raycast = () => {}; scene.add(m);
  }
  [["B-MODE", -3.9, -1.3, 1.0], ["M-MODE", -2.8, -1.3, 1.0], ["DOPPLER", -1.7, -1.3, 1.0], ["FREEZE", -0.2, -1.3, 1.4, 1], ["ZOOM", 1.3, -1.3, .95],
    ["CURSOR", 2.35, -1.3, .95], ["CALIPER", 3.4, -1.3, .95], ["CLEAR", 2.35, -0.5, .95], ["SAVE", 3.4, -0.5, .95, 1]]
    .forEach(([n, x, z, w, blue]) => addBtn(n, x, z, w, 0.62, { blue: !!blue }));
  [["GAIN", 1, 0.6], ["DEPTH", 2, 0.375], ["FOCUS", 3, 0.286]].forEach(([n, slot, t]) => {
    const k = cons.knobs[slot]; k.group.rotation.y = -(t - 0.5) * Math.PI * 1.5; label(n, k.x, k.z + 0.75, 1.0);
  });
  label("TGC", 3.65, 1.05, 0.9); label("TRACKBALL", -3.65, 1.2, 1.3); label("KEYBOARD", 0, 1.85, 1.3);
  [["QWERTYUIOP", -2.35, 2.35], ["ASDFGHJKL", -2.09, 2.9], ["ZXCVBNM", -1.83, 3.45]]
    .forEach(([row, x0, z]) => [...row].forEach((ch, i) => addBtn(ch, x0 + i * 0.52, z, 0.46, 0.46, { key: 1 })));
  addBtn("SPACE", 2.9, 3.45, 1.2, 0.46, { key: 1 }); addBtn("BKSP", 1.85, 3.45, 0.62, 0.46, { key: 1, text: "DEL" });

  /* ---------- helpers ---------- */
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .5, metalness: .08 }, o));
  const B = (w, h, d, r = .06) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001));
  const C = (r, h, s = 40) => new THREE.CylinderGeometry(r, r, h, s);
  const ghost = () => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
  const parts = {};                       // id -> meshes that glow (and are clicked)
  const glowMeshes = new Set();
  /* give a mesh of the shared model its own copy of its material, so the highlight never spreads to other parts;
     the copy has the same colour / roughness / reflections, so the appearance is unchanged */
  function tag(id, mesh, glow = true) {
    if (glow && mesh.material && mesh.material.emissive) {
      if (!mesh.userData.own) { mesh.material = mesh.material.clone(); mesh.userData.own = true; }
      mesh.userData.e0 = mesh.material.emissive.clone(); mesh.userData.ei0 = mesh.material.emissiveIntensity;
      glowMeshes.add(mesh);
    }
    mesh.userData.id = id; (parts[id] = parts[id] || []).push(mesh); return mesh;
  }
  const hitProxy = (id, geo, parent, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, ghost()); m.position.set(x, y, z); m.castShadow = false; parent.add(m); return tag(id, m, false);
  };

  /* ---------- tweens (fast = replay mode: everything finishes instantly) ---------- */
  let fast = false;
  const tweens = [];
  const tween = (dur, fn, end) => {
    if (fast) { fn(1); if (end) end(); return; }
    tweens.push({ t0: performance.now(), dur, fn, end });
  };
  const lerpProp = (o, k, v, dur, end) => { const a = o[k]; tween(dur, (p) => { o[k] = a + (v - a) * ease(p); }, end); };

  /* ---------- parts of the shared model used by the steps ---------- */
  const mon = cons.monitor.group, root = cons.root;
  const led = mon.children.find((o) => o.isMesh && o.geometry.type === "CylinderGeometry" && o.geometry.parameters.radiusTop === 0.035);
  const ledMat = led.material;                                     // shared by all blue LEDs of this instance
  tag("power", led);
  const pw = hitProxy("power", new THREE.CylinderGeometry(0.32, 0.32, 0.1, 20), mon, led.position.x, led.position.y, led.position.z + 0.02);
  pw.rotation.x = Math.PI / 2;
  const tbG = cons.trackball.group, ball = cons.trackball.ball;
  const ring = tbG.children.find((o) => o.isMesh && o.geometry.type === "TorusGeometry");   // trackball retaining ring
  const tbLight = tbG.children.find((o) => o.isPointLight);
  const BALL_Y = ball.position.y, RING_Y = ring.position.y;

  /* =====================================================================================================
     ACTION-BASED VIRTUAL HANDS
     Two articulated hands (3-joint fingers with nails, opposable thumb, thenar pad, wrist and forearm) start bare.
     A tap is raycast onto the console; the step's physical action then runs with the hands: tools are picked up from
     the tray and carried, the ball and ring are grasped and actually moved, and the step is only marked done when the
     whole action has finished. Gloves are separate objects put on by the hands when a step requires them.
     ===================================================================================================== */
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const HAND_S = 1.25;                                              // ~17 cm hand on this console's scale
  const skinMat = new THREE.MeshPhysicalMaterial({ color: 0xd39b7b, roughness: .58, metalness: 0, sheen: .35, sheenColor: new THREE.Color(0xf2c3a8), sheenRoughness: .6 });
  const nailMat = new THREE.MeshStandardMaterial({ color: 0xf0c6b8, roughness: .3, metalness: 0 });
  const capZ = (r, l) => { const g = new THREE.CapsuleGeometry(r, Math.max(.01, l - r), 6, 14); g.rotateX(Math.PI / 2); return g; };   // capsule along z
  /* [offset toward the thumb, knuckle z, phalanx lengths, base radius] — index, middle, ring, little finger */
  const FINGERS = [[.36, -1.06, [.44, .27, .2], .108], [.12, -1.1, [.5, .3, .21], .114], [-.12, -1.07, [.47, .28, .2], .108], [-.36, -1.0, [.37, .22, .17], .095]];
  function buildHand(side, material, glove) {
    const s = glove ? 1.08 : 1, a0 = glove ? .012 : 0, root = new THREE.Group(), joints = [], meshes = [];
    const mk = (geo, m, parent) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; meshes.push(o); parent.add(o); return o; };
    const palm = mk(B(1.0 * s, .3 * s, 1.12 * s + (glove ? .04 : 0), .13), material, root); palm.position.z = -.56;
    const pad = mk(new THREE.SphereGeometry(.26 * s, 16, 12), material, root); pad.scale.set(1, .55, 1.35); pad.position.set(side * .3, -.07, -.42);   // thenar pad
    const ridge = mk(capZ(.09 * s + a0, .82), material, root); ridge.rotation.y = Math.PI / 2; ridge.position.set(0, .07, -1.04);                // knuckle ridge
    let tip = null;
    FINGERS.forEach(([off, z0, L, r]) => {
      let parent = root;
      L.forEach((l, k) => {
        const j = new THREE.Group();
        if (k === 0) j.position.set(side * off, .02, z0); else j.position.z = -L[k - 1];
        parent.add(j); joints.push(j);
        const rad = (r * s + a0) * (1 - .1 * k);
        const seg = mk(capZ(rad, l), material, j); seg.position.z = -l / 2;
        if (k === 2 && !glove) { const n = mk(B(rad * 1.35, .03, l * .55, .012), nailMat, j); n.position.set(0, rad * .8, -l * .62); }
        if (k === 2 && off === .36) { tip = new THREE.Object3D(); tip.position.z = -(l + rad * .7); j.add(tip); }   // index fingertip
        parent = j;
      });
    });
    const t0 = new THREE.Group(); t0.position.set(side * .44, -.06, -.34); t0.rotation.set(0, -side * .75, side * .45); root.add(t0);
    const tm = mk(capZ(.15 * s + a0, .38), material, t0); tm.position.z = -.19;
    let tp = t0;
    [[.3, .13], [.26, .12]].forEach(([l, r], k) => {
      const j = new THREE.Group(); j.position.z = k ? -.3 : -.38; tp.add(j); joints.push(j);
      const seg = mk(capZ(r * s + a0, l), material, j); seg.position.z = -l / 2;
      if (k === 1 && !glove) { const n = mk(B(r * 1.3, .03, l * .5, .012), nailMat, j); n.position.set(0, r * .8, -l * .6); }
      tp = j;
    });
    let cuff = null;
    if (glove) {                                                      // open cuff around the wrist (widened while the glove is held open)
      cuff = new THREE.Group(); cuff.position.z = .35; root.add(cuff);
      const cm = material.clone(); cm.side = THREE.DoubleSide;
      const c = mk(new THREE.CylinderGeometry(.5, .52, .95, 28, 1, true), cm, cuff); c.rotation.x = Math.PI / 2; c.scale.set(1.08, 1, .66);
    } else {
      const fa = mk(capZ(.42, 1.6), material, root); fa.position.z = 1.0; fa.scale.set(1.05, .6, 1);   // forearm
      meshes.forEach((m) => { m.raycast = () => {}; });               // the hands never block a tap on the console
    }
    root.scale.setScalar(HAND_S);
    scene.add(root);
    return { root, joints, tip, meshes, cuff, side, angles: new Array(joints.length).fill(0), worn: null };
  }

  /* finger poses: 12 finger joints (3 per finger, index first) + 2 thumb joints; a worn glove always follows its hand */
  const mkPose = (f, t) => [...f[0], ...f[1], ...f[2], ...f[3], ...t];
  const same = (a) => [a, a, a, a];
  const POSE = {
    flat0: mkPose(same([0, 0, 0]), [0, 0]),
    relax: mkPose([[-.2, -.22, -.12], [-.22, -.24, -.12], [-.24, -.26, -.14], [-.26, -.28, -.15]], [-.12, -.1]),
    point: mkPose([[0, -.05, -.02], [-1.3, -1.5, -.9], [-1.35, -1.5, -.9], [-1.35, -1.45, -.85]], [-.6, -.5]),
    open: mkPose(same([.05, 0, 0]), [.1, .05]),
    flat: mkPose([[-.06, -.05, -.03], [-.06, -.05, -.03], [-.06, -.05, -.03], [-.08, -.06, -.03]], [-.1, -.05]),
    claw: mkPose([[-.55, -.75, -.5], [-.55, -.75, -.5], [-.6, -.8, -.5], [-.65, -.85, -.55]], [-.55, -.4]),
    pinch: mkPose([[-.5, -.65, -.4], [-.7, -.85, -.5], [-1.2, -1.4, -.8], [-1.25, -1.4, -.8]], [-.7, -.5])
  };
  function applyPose(h, a) { h.angles = a.slice(); [h, h.worn].forEach((x) => { if (x) x.joints.forEach((j, n) => { j.rotation.x = a[n]; }); }); }
  function poseTo(h, name, dur, end) {
    const from = h.angles.slice(), to = POSE[name], tok = h.ptok = (h.ptok || 0) + 1;
    tween(dur, (p) => { if (h.ptok !== tok) return; const e = ease(p); applyPose(h, from.map((v, n) => v + (to[n] - v) * e)); }, end);
  }

  /* hand orientation from a finger direction and a palm direction */
  const _m4 = new THREE.Matrix4(), DOWN = V(0, -1, 0);
  function orient(f, n) {
    f = f.clone().normalize(); n = n.clone().sub(f.clone().multiplyScalar(n.dot(f))).normalize();
    const Z = f.clone().negate(), Y = n.clone().negate(), X = new THREE.Vector3().crossVectors(Y, Z);
    return new THREE.Quaternion().setFromRotationMatrix(_m4.makeBasis(X, Y, Z));
  }
  const Q_REST = new THREE.Quaternion();
  const qPitch = (a) => orient(V(0, -Math.sin(a), -Math.cos(a)), DOWN);   // fingers tilted down by a
  const qYaw = (a) => new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), a);
  /* points on the hand (unscaled hand units): centre of the palm surface, and the thumb–index pinch */
  const PALM = V(0, -.24, -.85), pinchOf = (h) => V(h.side * .3, -.24, -1.45);
  const wristFor = (local, q, world) => world.clone().sub(local.clone().multiplyScalar(HAND_S).applyQuaternion(q));

  const handR = buildHand(-1, skinMat, false), handL = buildHand(1, skinMat, false);
  const REST = { R: V(1.7, 1.6, 5.0), L: V(-1.7, 1.6, 5.0) };
  const restOf = (h) => (h === handR ? REST.R : REST.L);
  const other = (h) => (h === handR ? handL : handR);
  handR.root.position.copy(REST.R); handL.root.position.copy(REST.L);
  applyPose(handR, POSE.relax); applyPose(handL, POSE.relax);

  function moveHand(h, pos, q, dur, end, arc = 0) {
    const o = h.root, p0 = o.position.clone(), q0 = o.quaternion.clone(), to = pos.clone(), q1 = (q || q0).clone(), tok = o.userData.tok = (o.userData.tok || 0) + 1;
    tween(dur, (p) => {
      if (o.userData.tok !== tok) return;
      const e = ease(p); o.position.lerpVectors(p0, to, e); o.position.y += Math.sin(Math.PI * e) * arc; o.quaternion.slerpQuaternions(q0, q1, e);
    }, end);
  }
  const toRest = (h, end, dur = 650) => { poseTo(h, "relax", dur); moveHand(h, restOf(h), Q_REST, dur, end, .3); };
  const run = (fns, done) => { let n = 0; const next = () => { if (n < fns.length) fns[n++](next); else if (done) done(); }; next(); };
  const both = (a, b) => (next) => { let c = 0; const one = () => { if (++c === 2) next(); }; a(one); b(one); };   // run two branches in parallel
  const noop = () => {};

  let busy = false;                                                 // an action is running (taps wait, camera follows it)
  const actionFocus = V(0, 1, 2);
  const state = { ballOut: false, ringOut: false, powered: true };

  /* ---------- trackball parts (shared console) ---------- */
  /* six small grip ridges on the retaining ring, so its twist is visible (the console's own ring is a smooth torus) */
  const ringQ0 = ring.quaternion.clone();
  for (let n = 0; n < 6; n++) {
    const a = n / 6 * Math.PI * 2, r = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), ring.material);
    r.scale.set(1, 1, .7); r.position.set(Math.cos(a) * .865, Math.sin(a) * .865, .015); r.castShadow = true; ring.add(r);
  }

  /* knobs and TGC sliders dip under a fingertip, like the keys and buttons */
  cons.knobs.forEach((k) => [k.body, k.top, k.indicator].forEach((m) => { if (m) pressMap.set(m, k.group); }));
  cons.sliders.forEach((sl) => sl.group.traverse((m) => { if (m.isMesh) pressMap.set(m, sl.group); }));

  /* ---------- section-specific targets ---------- */
  let gloveR = null, gloveL = null;
  let probes = null, lensA = null, lensB = null, gel = null, port = null;
  const mat0 = (c, o) => mat(c, o);
  if (kind === "keyboard") {
    keys.forEach((m) => tag("keys", m));
    cons.knobs.forEach((k) => { tag("knobs", k.body); tag("knobs", k.top); });
    cons.sliders.forEach((sl) => tag("knobs", sl.handle));
    /* the three transducers resting in their holders (front-right, middle-right, left): each gets its own port and connector below */
    probes = [[5.7, .95], [5.7, 2.1], [-5.7, 1.6]].map(([px, pz]) => ({
      px, pz,
      group: root.children.find((g) => g.isGroup && g.position.x === px && g.position.z === pz && g.children[0] && g.children[0].geometry.type === "CapsuleGeometry"),
      cable: root.children.find((o) => o.isMesh && o.geometry.type === "TubeGeometry" && o.geometry.parameters.path.points && o.geometry.parameters.path.points[0].x === px && o.geometry.parameters.path.points[0].z === pz)
    }));
    port = cons.holders.find((hd) => hd.position.x === 5.7 && hd.position.z === 3.25);   // empty socket (no probe in it)
    port.children.forEach((m) => tag("port", m));
    /* a pair of nitrile examination gloves lying flat on the deck (fingers pointing left, cuffs to the right) */
    const gloveMat = () => new THREE.MeshStandardMaterial({ color: 0x5b93db, roughness: .42, metalness: 0 });
    const layFlat = (gl, z) => {
      gl.root.position.set(.8, .27, z); gl.root.rotation.set(0, Math.PI / 2, 0); gl.root.scale.set(HAND_S, HAND_S * .3, HAND_S);
      gl.flat = gl.root.position.clone(); applyPose(gl, POSE.flat0);
    };
    gloveR = buildHand(-1, gloveMat(), true); layFlat(gloveR, .15);
    gloveL = buildHand(1, gloveMat(), true); layFlat(gloveL, 1.45);
    [gloveR, gloveL].forEach((gl) => gl.meshes.forEach((m) => tag("gloves", m)));
    gel = new THREE.Mesh(new THREE.SphereGeometry(.45, 32, 16), mat0(0x7dd3fc, { roughness: .08, transparent: true, opacity: .85 }));
    gel.position.set(-2.6, .24, .3); gel.scale.y = .28; gel.castShadow = true; scene.add(gel); tag("gel", gel);
  } else {
    tag("ball", ball);
    tag("ring", ring);
    hitProxy("ring", new THREE.TorusGeometry(0.82, 0.14, 10, 48), ring);   // easier to tap; follows the ring
    /* the two optical sensor lenses sit inside the well under the ball and are only visible once the ball is lifted out */
    const lens = (id, x) => {
      const m = new THREE.Mesh(C(.11, .04, 32), mat(0x18b6c4, { roughness: .1, metalness: .2, emissive: 0x0e6f78, emissiveIntensity: .6 }));
      m.position.set(x, .13, 0); m.visible = false; tbG.add(m); return tag(id, m);
    };
    lensA = lens("lensA", -.28); lensB = lens("lensB", .28);
  }

  /* ---------- cleaning tray with separate tools (picked up by the hands) ---------- */
  const KB = kind === "keyboard";
  const TTOP = -.85;                                                 // keyboard: height of the side-table top
  if (!KB) {
    const tray = new THREE.Mesh(B(4.4, .06, .7, .03), mat(0x9aa7b0, { roughness: .45, metalness: .3 }));
    tray.position.set(0, .23, -1.95); tray.receiveShadow = true; tray.castShadow = true; tray.userData.id = "tool"; scene.add(tray);
  } else {
    /* small maintenance table beside the machine (right side): the cleaning tools lie on it, not on the console */
    const top = new THREE.Mesh(B(3.4, .12, 2.9, .04), mat(0x9aa7b0, { roughness: .45, metalness: .3 }));
    top.position.set(8.6, TTOP - .06, 1.9); top.receiveShadow = true; top.castShadow = true; top.userData.id = "tool"; scene.add(top);
    [[7.1, .6], [10.1, .6], [7.1, 3.2], [10.1, 3.2]].forEach(([lx, lz]) => {
      const lg = new THREE.Mesh(B(.14, TTOP - .12 + 4.85, .14, .03), mat(0x6f7c86, { roughness: .5, metalness: .3 }));
      lg.position.set(lx, (TTOP - .12 - 4.85) / 2, lz); lg.castShadow = true; lg.userData.id = "tool"; scene.add(lg);
    });
  }
  function makeTool(type, x, z = -1.95, dy = 0) {
    const g = new THREE.Group(); let y;
    if (type === "cloth" || type === "gauze") {
      const cl = type === "cloth";
      g.add(new THREE.Mesh(B(cl ? .8 : .55, .06, cl ? .6 : .55, .025), mat(cl ? 0x6aa7ff : 0xf7f7f2, { roughness: .95 })));
      if (!cl && KB) [[.012, .04, .02], [-.015, .06, -.01]].forEach(([ox, oy, oz]) => { const sh = new THREE.Mesh(B(.53, .02, .53, .01), mat(0xffffff, { roughness: .95 })); sh.position.set(ox, oy, oz); sh.rotation.y = ox * 6; g.add(sh); });   // lint-free wipes: a small stack
      g.userData.contact = V(0, -.03, 0); g.userData.grip = V(0, .03, 0); y = .29;
    } else if (type === "swab") {                                     // cotton swab lying along z, cotton tip toward the console
      const st = new THREE.Mesh(C(.022, .8, 10), mat(0xf2efe6)); st.rotation.x = Math.PI / 2; g.add(st);
      [-.4, .4].forEach((z) => { const t = new THREE.Mesh(new THREE.SphereGeometry(.055, 14, 10), mat(0xffffff, { roughness: .95 })); t.scale.set(1, 1, 1.6); t.position.z = z; g.add(t); });
      g.userData.contact = V(0, -.045, -.46); g.userData.grip = V(0, 0, .12); g.userData.pinch = true; y = .315;
    } else if (type === "bottle") {                                   // approved electronics cleaning solution (spray bottle, nozzle toward -z)
      const bd = new THREE.Mesh(C(.15, .5, 24), mat(0x2f9fd6, { roughness: .3, transparent: true, opacity: .92 })); g.add(bd);
      const lb = new THREE.Mesh(B(.2, .24, .31, .01), mat(0xffffff, { roughness: .8 })); lb.position.y = -.02; g.add(lb);
      const nk = new THREE.Mesh(C(.07, .12, 16), mat(0xf2f4f5)); nk.position.y = .31; g.add(nk);
      const hd = new THREE.Mesh(B(.13, .1, .24, .03), mat(0xf2f4f5)); hd.position.set(0, .4, -.04); g.add(hd);
      const nz = new THREE.Mesh(C(.022, .16, 10), mat(0xf2f4f5)); nz.rotation.x = Math.PI / 2; nz.position.set(0, .4, -.2); g.add(nz);
      g.userData.contact = V(0, .4, -.29); g.userData.grip = V(0, -.05, 0); g.userData.pose = "claw"; y = .51;
    } else if (type === "duster") {                                   // compressed air duster (can with a thin nozzle toward -z)
      const cn = new THREE.Mesh(C(.12, .7, 24), mat(0xd23b3b, { roughness: .4, metalness: .2 })); g.add(cn);
      const bd2 = new THREE.Mesh(C(.121, .14, 24), mat(0xeeeeee, { roughness: .5 })); bd2.position.y = .15; g.add(bd2);
      const tp = new THREE.Mesh(B(.14, .08, .16, .02), mat(0x1c2126)); tp.position.set(0, .39, 0); g.add(tp);
      const nz2 = new THREE.Mesh(C(.014, .3, 8), mat(0xc9ced2, { metalness: .6, roughness: .3 })); nz2.rotation.x = Math.PI / 2; nz2.position.set(0, .4, -.2); g.add(nz2);
      g.userData.contact = V(0, .4, -.36); g.userData.grip = V(0, -.1, 0); g.userData.pose = "claw"; y = .61;
    } else {                                                          // soft brush
      const hd = new THREE.Mesh(C(.05, .6, 14), mat(0x7a4b2a, { roughness: .6 })); hd.rotation.x = Math.PI / 2; hd.position.z = .12; g.add(hd);
      const fe = new THREE.Mesh(C(.056, .1, 14), mat(0xb8bec4, { metalness: .7, roughness: .3 })); fe.rotation.x = Math.PI / 2; fe.position.z = -.22; g.add(fe);
      const br = new THREE.Mesh(new THREE.ConeGeometry(.075, .2, 14), mat(0xe8dcc0, { roughness: .95 })); br.rotation.x = -Math.PI / 2; br.position.z = -.37; g.add(br);
      g.userData.contact = V(0, 0, -.47); g.userData.grip = V(0, 0, .15); g.userData.pinch = true; y = .335;
    }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.position.set(x, y + dy, z); g.userData.id = "tool"; g.userData.home = g.position.clone(); g.userData.homeQ = g.quaternion.clone();
    scene.add(g); return g;
  }
  const TOOLS = kind === "keyboard"
    ? (() => { const dy = TTOP - .26; return {
        cloth: makeTool("cloth", 7.8, 1.0, dy), gauze: makeTool("gauze", 9.1, 1.0, dy), brush: makeTool("brush", 7.7, 2.35, dy),
        bottle: makeTool("bottle", 8.85, 2.4, dy), duster: makeTool("duster", 9.6, 2.35, dy) }; })()
    : { cloth: makeTool("cloth", -1.3), swab: makeTool("swab", .3) };
  /* soft pad on the deck where the removed trackball rests */
  const PAD = V(-2.0, .2, .5);
  if (kind === "trackball") { const pad = new THREE.Mesh(C(.5, .03, 32), mat(0xf5f6f2, { roughness: .95 })); pad.position.copy(PAD).add(V(0, .015, 0)); pad.receiveShadow = true; scene.add(pad); }

  /* ---------- cable, connector and port (the cable stays attached to its connector at all times) ---------- */
  const cables = {}, flags = { lensA: false, lensB: false };
  const cableMat = mat(0x14181b, { roughness: .55 });
  const CABLE = kind === "keyboard"
    ? { label: "KEYBOARD CABLE", anchor: V(.5, .27, 2.02), port: V(-.15, .33, .95), base: .2, h: .16, park: V(1.2, .3, .95), len: 1.6, side: -1 }
    : { label: "SENSOR CABLE", anchor: V(-3.1, .34, 2.05), port: V(-4.15, .4, 1.95), base: .33, h: .1, park: V(-3.8, .3, 3.55), len: 1.7, side: -1 };
  const Q0 = () => new THREE.Quaternion();
  const qLay = (c) => qYaw(Math.atan2(c.anchor.x - c.park.x, c.anchor.z - c.park.z)).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2));
  if (kind === "trackball") (function makeCable() {
    const c = Object.assign({ id: "main", state: "in", conn: new THREE.Group(), grip: V(0, .2, 0), tube: null, sig: "" }, CABLE);
    const px = c.port.x, pz = c.port.z, top = c.base + c.h;
    /* the port: a dark socket with a contact slot and a status lamp (green = connected, red = disconnected) */
    const sock = new THREE.Mesh(B(.5, c.h, .34, .03), mat(0x1b2126, { roughness: .5, metalness: .3 })); sock.position.set(px, c.base + c.h / 2, pz); scene.add(sock);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(.32, .02, .13), mat(0x030405)); slot.position.set(px, top + .004, pz); scene.add(slot);
    const pins = new THREE.Mesh(new THREE.BoxGeometry(.24, .012, .045), mat(0xd0d5d9, { metalness: .85, roughness: .2 })); pins.position.set(px, top + .014, pz); scene.add(pins);
    c.lamp = new THREE.Mesh(C(.055, .03, 16), mat(0x22c55e, { emissive: 0x22c55e, emissiveIntensity: .9 })); c.lamp.position.set(px, top + .015, pz + .27); scene.add(c.lamp);
    /* the connector: body + coloured grip band + metal pins + strain relief, pins pointing down (origin = pin tip) */
    const body = new THREE.Mesh(B(.34, .24, .2, .05), mat(0x2b3136, { roughness: .4, metalness: .3 })); body.position.y = .2;
    const band = new THREE.Mesh(B(.36, .07, .22, .02), mat(0x2fb8c4, { roughness: .4 })); band.position.y = .27;
    const metal = new THREE.Mesh(new THREE.BoxGeometry(.26, .09, .1), mat(0xd0d5d9, { metalness: .85, roughness: .2 })); metal.position.y = .045;
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(.05, .075, .22, 12), cableMat); boot.position.y = .42;
    [body, band, metal, boot].forEach((m) => { m.castShadow = true; c.conn.add(m); });
    tag("cable", body); tag("cable", band);
    const proxy = (geo, parent, x, y, z) => { const m = new THREE.Mesh(geo, ghost()); m.position.set(x, y, z); m.userData.id = "cable"; parent.add(m); return m; };
    proxy(new THREE.BoxGeometry(.7, .8, .55), c.conn, 0, .3, 0);           // easy to tap, not used for the arrow
    proxy(new THREE.BoxGeometry(.8, .5, .6), scene, px, top + .1, pz);     // tapping the port also works
    scene.add(c.conn);
    /* strain relief where the cable leaves its fixed end */
    const fix = new THREE.Mesh(C(.07, .16, 14), mat(0x2b3136, { roughness: .5 })); fix.position.copy(c.anchor); fix.position.y -= .06; scene.add(fix);
    /* "disconnected" marker floating over the empty port */
    const cv = document.createElement("canvas"); cv.width = 640; cv.height = 150;
    const g = cv.getContext("2d"); g.fillStyle = "rgba(120,10,10,.92)"; g.fillRect(0, 0, 640, 150); g.strokeStyle = "#ff8a80"; g.lineWidth = 6; g.strokeRect(3, 3, 634, 144);
    g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "bold 46px Arial"; g.fillText("⛔ " + c.label, 320, 62); g.font = "bold 36px Arial"; g.fillText("DISCONNECTED", 320, 112);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    c.warn = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false })); c.warn.scale.set(2.2, .52, 1); c.warn.renderOrder = 6; c.warn.raycast = () => {};
    c.warn.position.set(px, c.port.y + (kind === "trackball" ? 1.5 : 1.0), pz); c.warn.visible = false; scene.add(c.warn);
    c.conn.position.copy(c.port);
    cables.main = c; updateCable(c, true);
  })();
  function setCable(c, st) {
    c.state = st;
    if (st === "in") { c.conn.position.copy(c.port); c.conn.quaternion.copy(Q0()); } else { c.conn.position.copy(c.park); c.conn.quaternion.copy(qLay(c)); }
    const col = st === "in" ? 0x22c55e : 0xef4444;
    c.lamp.material.color.setHex(col); c.lamp.material.emissive.setHex(col);
    c.warn.visible = st === "out"; updateCable(c, true);
  }
  /* the cable is a tube from its fixed end to the strain relief of the connector; slack makes it meander on the deck */
  function updateCable(c, force) {
    c.conn.updateMatrixWorld(true);
    const A = c.anchor, E = c.conn.localToWorld(V(0, .5, 0)), sig = [E.x, E.y, E.z].map((v) => v.toFixed(3)).join();
    if (!force && sig === c.sig) return;
    c.sig = sig;
    const d = Math.max(.01, Math.hypot(E.x - A.x, E.z - A.z)), a = (d / Math.PI) * Math.sqrt(Math.max(0, (c.len / d) ** 2 - 1)) * c.side, nx = -(E.z - A.z) / d, nz = (E.x - A.x) / d, pts = [];
    for (let n = 0; n <= 10; n++) {
      const t = n / 10, w = Math.sin(Math.PI * t) * a;
      pts.push(V(A.x + (E.x - A.x) * t + nx * w, A.y + (E.y - A.y) * t * t * t, A.z + (E.z - A.z) * t + nz * w));
    }
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .04, 8, false);
    if (c.tube) { c.tube.geometry.dispose(); c.tube.geometry = geo; } else { c.tube = new THREE.Mesh(geo, cableMat); c.tube.castShadow = true; c.tube.raycast = () => {}; scene.add(c.tube); }
  }
  const updateCables = () => { for (const k in cables) updateCable(cables[k]); };

  /* =====================================================================================================
     KEYBOARD MAINTENANCE ONLY - the machine's own power cable (wall socket) and the three transducer connectors.
     The keyboard itself has NO cable. The mains plug and every probe connector are separate physical objects that the
     virtual hands grasp and pull out of / push into their sockets; each one remembers whether it is connected.
     ===================================================================================================== */
  const links = [], byId = {};
  const lmat = {
    dark: mat(0x1b2126, { roughness: .5, metalness: .3 }), metal: mat(0xd0d5d9, { metalness: .85, roughness: .2 }),
    probeBody: mat(0x2b3136, { roughness: .4, metalness: .3 }), probeBand: mat(0xe0a64a, { roughness: .4 }),
    acBody: mat(0xdfe3e6, { roughness: .45, metalness: .1 }), acBand: mat(0xe0a64a, { roughness: .4 })
  };
  const qIn0 = new THREE.Quaternion(), qWall = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -Math.PI / 2);   // pins down / pins toward the wall (-x)
  const layQ = (c) => qYaw(Math.atan2(c.tail.x - c.park.x, c.tail.z - c.park.z)).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2));
  function textSprite(l1, l2, bg, fg, w = 2.2) {
    const cv = document.createElement("canvas"); cv.width = 640; cv.height = 150;
    const g = cv.getContext("2d"); g.fillStyle = bg; g.fillRect(0, 0, 640, 150); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(3, 3, 634, 144);
    g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "bold 44px Arial"; g.fillText(l1, 320, 62); g.font = "bold 34px Arial"; g.fillText(l2, 320, 112);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false })); sp.scale.set(w, w * 150 / 640, 1); sp.renderOrder = 6; sp.raycast = () => {}; sp.visible = false; scene.add(sp); return sp;
  }
  /* c: { id, tapId, chkId, ac, port, pull, qIn, tail, pre, park, len, label, ... } - the connector pins point to local -y, origin = pin tip */
  function makeLink(c) {
    c.conn = new THREE.Group(); c.state = "in"; c.sig = ""; c.tube = null; c.grip = V(0, .2, 0); c.verified = false;
    const px = c.port.x, py = c.port.y, pz = c.port.z;
    if (c.ac) {                                                       // wall socket plate with two slots, an earth hole and a status lamp
      const wall = new THREE.Mesh(B(.2, 7.6, 9.2, .02), mat(0x1c262e, { roughness: .9 })); wall.position.set(px - .16, -1.05, 1.6); wall.receiveShadow = true; wall.userData.id = "tool"; scene.add(wall);
      const skirt = new THREE.Mesh(B(.12, .35, 9.2, .02), mat(0x0f161b, { roughness: .8 })); skirt.position.set(px, -4.67, 1.6); scene.add(skirt);
      const plate = new THREE.Mesh(B(.08, 1.0, 1.0, .05), mat(0xf1f3f4, { roughness: .5 })); plate.position.set(px - .02, py, pz); plate.castShadow = true; scene.add(plate);
      [-.17, .17].forEach((dz) => { const sl = new THREE.Mesh(new THREE.BoxGeometry(.03, .22, .045), mat(0x050607)); sl.position.set(px + .03, py + .05, pz + dz); scene.add(sl); });
      const er = new THREE.Mesh(C(.045, .03, 12), mat(0x050607)); er.rotation.z = Math.PI / 2; er.position.set(px + .03, py - .22, pz); scene.add(er);
      c.lamp = new THREE.Mesh(C(.06, .03, 16), mat(0x22c55e, { emissive: 0x22c55e, emissiveIntensity: .9 })); c.lamp.rotation.z = Math.PI / 2; c.lamp.position.set(px + .035, py + .36, pz); scene.add(c.lamp);
      hitProxy2("acsocket", new THREE.BoxGeometry(.5, 1.3, 1.3), px + .1, py, pz);
    } else {                                                          // probe port: dark socket with a contact slot and a lamp on the base plate
      const top = py + .03;
      const sock = new THREE.Mesh(B(.5, .16, .34, .03), lmat.dark); sock.position.set(px, top - .08, pz); sock.castShadow = true; scene.add(sock);
      const slot = new THREE.Mesh(new THREE.BoxGeometry(.32, .02, .13), mat(0x030405)); slot.position.set(px, top + .004, pz); scene.add(slot);
      c.lamp = new THREE.Mesh(C(.055, .03, 16), mat(0x22c55e, { emissive: 0x22c55e, emissiveIntensity: .9 })); c.lamp.position.set(px, top + .015, pz + .27); scene.add(c.lamp);
      hitProxy2(c.chkId, new THREE.BoxGeometry(.8, .5, .6), px, top + .1, pz);
    }
    /* the connector (plug): body + coloured band + metal pins + strain relief; pins point to local -y */
    const body = new THREE.Mesh(B(.34, .24, .2, .05), c.ac ? lmat.acBody : lmat.probeBody); body.position.y = .2;
    const band = new THREE.Mesh(B(.36, .07, .22, .02), c.ac ? lmat.acBand : lmat.probeBand); band.position.y = .27;
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(.05, .075, .22, 12), cableMat); boot.position.y = .42;
    const parts2 = [body, band, boot];
    if (c.ac) [-.09, .09].forEach((dx) => { const pr = new THREE.Mesh(new THREE.BoxGeometry(.045, .1, .12), lmat.metal); pr.position.set(dx, .05, 0); parts2.push(pr); });
    else { const tip = new THREE.Mesh(new THREE.BoxGeometry(.26, .09, .1), lmat.metal); tip.position.set(0, .045, 0); parts2.push(tip); }   // position is read-only on a Mesh: set it, never assign it
    parts2.forEach((m) => { m.castShadow = true; c.conn.add(m); });
    tag(c.tapId, body); tag(c.tapId, band);
    const px2 = new THREE.Mesh(new THREE.BoxGeometry(.7, .8, .55), ghost()); px2.position.set(0, .3, 0); px2.userData.id = c.tapId; c.conn.add(px2);
    scene.add(c.conn);
    /* marker floating over the empty socket + (AC) a "verified" confirmation */
    c.warn = textSprite(c.ac ? "⛔ MAINS PLUG" : "⛔ " + c.label, "DISCONNECTED", "rgba(120,10,10,.92)", "#ff8a80", c.ac ? 2.2 : 1.8);
    c.warn.position.set(px, py + (c.ac ? 1.35 : 1.0), pz);
    c.ok = textSprite(c.ac ? "✔ ELECTRICALLY DISCONNECTED" : "✔ " + c.label + " EMPTY", c.ac ? "monitor dark · plug out · verified" : "verified", "rgba(12,90,50,.94)", "#7ef0b0", c.ac ? 2.8 : 1.8);
    c.ok.position.copy(c.warn.position);
    /* fixed strain relief where the cable leaves the machine */
    const fix = new THREE.Mesh(C(.07, .16, 14), lmat.dark); fix.position.copy(c.tail); fix.position.y -= .02; scene.add(fix);
    links.push(c); byId[c.tapId] = c; byId[c.chkId] = c;
    c.conn.position.copy(c.port); c.conn.quaternion.copy(c.qIn);
    updateLink(c, true);
  }
  function hitProxy2(id, geo, x, y, z) { const m = new THREE.Mesh(geo, ghost()); m.position.set(x, y, z); scene.add(m); return tag(id, m, false); }
  const sm = (t) => t * t * (3 - 2 * t);
  /* cable: fixed prefix (leaves the machine), then a slack tail down to the floor and up to the connector's strain relief */
  function updateLink(c, force) {
    c.conn.updateMatrixWorld(true);
    const E = c.conn.localToWorld(V(0, .5, 0)), sig = [E.x, E.y, E.z].map((v) => v.toFixed(3)).join();
    if (!force && sig === c.sig) return;
    c.sig = sig;
    const A = c.tail, F = c.state === "in" && !c.ac ? c.portTopY : -4.8;
    const d = Math.max(.01, Math.hypot(E.x - A.x, E.z - A.z)), a = (d / Math.PI) * Math.sqrt(Math.max(0, (c.len / d) ** 2 - 1)) * c.side, nx = -(E.z - A.z) / d, nz = (E.x - A.x) / d, tail = [];
    for (let n = 0; n <= 12; n++) {
      const t = n / 12, w = Math.sin(Math.PI * t) * a, d1 = sm(Math.min(1, t / .14)), d2 = sm(Math.max(0, Math.min(1, (t - .84) / .16)));
      tail.push(V(A.x + (E.x - A.x) * t + nx * w, A.y + (F - A.y) * d1 + (E.y - F) * d2, A.z + (E.z - A.z) * t + nz * w));
    }
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...c.pre, ...tail]), 60, c.ac ? .055 : .04, 8, false);
    if (c.tube) { c.tube.geometry.dispose(); c.tube.geometry = geo; } else { c.tube = new THREE.Mesh(geo, cableMat); c.tube.castShadow = true; c.tube.raycast = () => {}; scene.add(c.tube); }
  }
  const updateLinks = () => links.forEach((c) => updateLink(c));
  function setLink(c, st) {
    c.state = st;
    if (st === "in") { c.conn.position.copy(c.port); c.conn.quaternion.copy(c.qIn); } else { c.conn.position.copy(c.park); c.conn.quaternion.copy(layQ(c)); }
    const col = st === "in" ? 0x22c55e : 0xef4444;
    c.lamp.material.color.setHex(col); c.lamp.material.emissive.setHex(col);
    c.warn.visible = st === "out" && !c.verified; c.ok.visible = st === "out" && c.verified;
    updateLink(c, true);
  }
  function verifyLink(c) { c.verified = true; c.warn.visible = false; c.ok.visible = c.state === "out"; }
  function unplugLink(c, done) {
    if (fast) { setLink(c, "out"); return done(); }
    const h = handFor(c.port.x), ql = layQ(c), pulled = c.port.clone().addScaledVector(c.pull, .8);
    run([
      (n) => gripConn(h, c, n),
      (n) => carryConn(h, c, pulled, c.qIn, 650, n, 0),                                  // pulled straight out of its socket
      (n) => { setLink(c, "out"); c.conn.position.copy(pulled); c.conn.quaternion.copy(c.qIn); updateLink(c, true); n(); },
      (n) => carryConn(h, c, c.park.clone().add(V(0, .8, 0)), ql, 800, n, .25),          // carried aside, cable still attached
      (n) => carryConn(h, c, c.park, ql, 450, n, 0),                                      // laid down, clearly separated from its socket
      (n) => poseTo(h, "open", 220, n),
      (n) => toRest(h, n)
    ], done);
  }
  function plugLink(c, done) {
    if (fast) { c.verified = false; setLink(c, "in"); return done(); }
    const h = handFor(c.port.x), pulled = c.port.clone().addScaledVector(c.pull, .8), near = c.port.clone().addScaledVector(c.pull, .4);
    run([
      (n) => gripConn(h, c, n),
      (n) => carryConn(h, c, c.park.clone().add(V(0, .8, 0)), c.qIn, 700, n, .2),
      (n) => carryConn(h, c, pulled.clone().add(V(0, .12, .12)), qYaw(.3).multiply(c.qIn), 800, n, .3),   // approaches slightly off-axis
      (n) => carryConn(h, c, near, c.qIn, 500, n, 0),                                      // aligned with the socket
      (n) => carryConn(h, c, c.port, c.qIn, 450, n, 0),                                    // pushed in
      (n) => { c.verified = false; setLink(c, "in"); flash(parts[c.tapId] || []); poseTo(h, "open", 220, n); },
      (n) => toRest(h, n)
    ], done);
  }
  const acLink = {}, probeLinks = [];
  if (KB) {
    const X_W = -8.6, PY = -3.4;
    Object.assign(acLink, { id: "ac", tapId: "ac", chkId: "acsocket", ac: true, label: "MAINS PLUG", port: V(X_W + .06, PY, 1.2), pull: V(1, 0, 0), qIn: qWall, tail: V(-3.6, -3.9, -1.0), pre: [],
      park: V(-6.4, -4.68, 0.2), len: 6.4, side: -1 });
    makeLink(acLink);
    probes.forEach((pb, n) => {
      const sd = pb.px > 0 ? 1 : -1, port = V(sd * 3.1, -3.95, pb.pz + .15 + (n === 1 ? .0 : 0)), x = pb.px, z = pb.pz;
      const pre = [V(x, -.3, z), V(x, -.65, z), V(x + sd * .35, -1.3, z), V(x + sd * .1, -2.5, z + .1)];
      const c = { id: "probe" + (n + 1), tapId: "probe" + (n + 1), chkId: "pchk" + (n + 1), label: "PORT " + (n + 1), port, portTopY: -4.4, pull: V(0, 1, 0), qIn: qIn0, tail: pre[3].clone(), pre: pre.slice(0, 3),
        park: V(sd * 4.9, -4.68, z + 1.0), len: 4.6, side: sd };
      if (pb.cable) pb.cable.visible = false;                      // the original static cable is replaced by this one (same route), so it can follow the connector
      pb.group.children.forEach((m) => { m.userData.id = c.tapId; });   // tapping the probe itself also selects its connector
      pb.link = c; probeLinks.push(c);
      makeLink(c);
    });
  }

  /* ---------- bouncing arrow over the current target ---------- */
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(.2, .45, 20), new THREE.MeshStandardMaterial({ color: 0xff7a00, emissive: 0xff7a00, emissiveIntensity: .6 }));
  arrow.rotation.x = Math.PI; arrow.raycast = () => {}; scene.add(arrow);

  const bb = new THREE.Box3(), tmp = new THREE.Box3(), ctrV = new THREE.Vector3();
  const bounds = (meshes) => {
    bb.makeEmpty();
    meshes.forEach((m) => { if (m.visible) { tmp.setFromObject(m); bb.union(tmp); } });
    return bb;
  };
  const flash = (meshes) => { if (fast) return; const t = performance.now() + 900; meshes.forEach((m) => { m.userData.flash = t; }); };

  /* ---------- hand building blocks ---------- */
  /* pick a tool up from the tray: open hand above it, lower, close (palm on a cloth / pinch on a swab or brush), lift */
  function pickTool(h, tool, next) {
    const loc = tool.userData.pinch ? pinchOf(h) : PALM;
    const gw = tool.localToWorld(tool.userData.grip.clone()), at = wristFor(loc, Q_REST, gw.add(V(0, .04, 0)));
    actionFocus.copy(tool.position);
    run([
      (n) => { poseTo(h, "open", 450); moveHand(h, at.clone().add(V(0, .55, 0)), Q_REST, 700, n, .45); },
      (n) => moveHand(h, at, Q_REST, 220, n),
      (n) => poseTo(h, tool.userData.pose || (tool.userData.pinch ? "pinch" : "flat"), 260, n),
      (n) => { h.root.attach(tool); moveHand(h, at.clone().add(V(0, .7, 0)), null, 320, n); }
    ], next);
  }
  /* put the tool back exactly where it came from, open the hand, lift off */
  function returnTool(h, tool, next) {
    tool.updateMatrix(); h.root.updateMatrixWorld(true);
    const homeM = new THREE.Matrix4().compose(tool.userData.home, tool.userData.homeQ, V(1, 1, 1));
    const pos = V(0, 0, 0), q = new THREE.Quaternion(), sc = V(0, 0, 0);
    homeM.multiply(tool.matrix.clone().invert()).decompose(pos, q, sc);
    run([
      (n) => moveHand(h, pos.clone().add(V(0, .55, 0)), q, 750, n, .45),
      (n) => moveHand(h, pos, q, 220, n),
      (n) => { scene.attach(tool); tool.position.copy(tool.userData.home); tool.quaternion.copy(tool.userData.homeQ); tool.scale.set(1, 1, 1); poseTo(h, "open", 220, n); },
      (n) => moveHand(h, pos.clone().add(V(0, .5, 0)), null, 260, n)
    ], next);
  }
  /* turn the hand (holding its tool) in place, e.g. tip a swab or brush down toward the target */
  const tilt = (h, q, next) => moveHand(h, h.root.position.clone(), q, 350, next);
  /* move the held tool so that its contact point follows at(p) on the surface: approach, then the stroke path */
  function followPath(h, tool, at, dur, next, onP) {
    h.root.updateMatrixWorld(true);
    const off = tool.localToWorld(tool.userData.contact.clone()).sub(h.root.position);
    run([
      (n) => moveHand(h, at(0).sub(off), null, 520, n, .3),
      (n) => tween(dur, (p) => { h.root.position.copy(at(p).sub(off)); actionFocus.copy(at(p)); if (onP) onP(p); }, n)
    ], next);
  }
  /* grasp an object: open hand above, lower so the palm sits on gripWorld, close, hold it */
  function grab(h, obj, gripWorld, q, pose, next) {
    const at = wristFor(PALM, q, gripWorld);
    actionFocus.copy(gripWorld);
    run([
      (n) => { poseTo(h, "open", 400); moveHand(h, at.clone().add(V(0, .55, 0)), q, 700, n, .45); },
      (n) => moveHand(h, at, q, 260, n),
      (n) => poseTo(h, pose, 300, n),
      (n) => { if (obj) h.root.attach(obj); n(); }
    ], next);
  }
  /* carry the held object so its centre ends at targetWorld */
  function carry(h, obj, targetWorld, dur, next, arc = .6) {
    h.root.updateMatrixWorld(true);
    const off = obj.getWorldPosition(V(0, 0, 0)).sub(h.root.position);
    actionFocus.copy(targetWorld);
    moveHand(h, targetWorld.clone().sub(off), null, dur, next, arc);
  }
  const lift = (h, dy, next, dur = 380) => moveHand(h, h.root.position.clone().add(V(0, dy, 0)), null, dur, next);
  /* the free hand rests flat on the deck next to the work to steady the console */
  const brace = (h, point, next) => { poseTo(h, "flat", 450); moveHand(h, wristFor(PALM, Q_REST, point.clone().add(V(0, -.06, 0))), Q_REST, 650, next, .3); };
  /* rotate the hand (and whatever it holds) about a vertical axis through center: + = counterclockwise seen from above */
  function twistAbout(h, center, ang, dur, next) {
    const o = h.root, p0 = o.position.clone().sub(center), q0 = o.quaternion.clone();
    tween(dur, (p) => { const qa = qYaw(ang * ease(p)); o.position.copy(center).add(p0.clone().applyQuaternion(qa)); o.quaternion.copy(qa).multiply(q0); }, next);
  }
  const wait = (ms) => (n) => tween(ms, noop, n);

  /* index-finger touch (power button, gloves, or a part that is not this step's target) */
  function touchMark(point, normal, ok) {
    if (fast) return;
    const m = new THREE.Mesh(new THREE.TorusGeometry(.16, .025, 8, 32), new THREE.MeshBasicMaterial({ color: ok ? 0x3ddc97 : 0xff9a3c, transparent: true, depthTest: false }));
    m.position.copy(point).addScaledVector(normal, .03); m.lookAt(point.clone().add(normal)); m.raycast = () => {}; m.renderOrder = 5; scene.add(m);
    tween(550, (p) => { m.scale.setScalar(1 + p); m.material.opacity = 1 - p; }, () => { scene.remove(m); m.geometry.dispose(); m.material.dispose(); });
  }
  function press(h, point, normal, dipObj, next) {
    const pitch = point.y > 1.2 ? .15 : .6, q = qPitch(pitch), o = h.root;
    const sp = o.position.clone(), sq = o.quaternion.clone(), sa = h.angles.slice();
    o.quaternion.copy(q); applyPose(h, POSE.point); o.updateMatrixWorld(true);
    const off = h.tip.getWorldPosition(V(0, 0, 0)).sub(o.position);
    o.quaternion.copy(sq); applyPose(h, sa); o.position.copy(sp); o.updateMatrixWorld(true);
    const contact = point.clone().addScaledVector(normal, .015), hover = contact.clone().addScaledVector(normal, .45), deep = contact.clone().addScaledVector(normal, -.06);
    const y0 = dipObj ? (dipObj.userData.y0 ?? (dipObj.userData.y0 = dipObj.position.y)) : 0;
    actionFocus.copy(point);
    run([
      (n) => { poseTo(h, "point", 380); moveHand(h, hover.clone().sub(off), q, Math.min(850, 380 + sp.distanceTo(hover) * 70), n, .5); },
      (n) => moveHand(h, contact.clone().sub(off), q, 150, n),
      (n) => tween(260, (p) => { const k = Math.sin(Math.PI * p); o.position.lerpVectors(contact.clone().sub(off), deep.clone().sub(off), k); if (dipObj) dipObj.position.y = y0 - .05 * k; }, n),
      (n) => moveHand(h, hover.clone().sub(off), null, 160, n)
    ], next);
  }
  const handFor = (x) => (x < -.8 ? handL : handR);

  /* ---------- putting on the gloves (hand H is gloved, hand K helps) ----------
     1 hands approach the gloves, 2 K picks the glove up, 3 K holds the cuff open, 4 H slides in,
     5 K smooths the glove over the fingers and the wrist (cuff closes), 6 both hands go back to rest. */
  function wearOne(H, K, gl) {
    const kSide = K === handL ? -1 : 1, qK = qYaw(kSide < 0 ? -Math.PI / 2 : Math.PI / 2);
    const Hs = H === handR ? V(2.2, 1.6, 4.4) : V(-2.2, 1.6, 4.4);
    const Gp = Hs.clone().add(V(0, 0, -2.95)), cuffP = Gp.clone().add(V(0, 0, .44));
    const kHold = (z) => V(cuffP.x + kSide * 3.25, cuffP.y + .02, z);
    const flatCuff = gl.flat.clone().add(V(.55, 0, 0));
    const fs = (f) => gl.root.scale.set(HAND_S, HAND_S * f, HAND_S);
    return [
      (next) => { actionFocus.copy(gl.flat); poseTo(K, "open", 600); poseTo(H, "flat", 600); moveHand(K, flatCuff.clone().add(V(0, .52, 2.65)), Q_REST, 700); moveHand(H, Hs, Q_REST, 700, next); },
      (next) => poseTo(K, "pinch", 250, next),                        // K pinches the cuff
      (next) => {                                                     // K lifts the glove and turns it to face H
        const p0 = gl.root.position.clone(), r0 = gl.root.rotation.y;
        actionFocus.copy(Gp);
        moveHand(K, kHold(cuffP.z), qK, 900);
        tween(900, (p) => { const e = ease(p); gl.root.position.lerpVectors(p0, Gp, e); gl.root.rotation.y = r0 * (1 - e); fs(.3 + .35 * e); }, next);
      },
      (next) => tween(550, (p) => { const e = ease(p); gl.cuff.scale.set(1 + .38 * e, 1 + .38 * e, 1); fs(.65 + .1 * e); }, next),   // cuff opened
      (next) => {                                                     // H slides into the glove; the glove fills out and its fingers follow H's
        moveHand(H, Gp, Q_REST, 1100);
        const a0 = POSE.flat0, a1 = H.angles.slice();
        tween(1100, (p) => { const e = ease(p); fs(.75 + .25 * e); applyPose(gl, a0.map((v, n) => v + (a1[n] - v) * e)); }, () => {
          H.root.attach(gl.root); gl.root.position.set(0, 0, 0); gl.root.rotation.set(0, 0, 0); gl.root.scale.set(1, 1, 1);
          gl.meshes.forEach((m) => { m.raycast = () => {}; }); H.worn = gl; applyPose(H, H.angles); next();
        });
      },
      (next) => { poseTo(K, "flat", 300); moveHand(K, kHold(Gp.z - 1.9), qK, 500, next); },   // K to the fingertips
      (next) => {                                                     // K smooths along the fingers to the wrist; the cuff closes snugly
        moveHand(K, kHold(Gp.z + .25), qK, 800);
        tween(800, (p) => { const e = ease(clamp01((p - .3) / .7)), q = 1.38 - .38 * e; gl.cuff.scale.set(q, q, 1); }, next);
      },
      both((n) => toRest(H, n, 700), (n) => toRest(K, n, 700))
    ];
  }

  /* ---------- cable actions: pinch the connector, pull it out of its port / align it and push it in ---------- */
  const pinchOff = (h) => pinchOf(h).multiplyScalar(HAND_S);       // hands keep the rest orientation while handling a connector
  function gripConn(h, c, next) {
    const gw = c.conn.localToWorld(c.grip.clone()), at = gw.clone().sub(pinchOff(h)).add(V(0, .04, 0));
    actionFocus.copy(gw);
    run([
      (n) => { poseTo(h, "open", 450); moveHand(h, at.clone().add(V(0, .6, 0)), Q_REST, 700, n, .45); },
      (n) => moveHand(h, at, Q_REST, 240, n),
      (n) => poseTo(h, "pinch", 260, n)
    ], next);
  }
  /* the pinched connector and the hand move together; the cable follows (it is redrawn every frame) */
  function carryConn(h, c, tipTo, qTo, dur, next, arc = .3) {
    const tip0 = c.conn.position.clone(), q0 = c.conn.quaternion.clone(), off = pinchOff(h), tok = h.root.userData.tok = (h.root.userData.tok || 0) + 1;
    tween(dur, (p) => {
      if (h.root.userData.tok !== tok) return;
      const e = ease(p);
      c.conn.position.lerpVectors(tip0, tipTo, e); c.conn.position.y += Math.sin(Math.PI * e) * arc;
      c.conn.quaternion.slerpQuaternions(q0, qTo, e);
      c.conn.updateMatrixWorld(true);
      h.root.position.copy(c.conn.localToWorld(c.grip.clone())).sub(off).add(V(0, .04, 0));
      actionFocus.copy(c.conn.position);
    }, next);
  }
  function unplug(c, done) {
    if (fast) { setCable(c, "out"); return done(); }
    const h = handFor(c.port.x), ql = qLay(c);
    run([
      (n) => gripConn(h, c, n),
      (n) => carryConn(h, c, c.port.clone().add(V(0, .75, 0)), Q0(), 650, n, 0),        // pulled straight out of the port
      (n) => { setCable(c, "out"); c.conn.position.copy(c.port).add(V(0, .75, 0)); c.conn.quaternion.copy(Q0()); updateCable(c, true); n(); },
      (n) => carryConn(h, c, c.park.clone().add(V(0, .8, 0)), ql, 800, n, .25),         // carried aside, cable still attached
      (n) => carryConn(h, c, c.park, ql, 450, n, 0),                                      // laid on the deck
      (n) => poseTo(h, "open", 220, n),
      (n) => toRest(h, n)
    ], done);
  }
  function plug(c, done) {
    if (fast) { setCable(c, "in"); return done(); }
    const h = handFor(c.port.x);
    run([
      (n) => gripConn(h, c, n),
      (n) => carryConn(h, c, c.park.clone().add(V(0, .8, 0)), Q0(), 700, n, .2),                         // lifted and turned upright
      (n) => carryConn(h, c, c.port.clone().add(V(.14, .7, .1)), qYaw(.35), 800, n, .3),                 // approaches slightly off-axis
      (n) => carryConn(h, c, c.port.clone().add(V(0, .45, 0)), Q0(), 500, n, 0),                         // aligned with the port
      (n) => carryConn(h, c, c.port, Q0(), 450, n, 0),                                                    // pushed in
      (n) => { setCable(c, "in"); flash(parts.cable); poseTo(h, "open", 220, n); },
      (n) => toRest(h, n)
    ], done);
  }


  /* ---------- keyboard maintenance: power, mains plug, probe connectors, inspection, spray and air ---------- */
  const LED0 = { e: led.userData.e0.clone(), ei: led.userData.ei0, m: ledMat.emissiveIntensity, tb: tbLight ? tbLight.intensity : 0 };
  function lamps(on) {                                                // every blue LED of the machine
    if (on) { led.userData.e0.copy(LED0.e); led.userData.ei0 = LED0.ei; ledMat.emissiveIntensity = LED0.m; if (tbLight) tbLight.intensity = LED0.tb; }
    else { led.userData.e0.setHex(0x000000); led.userData.ei0 = 0; ledMat.emissiveIntensity = 0.05; if (tbLight) tbLight.intensity = 0; }
  }
  function kbPower(turnOff, done) {                                   // the right hand presses the real power button, then the sequence runs on the monitor
    const lp = led.getWorldPosition(V(0, 0, 0)), nrm = V(0, 0, 1).applyQuaternion(mon.getWorldQuaternion(new THREE.Quaternion()));
    const finish = () => { state.powered = !turnOff; lamps(!turnOff); screen(!turnOff); };
    if (fast) { finish(); return done(); }
    run([
      (nx) => press(handR, lp, nrm, null, nx),
      (nx) => { touchMark(lp, nrm, true); if (!turnOff) lamps(true); both((m) => toRest(handR, m), (m) => tween(turnOff ? 2800 : 2200, (p) => bootDraw(turnOff, p), m))(nx); },
      (nx) => { finish(); nx(); }
    ], done);
  }
  function puffs(from, to, count, color, r) {                         // a short burst of droplets / air from a nozzle
    if (fast) return;
    for (let m = 0; m < count; m++) {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .8 }));
      mesh.raycast = () => {}; scene.add(mesh);
      const off = V((Math.random() - .5) * .08, (Math.random() - .5) * .08, (Math.random() - .5) * .08), delay = m * 70, tot = 500 + delay;
      tween(tot, (p) => { const q = clamp01((p * tot - delay) / 500); mesh.position.lerpVectors(from, to, q).add(off); mesh.material.opacity = .8 * (1 - q); mesh.scale.setScalar(1 + q * 1.5); },
        () => { scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); });
    }
  }
  const damp = (cloth) => { if (!cloth.userData.damp) { cloth.userData.damp = true; cloth.children[0].material.color.multiplyScalar(.7); } };
  function dampen(o, cloth, next) {                                   // the second hand sprays the approved solution onto the cloth held in the first hand
    if (fast) { damp(cloth); return next(); }
    const b = TOOLS.bottle, cp = cloth.getWorldPosition(V(0, 0, 0)), at = V(cp.x, cp.y + .45, cp.z + .5);
    run([
      (n) => pickTool(o, b, n),
      (n) => followPath(o, b, () => at.clone(), 1100, n, (p) => { if (p > .3 && Math.random() < .12) puffs(b.localToWorld(b.userData.contact.clone()), cp, 3, 0x9fd8ff, .03); }),
      (n) => { puffs(b.localToWorld(b.userData.contact.clone()), cp, 5, 0x9fd8ff, .035); damp(cloth); flash([cloth.children[0]]); tween(450, noop, n); },
      (n) => returnTool(o, b, n)
    ], next);
  }
  function sweepKeys(done) {                                          // both hands sweep over the keys to confirm they are clean and dry
    const y = keyTop() + .5, sweep = (h, x0, x1) => (n) => {
      const q = qPitch(.5); poseTo(h, "point", 400);
      run([(m) => moveHand(h, wristFor(V(0, 0, 0), q, V(x0, y + .9, 4.8)), q, 650, m, .2),
           (m) => tween(1800, (p) => { h.root.position.set(x0 + (x1 - x0) * ease(p), y + .9 + Math.sin(p * Math.PI * 3) * .08, 4.9); actionFocus.set(h.root.position.x, .5, 2.9); }, m),
           (m) => toRest(h, m)], n);
    };
    run([both(sweep(handL, -2.6, .3), sweep(handR, .6, 3.4))], () => { flash(keys); done(); });
  }
  function kbEffect(k, id, done) {
    if (k === "power" || k === "poweron") { kbPower(k === "power", done); return true; }
    if (k === "ac") { unplugLink(acLink, done); return true; }
    if (k === "replug") { plugLink(acLink, done); return true; }
    if (k === "probe") { unplugLink(byId[id], done); return true; }
    if (k === "reprobe") { plugLink(byId[id], done); return true; }
    if (k === "verifyac") {
      const pt = V(acLink.port.x + .03, acLink.port.y, acLink.port.z);
      if (fast) { verifyLink(acLink); done(); return true; }
      run([(n) => press(handL, pt, V(.5, .85, 0).normalize(), null, n), (n) => { verifyLink(acLink); touchMark(pt, V(1, 0, 0), true); toRest(handL, n); }], done);
      return true;
    }
    if (k === "verifyprobes") {
      const c = byId[id], pt = c.port.clone().add(V(0, .05, 0)), h = handFor(c.port.x);
      if (fast) { verifyLink(c); done(); return true; }
      run([(n) => press(h, pt, V(0, 1, 0), null, n), (n) => { verifyLink(c); touchMark(pt, V(0, 1, 0), true); toRest(h, n); }], done);
      return true;
    }
    if (k === "inspect") { if (fast) done(); else sweepKeys(done); return true; }
    return false;
  }

  /* ---------- the physical action behind every step (done() runs when the action has finished) ---------- */
  const keyTop = () => (kind === "keyboard" ? bounds(keys).max.y : .43);
  function effect(k, id, done = noop, hit = null) {
    const P = hit ? hit.point.clone() : null, N = hit && hit.normal ? hit.normal : V(0, 1, 0);
    if (KB && kbEffect(k, id, done)) return;
    if (k === "power") {
      const off = () => {
        led.userData.e0.setHex(0x000000); led.userData.ei0 = 0;
        ledMat.emissiveIntensity = 0.05;                              // all blue LEDs of this console go dark
        if (tbLight) tbLight.intensity = 0;
        screen(false);
      };
      if (fast) { off(); return done(); }
      const lp = led.getWorldPosition(V(0, 0, 0)), n = V(0, 0, 1).applyQuaternion(mon.getWorldQuaternion(new THREE.Quaternion()));
      run([(nx) => press(handR, lp, n, null, nx), (nx) => { off(); touchMark(lp, n, true); nx(); }, (nx) => toRest(handR, nx)], done);
    } else if (k === "gloves") {                                      // right hand first (left helps), then the left hand
      const seq = [...wearOne(handR, handL, gloveR), ...wearOne(handL, handR, gloveL)];
      if (!fast && P) seq.unshift((n) => press(handR, P, N, null, n));
      run(seq, done);
    } else if (k === "gel") {                                         // gauze picked up, gel wiped off in circles
      const h = handFor(gel.position.x), g = TOOLS.gauze, c = gel.position.clone(), s0 = gel.scale.clone();
      if (fast) { gel.visible = false; return done(); }
      run([
        both((n) => pickTool(h, g, n), (n) => brace(other(h), V(-1.2, .2, 1.2), n)),
        (n) => followPath(h, g, (p) => { const a = p * Math.PI * 6, r = .3 * (1 - p * .7); return V(c.x + Math.cos(a) * r, .29, c.z + Math.sin(a) * r); }, 2000, n,
          (p) => { const q = 1 - clamp01((p - .1) / .8); gel.scale.set(s0.x * q, s0.y * q, s0.z * q); }),
        (n) => { gel.visible = false; returnTool(h, g, n); },
        both((n) => toRest(h, n), (n) => toRest(other(h), n))
      ], done);
    } else if (k === "wipe" || k === "dry") {                         // cloth (or dry gauze) held flat, zig-zag over the keys around the tapped spot
      if (fast) return done();
      const g = k === "wipe" ? TOOLS.cloth : TOOLS.gauze, cx = Math.min(2.2, Math.max(-1.3, P ? P.x : .45)), h = handFor(cx - .5);
      const y = keyTop() + .005, rows = [2.35, 2.9, 3.45];
      const BR = h === handR ? V(-1.6, .2, 1.0) : V(2.2, .2, .9);
      run([
        ...(k === "wipe" && TOOLS.bottle ? [(n) => pickTool(h, g, n), (n) => dampen(other(h), g, n), (n) => brace(other(h), BR, n)]
                                          : [both((n) => pickTool(h, g, n), (n) => brace(other(h), BR, n))]),
        (n) => followPath(h, g, (p) => {
          const s = p * 3, r = Math.min(2, Math.floor(s)), f = s - r, dir = r % 2 ? -1 : 1;
          return V(cx + dir * (-1.3 + 2.6 * f), y + .02 * Math.abs(Math.sin(f * Math.PI * 8)), rows[r] + Math.sin(f * Math.PI * 4) * .06);
        }, 2600, n),
        (n) => { flash(keys); returnTool(h, g, n); },
        both((n) => toRest(h, n), (n) => toRest(other(h), n))
      ], done);
    } else if (k === "seams") {                                       // cloth around every rotary knob, then along the TGC slots
      if (fast) return done();
      const g = TOOLS.cloth, h = handR, kn = cons.knobs, sl = cons.sliders.map((s) => s.handle);
      const kTop = bounds([kn[0].body, kn[0].top]).max.y, sTop = bounds(sl).max.y;
      const pts = (p) => {
        if (p < .7) {                                                 // one circle round each knob, left to right
          const s = p / .7 * kn.length, n2 = Math.min(kn.length - 1, Math.floor(s)), a = (s - n2) * Math.PI * 2;
          return V(kn[n2].x + Math.cos(a) * .3, kTop, kn[n2].z + Math.sin(a) * .3);
        }
        const f = (p - .7) / .3;                                      // along the six TGC slots, up and down
        return V(3.0 + f * 1.6, sTop, 2.0 + Math.sin(f * Math.PI * 6) * .55);
      };
      run([
        both((n) => pickTool(h, g, n), (n) => brace(handL, V(-1.6, .2, 1.0), n)),
        (n) => followPath(h, g, pts, 3600, n),
        (n) => { flash(parts.knobs); returnTool(h, g, n); },
        both((n) => toRest(h, n), (n) => toRest(handL, n))
      ], done);
    } else if (k === "brush") {                                       // soft brush tipped into the probe socket, small circles
      if (fast) return done();
      const g = TOOLS.brush, h = handR, b = bounds(port.children), c = b.getCenter(V(0, 0, 0));
      run([
        (n) => pickTool(h, g, n),
        (n) => tilt(h, qPitch(.95), n),
        (n) => followPath(h, g, (p) => { const a = p * Math.PI * 8; return V(c.x + Math.cos(a) * .12, b.max.y - .08 - .05 * Math.sin(p * Math.PI), c.z + Math.sin(a) * .12); }, 2000, n),
        (n) => { flash(parts.port); returnTool(h, g, n); },
        ...(TOOLS.duster ? [                                          // then a short blast of compressed air into the socket
          (n) => pickTool(h, TOOLS.duster, n),
          (n) => tilt(h, qPitch(.95), n),
          (n) => followPath(h, TOOLS.duster, () => V(c.x, b.max.y + .3, c.z + .12), 1300, n, (p) => { if (Math.random() < .14) puffs(TOOLS.duster.localToWorld(TOOLS.duster.userData.contact.clone()), c, 3, 0xffffff, .04); }),
          (n) => returnTool(h, TOOLS.duster, n)] : []),
        (n) => toRest(h, n)
      ], done);
    } else if (k === "unlock") {                                      // grasp the ring, twist counterclockwise, lift it out, set it on the deck
      const deckLocal = V(0, RING_Y, -1.75);
      if (fast) { ring.quaternion.copy(ringQ0).premultiply(qYaw(.9)); ring.position.copy(deckLocal); state.ringOut = true; return done(); }
      const c = ring.getWorldPosition(V(0, 0, 0));
      run([
        both((n) => grab(handL, ring, c.clone().add(V(0, .16, .3)), Q_REST, "claw", n), (n) => brace(handR, V(-1.0, .2, 1.5), n)),
        (n) => twistAbout(handL, c, .9, 1100, n),
        (n) => lift(handL, 1.3, n, 600),
        (n) => carry(handL, ring, tbG.localToWorld(deckLocal.clone()), 800, n, .2),
        (n) => { tbG.attach(ring); ring.position.copy(deckLocal); poseTo(handL, "open", 220, n); state.ringOut = true; },
        both((n) => toRest(handL, n), (n) => toRest(handR, n))
      ], done);
    } else if (k === "clean") {
      const h = handL, g = TOOLS.cloth;
      if (id === "ball") {
        if (fast) { if (!state.ballOut) { scene.attach(ball); ball.position.copy(PAD).add(V(0, .6, 0)); lensA.visible = lensB.visible = true; state.ballOut = true; } return done(); }
        const seq = [];
        if (!state.ballOut) seq.push(                                 // grasp the actual ball, lift it out of the housing, rest it on the pad
          (n) => grab(h, ball, ball.getWorldPosition(V(0, 0, 0)).add(V(0, .6, 0)), Q_REST, "claw", n),
          (n) => { lensA.visible = lensB.visible = true; lift(h, 1.5, n, 700); },
          (n) => carry(h, ball, PAD.clone().add(V(0, .6, 0)), 800, n, .2),
          (n) => { scene.attach(ball); ball.position.copy(PAD).add(V(0, .6, 0)); state.ballOut = true; poseTo(h, "open", 220, n); },
          (n) => lift(h, .5, n));
        const bc = PAD.clone().add(V(0, .6, 0));
        seq.push(
          both((n) => pickTool(h, g, n),                              // the other hand steadies the ball from the side
            (n) => grab(handR, null, bc.clone().add(V(.5, -.05, .35)), orient(V(-.35, -.4, -1), V(-1, -.2, 0)), "claw", n)),
          (n) => followPath(h, g, (p) => { const a = p * Math.PI * 4, r = .3 + .12 * Math.sin(p * Math.PI * 2); return V(bc.x - .1 + Math.cos(a) * r * .6, bc.y + Math.sqrt(Math.max(0, .36 - r * r * .36)) + .02, bc.z + Math.sin(a) * r * .6); }, 2400, n),
          (n) => { flash([ball]); returnTool(h, g, n); },
          both((n) => toRest(h, n), (n) => toRest(handR, n)));
        run(seq, done);
      } else {                                                        // ring (on the deck): cloth wiped round the whole ring
        if (fast) return done();
        const c = ring.getWorldPosition(V(0, 0, 0)), top = bounds([ring]).max.y;
        run([
          both((n) => pickTool(h, g, n), (n) => brace(handR, V(-1.0, .2, 1.5), n)),
          (n) => followPath(h, g, (p) => { const a = p * Math.PI * 3.2; return V(c.x + Math.cos(a) * .82, top + .005, c.z + Math.sin(a) * .82); }, 2400, n),
          (n) => { flash([ring]); returnTool(h, g, n); },
          both((n) => toRest(h, n), (n) => toRest(handR, n))
        ], done);
      }
    } else if (k === "swab") {                                        // cotton swab, tip down, light dabs on the lens (no pressure)
      const lens = id === "lensA" ? lensA : lensB;
      const clean = () => { lens.material.color.set(0x59d38c); lens.userData.e0.setHex(0x1b7a45); flags[id] = true; };
      if (fast) { clean(); return done(); }
      const g = TOOLS.swab, h = handL, lp = lens.getWorldPosition(V(0, 0, 0)), top = lp.y + .02;
      run([
        both((n) => pickTool(h, g, n), (n) => brace(handR, V(-1.0, .2, 1.5), n)),
        (n) => tilt(h, qPitch(.85), n),
        (n) => followPath(h, g, (p) => { const a = p * Math.PI * 6; return V(lp.x + Math.cos(a) * .035, top + .012 + .012 * Math.abs(Math.sin(p * Math.PI * 3)), lp.z + Math.sin(a) * .035); }, 1800, n),
        (n) => { clean(); flash([lens]); returnTool(h, g, n); },
        both((n) => toRest(h, n), (n) => toRest(handR, n))
      ], done);
    } else if (k === "lock") {                                        // ball back into its housing, ring back on, twist clockwise until locked
      const ballHome = () => { tbG.attach(ball); ball.position.set(0, BALL_Y, 0); state.ballOut = false; };
      const ringHome = () => { tbG.attach(ring); ring.position.set(0, RING_Y, 0); ring.quaternion.copy(ringQ0); state.ringOut = false; };
      if (fast) { if (state.ballOut) ballHome(); ringHome(); return done(); }
      const h = handL, home = tbG.localToWorld(V(0, BALL_Y, 0)), ringAbove = tbG.localToWorld(V(0, RING_Y + .45, 0)), ringSeat = tbG.localToWorld(V(0, RING_Y, 0));
      const seq = [(n) => brace(handR, V(-1.0, .2, 1.5), n)];
      if (state.ballOut) seq.push(
        (n) => grab(h, ball, ball.getWorldPosition(V(0, 0, 0)).add(V(0, .6, 0)), Q_REST, "claw", n),
        (n) => lift(h, .8, n),
        (n) => carry(h, ball, home.clone().add(V(0, 1.2, 0)), 800, n, .2),
        (n) => carry(h, ball, home, 500, n, 0),                       // lowered straight down into the housing
        (n) => { ballHome(); poseTo(h, "open", 220, n); },
        (n) => lift(h, .6, n));
      seq.push(
        (n) => grab(h, ring, ring.getWorldPosition(V(0, 0, 0)).add(V(0, .16, .3)), Q_REST, "claw", n),
        (n) => lift(h, 1.0, n),
        (n) => carry(h, ring, ringAbove, 800, n, .3),
        (n) => carry(h, ring, ringSeat, 400, n, 0),
        (n) => twistAbout(h, ringSeat, -.9, 1100, n),                 // clockwise until locked
        (n) => { ringHome(); poseTo(h, "open", 220, n); flash([ring]); },
        both((n) => toRest(h, n), (n) => toRest(handR, n)));
      run(seq, done);
    } else if (k === "unplug") unplug(cables.main, done);
    else if (k === "plug") plug(cables.main, done);
    else done();
  }

  /* when every step is done: the hands inspect the work */
  function finale() {
    if (fast) return;
    if (kind === "keyboard") { hint.textContent = "Maintenance complete – all connections restored and the machine is powered on."; return; }   // the keys were already inspected in the "Verify cleaning completion" step
    busy = true;
    {                                                          // roll the reinstalled ball to check it turns freely
      const bp = ball.getWorldPosition(V(0, 0, 0)), r0 = ball.rotation.x;
      run([(n) => press(handL, bp.clone().add(V(0, .57, 0)), V(0, 1, 0), null, n),
           (n) => tween(900, (p) => { ball.rotation.x = r0 + 2.2 * ease(p); handL.root.position.z += .004 * Math.cos(p * Math.PI); }, n),
           (n) => toRest(handL, n)], () => { busy = false; hint.textContent = "Check done – the ball turns freely and the ring is locked."; });
    }
  }

  /* ---------- step state, chips and card ---------- */
  let i = 0, got = new Set();
  const remaining = () => (i < steps.length ? steps[i].need.filter((n) => !got.has(n)) : []);
  const go = (n) => attach(viewer, kind, n);
  function show(msg) {
    chips.innerHTML = "";
    steps.forEach((s, n) => {
      const b = document.createElement("button");
      b.textContent = (n + 1) + ". " + s.t; b.className = (n === i ? "on" : "") + (n < i ? " done" : "");
      b.disabled = n > i; b.onclick = () => { if (n < i) go(n); };
      chips.appendChild(b);
    });
    card.innerHTML = "";
    const a = document.createElement("div");
    if (i < steps.length) {
      const s = steps[i];
      a.innerHTML = "<b></b><p></p><p class=\"km-do\"></p>";
      a.children[0].textContent = `Step ${i + 1} of ${steps.length}: ${s.t}`;
      a.children[1].textContent = s.d;
      a.children[2].textContent = "▶ " + s.h + " (tap the glowing part)";
    } else a.innerHTML = "<b></b>", a.children[0].textContent = SET.done;
    const pr = document.createElement("div"); pr.className = "km-prog"; pr.innerHTML = "<span></span>";
    pr.firstChild.style.width = (i / steps.length * 100) + "%";
    const sm = document.createElement("small"); sm.textContent = `${i} / ${steps.length} steps completed`;
    card.append(a, pr, sm);
    if (kind === "keyboard") {
      const nIn = probeLinks.filter((c) => c.state === "in").length, ln = (t, bad) => { const b = document.createElement("small"); b.className = "km-cable " + (bad ? "out" : "in"); b.textContent = t; card.appendChild(b); };
      ln(state.powered ? "Machine: powered ON" : "Machine: powered OFF – monitor dark, system stopped", !state.powered);
      ln(acLink.state === "in" ? "Mains plug: connected to the wall socket" : "⛔ Mains plug: DISCONNECTED from the wall socket", acLink.state === "out");
      ln(`Probes connected: ${nIn} / ${probeLinks.length}`, nIn < probeLinks.length);
    }
    const cs = cables.main;
    if (cs) { const b = document.createElement("small"); b.className = "km-cable " + cs.state; b.textContent = cs.state === "in" ? "Cable: connected" : "⛔ Cable: DISCONNECTED – this part cannot function until it is reconnected"; card.appendChild(b); }
    if (i >= steps.length) { const b = document.createElement("small"); b.className = "km-next"; b.textContent = "Next: press “Test Function” to check the " + (kind === "keyboard" ? "keyboard" : "trackball") + " on the ultrasound screen."; card.appendChild(b); }
    wrap.querySelector("[data-a=test]").disabled = i < steps.length;
    hint.textContent = msg || "";
    wrap.querySelector("[data-a=prev]").disabled = i === 0;
  }

  /* ---------- picking: a tap selects a component, the hands perform the matching action ---------- */
  const ray = new THREE.Raycaster(), pt = new THREE.Vector2();
  const idOf = (o) => { while (o && !o.userData.id) o = o.parent; return o ? o.userData.id : ""; };
  const hitsAt = (e) => {
    const r = ren.domElement.getBoundingClientRect();
    pt.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(pt, cam);
    return ray.intersectObjects(scene.children, true).filter((h) => h.object.visible && h.object !== ground);
  };
  const pick = (e) => hitsAt(e).map((h) => idOf(h.object));
  const REPEATABLE = ["wipe", "dry", "seams", "brush", "clean", "swab"];
  /* a finished cleaning step can be repeated (it does not change progress) while its part is accessible */
  function repeatOf(ids) {
    for (let n = i - 1; n >= 0; n--) {
      const s = steps[n];
      if (!REPEATABLE.includes(s.k)) continue;
      const id = s.need.find((x) => ids.includes(x));
      if (!id) continue;
      if ((id === "ball" || id === "lensA" || id === "lensB") && !state.ballOut) continue;
      if (id === "ring" && !state.ringOut) continue;
      return { k: s.k, id };
    }
    return null;
  }
  function onTap(hit, ids) {
    const normal = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : V(0, 1, 0);
    if (normal.dot(ray.ray.direction) > 0) normal.negate();
    hit.normal = normal;
    const id = i < steps.length ? remaining().find((n) => ids.includes(n)) : null;
    const rep = id ? null : repeatOf(ids);
    busy = true; actionFocus.copy(hit.point);
    if (id || rep) {
      const k = id ? steps[i].k : rep.k, theId = id || rep.id;
      hint.textContent = id ? "Working… the step completes when the hands finish." : "Repeating this cleaning action…";
      effect(k, theId, () => {
        busy = false;
        touchMark(hit.point, normal, true);
        if (parts[theId]) flash(parts[theId].filter((m) => m.visible));
        if (!id) { show("Repeated – the part is clean."); return; }
        got.add(theId);
        if (remaining().length === 0) { i++; got = new Set(); show(); if (i >= steps.length) finale(); }
        else show(`${got.size} / ${steps[i].need.length} done – keep going.`);
      }, hit);
    } else {                                                          // not this step's part: the hand touches it, orange marker
      const h = handFor(hit.point.x);
      run([(n) => press(h, hit.point, normal, pressMap.get(hit.object), n), (n) => { touchMark(hit.point, normal, false); toRest(h, n); }], () => {
        busy = false;
        if (i >= steps.length) return;
        show(ids.includes("tool") ? "The hands pick up the right tool themselves – tap the part to work on. " + steps[i].h : "Not this one. " + steps[i].h);
      });
    }
  }

  /* taps only: a drag (orbit), a pinch, a long press or a page scroll never triggers the hands */
  let down = null, touches = 0;
  ren.domElement.onpointerdown = (e) => {
    touches = e.pointerType === "mouse" ? 1 : touches + 1;
    down = touches === 1 && e.isPrimary ? { x: e.clientX, y: e.clientY, t: performance.now(), sy: window.scrollY } : null;
  };
  const up = () => { touches = Math.max(0, touches - 1); };
  ren.domElement.onpointercancel = () => { up(); down = null; };
  ren.domElement.onpointerleave = (e) => { if (e.pointerType !== "mouse") up(); };
  ren.domElement.onpointerup = (e) => {
    up();
    const d = down; down = null;
    if (!d || touches > 0 || e.button > 0) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || performance.now() - d.t > 600 || Math.abs(window.scrollY - d.sy) > 2) return;
    if (busy) { hint.textContent = "Please wait – the hands are still working."; return; }
    const hs = hitsAt(e);
    if (!hs.length) return;
    const ids = hs.map((h) => idOf(h.object)), need = remaining();
    const hit = hs.find((h) => need.includes(idOf(h.object))) || hs[0];   // aim at the valid part if the ray passes through it
    onTap(hit, ids);
  };
  ren.domElement.onpointermove = (e) => {
    if (e.buttons) return;
    const ids = pick(e), r = remaining();
    ren.domElement.style.cursor = r.some((n) => ids.includes(n)) || repeatOf(ids) ? "pointer" : "grab";
  };
  /* Test Function: switch to the existing ultrasound Control Panel / UI screen and test the serviced part */
  function startTest() {
    if (busy) { hint.textContent = "Please wait – the hands are still working."; return; }
    const doneKeys = steps.slice(0, i).map((s) => s.k), ri = i, rg = [...got], cs = cables.main;
    const snap = { kind, skipped: steps.slice(i).map((s, n) => `Step ${i + n + 1}: ${s.t}`), cableOut: !!cs && cs.state === "out", ballOut: state.ballOut, ringOut: state.ringOut,
      lensesClean: flags.lensA && flags.lensB, keysClean: ["wipe", "seams", "dry"].every((k) => doneKeys.includes(k)) };
    detach();
    runTest(viewer, kind, snap, () => attach(viewer, kind, ri, rg));
  }
  wrap.querySelector("[data-a=test]").onclick = startTest;
  wrap.querySelector("[data-a=testnow]").onclick = startTest;
  wrap.querySelector("[data-a=rs]").onclick = () => go(0);
  wrap.querySelector("[data-a=prev]").onclick = () => { if (i > 0) go(i - 1); };
  /* ---------- camera: opens on the keyboard / on the trackball, then follows the current target ---------- */
  const home = kind === "trackball" ? new THREE.Vector3(-1.4, 2.6, -0.2) : new THREE.Vector3(1.6, 2.6, -0.2);   // between the screen and the serviced part (a little to the right so the side table is in view)
  const camOff = kind === "trackball" ? new THREE.Vector3(3.2, 4.2, 12.8) : new THREE.Vector3(0, 4.4, 13.2);
  const ctr = new OrbitControls(cam, ren.domElement);
  ctr.enablePan = false; ctr.enableDamping = true; ctr.dampingFactor = .08;
  ctr.minDistance = 3; ctr.maxDistance = 30; ctr.maxPolarAngle = Math.PI * 0.49;
  ctr.target.copy(home); cam.position.copy(home).add(camOff); ctr.update();

  let normal = { aspect: 2, fov: 40 };
  const size = () => {
    const w = box.clientWidth || 320, full = viewer.classList.contains("is-full3d");         // full screen: the style sheet sizes the box
    if (full) box.style.height = "";
    const h = full ? box.clientHeight || 320 : viewH(w); if (!full) box.style.height = h + "px"; ren.setSize(w, h); cam.aspect = w / h;
    if (!full) { cam.fov = w < 500 ? 60 : 40; normal = { aspect: cam.aspect, fov: cam.fov }; }
    else cam.fov = 2 * Math.atan(Math.tan(normal.fov * Math.PI / 360) * Math.max(1, normal.aspect / cam.aspect)) * 180 / Math.PI;   // nothing visible before is cropped away (wall plug, tool table)
    cam.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(size); ro.observe(box); size();

  /* going back (or a chip click) rebuilds the scene and replays the finished steps instantly */
  fast = true;
  for (let n = 0; n < Math.min(start, steps.length); n++) steps[n].need.forEach((id) => effect(steps[n].k, id));
  if (start < steps.length) resumeGot.forEach((id) => { effect(steps[start].k, id); got.add(id); });
  fast = false; i = Math.min(start, steps.length);
  show();

  const green = new THREE.Color(0x22c55e);
  ren.setAnimationLoop((time) => {
    const now = performance.now();
    for (let k = tweens.length - 1; k >= 0; k--) {
      const t = tweens[k], p = clamp01((now - t.t0) / t.dur);
      t.fn(p);
      if (p >= 1) { tweens.splice(k, 1); if (t.end) t.end(); }
    }
    updateCables(); updateLinks();
    const glow = .35 + .3 * Math.sin(time / 200), rem = remaining();
    glowMeshes.forEach((m) => {
      const em = m.material.emissive;
      if (rem.includes(m.userData.id)) { em.setHex(0xff7a00).multiplyScalar(glow); m.material.emissiveIntensity = 1; }
      else if (m.userData.flash > now) { em.copy(green).multiplyScalar((m.userData.flash - now) / 900 * .7); m.material.emissiveIntensity = 1; }
      else { em.copy(m.userData.e0); m.material.emissiveIntensity = m.userData.ei0; }
    });
    let focus = home;
    if (rem.length) {
      const b = bounds((kind === "keyboard" && rem.length > 1 ? [rem[0]] : rem).flatMap((n) => parts[n] || [])); b.getCenter(ctrV);
      arrow.visible = true; arrow.position.set(ctrV.x, b.max.y + .6 + .12 * Math.sin(time / 180), ctrV.z);
      focus = ctrV.clone().lerp(home, .45);                         // lean toward the target but keep the screen in frame
    } else arrow.visible = false;
    if (busy) { arrow.visible = false; focus = actionFocus.clone().lerp(home, .35); }
    const d = focus.clone().sub(ctr.target).multiplyScalar(.05);
    ctr.target.add(d); cam.position.add(d);
    ctr.update(); ren.render(scene, cam);
  });
  stop = () => {
    ren.setAnimationLoop(null); ro.disconnect(); ctr.dispose();
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
    });
    envTex.dispose(); ren.dispose();
    wrap.remove(); viewer.classList.remove("has-km");
  };
}


/* =====================================================================================================
   POST-MAINTENANCE FUNCTIONAL TEST
   Re-uses the existing ultrasound Control Panel / UI screen (js/ultrasoundui3d.js) - no new screen. The serviced part's
   real condition (cable, ball, ring, skipped steps) decides whether it works there; a checklist panel records what was tested.
   ===================================================================================================== */
const CHECKS = {
  keyboard: [["letters", "Press three different letter keys"], ["space", "Press SPACE"], ["del", "Press DEL"], ["freeze", "Press the FREEZE key"], ["knob", "Turn a rotary knob (GAIN, DEPTH or FOCUS)"], ["tgc", "Move a TGC slider"]],
  trackball: [["movex", "Roll the ball left / right: the cursor moves sideways"], ["movey", "Roll the ball up / down: the cursor moves up and down"], ["click", "Click: tap the trackball once"], ["select", "Select: put the cursor on the vessel (central circle) or the cyst, then click"]]
};
async function runTest(viewer, kind, snap, back) {
  const tk = ++testTok, name = kind === "keyboard" ? "Keyboard" : "Trackball", list = CHECKS[kind];
  let mod;
  try { mod = await import("./ultrasoundui3d.js"); } catch (err) { console.error(err); back(); return; }
  if (tk !== testTok) return;
  const done = new Set(), letters = new Set(); let mx = 0, my = 0;
  const deadMsg = snap.cableOut ? (kind === "keyboard" ? "KEYBOARD CABLE DISCONNECTED – NO INPUT" : "TRACKBALL CABLE DISCONNECTED – NO INPUT") : "";
  const noBall = kind === "trackball" && snap.ballOut ? "TRACKBALL NOT INSTALLED – NO INPUT" : "";
  const panel = document.createElement("div"); panel.className = "km-test"; panel.dir = "ltr";
  const warn = [];
  if (snap.skipped.length) warn.push("⚠ Maintenance step(s) skipped: " + snap.skipped.join("; "));
  if (snap.cableOut) warn.push(`⛔ The ${kind === "keyboard" ? "keyboard" : "trackball sensor"} cable is disconnected: the ${name.toLowerCase()} cannot function.`);
  if (noBall) warn.push("⛔ The trackball is not reinstalled: the cursor cannot move.");
  panel.innerHTML = `<details open><summary>Functional test – ${name} (on the ultrasound screen)</summary>
    <ul class="kt-warn">${warn.map((w) => `<li></li>`).join("")}</ul>
    <p class="kt-hint">${kind === "keyboard" ? "Click the 3D view once, then press the 3D keys (your physical keyboard also works)." : "Drag the trackball to move the cursor; tap it to click."}</p>
    <ul class="kt-list">${list.map(([k, t]) => `<li data-k="${k}"><span>☐</span> ${t}</li>`).join("")}</ul>
    <div class="kt-btns"><button data-a="finish">Finish test</button><button data-a="back">← Back to maintenance</button></div>
    <div class="kt-result" hidden></div></details>`;
  panel.querySelectorAll(".kt-warn li").forEach((li, n) => { li.textContent = warn[n]; });
  viewer.appendChild(panel);
  const mark = () => panel.querySelectorAll(".kt-list li").forEach((li) => { const ok = done.has(li.dataset.k); li.classList.toggle("ok", ok); li.firstChild.textContent = ok ? "☑" : "☐"; });
  const test = {
    blocked: (k) => (kind === "keyboard" ? (k !== "ball" ? deadMsg : "") : k === "ball" ? deadMsg || noBall : ""),
    drop: (k) => (kind === "keyboard" && !snap.keysClean && (k === "key" || k === "btn") && Math.random() < .35 ? "KEY STICKS – PRESS NOT REGISTERED" : ""),
    tb: () => (kind === "trackball" ? { dirty: !snap.lensesClean, loose: snap.ringOut && !snap.ballOut } : {}),
    onEvent(t, d) {
      if (kind === "keyboard") {
        if (t === "key") { if (/^[A-Z]$/.test(d)) { letters.add(d); if (letters.size >= 3) done.add("letters"); } else if (d === " ") done.add("space"); else if (d === "BKSP") done.add("del"); }
        else if (t === "btn" && d === "FREEZE") done.add("freeze");
        else if (t === "knob") done.add("knob"); else if (t === "slider") done.add("tgc");
      } else {
        if (t === "move") { mx += Math.abs(d.dx); my += Math.abs(d.dy); if (mx >= .2) done.add("movex"); if (my >= .2) done.add("movey"); }
        else if (t === "click") { done.add("click"); if (d.hit) done.add("select"); }
      }
      mark();
    }
  };
  mod.mount(viewer, { test });
  stop = () => { mod.unmount(); panel.remove(); };
  const res = panel.querySelector(".kt-result");
  const showRes = (ok, title, lines) => {
    res.hidden = false; res.className = "kt-result " + (ok ? "good" : "bad");
    window.dispatchEvent(new CustomEvent("cm-practice", { detail: { type: kind, ok } }));
    res.innerHTML = `<b></b><ul></ul><div class="kt-btns"></div>`;
    res.firstChild.textContent = title;
    lines.forEach((l) => { const li = document.createElement("li"); li.textContent = l; res.querySelector("ul").appendChild(li); });
    const bt = res.querySelector(".kt-btns");
    if (!ok) { const b = document.createElement("button"); b.textContent = "← Back to the maintenance simulation to fix it"; b.onclick = () => back(); bt.appendChild(b); }
    const t = document.createElement("button"); t.textContent = "Test again"; t.onclick = () => { detach(); runTest(viewer, kind, snap, back); }; bt.appendChild(t);
  };
  panel.querySelector("[data-a=back]").onclick = () => back();
  panel.querySelector("[data-a=finish]").onclick = () => {
    const problems = [];
    if (snap.skipped.length) problems.push("Skipped: " + snap.skipped.join("; "));
    if (snap.cableOut) problems.push(`The ${kind === "keyboard" ? "keyboard" : "sensor"} cable is still disconnected, so the ${name.toLowerCase()} cannot function.`);
    if (kind === "keyboard" && !snap.keysClean) problems.push("Keys, seams or drying were not completed: keys stick and some presses are not registered.");
    if (kind === "trackball") {
      if (snap.ballOut) problems.push("The trackball is not reinstalled, so the cursor cannot move.");
      if (snap.ringOut && !snap.ballOut) problems.push("The retaining ring is not locked: the ball is loose and the cursor jumps.");
      if (!snap.lensesClean) problems.push("The optical sensors were not both cleaned: the cursor stutters.");
    }
    if (problems.length) return showRes(false, "✖ Maintenance failed: a problem remains and requires correction.", problems);
    const left = list.filter(([k]) => !done.has(k));
    if (left.length) { res.hidden = false; res.className = "kt-result"; res.textContent = "Finish the checks first: " + left.map(([, t]) => t).join(" · "); return; }
    showRes(true, `✔ Maintenance successful: the ${name.toLowerCase()} works correctly.`, ["All checks passed on the ultrasound screen."]);
  };
}
