'use strict';

const WASM_BASE64 =
  "AGFzbQEAAAABFwRgAX0BfWABfQF/YAJ9fwF/YAJ9fQF9AwYFAAECAAMHUQUOYXBwbHlfZnJpY3" +
  "Rpb24AAAtzaG91bGRfc3RvcAABC3BpY2tfd2lubmVyAAIPbm9ybWFsaXplX2FuZ2xlAAMOY2xh" +
  "bXBfdmVsb2NpdHkABAqCAQUKACAAQ+xReD+UCwsAIACLQ28SAztdCywCAn0BfyABsiECIAIgAE" +
  "PbD8lAlSAClJOOIQMgA6ghBCAEIAFvIAFqIAFvCxoBAX0gACAAQ9sPyUCVjkPbD8lAlJMhASAB" +
  "CyEBAX0gAYwhAiAAIAFeBH0gAQUgACACXQR9IAIFIAALCws=";

const SHOWS = [
  "Breaking Bad","Game of Thrones","Stranger Things","The Witcher",
  "Money Heist","Dark","The Office","Friends",
  "Attack on Titan","Naruto","One Piece","Peaky Blinders",
  "The Boys","Wednesday","Euphoria"
];

const SEGMENT_COLORS = [
  "#1a3a5c","#2d1a5c","#1a5c3a","#5c3a1a",
  "#5c1a2d","#1a4a5c","#3a5c1a","#5c1a1a",
  "#1a5c5c","#4a1a5c","#5c4a1a","#1a2d5c",
  "#5c2d1a","#1a5c1a","#2d5c1a"
];

const ACCENT_COLORS = [
  "#4a9eff","#9b6bff","#3dffb0","#ffb83d",
  "#ff6b6b","#3dd5ff","#b0ff3d","#ff3d6b",
  "#3dffff","#d56bff","#ffcc3d","#3d6bff",
  "#ff8c3d","#3dff6b","#6bff3d"
];

const canvas = document.getElementById("wheel");
const ctx    = canvas.getContext("2d");
const CX = 200, CY = 200, R = 196;
const ARC = (2 * Math.PI) / SHOWS.length;

let angle = 0, velocity = 0;
let isDragging = false, lastMouseAngle = 0;
let wasmExports = null, rafId = null, isSpinning = false;

