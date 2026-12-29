/* Full-screen 3D view: expands the existing viewer (#viewer3d) over the page. The live canvas / frame is not moved or rebuilt,
   so scene, camera and interactions are kept. Exit with the button or Escape. The browser itself is not put into full screen.
   Sections that already have their own Fullscreen button (.us-full: User Interface, Power Supply) keep it. */
(function () {
  const viewer = document.getElementById("viewer3d");
  if (!viewer) return;
  const CLS = "is-full3d";
  const btn = document.createElement("button");
  btn.type = "button"; btn.className = "v3f-btn"; btn.dir = "ltr";
  let on = false, scrollY = 0;

  const has3d = () => viewer.matches(".has-3d, .has-tx, .has-km, .has-lab");
  const ownButton = () => viewer.querySelector(".us-full");

  function sync() {
    if (on && !viewer.firstElementChild) return;
    const show = on || (has3d() && !ownButton());
    if (!show) { if (btn.isConnected) btn.remove(); return; }
    /* keyboard / trackball: the page is long, so the button sits on the 3D box itself */
    const km = viewer.querySelector(":scope > .km");
    const host = km ? km.querySelector(":scope > .km-card + div") : viewer;
    if (host && btn.parentNode !== host) { if (km) host.classList.add("v3f-host"); host.appendChild(btn); }
  }
  function label() {
    btn.textContent = on ? "\u2715 Exit full screen (Esc)" : "\u26F6 Full screen";
    btn.setAttribute("aria-pressed", on);
  }
  function toggle(want) {
    want = want === undefined ? !on : !!want;
    const own = ownButton();
    if (own && !on) { if (want) own.click(); return; }
    if (want === on || (want && !viewer.querySelector("canvas, iframe"))) return;
    if (want) scrollY = window.scrollY;
    on = want;
    viewer.classList.toggle(CLS, on);
    document.body.classList.toggle("v3f-lock", on);
    label(); sync();
    if (on) viewer.scrollTop = 0; else window.scrollTo(0, scrollY);
    const frame = viewer.querySelector("iframe");                       /* Escape pressed inside an embedded lab */
    try { if (frame) { frame.contentDocument.removeEventListener("keydown", onKey); if (on) frame.contentDocument.addEventListener("keydown", onKey); } } catch (e) { /* other origin */ }
  }
  function onKey(e) { if (on && e.key === "Escape") { e.preventDefault(); toggle(false); } }

  btn.onclick = (e) => { e.stopPropagation(); toggle(); };
  ["pointerdown", "pointerup"].forEach((t) => btn.addEventListener(t, (e) => e.stopPropagation()));
  document.addEventListener("keydown", onKey);
  /* leaving the section (another topic, MRI tab, Home) closes the expanded view */
  document.addEventListener("click", (e) => { if (on && e.target.closest("#componentList, #deviceTabs, .nav-ctl")) toggle(false); }, true);
  new MutationObserver(() => {
    if (on && !viewer.querySelector("canvas, iframe")) setTimeout(() => { if (on && !viewer.querySelector("canvas, iframe")) toggle(false); }, 800);
    sync();
  }).observe(viewer, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  label(); sync();
  window.View3DFull = { toggle, get active() { return on; } };
})();
