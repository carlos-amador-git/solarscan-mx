// Solarscan MX · App root, Tweaks panel, Prompts modal

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "palette": "solar",
  "density": "default",
  "lang": "es"
}/*EDITMODE-END*/;

function PromptsModal({ onClose, t }) {
  const [copiedIdx, setCopiedIdx] = useState(-1);

  function copy(text, idx) {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => {
        setCopiedIdx(idx);
        setTimeout(() => setCopiedIdx(-1), 1400);
      });
    }
  }

  useEffect(() => {
    function onKey(e) { if (e.key === "Escape") onClose(); }
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [onClose]);

  return (
    <div className="sx-prompt-modal-bg" onClick={onClose}>
      <div className="sx-prompt-modal" onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label="Close">✕</button>
        <h2>{t.prompts_modal.title}</h2>
        <p className="sub">{t.prompts_modal.sub}</p>

        {window.SX_VIDEO_PROMPTS.map((p, i) => (
          <div className="prompt-block" key={i}>
            <div className="label">{p.slot}</div>
            <h3>{p.title}</h3>
            <div className="meta">{p.meta.map((m, j) => <span key={j}>{m}</span>)}</div>
            <textarea readOnly value={p.prompt}></textarea>
            <div className="actions">
              <button
                className={copiedIdx === i ? "copied" : ""}
                onClick={() => copy(p.prompt, i)}
              >
                {copiedIdx === i ? "✓ " + t.prompts_modal.copied : t.prompts_modal.copy}
              </button>
              <button onClick={() => {
                const blob = new Blob([p.prompt], { type: "text/plain" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `solarscan-prompt-${i + 1}.txt`;
                a.click();
                URL.revokeObjectURL(url);
              }}>↓ .txt</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function SXTweaks({ tweaks, setTweak }) {
  return (
    <TweaksPanel title="Tweaks · Solarscan">
      <TweakSection title="Paleta">
        <TweakColor
          label="Color base"
          value={tweaks.palette}
          onChange={(v) => setTweak("palette", v)}
          options={[
            ["#F2B701", "#FAF6EC", "#14110A"],
            ["#C95A3A", "#F4ECDD", "#2A140A"],
            ["#2E9F65", "#FBFAF6", "#0E1410"],
          ]}
        />
        <TweakRadio
          label=""
          value={tweaks.palette}
          onChange={(v) => setTweak("palette", v)}
          options={[
            { value: "solar", label: "Solar" },
            { value: "adobe", label: "Adobe" },
            { value: "mint", label: "Forest" },
          ]}
        />
      </TweakSection>

      <TweakSection title="Densidad">
        <TweakRadio
          label="Espaciado"
          value={tweaks.density}
          onChange={(v) => setTweak("density", v)}
          options={[
            { value: "cozy", label: "Cozy" },
            { value: "default", label: "Default" },
            { value: "airy", label: "Airy" },
          ]}
        />
      </TweakSection>

      <TweakSection title="Idioma">
        <TweakRadio
          label="Lang"
          value={tweaks.lang}
          onChange={(v) => setTweak("lang", v)}
          options={[
            { value: "es", label: "Español" },
            { value: "en", label: "English" },
          ]}
        />
      </TweakSection>
    </TweaksPanel>
  );
}

function App() {
  const [tweaks, setTweak] = useTweaks(TWEAK_DEFAULTS);
  const [leadHighlight, setLeadHighlight] = useState(0);
  const leadFormRef = useRef(null);

  const lang = tweaks.lang || "es";
  const t = window.SX_COPY[lang] || window.SX_COPY.es;

  // Map palette key to data-attr
  const paletteAttr = tweaks.palette === "mint" ? "mint" : tweaks.palette === "adobe" ? "adobe" : "solar";
  const densityAttr = tweaks.density === "default" ? null : tweaks.density;

  useReveal();

  const navSections = [
    { id: "top", label: lang === "es" ? "Inicio" : "Home" },
    { id: "como", label: lang === "es" ? "Cómo funciona" : "How" },
    { id: "escaner", label: lang === "es" ? "Escáner" : "Scanner" },
    { id: "calc", label: lang === "es" ? "Calculadora" : "Calculator" },
    { id: "producto", label: lang === "es" ? "Producto" : "Product" },
    { id: "fuentes", label: lang === "es" ? "Fuentes" : "Sources" },
    { id: "planes", label: lang === "es" ? "Planes" : "Pricing" },
    { id: "cta", label: lang === "es" ? "Cotizar" : "Quote" },
  ];

  function setLang(l) { setTweak("lang", l); }

  function openLead() {
    setLeadHighlight((x) => x + 1);
    if (leadFormRef.current) {
      const y = leadFormRef.current.getBoundingClientRect().top + window.pageYOffset - 80;
      window.scrollTo({ top: y, behavior: "smooth" });
    }
  }

  return (
    <div
      className="sx-landing"
      data-palette={paletteAttr}
      {...(densityAttr ? { "data-density": densityAttr } : {})}
    >
      <Nav t={t} lang={lang} setLang={setLang} onOpenLead={openLead} />
      <Hero t={t} />
      <Marquee items={t.marquee} />
      <BigStat t={t} />
      <How t={t} />
      <Scanner t={t} />
      <Calc t={t} onOpenLead={openLead} />
      <Diff t={t} />
      <Showcase t={t} />
      <Fuentes t={t} />
      <Casos t={t} />
      <Pilotos t={t} />
      <Planes t={t} onOpenLead={openLead} />
      <FAQ t={t} />
      <CTAFinal t={t} leadOpen={leadHighlight} leadFormRef={leadFormRef} />
      <Footer t={t} />

      <ScrollProgress />
      <SideDots sections={navSections} />
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