function b64ToBytes(b64) {
  const bin = atob(b64), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function loadWasm() {
  const { instance } = await WebAssembly.instantiate(b64ToBytes(WASM_BASE64));
  wasmExports = instance.exports;
  updateStatus("RUST/WASM PHYSICS ONLINE — DRAG TO SPIN");
}

function lighten(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${Math.min(255,(n>>16)+amt)},${Math.min(255,((n>>8)&0xff)+amt)},${Math.min(255,(n&0xff)+amt)})`;
}

function drawWheel() {
  ctx.clearRect(0, 0, 400, 400);

  ctx.save();
  ctx.beginPath(); ctx.arc(CX,CY,R+2,0,Math.PI*2);
  ctx.strokeStyle="rgba(245,200,66,0.08)"; ctx.lineWidth=4; ctx.stroke();
  ctx.restore();

  for (let i = 0; i < SHOWS.length; i++) {
    const start = i * ARC, end = start + ARC, mid = start + ARC / 2;

    ctx.beginPath(); ctx.moveTo(CX,CY); ctx.arc(CX,CY,R,start,end); ctx.closePath();
    const grad = ctx.createRadialGradient(
      CX+Math.cos(mid)*R*0.5, CY+Math.sin(mid)*R*0.5, 0, CX, CY, R
    );
    grad.addColorStop(0, lighten(SEGMENT_COLORS[i], 30));
    grad.addColorStop(1, SEGMENT_COLORS[i]);
    ctx.fillStyle = grad; ctx.fill();
    ctx.strokeStyle="rgba(0,0,0,0.4)"; ctx.lineWidth=1; ctx.stroke();

    ctx.save(); ctx.beginPath(); ctx.moveTo(CX,CY);
    ctx.lineTo(CX+Math.cos(start)*R, CY+Math.sin(start)*R);
    ctx.strokeStyle="rgba(0,0,0,0.25)"; ctx.lineWidth=1; ctx.stroke(); ctx.restore();

    ctx.beginPath();
    ctx.arc(CX+Math.cos(mid)*(R-10), CY+Math.sin(mid)*(R-10), 3, 0, Math.PI*2);
    ctx.fillStyle = ACCENT_COLORS[i]; ctx.fill();

    ctx.save(); ctx.translate(CX,CY); ctx.rotate(mid);
    ctx.fillStyle="rgba(255,255,255,0.92)"; ctx.font="bold 9px 'Orbitron',monospace";
    ctx.textAlign="right"; ctx.shadowColor="rgba(0,0,0,0.8)"; ctx.shadowBlur=4;
    ctx.fillText(SHOWS[i].length>13 ? SHOWS[i].slice(0,12)+"…" : SHOWS[i], R-18, 4);
    ctx.restore();
  }

  ctx.beginPath(); ctx.arc(CX,CY,18,0,Math.PI*2);
  ctx.fillStyle="#050b14"; ctx.fill();
  ctx.strokeStyle="rgba(245,200,66,0.5)"; ctx.lineWidth=1.5; ctx.stroke();
}

function render() {
  ctx.save(); ctx.translate(CX,CY); ctx.rotate(angle); ctx.translate(-CX,-CY);
  drawWheel(); ctx.restore();
}

function getAngle(e) {
  const rect = canvas.getBoundingClientRect();
  return Math.atan2(
    (e.clientY - rect.top)  * (canvas.height / rect.height) - CY,
    (e.clientX - rect.left) * (canvas.width  / rect.width)  - CX
  );
}

canvas.addEventListener("mousedown", e => {
  if (isSpinning) return;
  isDragging=true; lastMouseAngle=getAngle(e); velocity=0;
  cancelAnimationFrame(rafId); hideResult();
});

canvas.addEventListener("mousemove", e => {
  if (!isDragging) return;
  const cur = getAngle(e);
  let d = cur - lastMouseAngle;
  if (d >  Math.PI) d -= 2*Math.PI;
  if (d < -Math.PI) d += 2*Math.PI;
  velocity = wasmExports ? wasmExports.clamp_velocity(d, 0.18) : Math.max(-0.18,Math.min(0.18,d));
  angle += velocity; lastMouseAngle = cur;
  render(); updateStatus(`VEL: ${velocity.toFixed(4)} rad/frame`);
});

canvas.addEventListener("mouseup",    () => { if (isDragging) startSpin(); });
canvas.addEventListener("mouseleave", () => { if (isDragging) startSpin(); });

canvas.addEventListener("touchstart", e => {
  e.preventDefault(); if (isSpinning) return;
  isDragging=true; lastMouseAngle=getAngle(e.touches[0]); velocity=0;
  cancelAnimationFrame(rafId); hideResult();
}, { passive: false });

canvas.addEventListener("touchmove", e => {
  e.preventDefault(); if (!isDragging) return;
  const cur = getAngle(e.touches[0]);
  let d = cur - lastMouseAngle;
  if (d >  Math.PI) d -= 2*Math.PI;
  if (d < -Math.PI) d += 2*Math.PI;
  velocity = wasmExports ? wasmExports.clamp_velocity(d, 0.18) : Math.max(-0.18,Math.min(0.18,d));
  angle += velocity; lastMouseAngle = cur; render();
}, { passive: false });

canvas.addEventListener("touchend", () => { if (isDragging) startSpin(); });

function startSpin() {
  isDragging = false; isSpinning = true;
  document.getElementById("wheelWrapper").classList.add("spinning");

  (function animate() {
    if (wasmExports) {
      velocity = wasmExports.apply_friction(velocity);
      if (wasmExports.should_stop(velocity)) {
        finish();
        const winner = wasmExports.pick_winner(angle, SHOWS.length);
        angle = wasmExports.normalize_angle(angle);
        render(); showResult(SHOWS[winner]); return;
      }
    } else {
      velocity *= 0.97;
      if (Math.abs(velocity) < 0.002) { finish(); pickWinnerJS(); return; }
    }
    angle += velocity; render();
    updateStatus(`VEL: ${velocity.toFixed(5)} rad/frame`);
    rafId = requestAnimationFrame(animate);
  })();
}

function finish() {
  isSpinning = false;
  document.getElementById("wheelWrapper").classList.remove("spinning");
}

function pickWinnerJS() {
  const raw = Math.floor(SHOWS.length - (angle/(2*Math.PI))*SHOWS.length);
  showResult(SHOWS[((raw % SHOWS.length) + SHOWS.length) % SHOWS.length]);
}

function showResult(show) {
  document.getElementById("result-text").textContent = show;
  document.getElementById("result-panel").classList.add("visible");
  updateStatus("SELECTION COMPLETE — DRAG TO SPIN AGAIN");
}

function hideResult() { document.getElementById("result-panel").classList.remove("visible"); }
function updateStatus(msg) { document.getElementById("statusBar").textContent = msg; }

render();
loadWasm().catch(() => updateStatus("DRAG TO SPIN  (JS FALLBACK MODE)"));