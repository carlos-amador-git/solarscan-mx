// Solarscan MX · shared utilities + small components
// Loaded BEFORE sections-*.jsx and app.jsx

const { useState, useEffect, useRef, useMemo, useCallback } = React;

// ---------- Rich text renderer ----------
// Accepts a string OR an array of segments. Segments:
//   - "plain string"
//   - { it: "italic-serif" } → <em class="accent-it">italic-serif</em>
//   - { sup: "%" } → <span class="sup">%</span>
function RichText({ value }) {
  if (typeof value === "string") return value;
  if (!Array.isArray(value)) return null;
  return (
    <React.Fragment>
      {value.map((seg, i) => {
        if (typeof seg === "string") return <React.Fragment key={i}>{seg}</React.Fragment>;
        if (seg.it) return <em key={i} className="accent-it">{seg.it}</em>;
        if (seg.sup) return <span key={i} className="sup">{seg.sup}</span>;
        return null;
      })}
    </React.Fragment>
  );
}

// ---------- Lucide-ish inline icons (just a few we need) ----------
const Icon = {
  arrow: (p) => <svg className="arrow" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></svg>,
  home: (p) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M3 12L12 3l9 9" /><path d="M5 10v10h14V10" /></svg>,
  factory: (p) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M3 21V10l5 3V10l5 3V8l7 4v9z" /><line x1="7" y1="17" x2="7" y2="18" /><line x1="11" y1="17" x2="11" y2="18" /><line x1="15" y1="17" x2="15" y2="18" /></svg>,
  tools: (p) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M14.7 6.3a4 4 0 105.66 5.66l-1.42 1.41-4.24-4.24z" /><path d="M5 19l8-8" /><path d="M3 21l4-1 1-4-4 4z" /></svg>,
  city: (p) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" {...p}><rect x="3" y="9" width="7" height="12" /><rect x="10" y="3" width="7" height="18" /><rect x="17" y="13" width="4" height="8" /><line x1="5" y1="13" x2="6" y2="13" /><line x1="5" y1="17" x2="6" y2="17" /><line x1="13" y1="7" x2="14" y2="7" /><line x1="13" y1="11" x2="14" y2="11" /><line x1="13" y1="15" x2="14" y2="15" /></svg>,
  upload: (p) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>,
  plus: (p) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>,
};

// ---------- Reveal on scroll ----------
function useReveal() {
  useEffect(() => {
    const els = document.querySelectorAll(".sx-landing .reveal");
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("is-in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  });
}

// ---------- Tiny helpers ----------
function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function fmtMXN(n) {
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(n);
}
function fmtN(n) { return new Intl.NumberFormat("es-MX", { maximumFractionDigits: 0 }).format(n); }

// ---------- Demo solar calculator ----------
// Public-grade heuristic. The real engine is pvlib + PVGIS — this is the
// in-page demo. Returns kWh/yr, MXN/yr saved, payback months, panel count.
function estimateSolar({ cp, type, consumo, area, orientacion }) {
  // Rough geographic GHI lookup by CP first digit (kWh/m²/day) — MX averages
  const ghiByFirstDigit = {
    "0": 5.4, "1": 5.6, "2": 5.8, "3": 5.5, "4": 5.9,
    "5": 6.0, "6": 5.7, "7": 5.4, "8": 5.6, "9": 5.5,
  };
  const ghi = ghiByFirstDigit[(cp || "0")[0]] || 5.6;
  // Orientation factor
  const orient = { sur: 1.0, este: 0.91, oeste: 0.91, plano: 0.96 }[orientacion] ?? 0.95;
  // Type / consumption pre-fills
  const consumoBimestralKWh = { bajo: 350, medio: 950, alto: 2200 }[consumo] ?? 950;
  const consumoAnual = (consumoBimestralKWh * 6);
  // System size: target 90% of consumption (avoid CFE injection overage)
  const targetKWh = consumoAnual * 0.9;
  // Yearly yield per kWp (MX): GHI * 365 * PR(0.82) * orient
  const yieldPerKWp = ghi * 365 * 0.82 * orient;
  let kWp = targetKWh / yieldPerKWp;
  // Cap by area: ~6 m² per kWp
  const areaNum = parseFloat(area) || 40;
  const maxKWp = areaNum / 6;
  kWp = Math.min(kWp, maxKWp);
  kWp = clamp(kWp, 1.1, 200);
  const kwhYear = Math.round(kWp * yieldPerKWp);
  // Panels of 550W
  const panels = Math.ceil((kWp * 1000) / 550);
  // CFE price per kWh by tariff (rough): residential subsidized vs DAC
  const cfePrice = consumo === "alto" ? 5.6 : type === "industria" ? 4.2 : type === "negocio" ? 3.9 : 1.9;
  const mxnSaved = Math.round(kwhYear * cfePrice);
  // System cost: ~17,500 MXN/kWp installed
  const capex = kWp * 17500;
  const paybackMonths = Math.round((capex / mxnSaved) * 12);
  return {
    kwhYear,
    mxnSaved,
    paybackMonths,
    panels,
    kWp: kWp.toFixed(1),
    capex: Math.round(capex),
    cfePrice: cfePrice.toFixed(2),
  };
}

Object.assign(window, { RichText, Icon, useReveal, clamp, fmtMXN, fmtN, estimateSolar });
