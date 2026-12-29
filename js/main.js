/* Trackball Maintenance - standalone copy of this section of the Virtual Medical Imaging Lab. */
const DATA = {
  ultrasound: {
    name: "Ultrasound",
    groups: [
      { label: "Practical Groups", items: [
        { id: 25, title: "Trackball Maintenance", model: "steps3d", content: maintContent("trackball") }
      ] }
    ]
  }
};

const FIELDS = [
  ["definition", "Definition"],
  ["function", "Function"],
  ["principle", "Working Principle"],
  ["components", "Internal Components"],
  ["relations", "Relation to Other Parts"],
  ["faults", "Faults & Maintenance"],
  ["images", "Images"]
];

const state = { device: "ultrasound", comp: null, field: "definition", query: "" };
const $ = (id) => document.getElementById(id);

/* ---------- اختيار الجهاز ---------- */
function renderDevices() {
  const box = $("deviceTabs");
  box.textContent = "";
  Object.keys(DATA).forEach((key) => {
    const b = document.createElement("button");
    b.textContent = key === "ultrasound" ? "Ultrasound" : "MRI";
    b.className = key === state.device ? "active" : "";
    b.onclick = () => {
      state.device = key;
      state.comp = null;
      unmountModel();
      document.body.dataset.device = key;
      renderDevices(); renderList(); renderInfo();
    };
    box.appendChild(b);
  });
}

/* ---------- قائمة الأجزاء ---------- */
function renderList() {
  const box = $("componentList");
  box.textContent = "";
  const q = state.query.trim().toLowerCase();
  const flat = [].concat(...DATA[state.device].groups.map((g) => g.items));
  const numOf = (c) => (state.device === "ultrasound" ? flat.indexOf(c) + 1 : c.id);   /* ultrasound topics are numbered 1.. in menu order */
  DATA[state.device].groups.forEach((g) => {
    const items = g.items.filter((c) => !q || c.title.toLowerCase().includes(q) || String(c.id) === q || String(numOf(c)) === q);
    if (!items.length) return;
    const h = document.createElement("div");
    h.className = "group-title";
    h.textContent = g.label;
    box.appendChild(h);
    items.forEach((c) => {
      const b = document.createElement("button");
      b.className = "comp-btn" + (state.comp === c ? " active" : "");
      b.innerHTML = '<span class="g"></span><span class="t"></span>';
      b.querySelector(".g").textContent = numOf(c);
      b.querySelector(".t").textContent = c.title;
      if (c.confirmed === false) {
        const w = document.createElement("span");
        w.className = "warn";
        w.textContent = "?";
        w.title = "This topic needs confirmation";
        b.appendChild(w);
      }
      b.onclick = () => selectComp(c);
      box.appendChild(b);
    });
  });
}

function selectComp(c) {
  state.comp = c;
  state.field = ((c.content && c.content.tabs) || FIELDS)[0][0];
  renderList(); renderInfo(); loadVideo(c);
  unmountModel();
  mountSteps("trackball");
}

function unmountModel() {
  if (stepsModule) stepsModule.detach();
}

/* ---------- Keyboard (24) / Trackball (25) Maintenance: 3D interactive simulation above the educational content ---------- */
let stepsModule = null;
async function mountSteps(kind) {
  const comp = state.comp;
  try {
    stepsModule = stepsModule || await import("./steps3d.js");
    if (state.comp === comp) { stepsModule.attach($("viewer3d"), kind); $("viewer3d").scrollIntoView({ behavior: "smooth", block: "nearest" }); }
  } catch (err) {
    console.error(err);
    $("viewerHint").textContent = "Could not load the 3D steps (check the internet connection and use Live Server).";
  }
}
/* ---------- Trackball Maintenance: educational content shown under the 3D simulation ----------
   Text follows the original Keyboard & Control Panel Maintenance guide and the Trackball Maintenance material.
   Each menu item is a { html } value rendered by renderInfo(). Function declarations are hoisted, so DATA can call them. */
