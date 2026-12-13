"use client";

import { useRef, useState, useEffect } from "react";
import Brush from "../components/Brush";
import { removeBg } from "../lib/removeBg";
import ReactCrop, { centerCrop, makeAspectCrop } from "react-image-crop";

const RATIOS = [["ফ্রি", undefined], ["১:১", 1], ["পাসপোর্ট", 35 / 45], ["১৬:৯", 16 / 9]];
const COLORS = [["স্বচ্ছ", ""], ["সাদা", "#ffffff"], ["নীল", "#438edb"], ["লাল", "#d93a3a"]];

const toBlob = (canvas) => new Promise((ok) => canvas.toBlob(ok, "image/png"));

export default function Home() {
  const [history, setHistory] = useState([]); // প্রতিটি ধাপের ছবি, শেষেরটি বর্তমান
  const [crop, setCrop] = useState();
  const [aspect, setAspect] = useState();
  const [color, setColor] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState("");
  const imgRef = useRef(null);
  const current = history.at(-1); // { url, orig }
  const src = current?.url;

  const load = (file) => {
    if (busy) return;
    if (!file?.type.startsWith("image/")) return setError("এটি ছবি ফাইল নয়। JPG, PNG বা WebP দিন।");
    history.forEach((h) => URL.revokeObjectURL(h.url));
    setEditing(false);
    setNote("");
    setHistory([{ url: URL.createObjectURL(file) }]);
    setCrop(undefined);
    setColor("");
    setError("");
  };

  // Ctrl+V দিয়ে ছবি পেস্ট
  useEffect(() => {
    const paste = (e) => e.clipboardData.files[0] && load(e.clipboardData.files[0]);
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  });

  const push = (blob, orig) => {
    setHistory((h) => [...h, { url: URL.createObjectURL(blob), orig }]);
    setCrop(undefined);
  };

  const pickRatio = (value) => {
    setAspect(value);
    const img = imgRef.current;
    if (!value || !img) return setCrop(undefined);
    const { width, height } = img;
    const w = width / height > value ? { height: 90 } : { width: 90 };
    setCrop(centerCrop(makeAspectCrop({ unit: "%", ...w }, value, width, height), width, height));
  };

  const applyCrop = async () => {
    const img = imgRef.current;
    // crop শতাংশে রাখা, তাই আসল রেজোলিউশনেই কাটা হয়
    const x = (crop.x / 100) * img.naturalWidth;
    const y = (crop.y / 100) * img.naturalHeight;
    const w = Math.max(1, Math.round((crop.width / 100) * img.naturalWidth));
    const h = Math.max(1, Math.round((crop.height / 100) * img.naturalHeight));
    const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, x, y, w, h, 0, 0, w, h);
    const cut = await toBlob(canvas);
    let orig;
    if (current.orig) {
      // ব্রাশের জন্য মূল ছবিটিও একই মাপে কাটা হয়
      const full = new Image();
      full.src = current.orig;
      await full.decode();
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(full, x, y, w, h, 0, 0, w, h);
      orig = URL.createObjectURL(await toBlob(canvas));
    }
    push(cut, orig);
  };

  const remove = async () => {
    setError("");
    setBusy("AI মডেল প্রস্তুত হচ্ছে…");
    try {
      const source = current.orig ?? src; // আবার চালালেও মূল ছবি থেকে
      const { blob, best } = await removeBg(source, setBusy);
      push(blob, source);
      setNote(best ? "" : "এই ব্রাউজারে উন্নত মডেল চলেনি, বিকল্প মডেল ব্যবহার হয়েছে। নতুন Chrome বা Edge দিয়ে চেষ্টা করুন।");
    } catch (e) {
      console.error(e);
      setError("ব্যাকগ্রাউন্ড সরানো যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।");
    }
    setBusy("");
  };

  const download = async () => {
    const img = imgRef.current;
    const canvas = Object.assign(document.createElement("canvas"), {
      width: img.naturalWidth,
      height: img.naturalHeight,
    });
    const ctx = canvas.getContext("2d");
    if (color) {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0);
    const url = URL.createObjectURL(await toBlob(canvas));
    Object.assign(document.createElement("a"), { href: url, download: "photo.png" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const undo = () => {
    setHistory((h) => h.slice(0, -1));
    setCrop(undefined);
  };

  const picker = (
    <input type="file" accept="image/*" className="sr-only"
      onChange={(e) => { load(e.target.files[0]); e.target.value = ""; }} />
  );

  return (
    <main className="mx-auto max-w-5xl p-4 sm:p-8"
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); load(e.dataTransfer.files[0]); }}>
      <h1 className="text-3xl font-bold">ছবি কাটুন, ব্যাকগ্রাউন্ড সরান</h1>
      <p className="mb-5 opacity-70">ছবি আপনার ব্রাউজারেই থাকে, কোনো সার্ভারে আপলোড হয় না।</p>
      {error && <p role="alert" className="mb-3 rounded-lg bg-red-100 p-3 text-red-800">{error}</p>}

      {note && <p className="mb-3 rounded-lg bg-amber-100 p-3">{note}</p>}
      {editing ? (
        <Brush url={src} orig={current.orig} color={color}
          onCancel={() => setEditing(false)}
          onSave={(blob) => { push(blob, current.orig); setEditing(false); }} />
      ) : (<>
      <section className={`mat relative flex min-h-[55vh] items-center justify-center rounded-2xl p-5 ${over ? "ring-4 ring-[#f2c94c]" : ""}`}>
        {!src ? (
          <label className="cursor-pointer rounded-xl border-2 border-dashed border-white/60 px-10 py-16 text-center text-white focus-within:ring-4 focus-within:ring-[#f2c94c]">
            <span className="block text-2xl font-bold">ছবি এখানে টেনে এনে ছাড়ুন</span>
            <span className="opacity-80">অথবা ক্লিক করে বেছে নিন, কিংবা Ctrl+V চাপুন</span>
            {picker}
          </label>
        ) : (
          <ReactCrop crop={crop} aspect={aspect} disabled={!!busy} onChange={(_, percent) => setCrop(percent)}>
            <div className={color ? "" : "checker"} style={{ background: color || undefined }}>
              <img ref={imgRef} src={src} alt="আপনার ছবি" style={{ maxHeight: "65vh" }} />
            </div>
          </ReactCrop>
        )}
        {busy && (
          <div role="status" className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-black/60 text-xl text-white">
            {busy}
          </div>
        )}
      </section>

      {src && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span>ক্রোপের মাপ:</span>
            {RATIOS.map(([name, value]) => (
              <button key={name} className={`btn ${aspect === value ? "on" : ""}`} disabled={!!busy} onClick={() => pickRatio(value)}>{name}</button>
            ))}
            <button className="btn btn-main" disabled={!!busy || !crop?.width || !crop?.height} onClick={applyCrop}>ক্রোপ করুন</button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span>পেছনের রং:</span>
            {COLORS.map(([name, value]) => (
              <button key={name} className={`btn ${color === value ? "on" : ""}`} onClick={() => setColor(value)}>{name}</button>
            ))}
            <input type="color" aria-label="নিজের পছন্দের রং" value={color || "#ffffff"}
              onChange={(e) => setColor(e.target.value)} className="h-10 w-12 cursor-pointer" />
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-main" disabled={!!busy} onClick={remove}>ব্যাকগ্রাউন্ড সরান</button>
            <button className="btn" disabled={!!busy || !current.orig} onClick={() => setEditing(true)}>ব্রাশ দিয়ে ঠিক করুন</button>
            <button className="btn" disabled={!!busy || history.length < 2} onClick={undo}>আগের ধাপে যান</button>
            <label className="btn focus-within:ring-2">নতুন ছবি{picker}</label>
            <button className="btn on" disabled={!!busy} onClick={download}>ডাউনলোড করুন</button>
          </div>
        </div>
      )}
      </>)}
    </main>
  );
}
