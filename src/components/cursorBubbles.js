// Cursor effect (whole app, wired in MasterLayout): a glowing cyan ring with a centre dot that follows the
// mouse smoothly; over a button / link / row it grows and fills, on click a ripple ring spreads out.
// Plain DOM on <body> (no React re-render). The old bubbles are gone.
// (file name kept so MasterLayout needs no change)
let ring = null;
let dot = null;
let styleAdded = false;
let mx = -100, my = -100; // mouse
let rx = -100, ry = -100; // ring (eases toward the mouse)
let running = false;
let hideTimer = null;

const addStyle = () => {
  if (styleAdded) return;
  styleAdded = true;
  const s = document.createElement("style");
  s.textContent = `
    .cur-ring { position: fixed; left: 0; top: 0; width: 30px; height: 30px; margin: -15px 0 0 -15px; border-radius: 50%;
      border: 2px solid rgba(0,215,215,0.85); box-shadow: 0 0 10px rgba(0,215,215,0.55), inset 0 0 8px rgba(0,215,215,0.25);
      pointer-events: none; z-index: 30000; opacity: 0;
      transition: width .18s ease, height .18s ease, margin .18s ease, background .18s ease, border-color .18s ease, opacity .3s ease; }
    .cur-ring.on { opacity: 1; }
    .cur-ring.hot { width: 44px; height: 44px; margin: -22px 0 0 -22px; background: rgba(0,215,215,0.12); border-color: #4fc3f7; }
    .cur-ring.down { width: 22px; height: 22px; margin: -11px 0 0 -11px; background: rgba(0,215,215,0.25); }
    .cur-dot { position: fixed; left: 0; top: 0; width: 6px; height: 6px; margin: -3px 0 0 -3px; border-radius: 50%;
      background: #00d7d7; box-shadow: 0 0 8px #00d7d7; pointer-events: none; z-index: 30001; opacity: 0; transition: opacity .3s ease; }
    .cur-dot.on { opacity: 1; }
    .cur-ripple { position: fixed; width: 10px; height: 10px; margin: -5px 0 0 -5px; border-radius: 50%; pointer-events: none; z-index: 29999;
      border: 2px solid rgba(79,195,247,0.9); box-shadow: 0 0 12px rgba(0,215,215,0.6); animation: curRipple .55s ease-out forwards; }
    @keyframes curRipple { 0% { transform: scale(1); opacity: .9; } 100% { transform: scale(7); opacity: 0; } }
    @media (hover: none) { .cur-ring, .cur-dot { display: none; } }`;
  document.head.appendChild(s);
};

const ensure = () => {
  addStyle();
  if (!ring) {
    ring = document.createElement("div");
    ring.className = "cur-ring";
    dot = document.createElement("div");
    dot.className = "cur-dot";
    document.body.appendChild(ring);
    document.body.appendChild(dot);
    document.addEventListener("mouseleave", hide);
    document.addEventListener("mousedown", () => ring && ring.classList.add("down"));
    document.addEventListener("mouseup", () => ring && ring.classList.remove("down"));
  }
};

const hide = () => {
  if (ring) ring.classList.remove("on");
  if (dot) dot.classList.remove("on");
};

const loop = () => {
  rx += (mx - rx) * 0.22;
  ry += (my - ry) * 0.22;
  ring.style.transform = `translate(${rx}px, ${ry}px)`;
  dot.style.transform = `translate(${mx}px, ${my}px)`;
  if (Math.abs(mx - rx) > 0.3 || Math.abs(my - ry) > 0.3) {
    requestAnimationFrame(loop);
  } else {
    running = false;
  }
};

const HOT = "button, a, [role='button'], [role='tab'], [role='option'], .MuiButtonBase-root, tr.MuiTableRow-hover, input[type='checkbox'], select, label";

export const bubblesOnMove = (e) => {
  ensure();
  mx = e.clientX;
  my = e.clientY;
  if (rx < -50) { rx = mx; ry = my; } // first move: start on the mouse
  ring.classList.add("on");
  dot.classList.add("on");
  ring.classList.toggle("hot", !!(e.target && e.target.closest && e.target.closest(HOT)));
  if (!running) { running = true; requestAnimationFrame(loop); }
  // fade out when the mouse rests for a while
  clearTimeout(hideTimer);
  hideTimer = setTimeout(hide, 2500);
};

export const bubblesOnClick = (e) => {
  ensure();
  const r = document.createElement("span");
  r.className = "cur-ripple";
  r.style.left = `${e.clientX}px`;
  r.style.top = `${e.clientY}px`;
  r.addEventListener("animationend", () => r.remove());
  document.body.appendChild(r);
};
