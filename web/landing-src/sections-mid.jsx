// Solarscan MX · mid sections — Calc, Differentiators, Showcase, Casos

function Calc({ t, onOpenLead }) {
  const [cp, setCp] = useState("03100");
  const [type, setType] = useState("casa");
  const [consumo, setConsumo] = useState("medio");
  const [area, setArea] = useState("40");
  const [orientacion, setOrientacion] = useState("sur");

  const result = useMemo(
    () => estimateSolar({ cp, type, consumo, area, orientacion }),
    [cp, type, consumo, area, orientacion]
  );

  return (
    <section className="calc" id="calc">
      <div className="wrap">
        <div className="sec-head">
          <div className="index-tag">{t.calc.index}</div>
          <div>
            <div className="eyebrow">{t.calc.eyebrow}</div>
            <h2 className="display h2"><RichText value={t.calc.title} /></h2>
          </div>
        </div>
        <p className="body-l reveal" style={{ maxWidth: "60ch", marginTop: -40, marginBottom: 48 }}>
          {t.calc.sub}
        </p>

        <div className="calc-shell reveal">
          <div className="calc-form">
            <div className="form-eyebrow">
              <span className="dot"></span>
              <span className="eyebrow">{t.calc.eyebrow}</span>
            </div>
            <h3><RichText value={t.calc.form_title} /></h3>
            <p className="sub">{t.calc.form_sub}</p>

            <div className="field">
              <label>{t.calc.f_cp}</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={5}
                value={cp}
                onChange={(e) => setCp(e.target.value.replace(/\D/g, "").slice(0, 5))}
                placeholder={t.calc.f_cp_placeholder}
              />
            </div>

            <div className="field">
              <label>{t.calc.f_type}</label>
              <div className="seg">
                {["casa", "negocio", "industria"].map((k, i) => (
                  <button key={k} className={type === k ? "is-active" : ""} onClick={() => setType(k)}>
                    {t.calc.f_type_opts[i]}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label>{t.calc.f_consumo}</label>
              <div className="seg">
                {["bajo", "medio", "alto"].map((k, i) => (
                  <button key={k} className={consumo === k ? "is-active" : ""} onClick={() => setConsumo(k)}>
                    {t.calc.f_consumo_opts[i]}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label>{t.calc.f_area}</label>
              <input
                type="number"
                min={10}
                max={5000}
                step={5}
                value={area}
                onChange={(e) => setArea(e.target.value)}
              />
            </div>

            <div className="field">
              <label>{t.calc.f_orientacion}</label>
              <div className="seg" style={{ gridTemplateColumns: "repeat(4, 1fr)" }}>
                {["sur", "este", "oeste", "plano"].map((k, i) => (
                  <button key={k} className={orientacion === k ? "is-active" : ""} onClick={() => setOrientacion(k)}>
                    {t.calc.f_orientacion_opts[i]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="calc-result">
            <div className="eyebrow">{t.calc.result_eyebrow}</div>
            <h3 className="h3" style={{ margin: "6px 0 0", color: "var(--paper)" }}>
              {t.calc.result_title}
            </h3>
            <div className="grid">
              <div className="cell">
                <div className="label">{t.calc.r_kwh}</div>
                <div className="val">
                  {fmtN(result.kwhYear)}<span className="unit">kWh/año</span>
                </div>
              </div>
              <div className="cell">
                <div className="label">{t.calc.r_mxn}</div>
                <div className="val">
                  {fmtMXN(result.mxnSaved)}<span className="unit">/año</span>
                </div>
              </div>
              <div className="cell">
                <div className="label">{t.calc.r_payback}</div>
                <div className="val">
                  {result.paybackMonths}<span className="unit">meses</span>
                </div>
              </div>
              <div className="cell">
                <div className="label">{t.calc.r_panels}</div>
                <div className="val">
                  {result.panels}<span className="unit">paneles · {result.kWp} kWp</span>
                </div>
              </div>
            </div>
            <div className="foot">
              {t.calc.foot.map((f, i) => <span key={i}>{f}</span>)}
            </div>
            <div className="cta-row">
              <a href="/estimar" className="btn btn-accent">
                {t.calc.r_cta_p} <Icon.arrow />
              </a>
              <button className="btn btn-ghost" style={{ color: "var(--paper)", borderColor: "rgba(255,255,255,0.3)" }} onClick={onOpenLead}>
                {t.calc.r_cta_g}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Diff({ t }) {
  return (
    <section className="pillars-section" id="producto">
      <div className="wrap">
        <div className="sec-head">
          <div className="index-tag">{t.diff.index}</div>
          <div>
            <div className="eyebrow">{t.diff.eyebrow}</div>
            <h2 className="display h2"><RichText value={t.diff.title} /></h2>
          </div>
        </div>
        <p className="body-l reveal" style={{ maxWidth: "60ch", marginTop: -40, marginBottom: 48 }}>
          {t.diff.sub}
        </p>
        <div className="pillars reveal">
          {t.diff.pillars.map((p, i) => (
            <article className="pillar" key={i}>
              <div className="pillar__head">
                <span className="pillar__num">0{i + 1}</span>
                <span className="pillar__line"></span>
                <span className="pillar__eyebrow">{p.eyebrow}</span>
              </div>
              <h3><RichText value={p.title} /></h3>
              <p>{p.desc}</p>
              <span className="pillar__chip">
                <span className="led"></span>
                {p.chip}
              </span>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function Showcase({ t }) {
  const shots = t.showcase.shots;
  // Capturas REALES del /estimar (no mockups).
  const imgs = [
    "/landing/shots/estimar-map.jpg",
    "/landing/shots/estimar-result.jpg",
    "/landing/shots/estimar-financial.jpg",
  ];
  const sectionRef = React.useRef(null);
  const trackRef = React.useRef(null);

  // Scroll-jack: en desktop, el scroll vertical "fija" la sección y desplaza el
  // carrusel a la derecha. En móvil/tablet cae a scroll horizontal normal (CSS).
  React.useEffect(() => {
    const section = sectionRef.current;
    const track = trackRef.current;
    if (!section || !track) return;
    let raf = 0, maxX = 0, enabled = false;

    function measure() {
      enabled = window.matchMedia("(min-width: 1024px)").matches;
      if (!enabled) {
        section.style.height = "";
        track.style.transform = "";
        return;
      }
      maxX = Math.max(0, track.scrollWidth - window.innerWidth + 24);
      section.style.height = window.innerHeight + maxX + "px";
      update();
    }
    function update() {
      if (!enabled) return;
      const rect = section.getBoundingClientRect();
      const total = section.offsetHeight - window.innerHeight;
      const p = total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 0;
      track.style.transform = "translate3d(" + -(p * maxX).toFixed(1) + "px,0,0)";
    }
    function onScroll() {
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; update(); });
    }

    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", measure);
    track.querySelectorAll("img").forEach((im) => {
      if (!im.complete) im.addEventListener("load", measure, { once: true });
    });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measure);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section className="showcase" ref={sectionRef}>
      <div className="showcase-pin">
        <div className="head">
          <div>
            <div className="eyebrow">{t.showcase.eyebrow}</div>
            <h2 className="display h2" style={{ marginTop: 12 }}><RichText value={t.showcase.title} /></h2>
          </div>
          <p>{t.showcase.sub}</p>
        </div>
        <div className="scroller" ref={trackRef}>
          {shots.map((s, i) => (
            <div className="shot" key={i}>
              <div className="frame">
                <img src={imgs[i]} alt={s.title} loading="lazy" decoding="async" />
              </div>
              <div className="meta">
                <h4>{s.title}</h4>
                <span className="num">{s.num} · {s.tag}</span>
              </div>
              <p>{s.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ShotMap() {
  return (
    <div className="mock-map">
      <div className="roof" style={{ top: "22%", left: "18%", width: "70px", height: "44px", transform: "rotate(-8deg)" }}></div>
      <div className="roof" style={{ top: "30%", left: "38%", width: "120px", height: "78px", transform: "rotate(4deg)" }}></div>
      <div className="roof" style={{ top: "58%", left: "24%", width: "84px", height: "56px", transform: "rotate(-12deg)" }}></div>
      <div className="roof" style={{ top: "62%", left: "52%", width: "98px", height: "62px", transform: "rotate(2deg)" }}></div>
      <div className="roof" style={{ top: "16%", left: "60%", width: "70px", height: "48px", transform: "rotate(14deg)" }}></div>
      <div className="label" style={{ top: "22%", left: "32%" }}>62 m² · 8.4 kWp</div>
      <div className="label" style={{ top: "62%", left: "70%" }}>148 m² · 22 kWp</div>
      <div className="label" style={{ bottom: "12%", left: "12%", background: "rgba(242,183,1,0.95)", color: "#14110A" }}>● 142 techos · CDMX-03 · tarifa 1D detectada</div>
    </div>
  );
}

function ShotDashboard() {
  return (
    <div className="mock-dash">
      <div className="topbar">
        <span className="dot"></span>
        <span>solarscan.mx / cartera / cadena-bajio</span>
        <span style={{ marginLeft: "auto", opacity: 0.5 }}>v0.4.1</span>
      </div>
      <div className="body">
        <div className="kpis">
          <div className="kpi"><div className="l">techos</div><div className="v">14</div></div>
          <div className="kpi"><div className="l">kWp total</div><div className="v">186<span className="u">kWp</span></div></div>
          <div className="kpi"><div className="l">ahorro/año</div><div className="v">$1.47M<span className="u">MXN</span></div></div>
          <div className="kpi"><div className="l">payback medio</div><div className="v">26<span className="u">meses</span></div></div>
        </div>
        <div className="map">
          <div className="pin p1"></div>
          <div className="pin p2"></div>
          <div className="pin p3"></div>
        </div>
        <div className="right">
          <div className="row"><span>León-Norte</span><strong>18 meses</strong></div>
          <div className="row"><span>Irapuato-01</span><strong>22 meses</strong></div>
          <div className="row"><span>Celaya-Centro</span><strong>24 meses</strong></div>
          <div className="row"><span>Salamanca</span><strong>31 meses</strong></div>
          <div className="row"><span>Querétaro-Sur</span><strong>33 meses</strong></div>
          <div className="chart">
            <SolarLiveChart />
          </div>
        </div>
      </div>
    </div>
  );
}

function ShotReport() {
  return (
    <div className="mock-report">
      <div className="meta">FOL-2026-0518-CP03100 · 4 PP</div>
      <h5>Reporte técnico — Casa, CDMX-03</h5>
      <div className="meta" style={{ marginTop: -4 }}>generación · payback · sensibilidad · disclaimer</div>
      <div className="bars">
        <div className="bar" style={{ "--w": "80%" }}></div>
        <div className="bar" style={{ "--w": "65%" }}></div>
        <div className="bar" style={{ "--w": "92%" }}></div>
        <div className="bar" style={{ "--w": "48%" }}></div>
        <div className="bar" style={{ "--w": "70%" }}></div>
      </div>
      <div className="rows">
        <div className="row"><span>Generación anual</span><strong>11,840 kWh</strong></div>
        <div className="row"><span>Ahorro anual</span><strong>$22,496 MXN</strong></div>
        <div className="row"><span>Payback</span><strong>23 meses</strong></div>
        <div className="row"><span>Tarifa CFE</span><strong>1D · subsidiada</strong></div>
        <div className="row"><span>Validación</span><strong>± 8% · pvlib</strong></div>
      </div>
    </div>
  );
}

function Casos({ t }) {
  return (
    <section className="casos">
      <div className="wrap">
        <div className="sec-head">
          <div className="index-tag">{t.casos.index}</div>
          <div>
            <div className="eyebrow">{t.casos.eyebrow}</div>
            <h2 className="display h2"><RichText value={t.casos.title} /></h2>
          </div>
        </div>
        <p className="body-l reveal" style={{ maxWidth: "62ch", marginTop: -40, marginBottom: 48 }}>
          {t.casos.sub}
        </p>
        <div className="casos-grid reveal">
          {t.casos.items.map((c, i) => {
            const IconCmp = Icon[c.icon];
            return (
              <article className="caso" key={i}>
                <div className="icon">{IconCmp && <IconCmp />}</div>
                <div className="tag">{c.tag}</div>
                <h3><RichText value={c.title} /></h3>
                <p>{c.desc}</p>
                <ul className="bullets">
                  {c.bullets.map((b, j) => <li key={j}>{b}</li>)}
                </ul>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

Object.assign(window, { Calc, Diff, Showcase, Casos });
