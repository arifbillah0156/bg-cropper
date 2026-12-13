"use client";
import { useEffect, useRef, useState } from "react";

const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });

export default function Brush({ url, orig, color, onSave, onCancel }) {
  const ref = useRef(null);
  const source = useRef(null);
  const last = useRef(null);
  const [mode, setMode] = useState("erase");
  const [size, setSize] = useState(30);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    Promise.all([load(url), load(orig)]).then(([cut, full]) => {
      const c = ref.current;
      if (!c) return;
      source.current = full;
      c.width = cut.width;
      c.height = cut.height;
      c.getContext("2d").drawImage(cut, 0, 0);
    });
  }, [url, orig]);

  // নরম কিনারার ব্রাশের একটি ছাপ
  const dab = (x, y, r) => {
    const t = Object.assign(document.createElement("canvas"), { width: r * 2, height: r * 2 });
    const tc = t.getContext("2d");
    const g = tc.createRadialGradient(r, r, r * 0.6, r, r, r);
    g.addColorStop(0, "#000");
    g.addColorStop(1, "#0000");
    tc.fillStyle = g;
    tc.fillRect(0, 0, r * 2, r * 2);
    if (mode === "restore") {
      tc.globalCompositeOperation = "source-in";
      tc.drawImage(source.current, r - x, r - y);
    }
    const ctx = ref.current.getContext("2d");
    ctx.globalCompositeOperation = mode === "erase" ? "destination-out" : "source-over";
    ctx.drawImage(t, x - r, y - r);
  };

  const paint = (e) => {
    const c = ref.current;
    const box = c.getBoundingClientRect();
    const k = c.width / box.width;
    const p = { x: (e.clientX - box.left) * k, y: (e.clientY - box.top) * k };
    const r = Math.max(1, Math.round((size / 2) * k));
    const from = last.current ?? p;
    const n = Math.max(1, Math.ceil(Math.hypot(p.x - from.x, p.y - from.y) / (r / 4)));
    for (let i = 1; i <= n; i++) dab(from.x + ((p.x - from.x) * i) / n, from.y + ((p.y - from.y) * i) / n, r);
    last.current = p;
  };
  const stop = () => (last.current = null);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button className={`btn ${mode === "erase" ? "on" : ""}`} onClick={() => setMode("erase")}>মুছুন</button>
        <button className={`btn ${mode === "restore" ? "on" : ""}`} onClick={() => setMode("restore")}>ফিরিয়ে আনুন</button>
        <label>ব্রাশ <input type="range" min="4" max="120" value={size} onChange={(e) => setSize(+e.target.value)} /></label>
        <label>জুম <input type="range" min="1" max="5" step="0.5" value={zoom} onChange={(e) => setZoom(+e.target.value)} /></label>
        <button className="btn btn-main" onClick={() => ref.current.toBlob(onSave, "image/png")}>ঠিক আছে</button>
        <button className="btn" onClick={onCancel}>বাতিল</button>
      </div>
      <div className="mat max-h-[70vh] overflow-auto rounded-2xl p-5">
        <div className={`mx-auto w-fit ${color ? "" : "checker"}`} style={{ background: color || undefined }}>
          <canvas ref={ref} className="block max-w-none cursor-crosshair touch-none" style={{ height: `${60 * zoom}vh` }}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); last.current = null; paint(e); }}
            onPointerMove={(e) => e.buttons === 1 && paint(e)}
            onPointerUp={stop} onPointerCancel={stop} />
        </div>
      </div>
    </div>
  );
}
