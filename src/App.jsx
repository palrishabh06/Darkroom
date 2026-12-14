import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

const DEFAULTS = {
  exposure: 0, brightness: 100, contrast: 100, highlights: 0, shadows: 0,
  temperature: 0, tint: 0, saturation: 100, vibrance: 0,
  vignette: 0, grain: 0, fade: 0
};

const PRESETS = {
  Original: {},
  Cinematic: { contrast: 120, saturation: 112, temperature: -16, shadows: -12, vignette: 28, highlights: -20 },
  "Golden Hour": { exposure: 12, brightness: 105, contrast: 108, saturation: 112, temperature: 48, highlights: 12 },
  Moody: { exposure: -8, brightness: 93, contrast: 125, saturation: 82, temperature: -18, shadows: -25, vignette: 45, fade: 10 },
  Vintage: { contrast: 85, saturation: 78, temperature: 20, tint: 10, fade: 32, grain: 13, vignette: 20 },
  Mono: { saturation: 0, contrast: 118, highlights: -8, vignette: 24 }
};

const GROUPS = {
  Light: [
    ["Exposure", "exposure", -100, 100], ["Brightness", "brightness", 0, 200],
    ["Contrast", "contrast", 0, 200], ["Highlights", "highlights", -100, 100],
    ["Shadows", "shadows", -100, 100]
  ],
  Color: [
    ["Temperature", "temperature", -100, 100], ["Tint", "tint", -100, 100],
    ["Saturation", "saturation", 0, 200], ["Vibrance", "vibrance", -100, 100]
  ],
  Effects: [
    ["Vignette", "vignette", 0, 100], ["Grain", "grain", 0, 50], ["Fade", "fade", 0, 100]
  ]
};

function Slider({ label, name, value, min, max, onChange }) {
  return <label className="slider-field">
    <span>{label}</span>
    <div className="slider-line">
      <input type="range" min={min} max={max} value={value}
        onChange={e => onChange(name, Number(e.target.value))} />
      <output>{value}</output>
    </div>
  </label>;
}

