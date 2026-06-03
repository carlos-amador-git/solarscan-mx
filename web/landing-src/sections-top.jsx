// Solarscan MX · top sections — Nav, Hero, Marquee, BigStat, How

function Nav({ t, lang, setLang, onOpenLead }) {
  return (
    <nav className="lp-nav">
      <a href="#top" className="logo">
        <span className="glyph" aria-hidden="true"></span>
        Solarscan<span style={{ color: "var(--accent-3)" }}>.</span>mx
      </a>
      <ul className="links" style={{ listStyle: "none", margin: 0, padding: 0 }}>
        <li><a href="#producto">{t.nav.product}</a></li>
        <li><a href="#como">{t.nav.how}</a></li>
        <li><a href="#planes">{t.nav.planes}</a></li>
        <li><a href="#api">{t.nav.api}</a></li>
      </ul>
      <div className="nav-actions">
        <div className="lang" role="group" aria-label="Language">
          <button className={lang === "es" ? "is-active" : ""} onClick={() => setLang("es")}>ES</button>
          <span style={{ opacity: 0.35 }}>/</span>
          <button className={lang === "en" ? "is-active" : ""} onClick={() => setLang("en")}>EN</button>
        </div>
        <a href="#cta" className="cta" onClick={(e) => { e.preventDefault(); onOpenLead(); }}>{t.nav.cta}</a>
      </div>
    </nav>
  );
}

function Hero({ t }) {
  const sources = ["/landing/videos/hero-1.mp4", "/landing/videos/hero-2.mp4", "/landing/videos/hero-3.mp4"];
  const [urls, setUrls] = React.useState([]);
  const [active, setActive] = React.useState(0);
  const refs = React.useRef([]);

  // The preview server returns 200 without range/content-length, which makes
  // <video src> fail (err 4). Fetch each clip as a Blob and play via object URL.
  React.useEffect(() => {
    let revoked = false;
    const made = [];
    Promise.all(
      sources.map((s) =>
        fetch(s)
          .then((r) => r.blob())
          .then((b) => {
            const u = URL.createObjectURL(b.type ? b : new Blob([b], { type: "video/mp4" }));
            made.push(u);
            return u;
          })
          .catch(() => null)
      )
    ).then((list) => { if (!revoked) setUrls(list); });
    return () => { revoked = true; made.forEach((u) => URL.revokeObjectURL(u)); };
  }, []);

  React.useEffect(() => {
    if (!urls.length) return;
    const id = setInterval(() => setActive((a) => (a + 1) % sources.length), 9000);
    return () => clearInterval(id);
  }, [urls]);

  React.useEffect(() => {
    refs.current.forEach((v, i) => {
      if (!v) return;
      if (i === active) { try { v.currentTime = 0; v.play().catch(() => {}); } catch (e) {} }
    });
  }, [active, urls]);

  const ready = urls.length === sources.length && urls.some(Boolean);

  return (
    <header className="hero" id="top">
      <div className="video">
        <div className="placeholder"></div>
        {ready && sources.map((s, i) => (
          urls[i] ? (
            <video
              key={i}
              ref={(el) => (refs.current[i] = el)}
              className={i === active ? "is-active" : ""}
              src={urls[i]}
              muted
              loop
              playsInline
              autoPlay={i === 0}
              preload="auto"
            ></video>
          ) : null
        ))}
        <div className="video-stub">{ready ? `video · ${active + 1}/3` : "cargando video…"}</div>
      </div>
      <div className="scanline"></div>
      <div className="sweep-line"></div>
      <div className="hud hud-tl">{t.hero.hud_tl}</div>
      <div className="hud hud-tr">
        <div><span className="dot"></span>{t.hero.hud_tr[0]}</div>
        <div style={{ marginTop: 4 }}>{t.hero.hud_tr[1]}</div>
      </div>
      <div className="hud hud-bl"><span className="dot"></span>{t.hero.hud_bl}</div>
      <div className="hud hud-br">{t.hero.hud_br}</div>

      <div className="hero-content">
        <div className="wrap">
          <div className="eyebrow reveal" style={{ color: "rgba(255,255,255,0.65)" }}>{t.hero.tag}</div>
          <h1 className="display h1 reveal" data-delay="1" style={{ marginTop: 18 }}>
            <RichText value={t.hero.title} />
          </h1>
          <p className="lede reveal" data-delay="2"><RichText value={t.hero.lede} /></p>
          <div className="actions reveal" data-delay="3">
            <a href="/estimar" className="btn btn-primary">
              {t.hero.cta_primary} <Icon.arrow />
            </a>
            <a href="#escaner" className="btn btn-ghost">{t.hero.cta_ghost}</a>
          </div>
        </div>
      </div>
    </header>
  );
}