function maintContent(kind) {
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const kick = (t) => `<p class="edu-kicker">${esc(t)}</p>`;
  const head = (t, sub) => `<h4 class="edu-h">${esc(t)}</h4>` + (sub ? `<p class="edu-sub">${esc(sub)}</p>` : "");
  const ul = (a) => `<ul class="edu-list">${a.map((x) => `<li>${x}</li>`).join("")}</ul>`;
  const ol = (a) => `<ol class="edu-list">${a.map((x) => `<li>${x}</li>`).join("")}</ol>`;
  const pair = (t, d) => `<b>${esc(t)}:</b> ${esc(d)}`;
  const cards = (a) => `<div class="edu-grid">${a.map((c) => `<div class="edu-card">${c.tag ? `<span class="edu-tag">${esc(c.tag)}</span>` : ""}<b>${esc(c.t)}</b><p>${esc(c.d)}</p></div>`).join("")}</div>`;
  const warn = (t) => `<p class="edu-warn">⚠ ${t}</p>`;
  const note = (t) => `<p class="edu-note">${esc(t)}</p>`;
  const para = (t) => `<p>${esc(t)}</p>`;
  const page = (s) => ({ html: `<div class="edu">${s}</div>` });


  /* ---------- trackball ---------- */
  const COMP = [
    ["1. Trackball (Ball)", "The spherical part operated by the user's fingers. It controls cursor movement by rotating when touched, and its movement is detected by internal sensors.", "dirt accumulation and difficult rotation.", ""],
    ["2. Bearings", "Support the rotating ball, reduce friction and allow smooth movement. They help maintain stable ball movement.", "dirt accumulation and mechanical wear.", "Regular inspection and cleaning of accessible areas help maintain their performance."],
    ["3. Shafts or Rollers", "Transfer the movement of the ball to the sensing system. They rotate when the ball moves, allowing the system to detect cursor movement.", "dirt accumulation, mechanical wear and misalignment.", "Regular cleaning and inspection help maintain their proper operation."],
    ["4. Optical Sensors", "Use light to identify the direction and amount of movement, and transmit this information to the system to control cursor movement.", "dust accumulation and sensor failure.", "Regular and careful cleaning of the sensor area helps maintain proper performance."],
    ["5. Electronic Circuit", "Receives and processes signals from the sensors and transfers movement information to the ultrasound machine.", "damaged electronic components and loose connections.", "Regular inspection of the circuit and electrical connections helps maintain proper operation."],
    ["6. Housing", "The outer structure that contains and protects the internal components. It holds the ball in position while allowing it to rotate freely.", "cracks and dirt accumulation.", "Regular cleaning and inspection help maintain its condition."],
    ["7. Retaining Ring", "Holds the ball inside its housing while allowing it to rotate. It may become loose or break.", "", ""]];
  return {
    dir: "ltr",
    tabs: [["intro", "1. Introduction"], ["functions", "2. Functions of Trackball"], ["principle", "3. Working Principle of the Trackball"],
      ["components", "4. Components of the Trackball"], ["relations", "5. Relationship with Other Parts of the Ultrasound Machine"],
      ["faults", "6. Common Faults and Maintenance"], ["preventive", "7. Preventive Maintenance"]],
    intro: page(head("Ultrasound Trackball Maintenance")
      + note("University of Science and Technology, Faculty of Engineering, Department of Biomedical Engineering")
      + note("Presented by: Marwa Abubakr Alfadil Mohammed, Mozan Imad Eldin Ismail Altayeb, Mahna Alhag Mohammed Margi")
      + para("A trackball is a pointing device used in an ultrasound machine to control the movement of the cursor on the display screen. It consists of a round ball that can be rotated in different directions using the operator's fingers. When the operator moves the ball, the cursor moves on the screen in the same direction. The trackball allows the operator to interact with the ultrasound machine easily and accurately without touching the display screen.")
      + para("It is commonly used during ultrasound examinations to:")
      + ul(["Select different functions.", "Position measurement markers.", "Adjust images.", "Control different options on the machine."])),
    functions: page(head("Functions of Trackball")
      + para("The trackball is an important input device in an ultrasound machine. Its main function is to help the operator control the cursor and interact with different functions displayed on the screen.")
      + ol([pair("Cursor Movement", "Moves the cursor in different directions on the display screen."),
        pair("Selecting Functions", "Allows the operator to select different options and functions in the ultrasound machine."),
        pair("Positioning Measurement Markers", "Helps the operator place measurement points accurately on ultrasound images."),
        pair("Adjusting Measurements", "Allows the operator to move measurement markers when measuring distances and other parameters."),
        pair("Image Control", "Helps the operator select and adjust different elements during image examination."),
        pair("Menu Navigation", "Allows the operator to move between different menus and options on the screen.")])),
    principle: page(head("Working Principle of the Trackball")
      + para("The trackball works by converting the mechanical movement of the ball into electrical signals that are interpreted by the ultrasound machine.")
      + ol([pair("Ball Movement", "The operator rotates the ball in a specific direction using their fingers."),
        pair("Movement Detection", "Internal sensors detect the movement and direction of the rotating ball."),
        pair("Signal Conversion", "The sensors convert the detected movement into electrical signals."),
        pair("Signal Transmission", "These electrical signals are sent to the main control system of the ultrasound machine.")])),
    components: page(head("Components of the Trackball")
      + para("The trackball consists of several mechanical and electronic components that work together to detect movement and control the cursor on the ultrasound screen.")
      + `<div class="edu-grid">${COMP.map((c) => `<div class="edu-card"><b>${esc(c[0])}</b><p>${esc(c[1])}</p>`
        + (c[2] ? `<p><b>Common problems:</b> ${esc(c[2])}</p>` : "") + (c[3] ? `<p>${esc(c[3])}</p>` : "") + `</div>`).join("")}</div>`
      + para("All trackball components work together to convert finger movements into cursor movement on the ultrasound screen.")),
    relations: page(head("Relationship with Other Parts of the Ultrasound Machine")
      + ul([pair("Control Panel", "The trackball is located on the control panel and is used to move the cursor and select different functions."),
        pair("Processing Unit", "The trackball sends signals when it is moved, and the processing unit converts these signals into cursor movement."),
        pair("Monitor (Display)", "The cursor movement appears on the screen, allowing the operator to navigate through different options."),
        pair("Software", "The trackball helps the operator interact with the ultrasound software, select images, perform measurements and adjust examination settings."),
        pair("Control Buttons", "The trackball works together with control buttons to execute commands and select different functions.")])),
    faults: page(head("Common Faults and Maintenance", "Common Faults")
      + ol(["Cursor not moving due to sensor failure.", "Slow or irregular cursor movement due to dirt accumulation.", "Difficulty rotating due to increased friction.",
        "Trackball not responding due to electrical connection problems."])
      + note("Practise the cleaning procedure in the 3D simulation above: Power Off, Unlock Ring, Clean Ball & Rim, Swab Sensors, Lock Clockwise.")),
    preventive: page(head("Preventive Maintenance")
      + ol(["Clean the trackball regularly.", "Avoid excessive pressure.", "Keep liquids and ultrasound gel away.", "Inspect for damage and follow manufacturer instructions."])
      + warn("Never spray cleaner into the cavity; hard pressure can shift or scratch optical lenses."))
  };
}