function App() {
  const canvasRef = useRef(null);
  const imageRef = useRef(null);
  const fileRef = useRef(null);
  const [fileName, setFileName] = useState("Untitled project");
  const [settings, setSettings] = useState(DEFAULTS);
  const [activeTab, setActiveTab] = useState("Light");
  const [activeNav, setActiveNav] = useState("Editor");
  const [ratio, setRatio] = useState("Original");
  const [rotation, setRotation] = useState(0);
  const [hasImage, setHasImage] = useState(false);
  const [compare, setCompare] = useState(false);
  const [showPro, setShowPro] = useState(false);
  const [toast, setToast] = useState("");
  const [history, setHistory] = useState([]);
  const [future, setFuture] = useState([]);
  const [format, setFormat] = useState("image/jpeg");
  const [quality, setQuality] = useState(90);
  const [savedProjects, setSavedProjects] = useState([]);
  const [dragging, setDragging] = useState(false);

  const notify = useCallback((message) => {
    setToast(message);
    window.clearTimeout(notify.timer);
    notify.timer = window.setTimeout(() => setToast(""), 2600);
  }, []);

  const record = useCallback((label, nextSettings = settings, nextRatio = ratio, nextRotation = rotation) => {
    setHistory(prev => [...prev.slice(-39), {
      label, settings: { ...nextSettings }, ratio: nextRatio, rotation: nextRotation
    }]);
    setFuture([]);
  }, [settings, ratio, rotation]);

  const render = useCallback((overrides = {}) => {
    const image = imageRef.current;
    const canvas = canvasRef.current;
    if (!image || !canvas) return;

    const current = { ...settings, ...overrides };
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const sourceW = image.naturalWidth;
    const sourceH = image.naturalHeight;
    const ratioValue = ratio === "Original" ? sourceW / sourceH :
      ratio === "1:1" ? 1 : ratio === "4:5" ? 4 / 5 : ratio === "16:9" ? 16 / 9 : 3 / 2;
    let cropW = sourceW, cropH = sourceH;
    if (sourceW / sourceH > ratioValue) cropW = sourceH * ratioValue;
    else cropH = sourceW / ratioValue;

    const rotated = rotation % 2 !== 0;
    const displayW = rotated ? cropH : cropW;
    const displayH = rotated ? cropW : cropH;
    const scale = Math.min(1, 1800 / Math.max(displayW, displayH));
    canvas.width = Math.max(1, Math.round(displayW * scale));
    canvas.height = Math.max(1, Math.round(displayH * scale));

    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(rotation * Math.PI / 2);
    ctx.drawImage(image, -cropW * scale / 2, -cropH * scale / 2, cropW * scale, cropH * scale);
    ctx.restore();

    if (overrides.original) return;
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = pixels.data;
    const exposure = Math.pow(2, current.exposure / 100);
    const brightness = current.brightness / 100;
    const contrast = current.contrast / 100;
    const saturation = current.saturation / 100;
    const warmth = current.temperature * .24;
    const tint = current.tint * .13;

    for (let i = 0; i < data.length; i += 4) {
      let r = data[i], g = data[i + 1], b = data[i + 2];
      const lum = (r + g + b) / 3;
      const shadowLift = current.shadows / 100 * .42 * (1 - lum / 255);
      const highlightLift = current.highlights / 100 * .36 * (lum / 255);
      const gain = exposure * brightness * (1 + shadowLift + highlightLift);
      r = ((r - 128) * contrast + 128) * gain;
      g = ((g - 128) * contrast + 128) * gain;
      b = ((b - 128) * contrast + 128) * gain;
      const gray = .299 * r + .587 * g + .114 * b;
      r = gray + (r - gray) * saturation;
      g = gray + (g - gray) * saturation;
      b = gray + (b - gray) * saturation;
      r += warmth + tint * .4;
      g += tint;
      b -= warmth * .72;
      const fade = current.fade / 100;
      r = r * (1 - fade / 2) + fade * 30;
      g = g * (1 - fade / 2) + fade * 30;
      b = b * (1 - fade / 2) + fade * 30;
      data[i] = Math.max(0, Math.min(255, r));
      data[i + 1] = Math.max(0, Math.min(255, g));
      data[i + 2] = Math.max(0, Math.min(255, b));
    }
    ctx.putImageData(pixels, 0, 0);

    if (current.vignette > 0) {
      const radius = Math.max(canvas.width, canvas.height) * .72;
      const gradient = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, canvas.width * .12,
        canvas.width / 2, canvas.height / 2, radius);
      gradient.addColorStop(0, "transparent");
      gradient.addColorStop(1, `rgba(0,0,0,${current.vignette / 100 * .78})`);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    if (current.grain > 0) {
      const grainPixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const amount = current.grain * .8;
      for (let i = 0; i < grainPixels.data.length; i += 4) {
        const noise = (Math.random() - .5) * amount;
        grainPixels.data[i] += noise;
        grainPixels.data[i + 1] += noise;
        grainPixels.data[i + 2] += noise;
      }
      ctx.putImageData(grainPixels, 0, 0);
    }
  }, [settings, ratio, rotation]);

  useEffect(() => {
    if (hasImage) render();
  }, [settings, ratio, rotation, hasImage, render]);

  const openFile = (file) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      notify("Choose a JPG, PNG or WebP image."); return;
    }
    if (file.size > 30 * 1024 * 1024) {
      notify("Please choose an image smaller than 30 MB."); return;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      imageRef.current = image;
      setFileName(file.name.replace(/\.[^.]+$/, ""));
      setSettings(DEFAULTS);
      setRatio("Original");
      setRotation(0);
      setCompare(false);
      setHasImage(true);
      setHistory([{ label: "Image loaded", settings: { ...DEFAULTS }, ratio: "Original", rotation: 0 }]);
      setFuture([]);
      notify("Your photo is ready to edit.");
    };
    image.onerror = () => notify("This image could not be opened.");
    image.src = url;
  };

  const changeSetting = (name, value) => {
    setSettings(prev => ({ ...prev, [name]: value }));
  };

  const applyPreset = (name) => {
    if (!hasImage) return notify("Upload a photo first.");
    const next = { ...DEFAULTS, ...(PRESETS[name] || {}) };
    setSettings(next);
    record(`Preset: ${name}`, next);
    notify(`${name} preset applied.`);
  };

  const reset = () => {
    if (!hasImage) return;
    setSettings(DEFAULTS); setRatio("Original"); setRotation(0);
    record("Reset adjustments", DEFAULTS, "Original", 0);
    notify("Adjustments reset.");
  };

  const undo = () => {
    if (history.length < 2) return notify("Nothing to undo.");
    const current = history[history.length - 1];
    const previous = history[history.length - 2];
    setFuture(prev => [current, ...prev]);
    setHistory(prev => prev.slice(0, -1));
    setSettings(previous.settings); setRatio(previous.ratio); setRotation(previous.rotation);
    notify("Last edit undone.");
  };

  const redo = () => {
    if (!future.length) return notify("Nothing to redo.");
    const next = future[0];
    setFuture(prev => prev.slice(1));
    setHistory(prev => [...prev, next]);
    setSettings(next.settings); setRatio(next.ratio); setRotation(next.rotation);
    notify("Edit restored.");
  };

  const autoEnhance = () => {
    if (!hasImage) return notify("Upload a photo first.");
    const next = { ...settings, exposure: 8, brightness: 106, contrast: 112,
      saturation: 108, highlights: -18, shadows: 18, vibrance: 14 };
    setSettings(next); record("Auto enhance", next);
    notify("Auto enhance applied. Fine-tune your result.");
  };

  const exportPhoto = () => {
    if (!hasImage) return notify("Upload a photo before exporting.");
    const canvas = canvasRef.current;
    canvas.toBlob(blob => {
      if (!blob) return notify("Export failed. Try another format.");
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const ext = format === "image/jpeg" ? "jpg" : format === "image/png" ? "png" : "webp";
      link.href = url; link.download = `${fileName || "darkroom-edit"}.${ext}`;
      link.click();
      URL.revokeObjectURL(url);
      notify("Your edited photo has been exported.");
    }, format, quality / 100);
  };

  const saveProject = () => {
    if (!hasImage) return notify("Upload a photo first.");
    const project = { name: fileName, settings, ratio, rotation, updatedAt: new Date().toISOString() };
    try {
      const projects = JSON.parse(localStorage.getItem("darkroom-projects") || "[]");
      const updated = [project, ...projects.filter(p => p.name !== fileName)].slice(0, 20);
      localStorage.setItem("darkroom-projects", JSON.stringify(updated));
      setSavedProjects(updated);
      notify("Project settings saved in this browser.");
    } catch { notify("Browser storage is unavailable."); }
  };

  const beforeAfter = () => {
    if (!hasImage) return notify("Upload a photo first.");
    if (!compare) {
      setCompare(true);
      render({ original: true });
      notify("Showing original photograph. Click again for edited version.");
    } else {
      setCompare(false);
      render();
    }
  };

  const navItems = [
    ["Editor", "▧"], ["Presets", "◈"], ["AI Lab", "✧"], ["History", "↶"], ["Projects", "▣"]
  ];

  useEffect(() => {
    try { setSavedProjects(JSON.parse(localStorage.getItem("darkroom-projects") || "[]")); } catch {}
  }, []);

  const sectionTitle = useMemo(() => ({
    Editor: ["EDITING WORKSPACE", "Make something beautiful."],
    Presets: ["CREATIVE COLLECTION", "Find your signature look."],
    "AI Lab": ["DARKROOM LAB", "A little creative magic."],
    History: ["YOUR EDIT HISTORY", "Every edit tells a story."],
    Projects: ["YOUR PROJECTS", "Your creative work, in one place."]
  }[activeNav]), [activeNav]);

  return <div className="app-shell">
    <header className="topbar">
      <div className="brand"><div className="brand-mark">D</div><div><div className="brand-name">DARKROOM</div><div className="brand-sub">THE ART OF LIGHT</div></div></div>
      <div className="top-project"><span className="status-dot" /> Local editing workspace <span className="slash">/</span> {fileName}</div>
      <div className="top-actions"><button className="pro-outline" onClick={() => setShowPro(true)}>✦ Go Pro</button><button className="export-button" onClick={exportPhoto}>Export ↗</button></div>
    </header>

    <div className="layout">
      <aside className="sidebar">
        <div className="side-label">WORKSPACE</div>
        {navItems.map(([name, icon]) => <button key={name} className={`nav-button ${activeNav === name ? "nav-active" : ""}`} onClick={() => setActiveNav(name)}><span>{icon}</span><b>{name}</b>{name === "AI Lab" && <small>NEW</small>}</button>)}
        <div className="side-label your-space">YOUR SPACE</div>
        <button className="nav-button" onClick={() => setShowPro(true)}><span>♛</span><b>DARKROOM Pro</b></button>
        <div className="side-promo"><strong>Your creative space</strong><p>Your photos stay in this browser session.</p><button onClick={() => setShowPro(true)}>Explore Pro benefits →</button></div>
      </aside>

      <main className="main-workspace">
        <div className="section-heading"><div><div className="eyebrow">{sectionTitle[0]}</div><h1>{sectionTitle[1]}</h1></div><div className="history-actions"><button onClick={undo} title="Undo">↶</button><button onClick={redo} title="Redo">↷</button><button onClick={reset}>Reset</button></div></div>

        {activeNav === "Editor" && <>
          <section className="canvas-card">
            <div className="canvas-toolbar"><div><span className="canvas-tag">CANVAS</span><span className="image-info">{hasImage ? `${imageRef.current?.naturalWidth} × ${imageRef.current?.naturalHeight} px` : "No image loaded"}</span></div><button className={compare ? "button-active" : ""} onClick={beforeAfter}>◉ Before / After</button></div>
            <div className={`canvas-stage ${dragging ? "dragging" : ""}`}
              onDragOver={e => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={e => { e.preventDefault(); setDragging(false); openFile(e.dataTransfer.files[0]); }}>
              {hasImage ? <canvas ref={canvasRef} className="photo-canvas" /> :
                <div className="empty-state"><div className="empty-icon">✧</div><h2>Your next masterpiece starts here.</h2><p>Upload a photograph to unlock the editing workspace.<br/>JPG, PNG and WebP supported.</p><button className="upload-button" onClick={() => fileRef.current?.click()}>＋ Upload a photo</button><span>Or drag and drop an image here</span></div>}
            </div>
            <div className="canvas-footer"><span>{compare ? "Original photograph · Before" : "Live edited preview"}</span><div><button onClick={() => fileRef.current?.click()}>＋ Replace photo</button><button onClick={saveProject}>♡ Save project</button></div></div>
          </section>

          <div className="tabs">{["Light", "Color", "Effects", "Crop", "Presets"].map(tab => <button key={tab} className={activeTab === tab ? "tab-active" : ""} onClick={() => setActiveTab(tab)}>{tab === "Light" ? "☼" : tab === "Color" ? "◉" : tab === "Effects" ? "✧" : tab === "Crop" ? "▱" : "◈"} &nbsp;{tab}</button>)}</div>
          <section className="controls-area">
            {GROUPS[activeTab] && <div className="slider-grid">{GROUPS[activeTab].map(([label, name, min, max]) =>
              <Slider key={name} label={label} name={name} min={min} max={max} value={settings[name]} onChange={changeSetting} />)}</div>}
            {activeTab === "Crop" && <div className="crop-tools"><span>Aspect ratio</span>{["Original", "1:1", "4:5", "16:9", "3:2"].map(r => <button key={r} className={ratio === r ? "button-active" : ""} onClick={() => {setRatio(r); record(`Crop ratio: ${r}`, settings, r, rotation);}}>{r}</button>)}<button onClick={() => {setRotation(r => (r + 1) % 4); record("Rotate image");}}>↻ Rotate 90°</button></div>}
            {activeTab === "Presets" && <PresetGrid applyPreset={applyPreset} />}
          </section>
        </>}

        {activeNav === "Presets" && <section className="content-card"><h2>Find your signature look.</h2><p>Choose a preset to give your photograph a new mood.</p><PresetGrid applyPreset={applyPreset} /></section>}
        {activeNav === "AI Lab" && <section className="content-card"><div className="lab-hero"><span>✧ DARKROOM LAB</span><h2>Make the impossible, possible.</h2><p>Creative tools designed to help you experiment with your photographs.</p></div><div className="feature-grid"><div className="feature-card"><span>✦</span><h3>Magic Enhance</h3><p>Balance your image with a one-tap adjustment.</p><button onClick={autoEnhance}>Try Auto Enhance</button></div><div className="feature-card"><span>◌</span><h3>Background Studio</h3><p>AI-powered background tools are part of the Pro roadmap.</p><button onClick={() => setShowPro(true)}>Explore Pro</button></div><div className="feature-card"><span>✧</span><h3>Creative Relight</h3><p>Experiment with new lighting and atmosphere.</p><button onClick={() => setShowPro(true)}>Unlock feature</button></div></div></section>}
        {activeNav === "History" && <section className="content-card"><h2>Editing replay</h2><p>Your recent editing steps, newest first.</p>{history.length ? <div className="history-list">{[...history].reverse().map((item, i) => <div key={`${item.label}-${i}`}><span>↳</span>{item.label}<small>{i === 0 ? "Latest" : "Edit"}</small></div>)}</div> : <p className="empty-copy">Upload a photo and start editing to build your history.</p>}</section>}
        {activeNav === "Projects" && <section className="content-card"><h2>Your projects</h2><p>Saved editing settings in this browser.</p>{savedProjects.length ? savedProjects.map((p, i) => <div className="project-row" key={p.name + i}><div className="project-icon">▧</div><div><strong>{p.name}</strong><small>Saved {new Date(p.updatedAt).toLocaleString()}</small></div><button onClick={() => {setFileName(p.name);setSettings(p.settings);setRatio(p.ratio);setRotation(p.rotation);setActiveNav("Editor");notify("Project settings loaded. Upload the original photo to continue.");}}>Load settings</button></div>) : <p className="empty-copy">No saved projects yet. Open a photo and select Save project.</p>}</section>}
      </main>

      <aside className="right-panel">
        <div className="right-title"><strong>EDITING TOOLS</strong><span>LIVE</span></div>
        <div className="right-label">QUICK ACTIONS</div>
        <div className="quick-actions"><button onClick={autoEnhance}>✧ Auto enhance</button><button onClick={() => setShowPro(true)}>✦ Magic AI <em>PRO</em></button></div>
        <div className="right-section"><div className="right-label row-between">YOUR PRESETS <button onClick={() => {setActiveNav("Presets");setActiveTab("Presets");}}>View all →</button></div><PresetGrid applyPreset={applyPreset} compact /></div>
        <div className="mini-history"><strong>✦ Editing replay</strong><p>See the story behind your edit.</p><div className="edit-count">{history.length} <small>adjustments</small></div><div className="recent-edits">{history.slice(-3).reverse().map((h, i) => <span key={i}>{h.label}</span>)}</div></div>
        <div className="export-settings"><div className="row-between"><strong>Export settings</strong><span>FREE</span></div><label>File format<select value={format} onChange={e => setFormat(e.target.value)}><option value="image/jpeg">JPEG</option><option value="image/png">PNG</option><option value="image/webp">WebP</option></select></label><label>Quality <b>{quality}%</b><input type="range" min="40" max="100" value={quality} onChange={e => setQuality(Number(e.target.value))} /></label><button className="export-wide" onClick={exportPhoto}>Export photograph ↗</button></div>
        <div className="right-foot">DARKROOM · CREATIVE EDITION</div>
      </aside>
    </div>

    <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => openFile(e.target.files?.[0])} />
    {showPro && <div className="modal-backdrop" onMouseDown={e => {if(e.target === e.currentTarget) setShowPro(false);}}>
      <div className="pro-modal"><button className="modal-close" onClick={() => setShowPro(false)}>×</button><div className="modal-kicker">✦ DARKROOM PRO MEMBERSHIP</div><h2>Your creativity.<br/><span>Without limits.</span></h2><p>Go beyond the ordinary with advanced editing tools and intelligent creative features.</p><div className="pro-art"><span>✧ ◇ ✧</span><small>THE PRO CREATIVE COLLECTION</small></div><div className="benefits"><span>✓ Unlimited presets</span><span>✓ AI background tools</span><span>✓ Advanced color grading</span><span>✓ High-quality export</span><span>✓ Premium effects</span><span>✓ Exclusive filters</span></div><div className="price-card"><div><strong>Monthly membership</strong><small>Billed monthly · Cancel anytime</small></div><b>$29<small>/mo</small></b></div><button className="subscribe-button" onClick={() => notify("Demo checkout only. Connect Dodo Payments to accept real payments.")}>Continue to checkout →</button><div className="demo-note">Secure checkout powered by Dodo Payments.</div><div className="dodo-joke">🐣 DODO katega, masterpiece banega. 😂</div><div className="demo-note">Demo only · No payment will be taken.</div><div className="modal-links"><button onClick={() => notify("No previous demo purchase found.")}>Restore purchase</button><span>·</span><button onClick={() => notify("Add your terms and privacy policy before launch.")}>Terms & Privacy</button></div></div>
    </div>}
    {toast && <div className="toast" role="status">{toast}</div>}
  </div>;
}

function PresetGrid({ applyPreset, compact = false }) {
  const colors = {
    Original: "linear-gradient(135deg,#7b9b91,#b9aa83,#393b3e)",
    Cinematic: "linear-gradient(135deg,#d08b55,#315e60,#17282f)",
    "Golden Hour": "linear-gradient(135deg,#f4bd73,#ad6845,#342e2a)",
    Moody: "linear-gradient(135deg,#283943,#617b79,#161e26)",
    Vintage: "linear-gradient(135deg,#c7a57e,#8e7559,#565344)",
    Mono: "linear-gradient(135deg,#eee,#888,#202020)"
  };
  return <div className={compact ? "preset-grid compact-grid" : "preset-grid"}>
    {Object.keys(PRESETS).map(name => <button className="preset-card" key={name} onClick={() => applyPreset(name)}><div style={{background: colors[name]}} /><span>{name}</span></button>)}
  </div>;
}

export default App;