function Marquee({ items }) {
  // duplicate for seamless loop
  const all = [...items, ...items];
  return (
    <div className="marquee">
      <div className="marquee-track">
        {all.map((it, i) => (
          <span key={i}>
            {it}
            <span className="sep" aria-hidden="true"></span>
          </span>
        ))}
      </div>
    </div>
  );
}

function BigStat({ t }) {
  return (
    <section className="bigstat">
      <div className="wrap">
        <div className="eyebrow reveal">{t.bigstat.eyebrow}</div>
        <div className="num reveal" data-delay="1" style={{ marginTop: 18 }}>
          <AnimatedCount to={t.bigstat.num[0]} /><span className="sup">{t.bigstat.num[1].sup}</span>
        </div>
        <div className="meta">
          <span className="eyebrow eyebrow--muted">II · Brecha</span>
          <h3 className="h3" style={{ margin: 0, maxWidth: "22ch" }}>
            <RichText value={t.bigstat.title} />
          </h3>
          <div>
            <p className="reveal">{t.bigstat.p1}</p>
            <p className="reveal" data-delay="1" style={{ marginTop: 14 }}>{t.bigstat.p2}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function How({ t }) {
  return (
    <section className="how" id="como">
      <div className="wrap">
        <div className="sec-head">
          <div className="index-tag">{t.how.index}</div>
          <div>
            <div className="eyebrow">{t.how.eyebrow}</div>
            <h2 className="display h2"><RichText value={t.how.title} /></h2>
          </div>
        </div>
        <p className="body-l reveal" style={{ color: "rgba(255,255,255,0.7)", maxWidth: "60ch", marginTop: -40, marginBottom: 0 }}>{t.how.sub}</p>
        <div className="steps">
          {t.how.steps.map((s, i) => (
            <article className="step reveal" key={i} data-delay={String(i + 1)}>
              <div className="num">{s.num} · {s.tag}</div>
              <h3><RichText value={s.title} /></h3>
              <p>{s.desc}</p>
              <div className="visual">
                <StepDiagram idx={i} />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

// SVG visual diagrams for each step (amber on dark)
function StepDiagram({ idx }) {
  if (idx === 0) {
    // Roof polygon detection
    return (
      <svg viewBox="0 0 300 180" style={{ width: "100%", height: "100%", display: "block" }}>
        <defs>
          <pattern id="hexG" width="20" height="22" patternUnits="userSpaceOnUse">
            <path d="M10 0 L20 6 L20 16 L10 22 L0 16 L0 6 Z" fill="none" stroke="rgba(255,255,255,0.08)" />
          </pattern>
        </defs>
        <rect width="300" height="180" fill="url(#hexG)" />
        <polygon points="80,50 200,40 230,90 220,140 70,135" fill="rgba(242,183,1,0.18)" stroke="#F2B701" strokeWidth="1.5" />
        <polygon points="80,50 200,40 230,90 220,140 70,135" fill="none" stroke="#FFE074" strokeWidth="0.5" strokeDasharray="2 3" />
        <circle cx="80" cy="50" r="3" fill="#F2B701" />
        <circle cx="200" cy="40" r="3" fill="#F2B701" />
        <circle cx="230" cy="90" r="3" fill="#F2B701" />
        <circle cx="220" cy="140" r="3" fill="#F2B701" />
        <circle cx="70" cy="135" r="3" fill="#F2B701" />
        <text x="240" y="65" fontFamily="JetBrains Mono, monospace" fontSize="9" fill="rgba(255,255,255,0.65)">azim 184°</text>
        <text x="240" y="80" fontFamily="JetBrains Mono, monospace" fontSize="9" fill="rgba(255,255,255,0.65)">tilt 8°</text>
        <text x="240" y="95" fontFamily="JetBrains Mono, monospace" fontSize="9" fill="rgba(255,255,255,0.65)">62 m²</text>
      </svg>
    );
  }
  if (idx === 1) {
    // TMY hourly ribbons
    return (
      <svg viewBox="0 0 300 180" style={{ width: "100%", height: "100%", display: "block" }}>
        {Array.from({ length: 48 }).map((_, i) => {
          const h = 20 + Math.abs(Math.sin((i / 48) * Math.PI * 4)) * 110 + Math.random() * 0;
          return <rect key={i} x={10 + i * 6} y={170 - h} width="3.5" height={h} fill={i % 2 ? "#F2B701" : "#E89512"} opacity={0.5 + (i % 7) * 0.05} />;
        })}
        <line x1="10" y1="170" x2="300" y2="170" stroke="rgba(255,255,255,0.2)" />
        <text x="10" y="20" fontFamily="JetBrains Mono, monospace" fontSize="9" fill="rgba(255,255,255,0.65)">GHI W/m² · 8760 hr</text>
      </svg>
    );
  }
  if (idx === 2) {
    // Bars: monthly kWh output
    const months = [220, 240, 290, 310, 330, 340, 320, 320, 290, 260, 230, 210];
    return (
      <svg viewBox="0 0 300 180" style={{ width: "100%", height: "100%", display: "block" }}>
        {months.map((v, i) => (
          <rect key={i} x={20 + i * 22} y={170 - v / 2.4} width="14" height={v / 2.4} fill="#F2B701" opacity={0.85} />
        ))}
        <line x1="20" y1="170" x2="284" y2="170" stroke="rgba(255,255,255,0.2)" />
        <text x="20" y="20" fontFamily="JetBrains Mono, monospace" fontSize="9" fill="rgba(255,255,255,0.65)">kWh / mes · pvlib output</text>
        <text x="248" y="170" fontFamily="JetBrains Mono, monospace" fontSize="9" fill="rgba(255,255,255,0.55)" textAnchor="end">Dic</text>
        <text x="20" y="170" fontFamily="JetBrains Mono, monospace" fontSize="9" fill="rgba(255,255,255,0.55)">Ene</text>
      </svg>
    );
  }
  // idx 3 — CFE payback timeline
  return (
    <svg viewBox="0 0 300 180" style={{ width: "100%", height: "100%", display: "block" }}>
      <line x1="20" y1="100" x2="280" y2="100" stroke="rgba(255,255,255,0.25)" strokeDasharray="3 3" />
      <path d="M20 145 Q 100 130 160 100 T 280 30" fill="none" stroke="#F2B701" strokeWidth="2" />
      <circle cx="160" cy="100" r="5" fill="#F2B701" />
      <line x1="160" y1="100" x2="160" y2="170" stroke="#F2B701" strokeDasharray="2 3" opacity="0.5" />
      <text x="160" y="160" fontFamily="JetBrains Mono, monospace" fontSize="9" fill="#FFE074" textAnchor="middle">payback · mes 23</text>
      <text x="20" y="20" fontFamily="JetBrains Mono, monospace" fontSize="9" fill="rgba(255,255,255,0.65)">MXN acumulado · tarifa CFE 1D</text>
      <text x="280" y="40" fontFamily="JetBrains Mono, monospace" fontSize="9" fill="#FFE074" textAnchor="end">+$184k @ 10yr</text>
    </svg>
  );
}

Object.assign(window, { Nav, Hero, Marquee, BigStat, How });