/* ---------- لوحة المعلومات ---------- */
function renderInfo() {
  const c = state.comp;
  $("viewerTitle").textContent = c ? c.title : "Select a part from the list";
  if (!(c && c.model)) $("viewerHint").textContent = c ? "3D model (Three.js) placeholder for this part" : "The 3D model will appear here";
  $("compTitle").textContent = c ? c.title : "Part Information";
  $("compStatus").textContent = c && c.confirmed === false ? "Note: this topic needs confirmation from the original groups list." : "";

  const tabs = $("infoTabs");
  tabs.textContent = "";
  const body = $("infoBody");
  body.textContent = "";

  if (!c) {
    body.innerHTML = '<p class="empty">Select a part from the list to view its definition, function, and working principle.</p>';
    return;
  }
  ((c.content && c.content.tabs) || FIELDS).forEach(([key, label]) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.className = key === state.field ? "active" : "";
    b.onclick = () => { state.field = key; renderInfo(); };
    tabs.appendChild(b);
  });

  const value = c.content && c.content[state.field];
  if (state.field === "images" && value && value.length) {
    value.forEach((src) => { const i = document.createElement("img"); i.src = src; i.alt = c.title; body.appendChild(i); });
  } else if (value && typeof value === "object" && typeof value.html === "string") {
    const d = document.createElement("div");
    d.innerHTML = value.html;
    if (c.content.dir) { d.dir = c.content.dir; d.style.textAlign = "left"; }
    body.appendChild(d);
  } else if (value && typeof value === "string") {
    const p = document.createElement("p");
    p.textContent = value;
    if (c.content.dir) { p.dir = c.content.dir; p.style.textAlign = "left"; }
    if (c.content.bidi) p.className = "bidi";
    body.appendChild(p);
  } else {
    body.innerHTML = '<p class="empty">Content is being prepared by the responsible group.</p>';
  }
  if (c.content && c.content.onRender) c.content.onRender(body, state.field);
}

/* ---------- الفيديو ---------- */
function loadVideo(c) {
  const player = $("player"), msg = $("videoMsg");
  if (!c.video) {
    player.removeAttribute("src");
    player.load();
    msg.textContent = "No video for this part yet.";
    return;
  }
  msg.textContent = "";
  player.onerror = () => { msg.textContent = "File videos/" + c.video + ".mp4 was not found — place it inside the videos folder."; };
  player.src = "videos/" + c.video + ".mp4";
  player.load();
}

/* ---------- تشغيل ---------- */
$("search").addEventListener("input", (e) => { state.query = e.target.value; renderList(); });
renderDevices();
renderList();
renderInfo();

/* standalone project: open the section directly */
selectComp(DATA.ultrasound.groups[0].items[0]);
