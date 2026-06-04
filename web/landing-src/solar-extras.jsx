// Solarscan MX · adapted from RADAR — recolored to solar tokens
// SolarScanner (rooftop radar), SolarLiveChart, motion utils, FuentesGrid

const { useState: useS2, useEffect: useE2, useRef: useR2 } = React;

// ---------- color helpers: read live solar CSS vars ----------
function _hexToRgb(hex) {
  const h = (hex || "").trim().replace("#", "");
  if (h.length === 3) return `${parseInt(h[0]+h[0],16)},${parseInt(h[1]+h[1],16)},${parseInt(h[2]+h[2],16)}`;
  if (h.length >= 6) return `${parseInt(h.slice(0,2),16)},${parseInt(h.slice(2,4),16)},${parseInt(h.slice(4,6),16)}`;
  return "242,183,1";
}

// ============================================================
// SolarScanner — operator screen that sweeps & detects rooftops.
// Adapted from RADAR's InteractiveRadar; recolored, HUD in solar terms.
// onLock(target|null) bubbles the locked roof up for the readout panel.
// ============================================================
function SolarScanner({ onLock }) {
  const ref = useR2(null);

  useE2(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let raf, mounted = true;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let SIG = "242,183,1", HOT = "197,90,58";
    const readColors = () => {
      const cs = getComputedStyle(canvas);
      const s = cs.getPropertyValue("--accent"); if (s) SIG = _hexToRgb(s);
      const h = cs.getPropertyValue("--hot"); if (h) HOT = _hexToRgb(h);
    };
    readColors();
    const mo = new MutationObserver(readColors);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
    const moRoot = new MutationObserver(readColors);
    const sxRoot = canvas.closest(".sx-landing");
    if (sxRoot) moRoot.observe(sxRoot, { attributes: true, attributeFilter: ["data-palette"] });

    // rooftop "targets" — polar. Each carries solar metadata.
    const COLONIAS = ["DEL VALLE", "ROMA", "NÁPOLES", "NARVARTE", "PORTALES", "ESCANDÓN", "CONDESA", "DOCTORES"];
    const TARGETS = [];
    const rnd = (a, b) => a + Math.random() * (b - a);
    const mkTarget = (r, theta) => ({
      r, theta,
      optimo: Math.random() < 0.16,
      size: rnd(1.2, 2.6),
      glow: 0, prox: 0,
      id: 1000 + Math.floor(Math.random() * 8999),
      col: COLONIAS[Math.floor(Math.random() * COLONIAS.length)],
      m2: Math.floor(rnd(28, 320)),
      kwp: rnd(2.4, 48),
      azi: Math.floor(rnd(95, 265)),
      drift: rnd(-0.00016, 0.00016),
    });
    for (let i = 0; i < 58; i++) TARGETS.push(mkTarget(Math.pow(Math.random(), 0.62) * 0.9 + 0.06, Math.random() * Math.PI * 2));
    for (let c = 0; c < 3; c++) {
      const cr = rnd(0.22, 0.8), ct = Math.random() * Math.PI * 2;
      const n = 6 + (Math.random() * 6) | 0;
      for (let i = 0; i < n; i++) TARGETS.push(mkTarget(Math.min(0.95, Math.max(0.08, cr + rnd(-0.08, 0.08))), ct + rnd(-0.28, 0.28)));
    }

    let W = 0, H = 0, cx0 = 0, cy0 = 0, R = 0;
    const resize = () => {
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx0 = W / 2; cy0 = H / 2; R = Math.min(W, H) * 0.42;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let mx = -9999, my = -9999, pmx = -9999, pmy = -9999, hasMouse = false, hintAlpha = 1;
    const pings = [];
    const toLocal = (e) => {
      const rect = canvas.getBoundingClientRect();
      const t = e.touches ? e.touches[0] : e;
      return { x: t.clientX - rect.left, y: t.clientY - rect.top };
    };
    const onMove = (e) => { const p = toLocal(e); mx = p.x; my = p.y; hasMouse = true; hintAlpha = 0; };
    const onLeave = () => { hasMouse = false; };
    const onPing = (e) => { const p = toLocal(e); pings.push({ x: p.x, y: p.y, r: 0, life: 1 }); if (pings.length > 4) pings.shift(); hintAlpha = 0; };
    canvas.addEventListener("mousemove", onMove);
    canvas.addEventListener("mouseleave", onLeave);
    canvas.addEventListener("mousedown", onPing);
    canvas.addEventListener("touchstart", (e) => { onMove(e); onPing(e); }, { passive: true });
    canvas.addEventListener("touchmove", (e) => { onMove(e); }, { passive: true });

    let sweep = -Math.PI / 2;
    const SWEEP_SPEED = reduce ? 0 : 0.0145;
    const arc = Math.PI / 3.0;
    const norm = (a) => { let x = a % (Math.PI * 2); if (x < 0) x += Math.PI * 2; return x; };
    let cx = cx0, cy = cy0, frame = 0, detected = 142, lastLockId = null;

    const tick = () => {
      if (!mounted) return;
      frame++;
      const targetCx = hasMouse ? cx0 + (mx - cx0) * 0.05 : cx0;
      const targetCy = hasMouse ? cy0 + (my - cy0) * 0.05 : cy0;
      cx += (targetCx - cx) * 0.06; cy += (targetCy - cy) * 0.06;
      pmx += (mx - pmx) * 0.2; pmy += (my - pmy) * 0.2;

      ctx.fillStyle = "rgba(10,8,5,0.22)";
      ctx.fillRect(0, 0, W, H);

      // grid
      ctx.save();
      ctx.strokeStyle = `rgba(${SIG},0.07)`; ctx.lineWidth = 1;
      for (let i = 1; i <= 5; i++) { ctx.beginPath(); ctx.arc(cx, cy, R * (i / 5), 0, Math.PI * 2); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.stroke(); }
      ctx.strokeStyle = `rgba(${SIG},0.2)`; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
      ctx.save(); ctx.translate(cx, cy);
      for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2; const len = i % 6 === 0 ? 9 : 3; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R, Math.sin(a) * R); ctx.lineTo(Math.cos(a) * (R + len), Math.sin(a) * (R + len)); ctx.stroke(); }
      ctx.restore(); ctx.restore();

      // sweep beam
      if (!reduce) {
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(sweep);
        const g = ctx.createLinearGradient(0, 0, R, 0);
        g.addColorStop(0, `rgba(${SIG},0.32)`); g.addColorStop(1, `rgba(${SIG},0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, -arc, 0); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = `rgba(${SIG},0.9)`; ctx.lineWidth = 1.5;
        ctx.shadowColor = `rgba(${SIG},0.7)`; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(R, 0); ctx.stroke(); ctx.restore();
      }

      // pings
      for (let i = pings.length - 1; i >= 0; i--) {
        const p = pings[i]; p.r += 7; p.life -= 0.018;
        if (p.life <= 0) { pings.splice(i, 1); continue; }
        ctx.beginPath(); ctx.strokeStyle = `rgba(${SIG},${p.life * 0.5})`; ctx.lineWidth = 2;
        ctx.shadowColor = `rgba(${SIG},${p.life * 0.6})`; ctx.shadowBlur = 16;
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.stroke(); ctx.shadowBlur = 0;
      }

      // targets
      const sweepN = norm(sweep);
      let lock = null, lockDist = 56;
      TARGETS.forEach((t) => {
        if (!reduce) t.theta += t.drift;
        const x = cx + Math.cos(t.theta) * R * t.r;
        const y = cy + Math.sin(t.theta) * R * t.r;
        t._x = x; t._y = y;
        if (!reduce) { let d = sweepN - norm(t.theta); if (d < 0) d += Math.PI * 2; if (d < arc) t.glow = Math.max(t.glow, 1 - d / arc); else t.glow = Math.max(0, t.glow - 0.014); }
        else t.glow = 0.5;
        pings.forEach((p) => { const dd = Math.hypot(x - p.x, y - p.y); if (Math.abs(dd - p.r) < 14) t.glow = Math.max(t.glow, p.life); });
        if (hasMouse) { const md = Math.hypot(x - pmx, y - pmy); t.prox = Math.max(0, 1 - md / 90); if (md < lockDist) { lockDist = md; lock = t; } }
        else t.prox = Math.max(0, t.prox - 0.04);
      });

      if (hasMouse) {
        TARGETS.forEach((t) => { if (t.prox > 0.02) { ctx.beginPath(); ctx.strokeStyle = `rgba(${SIG},${t.prox * 0.3})`; ctx.lineWidth = 0.6; ctx.moveTo(t._x, t._y); ctx.lineTo(pmx, pmy); ctx.stroke(); } });
      }

      TARGETS.forEach((t) => {
        const col = t.optimo ? SIG : SIG;
        const lit = Math.max(t.glow, t.prox * 0.85);
        const a = 0.16 + lit * 0.84;
        // rooftop "blip" — small rotated square (a roof, not a dot)
        ctx.save(); ctx.translate(t._x, t._y); ctx.rotate(t.theta * 0.5);
        ctx.fillStyle = `rgba(${t.optimo ? SIG : col},${a})`;
        ctx.shadowColor = `rgba(${col},${lit * 0.85})`; ctx.shadowBlur = lit * 16;
        const s = t.size + lit * 1.6;
        ctx.fillRect(-s, -s * 0.7, s * 2, s * 1.4);
        ctx.shadowBlur = 0; ctx.restore();
        if (t.optimo && lit > 0.35) {
          ctx.beginPath(); ctx.strokeStyle = `rgba(${SIG},${lit * 0.5})`; ctx.lineWidth = 1;
          ctx.arc(t._x, t._y, t.size + 4 + (1 - lit) * 10, 0, Math.PI * 2); ctx.stroke();
        }
      });

      // center core
      ctx.beginPath(); ctx.fillStyle = `rgba(${SIG},0.9)`;
      ctx.shadowColor = `rgba(${SIG},0.8)`; ctx.shadowBlur = 18 + Math.sin(frame * 0.08) * 6;
      ctx.arc(cx, cy, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
      ctx.beginPath(); ctx.strokeStyle = `rgba(${SIG},${0.4 + Math.sin(frame * 0.08) * 0.2})`; ctx.lineWidth = 1; ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.stroke();

      // cursor reticle
      if (hasMouse) {
        ctx.save(); ctx.strokeStyle = `rgba(${SIG},0.55)`; ctx.lineWidth = 1;
        const rr = 11, b = 6;
        [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([sx, sy]) => { ctx.beginPath(); ctx.moveTo(pmx + sx * rr, pmy + sy * rr - sy * b); ctx.lineTo(pmx + sx * rr, pmy + sy * rr); ctx.lineTo(pmx + sx * rr - sx * b, pmy + sy * rr); ctx.stroke(); });
        ctx.restore();
      }

      // lock-on box on canvas
      if (lock && hasMouse) {
        const x = lock._x, y = lock._y;
        ctx.save();
        ctx.strokeStyle = `rgba(${SIG},0.9)`; ctx.lineWidth = 1.2;
        const s = 9 + Math.sin(frame * 0.2) * 1.5;
        ctx.strokeRect(x - s, y - s, s * 2, s * 2);
        ctx.beginPath(); ctx.arc(x, y, s * 1.7, 0, Math.PI * 2); ctx.setLineDash([3, 4]); ctx.strokeStyle = `rgba(${SIG},0.5)`; ctx.stroke(); ctx.setLineDash([]);
        ctx.restore();
      }

      // bubble lock to React (throttled by id change)
      if (onLock) {
        const id = lock && hasMouse ? lock.id : null;
        if (id !== lastLockId) {
          lastLockId = id;
          onLock(lock && hasMouse ? { id: lock.id, col: lock.col, m2: lock.m2, kwp: lock.kwp.toFixed(1), azi: lock.azi, optimo: lock.optimo } : null);
        }
      }

      // bottom label
      if (frame % 10 === 0) detected += Math.floor(Math.random() * 2);
      ctx.fillStyle = "rgba(255,255,255,0.55)"; ctx.font = "10px 'JetBrains Mono', monospace"; ctx.textAlign = "center";
      const label = lock && hasMouse ? `▸ TECHO #${lock.id} · ${lock.col} · ${lock.kwp.toFixed(1)} kWp` : `${detected.toLocaleString("es-MX")} techos detectados / 1 colonia`;
      ctx.fillText(label, W / 2, H - 16); ctx.textAlign = "left";

      if (hintAlpha > 0.01 && !reduce) {
        ctx.fillStyle = `rgba(${SIG},${hintAlpha * 0.5})`; ctx.font = "9px 'JetBrains Mono', monospace"; ctx.textAlign = "center";
        ctx.fillText("MUEVE EL CURSOR · CLICK PARA ESCANEAR", W / 2, 24); ctx.textAlign = "left";
      }

      sweep += SWEEP_SPEED;
      raf = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      mounted = false; cancelAnimationFrame(raf);
      ro.disconnect(); mo.disconnect(); moRoot.disconnect();
      canvas.removeEventListener("mousemove", onMove);
      canvas.removeEventListener("mouseleave", onLeave);
      canvas.removeEventListener("mousedown", onPing);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" />;
}

// ============================================================
// SolarLiveChart — live "pen" plotter (generation curve). Recolored.
// ============================================================
function SolarLiveChart() {
  const ref = useR2(null);
  useE2(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let raf, mounted = true;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let SIG = "242,183,1";
    const readColors = () => { const cs = getComputedStyle(canvas); const s = cs.getPropertyValue("--accent"); if (s) SIG = _hexToRgb(s); };
    readColors();
    const mo = new MutationObserver(readColors);
    const sxRoot = canvas.closest(".sx-landing");
    if (sxRoot) mo.observe(sxRoot, { attributes: true, attributeFilter: ["data-palette"] });

    const N = 120; const PAD = { t: 14, b: 14 };
    const gen = () => { const arr = []; const ph1 = Math.random() * 6, ph2 = Math.random() * 6; for (let i = 0; i < N; i++) { const base = 0.5 + Math.sin(i * 0.16 + ph1) * 0.2 + Math.sin(i * 0.41 + ph2) * 0.08; arr.push(Math.max(0.06, Math.min(0.94, base + (Math.random() - 0.5) * 0.07))); } return arr; };
    let pts = gen();
    let W = 0, H = 0;
    const resize = () => { W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = W * dpr; canvas.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(canvas);
    const xAt = (i) => (i / (N - 1)) * W;
    const yAt = (v) => PAD.t + (1 - v) * (H - PAD.t - PAD.b);
    let progress = 0; const SWEEP = reduce ? 1 : 0.0042; let hold = 0, frame = 0;

    const tick = () => {
      if (!mounted) return;
      frame++; ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = "rgba(255,255,255,0.05)"; ctx.lineWidth = 1; ctx.setLineDash([2, 4]);
      for (let k = 1; k <= 3; k++) { const y = PAD.t + (k / 4) * (H - PAD.t - PAD.b); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      ctx.setLineDash([]);
      const penIdxF = progress * (N - 1), penIdx = Math.floor(penIdxF), frac = penIdxF - penIdx, penX = progress * W;
      const v0 = pts[Math.min(penIdx, N - 1)], v1 = pts[Math.min(penIdx + 1, N - 1)], penV = v0 + (v1 - v0) * frac, penY = yAt(penV);
      const buildTo = (n, fx, fy) => { ctx.beginPath(); ctx.moveTo(xAt(0), yAt(pts[0])); for (let i = 1; i <= n; i++) ctx.lineTo(xAt(i), yAt(pts[i])); if (fx != null) ctx.lineTo(fx, fy); };
      const grad = ctx.createLinearGradient(0, PAD.t, 0, H - PAD.b);
      grad.addColorStop(0, `rgba(${SIG},0.34)`); grad.addColorStop(1, `rgba(${SIG},0)`);
      ctx.fillStyle = grad; buildTo(penIdx, penX, penY); ctx.lineTo(penX, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = `rgba(${SIG},0.95)`; ctx.lineWidth = 1.8; ctx.lineJoin = "round";
      ctx.shadowColor = `rgba(${SIG},0.55)`; ctx.shadowBlur = 8; buildTo(penIdx, penX, penY); ctx.stroke(); ctx.shadowBlur = 0;
      ctx.fillStyle = `rgba(${SIG},0.85)`;
      for (let i = 0; i <= penIdx; i += 12) { ctx.beginPath(); ctx.arc(xAt(i), yAt(pts[i]), 1.6, 0, Math.PI * 2); ctx.fill(); }
      if (progress < 1) {
        ctx.strokeStyle = `rgba(${SIG},0.25)`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(penX, PAD.t - 6); ctx.lineTo(penX, H - PAD.b + 6); ctx.stroke();
        ctx.beginPath(); ctx.fillStyle = `rgba(${SIG},1)`; ctx.shadowColor = `rgba(${SIG},0.95)`; ctx.shadowBlur = 16 + Math.sin(frame * 0.3) * 5; ctx.arc(penX, penY, 3.4, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
        const val = Math.round(180 + penV * 220);
        const txt = `${val} kWh`;
        ctx.font = "600 11px 'JetBrains Mono', monospace"; const tw = ctx.measureText(txt).width;
        const left = penX > W - tw - 30, bx = left ? penX - tw - 20 : penX + 12, by = Math.max(PAD.t + 2, penY - 22);
        ctx.fillStyle = "rgba(10,8,5,0.9)"; ctx.fillRect(bx - 5, by - 1, tw + 16, 18);
        ctx.strokeStyle = `rgba(${SIG},0.4)`; ctx.lineWidth = 1; ctx.strokeRect(bx - 5, by - 1, tw + 16, 18);
        ctx.fillStyle = `rgb(${SIG})`; ctx.beginPath(); ctx.arc(bx + 1, by + 8, 2, 0, Math.PI * 2); ctx.fill(); ctx.fillText(txt, bx + 7, by + 12);
      }
      if (progress < 1) progress = Math.min(1, progress + SWEEP);
      else { hold++; if (hold > 90 && !reduce) { hold = 0; progress = 0; pts = gen(); } }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => { mounted = false; cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect(); };
  }, []);
  return <canvas ref={ref} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }} />;
}

// ============================================================
// AnimatedCount — count up on first view
// ============================================================
function AnimatedCount({ to, duration = 1500, decimals = 0, suffix = "", prefix = "" }) {
  const ref = useR2(null);
  const [v, setV] = useS2(0);
  const [seen, setSeen] = useS2(false);
  useE2(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver((es) => { es.forEach((e) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }); }, { threshold: 0.4 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  useE2(() => {
    if (!seen) return;
    let raf; const start = performance.now(); const target = parseFloat(to);
    const step = (now) => { const t = Math.min(1, (now - start) / duration); const e = 1 - Math.pow(1 - t, 3); setV(target * e); if (t < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [seen, to, duration]);
  const formatted = decimals > 0 ? v.toFixed(decimals) : Math.round(v).toLocaleString("es-MX");
  return <span ref={ref} className="countup">{prefix}{formatted}{suffix}</span>;
}

// ============================================================
// ScrollProgress — thin amber bar
// ============================================================
function ScrollProgress() {
  const [p, setP] = useS2(0);
  useE2(() => {
    const handler = () => { const max = document.documentElement.scrollHeight - window.innerHeight; setP(max > 0 ? Math.min(1, window.scrollY / max) : 0); };
    handler();
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, []);
  return <div className="sx-scroll-progress"><i style={{ width: `${p * 100}%` }} /></div>;
}

// ============================================================
// SideDots — section nav with tooltips + scroll-spy
// ============================================================
function SideDots({ sections }) {
  const [active, setActive] = useS2(0);
  useE2(() => {
    const handler = () => {
      const mid = window.scrollY + window.innerHeight * 0.4;
      let idx = 0;
      sections.forEach((s, i) => { const el = document.getElementById(s.id); if (el && el.offsetTop <= mid) idx = i; });
      setActive(idx);
    };
    handler();
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, [sections]);
  return (
    <div className="sx-side-dots">
      {sections.map((s, i) => (
        <button
          key={s.id}
          className={i === active ? "active" : ""}
          onClick={() => { const el = document.getElementById(s.id); if (el) window.scrollTo({ top: el.offsetTop - 40, behavior: "smooth" }); }}
          aria-label={s.label}
        >
          <span className="tip">{s.label}</span>
        </button>
      ))}
    </div>
  );
}

Object.assign(window, { SolarScanner, SolarLiveChart, AnimatedCount, ScrollProgress, SideDots });
