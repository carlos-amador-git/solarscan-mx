// Solarscan MX · bottom sections — Pilotos, Planes, FAQ, CTA Final + Lead form, Footer

function Pilotos({ t }) {
  return (
    <section className="pilotos">
      <div className="wrap">
        <div className="sec-head">
          <div className="index-tag">{t.pilotos.index}</div>
          <div>
            <div className="eyebrow">{t.pilotos.eyebrow}</div>
            <h2 className="display h2"><RichText value={t.pilotos.title} /></h2>
          </div>
        </div>
        <div className="pilotos-row reveal">
          <blockquote className="quote-card">
            <p className="quote">{t.pilotos.quote}</p>
            <div className="attr">
              <strong>{t.pilotos.quote_attr_role}</strong>
              <div style={{ marginTop: 4, opacity: 0.7 }}>{t.pilotos.quote_attr_co}</div>
            </div>
          </blockquote>

          <aside className="logos-card">
            <div className="lbl">{t.pilotos.logos_lbl}</div>
            <div className="logos-grid">
              {t.pilotos.logos.map((l, i) => (
                <div className="logo-cell" key={i}>{l}</div>
              ))}
            </div>
          </aside>

          <aside className="logos-card">
            <div className="lbl">Stack · open source</div>
            <div className="logos-grid">
              <div className="logo-cell">pvlib · NREL</div>
              <div className="logo-cell">PVGIS</div>
              <div className="logo-cell">OSMnx</div>
              <div className="logo-cell">FastAPI</div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}

function Planes({ t, onOpenLead }) {
  return (
    <section className="planes" id="planes">
      <div className="wrap">
        <div className="sec-head">
          <div className="index-tag">IX · Planes</div>
          <div>
            <div className="eyebrow">{t.planes.eyebrow}</div>
            <h2 className="display h2"><RichText value={t.planes.title} /></h2>
          </div>
        </div>
        <p className="body-l reveal" style={{ maxWidth: "60ch", marginTop: -40, marginBottom: 48 }}>{t.planes.sub}</p>
        <div className="planes-grid reveal">
          {t.planes.items.map((p, i) => (
            <article className={"plan" + (p.featured ? " is-featured" : "")} key={i}>
              {p.ribbon && <div className="ribbon">{p.ribbon}</div>}
              <div className="eyebrow">{p.name}</div>
              <h3>{p.name}</h3>
              <p className="pitch">{p.pitch}</p>
              <div className="price-row">
                <span className="currency">{p.price === "0" ? "MXN" : p.price === "Custom" || p.price === "A medida" ? "" : "$"}</span>
                <span className="num">{p.price}</span>
                <span className="per">· {p.per}</span>
              </div>
              <ul className="features">
                {p.features.map((f, j) => (
                  <li key={j} className={f.on ? "" : "muted"}>{f.t}</li>
                ))}
              </ul>
              <div className="cta">
                <button
                  className={"btn " + (p.cta_kind === "primary" ? "btn-accent" : "btn-ghost")}
                  onClick={onOpenLead}
                >
                  {p.cta} <Icon.arrow />
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function FAQ({ t }) {
  return (
    <section className="faq">
      <div className="wrap">
        <div className="sec-head">
          <div className="index-tag">X · FAQ</div>
          <div>
            <div className="eyebrow">{t.faq.eyebrow}</div>
            <h2 className="display h2"><RichText value={t.faq.title} /></h2>
          </div>
        </div>
        <p className="body-l reveal" style={{ maxWidth: "60ch", marginTop: -40, marginBottom: 48, textAlign: "left" }}>{t.faq.sub}</p>
        <div className="faq-list">
          {t.faq.items.map((it, i) => (
            <details className="faq-item" key={i}>
              <summary>
                <span className="idx">0{i + 1}</span>
                <span className="q">{it.q}</span>
                <span className="toggle">+</span>
              </summary>
              <div className="a">{it.a}</div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------- CTA final + Lead Form ----------
function CTAFinal({ t, leadOpen, leadFormRef }) {
  return (
    <section className="cta-final" id="cta">
      <div className="wrap cta-final__inner">
        <div>
          <div className="index-tag" style={{ color: "rgba(255,255,255,0.5)" }}>XI · Lead capture</div>
          <div className="eyebrow" style={{ marginTop: 20 }}>{t.cta_final.eyebrow}</div>
          <h2 className="display h2"><RichText value={t.cta_final.title} /></h2>
          <p className="lede">{t.cta_final.lede}</p>
          <ul className="promise" style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {t.cta_final.promise.map((p, i) => <li key={i}>{p}</li>)}
          </ul>
        </div>
        <LeadForm t={t} formRef={leadFormRef} highlight={leadOpen} />
      </div>
    </section>
  );
}

function LeadForm({ t, formRef, highlight }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [cp, setCp] = useState("");
  const [type, setType] = useState("casa");
  const [consumo, setConsumo] = useState("medio");
  const [timeline, setTimeline] = useState("");
  const [file, setFile] = useState(null);
  const [sent, setSent] = useState(false);
  const [highlighting, setHighlighting] = useState(false);

  useEffect(() => {
    if (highlight) {
      setHighlighting(true);
      const tm = setTimeout(() => setHighlighting(false), 1400);
      return () => clearTimeout(tm);
    }
  }, [highlight]);

  function onSubmit(e) {
    e.preventDefault();
    if (!name || !email || !phone) return;
    setSent(true);
  }

  if (sent) {
    return (
      <div className="lead-card is-sent" ref={formRef}>
        <div className="check">✓</div>
        <h3>{t.cta_final.sent_title}</h3>
        <p style={{ color: "var(--ink-3)", marginTop: 10, lineHeight: 1.5 }}>{t.cta_final.sent_sub}</p>
      </div>
    );
  }

  return (
    <form
      className="lead-card"
      onSubmit={onSubmit}
      ref={formRef}
      style={{ outline: highlighting ? "3px solid var(--accent)" : "none", outlineOffset: 6, transition: "outline-color 1.2s" }}
    >
      <div className="small">{t.cta_final.form_small}</div>
      <h3><RichText value={t.cta_final.form_title} /></h3>

      <div className="field" style={{ marginTop: 18 }}>
        <label>{t.cta_final.f_name}</label>
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} required />
      </div>

      <div className="row2">
        <div className="field">
          <label>{t.cta_final.f_phone}</label>
          <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t.cta_final.f_phone_ph} required />
        </div>
        <div className="field">
          <label>{t.cta_final.f_email}</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
      </div>

      <div className="row2">
        <div className="field">
          <label>{t.cta_final.f_cp}</label>
          <input type="text" inputMode="numeric" maxLength={5} value={cp} onChange={(e) => setCp(e.target.value.replace(/\D/g, "").slice(0, 5))} />
        </div>
        <div className="field">
          <label>{t.cta_final.f_type}</label>
          <select value={type} onChange={(e) => setType(e.target.value)}>
            {["casa", "negocio", "industria"].map((k, i) => (
              <option key={k} value={k}>{t.cta_final.f_type_opts[i]}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="row2">
        <div className="field">
          <label>{t.cta_final.f_consumo}</label>
          <select value={consumo} onChange={(e) => setConsumo(e.target.value)}>
            {["bajo", "medio", "alto"].map((k, i) => (
              <option key={k} value={k}>{t.cta_final.f_consumo_opts[i]}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>{t.cta_final.f_timeline}</label>
          <select value={timeline} onChange={(e) => setTimeline(e.target.value)}>
            <option value="">—</option>
            {t.cta_final.f_timeline_opts.map((o, i) => (
              <option key={i} value={o}>{o}</option>
            ))}
          </select>
        </div>
      </div>

      <label className={"file-up" + (file ? " has-file" : "")} style={{ marginTop: 12 }}>
        <Icon.upload className="ico" />
        <span>{file ? t.cta_final.f_receipt_picked + " · " + file.name : t.cta_final.f_receipt}</span>
        <input
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
          style={{ display: "none" }}
        />
      </label>

      <button type="submit" className="btn btn-accent submit">
        {t.cta_final.submit} <Icon.arrow />
      </button>

      <p className="legal">
        {t.cta_final.legal_a}
        <a href="#">{t.cta_final.legal_link}</a>
        {t.cta_final.legal_b}
      </p>
    </form>
  );
}

function Footer({ t }) {
  return (
    <footer className="lp-foot" id="api">
      <div className="wrap">
        <div className="word display"><RichText value={t.footer.word} /></div>
        <div className="top">
          <div>
            <h5>Solarscan MX</h5>
            <p style={{ color: "rgba(255,255,255,0.7)", maxWidth: "32ch", lineHeight: 1.55, marginTop: 8 }}>
              Estimador de potencial solar para techos en México. Open source · Apache-2.0.
            </p>
            <p style={{ color: "rgba(255,255,255,0.5)", marginTop: 16, fontFamily: "var(--mono)", fontSize: 12 }}>
              hola@solarscan.mx
            </p>
          </div>
          {t.footer.cols.map((c, i) => (
            <div key={i}>
              <h5>{c.h}</h5>
              {c.links.map((l, j) => <a key={j} href="#">{l}</a>)}
            </div>
          ))}
        </div>
        <div className="bottom">
          <div>{t.footer.legal}</div>
          <div>{t.footer.legal_r}</div>
        </div>
      </div>
    </footer>
  );
}

Object.assign(window, { Pilotos, Planes, FAQ, CTAFinal, Footer });
