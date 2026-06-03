// Solarscan MX · new sections — Scanner (interactive) + Fuentes (live net-grid)

function Scanner({ t }) {
  const [lock, setLock] = React.useState(null);
  const rows = lock
    ? [
        { n: "ID", lab: "Techo #" + lock.id, val: lock.col },
        { n: "ÁREA", lab: lock.m2 + " m² útiles", val: "azim " + lock.azi + "°" },
        { n: "kWp", lab: lock.kwp + " kWp potencial", val: lock.optimo ? "● óptimo" : "● viable" },
      ]
    : t.scanner.idle_rows;

  return (
    <section className="scanner" id="escaner">
      <div className="wrap">
        <div className="sec-head">
          <div className="index-tag">{t.scanner.index}</div>
          <div>
            <div className="eyebrow">{t.scanner.eyebrow}</div>
            <h2 className="display h2"><RichText value={t.scanner.title} /></h2>
          </div>
        </div>
        <div className="scan-grid">
          <div className="scan-copy">
            <p className="body-l reveal">{t.scanner.sub}</p>
            <div className="scan-readout">
              {rows.map((r, i) => (
                <div className="row" key={i}>
                  <span className="n">{r.n}</span>
                  <span className="lab">{r.lab}</span>
                  <span className="val">{r.val}</span>
                </div>
              ))}
            </div>
            <p className="reveal" style={{ marginTop: 24, fontFamily: "var(--mono)", fontSize: 12, letterSpacing: "0.1em", textTransform: "uppercase", color: "rgba(255,255,255,0.45)" }}>
              {t.scanner.hint}
            </p>
          </div>
          <div className="scan-stage reveal">
            <span className="corner c-tl">{t.scanner.c_tl}</span>
            <span className="corner c-tr">● live</span>
            <span className="corner c-bl">{t.scanner.c_bl}</span>
            <SolarScanner onLock={setLock} />
          </div>
        </div>
      </div>
    </section>
  );
}

// data-source icons
const FuenteIcons = {
  sat: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M5 13a7 7 0 0 1 6 6"/><path d="M5 17a3 3 0 0 1 2 2"/><rect x="13" y="3" width="8" height="8" rx="1" transform="rotate(45 17 7)"/></svg>,
  map: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/></svg>,
  bolt: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>,
  grid: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>,
  cloud: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/></svg>,
  sun: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>,
  code: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>,
  db: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/></svg>,
};

function Fuentes({ t }) {
  const [scanIdx, setScanIdx] = React.useState(0);
  const nodes = t.fuentes.nodes;
  React.useEffect(() => {
    const id = setInterval(() => setScanIdx((i) => (i + 1) % nodes.length), 1100);
    return () => clearInterval(id);
  }, [nodes.length]);

  return (
    <section className="fuentes" id="fuentes">
      <div className="wrap">
        <div className="sec-head">
          <div className="index-tag">{t.fuentes.index}</div>
          <div>
            <div className="eyebrow">{t.fuentes.eyebrow}</div>
            <h2 className="display h2"><RichText value={t.fuentes.title} /></h2>
          </div>
        </div>
        <p className="body-l f-sub reveal">{t.fuentes.sub}</p>
        <div className="f-live">
          <span className="pulse"></span>
          {t.fuentes.live}
        </div>
        <div className="net-grid reveal">
          {nodes.map((n, i) => (
            <div
              className={"net-node" + (i === scanIdx ? " scan" : "")}
              data-status={n.status}
              key={i}
            >
              <div className="net-top">
                <span className="net-icon">{FuenteIcons[n.icon]}</span>
                <span className={"net-status " + n.status}></span>
              </div>
              <div className="net-name">{n.name}</div>
              <div className="net-meta">
                <span>{n.meta}</span>
                {n.status !== "off" ? (
                  <span className="net-eq"><i></i><i></i><i></i><i></i></span>
                ) : (
                  <span>{t.fuentes.soon}</span>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="roadmap">
          <div className="roadmap-label">{t.fuentes.roadmap_label}</div>
          <div className="roadmap-chips">
            {t.fuentes.roadmap.map((c, i) => <span className="rm-chip" key={i}>{c}</span>)}
          </div>
        </div>
      </div>
    </section>
  );
}

Object.assign(window, { Scanner, Fuentes });
