const __TWEAKS_STYLE = `
  .twk-panel{position:fixed;right:16px;bottom:16px;z-index:2147483646;width:280px;
    max-height:calc(100vh - 32px);display:flex;flex-direction:column;
    transform:scale(var(--dc-inv-zoom,1));transform-origin:bottom right;
    background:rgba(250,249,247,.78);color:#29261b;
    -webkit-backdrop-filter:blur(24px) saturate(160%);backdrop-filter:blur(24px) saturate(160%);
    border:.5px solid rgba(255,255,255,.6);border-radius:14px;
    box-shadow:0 1px 0 rgba(255,255,255,.5) inset,0 12px 40px rgba(0,0,0,.18);
    font:11.5px/1.4 ui-sans-serif,system-ui,-apple-system,sans-serif;overflow:hidden}
  .twk-hd{display:flex;align-items:center;justify-content:space-between;
    padding:10px 8px 10px 14px;cursor:move;user-select:none}
  .twk-hd b{font-size:12px;font-weight:600;letter-spacing:.01em}
  .twk-x{appearance:none;border:0;background:transparent;color:rgba(41,38,27,.55);
    width:22px;height:22px;border-radius:6px;cursor:default;font-size:13px;line-height:1}
  .twk-x:hover{background:rgba(0,0,0,.06);color:#29261b}
  .twk-body{padding:2px 14px 14px;display:flex;flex-direction:column;gap:10px;
    overflow-y:auto;overflow-x:hidden;min-height:0;
    scrollbar-width:thin;scrollbar-color:rgba(0,0,0,.15) transparent}
  .twk-body::-webkit-scrollbar{width:8px}
  .twk-body::-webkit-scrollbar-track{background:transparent;margin:2px}
  .twk-body::-webkit-scrollbar-thumb{background:rgba(0,0,0,.15);border-radius:4px;
    border:2px solid transparent;background-clip:content-box}
  .twk-body::-webkit-scrollbar-thumb:hover{background:rgba(0,0,0,.25);
    border:2px solid transparent;background-clip:content-box}
  .twk-row{display:flex;flex-direction:column;gap:5px}
  .twk-row-h{flex-direction:row;align-items:center;justify-content:space-between;gap:10px}
  .twk-lbl{display:flex;justify-content:space-between;align-items:baseline;
    color:rgba(41,38,27,.72)}
  .twk-lbl>span:first-child{font-weight:500}
  .twk-val{color:rgba(41,38,27,.5);font-variant-numeric:tabular-nums}

  .twk-sect{font-size:10px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;
    color:rgba(41,38,27,.45);padding:10px 0 0}
  .twk-sect:first-child{padding-top:0}

  .twk-field{appearance:none;box-sizing:border-box;width:100%;min-width:0;height:26px;padding:0 8px;
    border:.5px solid rgba(0,0,0,.1);border-radius:7px;
    background:rgba(255,255,255,.6);color:inherit;font:inherit;outline:none}
  .twk-field:focus{border-color:rgba(0,0,0,.25);background:rgba(255,255,255,.85)}
  select.twk-field{padding-right:22px;
    background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'><path fill='rgba(0,0,0,.5)' d='M0 0h10L5 6z'/></svg>");
    background-repeat:no-repeat;background-position:right 8px center}

  .twk-slider{appearance:none;-webkit-appearance:none;width:100%;height:4px;margin:6px 0;
    border-radius:999px;background:rgba(0,0,0,.12);outline:none}
  .twk-slider::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;
    width:14px;height:14px;border-radius:50%;background:#fff;
    border:.5px solid rgba(0,0,0,.12);box-shadow:0 1px 3px rgba(0,0,0,.2);cursor:default}
  .twk-slider::-moz-range-thumb{width:14px;height:14px;border-radius:50%;
    background:#fff;border:.5px solid rgba(0,0,0,.12);box-shadow:0 1px 3px rgba(0,0,0,.2);cursor:default}

  .twk-seg{position:relative;display:flex;padding:2px;border-radius:8px;
    background:rgba(0,0,0,.06);user-select:none}
  .twk-seg-thumb{position:absolute;top:2px;bottom:2px;border-radius:6px;
    background:rgba(255,255,255,.9);box-shadow:0 1px 2px rgba(0,0,0,.12);
    transition:left .15s cubic-bezier(.3,.7,.4,1),width .15s}
  .twk-seg.dragging .twk-seg-thumb{transition:none}
  .twk-seg button{appearance:none;position:relative;z-index:1;flex:1;border:0;
    background:transparent;color:inherit;font:inherit;font-weight:500;min-height:22px;
    border-radius:6px;cursor:default;padding:4px 6px;line-height:1.2;
    overflow-wrap:anywhere}

  .twk-toggle{position:relative;width:32px;height:18px;border:0;border-radius:999px;
    background:rgba(0,0,0,.15);transition:background .15s;cursor:default;padding:0}
  .twk-toggle[data-on="1"]{background:#34c759}
  .twk-toggle i{position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;
    background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .15s}
  .twk-toggle[data-on="1"] i{transform:translateX(14px)}

  .twk-num{display:flex;align-items:center;box-sizing:border-box;min-width:0;height:26px;padding:0 0 0 8px;
    border:.5px solid rgba(0,0,0,.1);border-radius:7px;background:rgba(255,255,255,.6)}
  .twk-num-lbl{font-weight:500;color:rgba(41,38,27,.6);cursor:ew-resize;
    user-select:none;padding-right:8px}
  .twk-num input{flex:1;min-width:0;height:100%;border:0;background:transparent;
    font:inherit;font-variant-numeric:tabular-nums;text-align:right;padding:0 8px 0 0;
    outline:none;color:inherit;-moz-appearance:textfield}
  .twk-num input::-webkit-inner-spin-button,.twk-num input::-webkit-outer-spin-button{
    -webkit-appearance:none;margin:0}
  .twk-num-unit{padding-right:8px;color:rgba(41,38,27,.45)}

  .twk-btn{appearance:none;height:26px;padding:0 12px;border:0;border-radius:7px;
    background:rgba(0,0,0,.78);color:#fff;font:inherit;font-weight:500;cursor:default}
  .twk-btn:hover{background:rgba(0,0,0,.88)}
  .twk-btn.secondary{background:rgba(0,0,0,.06);color:inherit}
  .twk-btn.secondary:hover{background:rgba(0,0,0,.1)}

  .twk-swatch{appearance:none;-webkit-appearance:none;width:56px;height:22px;
    border:.5px solid rgba(0,0,0,.1);border-radius:6px;padding:0;cursor:default;
    background:transparent;flex-shrink:0}
  .twk-swatch::-webkit-color-swatch-wrapper{padding:0}
  .twk-swatch::-webkit-color-swatch{border:0;border-radius:5.5px}
  .twk-swatch::-moz-color-swatch{border:0;border-radius:5.5px}

  .twk-chips{display:flex;gap:6px}
  .twk-chip{position:relative;appearance:none;flex:1;min-width:0;height:46px;
    padding:0;border:0;border-radius:6px;overflow:hidden;cursor:default;
    box-shadow:0 0 0 .5px rgba(0,0,0,.12),0 1px 2px rgba(0,0,0,.06);
    transition:transform .12s cubic-bezier(.3,.7,.4,1),box-shadow .12s}
  .twk-chip:hover{transform:translateY(-1px);
    box-shadow:0 0 0 .5px rgba(0,0,0,.18),0 4px 10px rgba(0,0,0,.12)}
  .twk-chip[data-on="1"]{box-shadow:0 0 0 1.5px rgba(0,0,0,.85),
    0 2px 6px rgba(0,0,0,.15)}
  .twk-chip>span{position:absolute;top:0;bottom:0;right:0;width:34%;
    display:flex;flex-direction:column;box-shadow:-1px 0 0 rgba(0,0,0,.1)}
  .twk-chip>span>i{flex:1;box-shadow:0 -1px 0 rgba(0,0,0,.1)}
  .twk-chip>span>i:first-child{box-shadow:none}
  .twk-chip svg{position:absolute;top:6px;left:6px;width:13px;height:13px;
    filter:drop-shadow(0 1px 1px rgba(0,0,0,.3))}
`;
function useTweaks(defaults) {
  const [values, setValues] = React.useState(defaults);
  const setTweak = React.useCallback((keyOrEdits, val) => {
    const edits = typeof keyOrEdits === "object" && keyOrEdits !== null ? keyOrEdits : { [keyOrEdits]: val };
    setValues((prev) => ({ ...prev, ...edits }));
  }, []);
  return [values, setTweak];
}
function TweaksPanel({ title = "Tweaks", noDeckControls = false, children }) {
  const [open, setOpen] = React.useState(false);
  const dragRef = React.useRef(null);
  const hasDeckStage = React.useMemo(
    () => typeof document !== "undefined" && !!document.querySelector("deck-stage"),
    []
  );
  const [railEnabled, setRailEnabled] = React.useState(
    () => {
      var _a;
      return hasDeckStage && !!((_a = document.querySelector("deck-stage")) == null ? void 0 : _a._railEnabled);
    }
  );
  React.useEffect(() => {
    if (!hasDeckStage || railEnabled) return void 0;
    const onMsg = (e) => {
      if (e.data && e.data.type === "__omelette_rail_enabled") setRailEnabled(true);
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [hasDeckStage, railEnabled]);
  const [railVisible, setRailVisible] = React.useState(() => {
    try {
      return localStorage.getItem("deck-stage.railVisible") !== "0";
    } catch (e) {
      return true;
    }
  });
  const toggleRail = (on) => {
    setRailVisible(on);
    window.postMessage({ type: "__deck_rail_visible", on }, "*");
  };
  const offsetRef = React.useRef({ x: 16, y: 16 });
  const PAD = 16;
  const clampToViewport = React.useCallback(() => {
    const panel = dragRef.current;
    if (!panel) return;
    const w = panel.offsetWidth, h = panel.offsetHeight;
    const maxRight = Math.max(PAD, window.innerWidth - w - PAD);
    const maxBottom = Math.max(PAD, window.innerHeight - h - PAD);
    offsetRef.current = {
      x: Math.min(maxRight, Math.max(PAD, offsetRef.current.x)),
      y: Math.min(maxBottom, Math.max(PAD, offsetRef.current.y))
    };
    panel.style.right = offsetRef.current.x + "px";
    panel.style.bottom = offsetRef.current.y + "px";
  }, []);
  React.useEffect(() => {
    if (!open) return;
    clampToViewport();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", clampToViewport);
      return () => window.removeEventListener("resize", clampToViewport);
    }
    const ro = new ResizeObserver(clampToViewport);
    ro.observe(document.documentElement);
    return () => ro.disconnect();
  }, [open, clampToViewport]);
  React.useEffect(() => {
    const onMsg = (e) => {
      var _a;
      const t = (_a = e == null ? void 0 : e.data) == null ? void 0 : _a.type;
      if (t === "__activate_edit_mode") setOpen(true);
      else if (t === "__deactivate_edit_mode") setOpen(false);
    };
    window.addEventListener("message", onMsg);
    window.parent.postMessage({ type: "__edit_mode_available" }, "*");
    return () => window.removeEventListener("message", onMsg);
  }, []);
  const dismiss = () => {
    setOpen(false);
    window.parent.postMessage({ type: "__edit_mode_dismissed" }, "*");
  };
  const onDragStart = (e) => {
    const panel = dragRef.current;
    if (!panel) return;
    const r = panel.getBoundingClientRect();
    const sx = e.clientX, sy = e.clientY;
    const startRight = window.innerWidth - r.right;
    const startBottom = window.innerHeight - r.bottom;
    const move = (ev) => {
      offsetRef.current = {
        x: startRight - (ev.clientX - sx),
        y: startBottom - (ev.clientY - sy)
      };
      clampToViewport();
    };
    const up = () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  };
  if (!open) return null;
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("style", null, __TWEAKS_STYLE), /* @__PURE__ */ React.createElement(
    "div",
    {
      ref: dragRef,
      className: "twk-panel",
      "data-noncommentable": "",
      style: { right: offsetRef.current.x, bottom: offsetRef.current.y }
    },
    /* @__PURE__ */ React.createElement("div", { className: "twk-hd", onMouseDown: onDragStart }, /* @__PURE__ */ React.createElement("b", null, title), /* @__PURE__ */ React.createElement(
      "button",
      {
        className: "twk-x",
        "aria-label": "Close tweaks",
        onMouseDown: (e) => e.stopPropagation(),
        onClick: dismiss
      },
      "\u2715"
    )),
    /* @__PURE__ */ React.createElement("div", { className: "twk-body" }, children, hasDeckStage && railEnabled && !noDeckControls && /* @__PURE__ */ React.createElement(TweakSection, { label: "Deck" }, /* @__PURE__ */ React.createElement(TweakToggle, { label: "Thumbnail rail", value: railVisible, onChange: toggleRail })))
  ));
}
function TweakSection({ label, children }) {
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "twk-sect" }, label), children);
}
function TweakRow({ label, value, children, inline = false }) {
  return /* @__PURE__ */ React.createElement("div", { className: inline ? "twk-row twk-row-h" : "twk-row" }, /* @__PURE__ */ React.createElement("div", { className: "twk-lbl" }, /* @__PURE__ */ React.createElement("span", null, label), value != null && /* @__PURE__ */ React.createElement("span", { className: "twk-val" }, value)), children);
}
function TweakSlider({ label, value, min = 0, max = 100, step = 1, unit = "", onChange }) {
  return /* @__PURE__ */ React.createElement(TweakRow, { label, value: `${value}${unit}` }, /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "range",
      className: "twk-slider",
      min,
      max,
      step,
      value,
      onChange: (e) => onChange(Number(e.target.value))
    }
  ));
}
function TweakToggle({ label, value, onChange }) {
  return /* @__PURE__ */ React.createElement("div", { className: "twk-row twk-row-h" }, /* @__PURE__ */ React.createElement("div", { className: "twk-lbl" }, /* @__PURE__ */ React.createElement("span", null, label)), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "twk-toggle",
      "data-on": value ? "1" : "0",
      role: "switch",
      "aria-checked": !!value,
      onClick: () => onChange(!value)
    },
    /* @__PURE__ */ React.createElement("i", null)
  ));
}
function TweakRadio({ label, value, options, onChange }) {
  var _a;
  const trackRef = React.useRef(null);
  const [dragging, setDragging] = React.useState(false);
  const valueRef = React.useRef(value);
  valueRef.current = value;
  const labelLen = (o) => String(typeof o === "object" ? o.label : o).length;
  const maxLen = options.reduce((m, o) => Math.max(m, labelLen(o)), 0);
  const fitsAsSegments = maxLen <= ((_a = { 2: 16, 3: 10 }[options.length]) != null ? _a : 0);
  if (!fitsAsSegments) {
    const resolve = (s) => {
      const m = options.find((o) => String(typeof o === "object" ? o.value : o) === s);
      return m === void 0 ? s : typeof m === "object" ? m.value : m;
    };
    return /* @__PURE__ */ React.createElement(
      TweakSelect,
      {
        label,
        value,
        options,
        onChange: (s) => onChange(resolve(s))
      }
    );
  }
  const opts = options.map((o) => typeof o === "object" ? o : { value: o, label: o });
  const idx = Math.max(0, opts.findIndex((o) => o.value === value));
  const n = opts.length;
  const segAt = (clientX) => {
    const r = trackRef.current.getBoundingClientRect();
    const inner = r.width - 4;
    const i = Math.floor((clientX - r.left - 2) / inner * n);
    return opts[Math.max(0, Math.min(n - 1, i))].value;
  };
  const onPointerDown = (e) => {
    setDragging(true);
    const v0 = segAt(e.clientX);
    if (v0 !== valueRef.current) onChange(v0);
    const move = (ev) => {
      if (!trackRef.current) return;
      const v = segAt(ev.clientX);
      if (v !== valueRef.current) onChange(v);
    };
    const up = () => {
      setDragging(false);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  return /* @__PURE__ */ React.createElement(TweakRow, { label }, /* @__PURE__ */ React.createElement(
    "div",
    {
      ref: trackRef,
      role: "radiogroup",
      onPointerDown,
      className: dragging ? "twk-seg dragging" : "twk-seg"
    },
    /* @__PURE__ */ React.createElement(
      "div",
      {
        className: "twk-seg-thumb",
        style: {
          left: `calc(2px + ${idx} * (100% - 4px) / ${n})`,
          width: `calc((100% - 4px) / ${n})`
        }
      }
    ),
    opts.map((o) => /* @__PURE__ */ React.createElement("button", { key: o.value, type: "button", role: "radio", "aria-checked": o.value === value }, o.label))
  ));
}
function TweakSelect({ label, value, options, onChange }) {
  return /* @__PURE__ */ React.createElement(TweakRow, { label }, /* @__PURE__ */ React.createElement("select", { className: "twk-field", value, onChange: (e) => onChange(e.target.value) }, options.map((o) => {
    const v = typeof o === "object" ? o.value : o;
    const l = typeof o === "object" ? o.label : o;
    return /* @__PURE__ */ React.createElement("option", { key: v, value: v }, l);
  })));
}
function TweakText({ label, value, placeholder, onChange }) {
  return /* @__PURE__ */ React.createElement(TweakRow, { label }, /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "twk-field",
      type: "text",
      value,
      placeholder,
      onChange: (e) => onChange(e.target.value)
    }
  ));
}
function TweakNumber({ label, value, min, max, step = 1, unit = "", onChange }) {
  const clamp2 = (n) => {
    if (min != null && n < min) return min;
    if (max != null && n > max) return max;
    return n;
  };
  const startRef = React.useRef({ x: 0, val: 0 });
  const onScrubStart = (e) => {
    e.preventDefault();
    startRef.current = { x: e.clientX, val: value };
    const decimals = (String(step).split(".")[1] || "").length;
    const move = (ev) => {
      const dx = ev.clientX - startRef.current.x;
      const raw = startRef.current.val + dx * step;
      const snapped = Math.round(raw / step) * step;
      onChange(clamp2(Number(snapped.toFixed(decimals))));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  return /* @__PURE__ */ React.createElement("div", { className: "twk-num" }, /* @__PURE__ */ React.createElement("span", { className: "twk-num-lbl", onPointerDown: onScrubStart }, label), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "number",
      value,
      min,
      max,
      step,
      onChange: (e) => onChange(clamp2(Number(e.target.value)))
    }
  ), unit && /* @__PURE__ */ React.createElement("span", { className: "twk-num-unit" }, unit));
}
function __twkIsLight(hex) {
  const h = String(hex).replace("#", "");
  const x = h.length === 3 ? h.replace(/./g, (c) => c + c) : h.padEnd(6, "0");
  const n = parseInt(x.slice(0, 6), 16);
  if (Number.isNaN(n)) return true;
  const r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
  return r * 299 + g * 587 + b * 114 > 148e3;
}
const __TwkCheck = ({ light }) => /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 14 14", "aria-hidden": "true" }, /* @__PURE__ */ React.createElement(
  "path",
  {
    d: "M3 7.2 5.8 10 11 4.2",
    fill: "none",
    strokeWidth: "2.2",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    stroke: light ? "rgba(0,0,0,.78)" : "#fff"
  }
));
function TweakColor({ label, value, options, onChange }) {
  if (!options || !options.length) {
    return /* @__PURE__ */ React.createElement("div", { className: "twk-row twk-row-h" }, /* @__PURE__ */ React.createElement("div", { className: "twk-lbl" }, /* @__PURE__ */ React.createElement("span", null, label)), /* @__PURE__ */ React.createElement(
      "input",
      {
        type: "color",
        className: "twk-swatch",
        value,
        onChange: (e) => onChange(e.target.value)
      }
    ));
  }
  const key = (o) => String(JSON.stringify(o)).toLowerCase();
  const cur = key(value);
  return /* @__PURE__ */ React.createElement(TweakRow, { label }, /* @__PURE__ */ React.createElement("div", { className: "twk-chips", role: "radiogroup" }, options.map((o, i) => {
    const colors = Array.isArray(o) ? o : [o];
    const [hero, ...rest] = colors;
    const sup = rest.slice(0, 4);
    const on = key(o) === cur;
    return /* @__PURE__ */ React.createElement(
      "button",
      {
        key: i,
        type: "button",
        className: "twk-chip",
        role: "radio",
        "aria-checked": on,
        "data-on": on ? "1" : "0",
        "aria-label": colors.join(", "),
        title: colors.join(" \xB7 "),
        style: { background: hero },
        onClick: () => onChange(o)
      },
      sup.length > 0 && /* @__PURE__ */ React.createElement("span", null, sup.map((c, j) => /* @__PURE__ */ React.createElement("i", { key: j, style: { background: c } }))),
      on && /* @__PURE__ */ React.createElement(__TwkCheck, { light: __twkIsLight(hero) })
    );
  })));
}
function TweakButton({ label, onClick, secondary = false }) {
  return /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: secondary ? "twk-btn secondary" : "twk-btn",
      onClick
    },
    label
  );
}
Object.assign(window, {
  useTweaks,
  TweaksPanel,
  TweakSection,
  TweakRow,
  TweakSlider,
  TweakToggle,
  TweakRadio,
  TweakSelect,
  TweakText,
  TweakNumber,
  TweakColor,
  TweakButton
});
const { useState, useEffect, useRef, useMemo, useCallback } = React;
function RichText({ value }) {
  if (typeof value === "string") return value;
  if (!Array.isArray(value)) return null;
  return /* @__PURE__ */ React.createElement(React.Fragment, null, value.map((seg, i) => {
    if (typeof seg === "string") return /* @__PURE__ */ React.createElement(React.Fragment, { key: i }, seg);
    if (seg.it) return /* @__PURE__ */ React.createElement("em", { key: i, className: "accent-it" }, seg.it);
    if (seg.sup) return /* @__PURE__ */ React.createElement("span", { key: i, className: "sup" }, seg.sup);
    return null;
  }));
}
const Icon = {
  arrow: (p) => /* @__PURE__ */ React.createElement("svg", { className: "arrow", width: "14", height: "14", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", ...p }, /* @__PURE__ */ React.createElement("line", { x1: "5", y1: "12", x2: "19", y2: "12" }), /* @__PURE__ */ React.createElement("polyline", { points: "12 5 19 12 12 19" })),
  home: (p) => /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.5", strokeLinecap: "round", strokeLinejoin: "round", ...p }, /* @__PURE__ */ React.createElement("path", { d: "M3 12L12 3l9 9" }), /* @__PURE__ */ React.createElement("path", { d: "M5 10v10h14V10" })),
  factory: (p) => /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.5", strokeLinecap: "round", strokeLinejoin: "round", ...p }, /* @__PURE__ */ React.createElement("path", { d: "M3 21V10l5 3V10l5 3V8l7 4v9z" }), /* @__PURE__ */ React.createElement("line", { x1: "7", y1: "17", x2: "7", y2: "18" }), /* @__PURE__ */ React.createElement("line", { x1: "11", y1: "17", x2: "11", y2: "18" }), /* @__PURE__ */ React.createElement("line", { x1: "15", y1: "17", x2: "15", y2: "18" })),
  tools: (p) => /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.5", strokeLinecap: "round", strokeLinejoin: "round", ...p }, /* @__PURE__ */ React.createElement("path", { d: "M14.7 6.3a4 4 0 105.66 5.66l-1.42 1.41-4.24-4.24z" }), /* @__PURE__ */ React.createElement("path", { d: "M5 19l8-8" }), /* @__PURE__ */ React.createElement("path", { d: "M3 21l4-1 1-4-4 4z" })),
  city: (p) => /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.5", strokeLinecap: "round", strokeLinejoin: "round", ...p }, /* @__PURE__ */ React.createElement("rect", { x: "3", y: "9", width: "7", height: "12" }), /* @__PURE__ */ React.createElement("rect", { x: "10", y: "3", width: "7", height: "18" }), /* @__PURE__ */ React.createElement("rect", { x: "17", y: "13", width: "4", height: "8" }), /* @__PURE__ */ React.createElement("line", { x1: "5", y1: "13", x2: "6", y2: "13" }), /* @__PURE__ */ React.createElement("line", { x1: "5", y1: "17", x2: "6", y2: "17" }), /* @__PURE__ */ React.createElement("line", { x1: "13", y1: "7", x2: "14", y2: "7" }), /* @__PURE__ */ React.createElement("line", { x1: "13", y1: "11", x2: "14", y2: "11" }), /* @__PURE__ */ React.createElement("line", { x1: "13", y1: "15", x2: "14", y2: "15" })),
  upload: (p) => /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.5", strokeLinecap: "round", strokeLinejoin: "round", ...p }, /* @__PURE__ */ React.createElement("path", { d: "M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" }), /* @__PURE__ */ React.createElement("polyline", { points: "17 8 12 3 7 8" }), /* @__PURE__ */ React.createElement("line", { x1: "12", y1: "3", x2: "12", y2: "15" })),
  plus: (p) => /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", ...p }, /* @__PURE__ */ React.createElement("line", { x1: "12", y1: "5", x2: "12", y2: "19" }), /* @__PURE__ */ React.createElement("line", { x1: "5", y1: "12", x2: "19", y2: "12" }))
};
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
function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
function fmtMXN(n) {
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(n);
}
function fmtN(n) {
  return new Intl.NumberFormat("es-MX", { maximumFractionDigits: 0 }).format(n);
}
function estimateSolar({ cp, type, consumo, area, orientacion }) {
  var _a, _b;
  const ghiByFirstDigit = {
    "0": 5.4,
    "1": 5.6,
    "2": 5.8,
    "3": 5.5,
    "4": 5.9,
    "5": 6,
    "6": 5.7,
    "7": 5.4,
    "8": 5.6,
    "9": 5.5
  };
  const ghi = ghiByFirstDigit[(cp || "0")[0]] || 5.6;
  const orient = (_a = { sur: 1, este: 0.91, oeste: 0.91, plano: 0.96 }[orientacion]) != null ? _a : 0.95;
  const consumoBimestralKWh = (_b = { bajo: 350, medio: 950, alto: 2200 }[consumo]) != null ? _b : 950;
  const consumoAnual = consumoBimestralKWh * 6;
  const targetKWh = consumoAnual * 0.9;
  const yieldPerKWp = ghi * 365 * 0.82 * orient;
  let kWp = targetKWh / yieldPerKWp;
  const areaNum = parseFloat(area) || 40;
  const maxKWp = areaNum / 6;
  kWp = Math.min(kWp, maxKWp);
  kWp = clamp(kWp, 1.1, 200);
  const kwhYear = Math.round(kWp * yieldPerKWp);
  const panels = Math.ceil(kWp * 1e3 / 550);
  const cfePrice = consumo === "alto" ? 5.6 : type === "industria" ? 4.2 : type === "negocio" ? 3.9 : 1.9;
  const mxnSaved = Math.round(kwhYear * cfePrice);
  const capex = kWp * 17500;
  const paybackMonths = Math.round(capex / mxnSaved * 12);
  return {
    kwhYear,
    mxnSaved,
    paybackMonths,
    panels,
    kWp: kWp.toFixed(1),
    capex: Math.round(capex),
    cfePrice: cfePrice.toFixed(2)
  };
}
Object.assign(window, { RichText, Icon, useReveal, clamp, fmtMXN, fmtN, estimateSolar });
const { useState: useS2, useEffect: useE2, useRef: useR2 } = React;
function _hexToRgb(hex) {
  const h = (hex || "").trim().replace("#", "");
  if (h.length === 3) return `${parseInt(h[0] + h[0], 16)},${parseInt(h[1] + h[1], 16)},${parseInt(h[2] + h[2], 16)}`;
  if (h.length >= 6) return `${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)}`;
  return "242,183,1";
}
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
      const s = cs.getPropertyValue("--accent");
      if (s) SIG = _hexToRgb(s);
      const h = cs.getPropertyValue("--hot");
      if (h) HOT = _hexToRgb(h);
    };
    readColors();
    const mo = new MutationObserver(readColors);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
    const moRoot = new MutationObserver(readColors);
    const sxRoot = canvas.closest(".sx-landing");
    if (sxRoot) moRoot.observe(sxRoot, { attributes: true, attributeFilter: ["data-palette"] });
    const COLONIAS = ["DEL VALLE", "ROMA", "N\xC1POLES", "NARVARTE", "PORTALES", "ESCAND\xD3N", "CONDESA", "DOCTORES"];
    const TARGETS = [];
    const rnd = (a, b) => a + Math.random() * (b - a);
    const mkTarget = (r, theta) => ({
      r,
      theta,
      optimo: Math.random() < 0.16,
      size: rnd(1.2, 2.6),
      glow: 0,
      prox: 0,
      id: 1e3 + Math.floor(Math.random() * 8999),
      col: COLONIAS[Math.floor(Math.random() * COLONIAS.length)],
      m2: Math.floor(rnd(28, 320)),
      kwp: rnd(2.4, 48),
      azi: Math.floor(rnd(95, 265)),
      drift: rnd(-16e-5, 16e-5)
    });
    for (let i = 0; i < 58; i++) TARGETS.push(mkTarget(Math.pow(Math.random(), 0.62) * 0.9 + 0.06, Math.random() * Math.PI * 2));
    for (let c = 0; c < 3; c++) {
      const cr = rnd(0.22, 0.8), ct = Math.random() * Math.PI * 2;
      const n = 6 + Math.random() * 6 | 0;
      for (let i = 0; i < n; i++) TARGETS.push(mkTarget(Math.min(0.95, Math.max(0.08, cr + rnd(-0.08, 0.08))), ct + rnd(-0.28, 0.28)));
    }
    let W = 0, H = 0, cx0 = 0, cy0 = 0, R = 0;
    const resize = () => {
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx0 = W / 2;
      cy0 = H / 2;
      R = Math.min(W, H) * 0.42;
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
    const onMove = (e) => {
      const p = toLocal(e);
      mx = p.x;
      my = p.y;
      hasMouse = true;
      hintAlpha = 0;
    };
    const onLeave = () => {
      hasMouse = false;
    };
    const onPing = (e) => {
      const p = toLocal(e);
      pings.push({ x: p.x, y: p.y, r: 0, life: 1 });
      if (pings.length > 4) pings.shift();
      hintAlpha = 0;
    };
    canvas.addEventListener("mousemove", onMove);
    canvas.addEventListener("mouseleave", onLeave);
    canvas.addEventListener("mousedown", onPing);
    canvas.addEventListener("touchstart", (e) => {
      onMove(e);
      onPing(e);
    }, { passive: true });
    canvas.addEventListener("touchmove", (e) => {
      onMove(e);
    }, { passive: true });
    let sweep = -Math.PI / 2;
    const SWEEP_SPEED = reduce ? 0 : 0.0145;
    const arc = Math.PI / 3;
    const norm = (a) => {
      let x = a % (Math.PI * 2);
      if (x < 0) x += Math.PI * 2;
      return x;
    };
    let cx = cx0, cy = cy0, frame = 0, detected = 142, lastLockId = null;
    const tick = () => {
      if (!mounted) return;
      frame++;
      const targetCx = hasMouse ? cx0 + (mx - cx0) * 0.05 : cx0;
      const targetCy = hasMouse ? cy0 + (my - cy0) * 0.05 : cy0;
      cx += (targetCx - cx) * 0.06;
      cy += (targetCy - cy) * 0.06;
      pmx += (mx - pmx) * 0.2;
      pmy += (my - pmy) * 0.2;
      ctx.fillStyle = "rgba(10,8,5,0.22)";
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.strokeStyle = `rgba(${SIG},0.07)`;
      ctx.lineWidth = 1;
      for (let i = 1; i <= 5; i++) {
        ctx.beginPath();
        ctx.arc(cx, cy, R * (i / 5), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx - R, cy);
      ctx.lineTo(cx + R, cy);
      ctx.moveTo(cx, cy - R);
      ctx.lineTo(cx, cy + R);
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
        ctx.stroke();
      }
      ctx.strokeStyle = `rgba(${SIG},0.2)`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.save();
      ctx.translate(cx, cy);
      for (let i = 0; i < 72; i++) {
        const a = i / 72 * Math.PI * 2;
        const len = i % 6 === 0 ? 9 : 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * R, Math.sin(a) * R);
        ctx.lineTo(Math.cos(a) * (R + len), Math.sin(a) * (R + len));
        ctx.stroke();
      }
      ctx.restore();
      ctx.restore();
      if (!reduce) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(sweep);
        const g = ctx.createLinearGradient(0, 0, R, 0);
        g.addColorStop(0, `rgba(${SIG},0.32)`);
        g.addColorStop(1, `rgba(${SIG},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, R, -arc, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = `rgba(${SIG},0.9)`;
        ctx.lineWidth = 1.5;
        ctx.shadowColor = `rgba(${SIG},0.7)`;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(R, 0);
        ctx.stroke();
        ctx.restore();
      }
      for (let i = pings.length - 1; i >= 0; i--) {
        const p = pings[i];
        p.r += 7;
        p.life -= 0.018;
        if (p.life <= 0) {
          pings.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.strokeStyle = `rgba(${SIG},${p.life * 0.5})`;
        ctx.lineWidth = 2;
        ctx.shadowColor = `rgba(${SIG},${p.life * 0.6})`;
        ctx.shadowBlur = 16;
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
      const sweepN = norm(sweep);
      let lock = null, lockDist = 56;
      TARGETS.forEach((t) => {
        if (!reduce) t.theta += t.drift;
        const x = cx + Math.cos(t.theta) * R * t.r;
        const y = cy + Math.sin(t.theta) * R * t.r;
        t._x = x;
        t._y = y;
        if (!reduce) {
          let d = sweepN - norm(t.theta);
          if (d < 0) d += Math.PI * 2;
          if (d < arc) t.glow = Math.max(t.glow, 1 - d / arc);
          else t.glow = Math.max(0, t.glow - 0.014);
        } else t.glow = 0.5;
        pings.forEach((p) => {
          const dd = Math.hypot(x - p.x, y - p.y);
          if (Math.abs(dd - p.r) < 14) t.glow = Math.max(t.glow, p.life);
        });
        if (hasMouse) {
          const md = Math.hypot(x - pmx, y - pmy);
          t.prox = Math.max(0, 1 - md / 90);
          if (md < lockDist) {
            lockDist = md;
            lock = t;
          }
        } else t.prox = Math.max(0, t.prox - 0.04);
      });
      if (hasMouse) {
        TARGETS.forEach((t) => {
          if (t.prox > 0.02) {
            ctx.beginPath();
            ctx.strokeStyle = `rgba(${SIG},${t.prox * 0.3})`;
            ctx.lineWidth = 0.6;
            ctx.moveTo(t._x, t._y);
            ctx.lineTo(pmx, pmy);
            ctx.stroke();
          }
        });
      }
      TARGETS.forEach((t) => {
        const col = t.optimo ? SIG : SIG;
        const lit = Math.max(t.glow, t.prox * 0.85);
        const a = 0.16 + lit * 0.84;
        ctx.save();
        ctx.translate(t._x, t._y);
        ctx.rotate(t.theta * 0.5);
        ctx.fillStyle = `rgba(${t.optimo ? SIG : col},${a})`;
        ctx.shadowColor = `rgba(${col},${lit * 0.85})`;
        ctx.shadowBlur = lit * 16;
        const s = t.size + lit * 1.6;
        ctx.fillRect(-s, -s * 0.7, s * 2, s * 1.4);
        ctx.shadowBlur = 0;
        ctx.restore();
        if (t.optimo && lit > 0.35) {
          ctx.beginPath();
          ctx.strokeStyle = `rgba(${SIG},${lit * 0.5})`;
          ctx.lineWidth = 1;
          ctx.arc(t._x, t._y, t.size + 4 + (1 - lit) * 10, 0, Math.PI * 2);
          ctx.stroke();
        }
      });
      ctx.beginPath();
      ctx.fillStyle = `rgba(${SIG},0.9)`;
      ctx.shadowColor = `rgba(${SIG},0.8)`;
      ctx.shadowBlur = 18 + Math.sin(frame * 0.08) * 6;
      ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.strokeStyle = `rgba(${SIG},${0.4 + Math.sin(frame * 0.08) * 0.2})`;
      ctx.lineWidth = 1;
      ctx.arc(cx, cy, 7, 0, Math.PI * 2);
      ctx.stroke();
      if (hasMouse) {
        ctx.save();
        ctx.strokeStyle = `rgba(${SIG},0.55)`;
        ctx.lineWidth = 1;
        const rr = 11, b = 6;
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
          ctx.beginPath();
          ctx.moveTo(pmx + sx * rr, pmy + sy * rr - sy * b);
          ctx.lineTo(pmx + sx * rr, pmy + sy * rr);
          ctx.lineTo(pmx + sx * rr - sx * b, pmy + sy * rr);
          ctx.stroke();
        });
        ctx.restore();
      }
      if (lock && hasMouse) {
        const x = lock._x, y = lock._y;
        ctx.save();
        ctx.strokeStyle = `rgba(${SIG},0.9)`;
        ctx.lineWidth = 1.2;
        const s = 9 + Math.sin(frame * 0.2) * 1.5;
        ctx.strokeRect(x - s, y - s, s * 2, s * 2);
        ctx.beginPath();
        ctx.arc(x, y, s * 1.7, 0, Math.PI * 2);
        ctx.setLineDash([3, 4]);
        ctx.strokeStyle = `rgba(${SIG},0.5)`;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      if (onLock) {
        const id = lock && hasMouse ? lock.id : null;
        if (id !== lastLockId) {
          lastLockId = id;
          onLock(lock && hasMouse ? { id: lock.id, col: lock.col, m2: lock.m2, kwp: lock.kwp.toFixed(1), azi: lock.azi, optimo: lock.optimo } : null);
        }
      }
      if (frame % 10 === 0) detected += Math.floor(Math.random() * 2);
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.font = "10px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      const label = lock && hasMouse ? `\u25B8 TECHO #${lock.id} \xB7 ${lock.col} \xB7 ${lock.kwp.toFixed(1)} kWp` : `${detected.toLocaleString("es-MX")} techos detectados / 1 colonia`;
      ctx.fillText(label, W / 2, H - 16);
      ctx.textAlign = "left";
      if (hintAlpha > 0.01 && !reduce) {
        ctx.fillStyle = `rgba(${SIG},${hintAlpha * 0.5})`;
        ctx.font = "9px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillText("MUEVE EL CURSOR \xB7 CLICK PARA ESCANEAR", W / 2, 24);
        ctx.textAlign = "left";
      }
      sweep += SWEEP_SPEED;
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      mounted = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      mo.disconnect();
      moRoot.disconnect();
      canvas.removeEventListener("mousemove", onMove);
      canvas.removeEventListener("mouseleave", onLeave);
      canvas.removeEventListener("mousedown", onPing);
    };
  }, []);
  return /* @__PURE__ */ React.createElement("canvas", { ref, "aria-hidden": "true" });
}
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
    const readColors = () => {
      const cs = getComputedStyle(canvas);
      const s = cs.getPropertyValue("--accent");
      if (s) SIG = _hexToRgb(s);
    };
    readColors();
    const mo = new MutationObserver(readColors);
    const sxRoot = canvas.closest(".sx-landing");
    if (sxRoot) mo.observe(sxRoot, { attributes: true, attributeFilter: ["data-palette"] });
    const N = 120;
    const PAD = { t: 14, b: 14 };
    const gen = () => {
      const arr = [];
      const ph1 = Math.random() * 6, ph2 = Math.random() * 6;
      for (let i = 0; i < N; i++) {
        const base = 0.5 + Math.sin(i * 0.16 + ph1) * 0.2 + Math.sin(i * 0.41 + ph2) * 0.08;
        arr.push(Math.max(0.06, Math.min(0.94, base + (Math.random() - 0.5) * 0.07)));
      }
      return arr;
    };
    let pts = gen();
    let W = 0, H = 0;
    const resize = () => {
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const xAt = (i) => i / (N - 1) * W;
    const yAt = (v) => PAD.t + (1 - v) * (H - PAD.t - PAD.b);
    let progress = 0;
    const SWEEP = reduce ? 1 : 42e-4;
    let hold = 0, frame = 0;
    const tick = () => {
      if (!mounted) return;
      frame++;
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = "rgba(255,255,255,0.05)";
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 4]);
      for (let k = 1; k <= 3; k++) {
        const y = PAD.t + k / 4 * (H - PAD.t - PAD.b);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      const penIdxF = progress * (N - 1), penIdx = Math.floor(penIdxF), frac = penIdxF - penIdx, penX = progress * W;
      const v0 = pts[Math.min(penIdx, N - 1)], v1 = pts[Math.min(penIdx + 1, N - 1)], penV = v0 + (v1 - v0) * frac, penY = yAt(penV);
      const buildTo = (n, fx, fy) => {
        ctx.beginPath();
        ctx.moveTo(xAt(0), yAt(pts[0]));
        for (let i = 1; i <= n; i++) ctx.lineTo(xAt(i), yAt(pts[i]));
        if (fx != null) ctx.lineTo(fx, fy);
      };
      const grad = ctx.createLinearGradient(0, PAD.t, 0, H - PAD.b);
      grad.addColorStop(0, `rgba(${SIG},0.34)`);
      grad.addColorStop(1, `rgba(${SIG},0)`);
      ctx.fillStyle = grad;
      buildTo(penIdx, penX, penY);
      ctx.lineTo(penX, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = `rgba(${SIG},0.95)`;
      ctx.lineWidth = 1.8;
      ctx.lineJoin = "round";
      ctx.shadowColor = `rgba(${SIG},0.55)`;
      ctx.shadowBlur = 8;
      buildTo(penIdx, penX, penY);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = `rgba(${SIG},0.85)`;
      for (let i = 0; i <= penIdx; i += 12) {
        ctx.beginPath();
        ctx.arc(xAt(i), yAt(pts[i]), 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      if (progress < 1) {
        ctx.strokeStyle = `rgba(${SIG},0.25)`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(penX, PAD.t - 6);
        ctx.lineTo(penX, H - PAD.b + 6);
        ctx.stroke();
        ctx.beginPath();
        ctx.fillStyle = `rgba(${SIG},1)`;
        ctx.shadowColor = `rgba(${SIG},0.95)`;
        ctx.shadowBlur = 16 + Math.sin(frame * 0.3) * 5;
        ctx.arc(penX, penY, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        const val = Math.round(180 + penV * 220);
        const txt = `${val} kWh`;
        ctx.font = "600 11px 'JetBrains Mono', monospace";
        const tw = ctx.measureText(txt).width;
        const left = penX > W - tw - 30, bx = left ? penX - tw - 20 : penX + 12, by = Math.max(PAD.t + 2, penY - 22);
        ctx.fillStyle = "rgba(10,8,5,0.9)";
        ctx.fillRect(bx - 5, by - 1, tw + 16, 18);
        ctx.strokeStyle = `rgba(${SIG},0.4)`;
        ctx.lineWidth = 1;
        ctx.strokeRect(bx - 5, by - 1, tw + 16, 18);
        ctx.fillStyle = `rgb(${SIG})`;
        ctx.beginPath();
        ctx.arc(bx + 1, by + 8, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillText(txt, bx + 7, by + 12);
      }
      if (progress < 1) progress = Math.min(1, progress + SWEEP);
      else {
        hold++;
        if (hold > 90 && !reduce) {
          hold = 0;
          progress = 0;
          pts = gen();
        }
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      mounted = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      mo.disconnect();
    };
  }, []);
  return /* @__PURE__ */ React.createElement("canvas", { ref, style: { position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" } });
}
function AnimatedCount({ to, duration = 1500, decimals = 0, suffix = "", prefix = "" }) {
  const ref = useR2(null);
  const [v, setV] = useS2(0);
  const [seen, setSeen] = useS2(false);
  useE2(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      });
    }, { threshold: 0.4 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  useE2(() => {
    if (!seen) return;
    let raf;
    const start = performance.now();
    const target = parseFloat(to);
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const e = 1 - Math.pow(1 - t, 3);
      setV(target * e);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [seen, to, duration]);
  const formatted = decimals > 0 ? v.toFixed(decimals) : Math.round(v).toLocaleString("es-MX");
  return /* @__PURE__ */ React.createElement("span", { ref, className: "countup" }, prefix, formatted, suffix);
}
function ScrollProgress() {
  const [p, setP] = useS2(0);
  useE2(() => {
    const handler = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setP(max > 0 ? Math.min(1, window.scrollY / max) : 0);
    };
    handler();
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, []);
  return /* @__PURE__ */ React.createElement("div", { className: "sx-scroll-progress" }, /* @__PURE__ */ React.createElement("i", { style: { width: `${p * 100}%` } }));
}
function SideDots({ sections }) {
  const [active, setActive] = useS2(0);
  useE2(() => {
    const handler = () => {
      const mid = window.scrollY + window.innerHeight * 0.4;
      let idx = 0;
      sections.forEach((s, i) => {
        const el = document.getElementById(s.id);
        if (el && el.offsetTop <= mid) idx = i;
      });
      setActive(idx);
    };
    handler();
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, [sections]);
  return /* @__PURE__ */ React.createElement("div", { className: "sx-side-dots" }, sections.map((s, i) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: s.id,
      className: i === active ? "active" : "",
      onClick: () => {
        const el = document.getElementById(s.id);
        if (el) window.scrollTo({ top: el.offsetTop - 40, behavior: "smooth" });
      },
      "aria-label": s.label
    },
    /* @__PURE__ */ React.createElement("span", { className: "tip" }, s.label)
  )));
}
Object.assign(window, { SolarScanner, SolarLiveChart, AnimatedCount, ScrollProgress, SideDots });
function Nav({ t, lang, setLang, onOpenLead }) {
  return /* @__PURE__ */ React.createElement("nav", { className: "lp-nav" }, /* @__PURE__ */ React.createElement("a", { href: "#top", className: "logo" }, /* @__PURE__ */ React.createElement("span", { className: "glyph", "aria-hidden": "true" }), "Solarscan", /* @__PURE__ */ React.createElement("span", { style: { color: "var(--accent-3)" } }, "."), "mx"), /* @__PURE__ */ React.createElement("ul", { className: "links", style: { listStyle: "none", margin: 0, padding: 0 } }, /* @__PURE__ */ React.createElement("li", null, /* @__PURE__ */ React.createElement("a", { href: "#producto" }, t.nav.product)), /* @__PURE__ */ React.createElement("li", null, /* @__PURE__ */ React.createElement("a", { href: "#como" }, t.nav.how)), /* @__PURE__ */ React.createElement("li", null, /* @__PURE__ */ React.createElement("a", { href: "#planes" }, t.nav.planes)), /* @__PURE__ */ React.createElement("li", null, /* @__PURE__ */ React.createElement("a", { href: "#api" }, t.nav.api))), /* @__PURE__ */ React.createElement("div", { className: "nav-actions" }, /* @__PURE__ */ React.createElement("div", { className: "lang", role: "group", "aria-label": "Language" }, /* @__PURE__ */ React.createElement("button", { className: lang === "es" ? "is-active" : "", onClick: () => setLang("es") }, "ES"), /* @__PURE__ */ React.createElement("span", { style: { opacity: 0.35 } }, "/"), /* @__PURE__ */ React.createElement("button", { className: lang === "en" ? "is-active" : "", onClick: () => setLang("en") }, "EN")), /* @__PURE__ */ React.createElement("a", { href: "#cta", className: "cta", onClick: (e) => {
    e.preventDefault();
    onOpenLead();
  } }, t.nav.cta)));
}
function Hero({ t }) {
  const sources = ["/landing/videos/hero-1.mp4", "/landing/videos/hero-2.mp4", "/landing/videos/hero-3.mp4"];
  const [active, setActive] = React.useState(0);
  const refs = React.useRef([]);
  React.useEffect(() => {
    const id = setInterval(() => setActive((a) => (a + 1) % sources.length), 9e3);
    return () => clearInterval(id);
  }, []);
  React.useEffect(() => {
    const v = refs.current[active];
    if (v) {
      try {
        v.currentTime = 0;
        v.play().catch(() => {
        });
      } catch (e) {
      }
    }
  }, [active]);
  return /* @__PURE__ */ React.createElement("header", { className: "hero", id: "top" }, /* @__PURE__ */ React.createElement("div", { className: "video" }, /* @__PURE__ */ React.createElement("div", { className: "placeholder" }), sources.map((s, i) => /* @__PURE__ */ React.createElement(
    "video",
    {
      key: i,
      ref: (el) => refs.current[i] = el,
      className: i === active ? "is-active" : "",
      src: s,
      poster: i === 0 ? "/landing/videos/hero-1-poster.jpg" : void 0,
      muted: true,
      loop: true,
      playsInline: true,
      autoPlay: i === 0,
      preload: i === 0 ? "auto" : "none"
    }
  ))), /* @__PURE__ */ React.createElement("div", { className: "scanline" }), /* @__PURE__ */ React.createElement("div", { className: "sweep-line" }), /* @__PURE__ */ React.createElement("div", { className: "hud hud-tl" }, t.hero.hud_tl), /* @__PURE__ */ React.createElement("div", { className: "hud hud-tr" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("span", { className: "dot" }), t.hero.hud_tr[0]), /* @__PURE__ */ React.createElement("div", { style: { marginTop: 4 } }, t.hero.hud_tr[1])), /* @__PURE__ */ React.createElement("div", { className: "hud hud-bl" }, /* @__PURE__ */ React.createElement("span", { className: "dot" }), t.hero.hud_bl), /* @__PURE__ */ React.createElement("div", { className: "hud hud-br" }, t.hero.hud_br), /* @__PURE__ */ React.createElement("div", { className: "hero-content" }, /* @__PURE__ */ React.createElement("div", { className: "wrap" }, /* @__PURE__ */ React.createElement("div", { className: "eyebrow reveal", style: { color: "rgba(255,255,255,0.65)" } }, t.hero.tag), /* @__PURE__ */ React.createElement("h1", { className: "display h1 reveal", "data-delay": "1", style: { marginTop: 18 } }, /* @__PURE__ */ React.createElement(RichText, { value: t.hero.title })), /* @__PURE__ */ React.createElement("p", { className: "lede reveal", "data-delay": "2" }, /* @__PURE__ */ React.createElement(RichText, { value: t.hero.lede })), /* @__PURE__ */ React.createElement("div", { className: "actions reveal", "data-delay": "3" }, /* @__PURE__ */ React.createElement("a", { href: "/estimar", className: "btn btn-primary" }, t.hero.cta_primary, " ", /* @__PURE__ */ React.createElement(Icon.arrow, null)), /* @__PURE__ */ React.createElement("a", { href: "#escaner", className: "btn btn-ghost" }, t.hero.cta_ghost)))));
}
function Marquee({ items }) {
  const all = [...items, ...items];
  return /* @__PURE__ */ React.createElement("div", { className: "marquee" }, /* @__PURE__ */ React.createElement("div", { className: "marquee-track" }, all.map((it, i) => /* @__PURE__ */ React.createElement("span", { key: i }, it, /* @__PURE__ */ React.createElement("span", { className: "sep", "aria-hidden": "true" })))));
}
function BigStat({ t }) {
  return /* @__PURE__ */ React.createElement("section", { className: "bigstat" }, /* @__PURE__ */ React.createElement("div", { className: "wrap" }, /* @__PURE__ */ React.createElement("div", { className: "eyebrow reveal" }, t.bigstat.eyebrow), /* @__PURE__ */ React.createElement("div", { className: "num reveal", "data-delay": "1", style: { marginTop: 18 } }, /* @__PURE__ */ React.createElement(AnimatedCount, { to: t.bigstat.num[0] }), /* @__PURE__ */ React.createElement("span", { className: "sup" }, t.bigstat.num[1].sup)), /* @__PURE__ */ React.createElement("div", { className: "meta" }, /* @__PURE__ */ React.createElement("span", { className: "eyebrow eyebrow--muted" }, "II \xB7 Brecha"), /* @__PURE__ */ React.createElement("h3", { className: "h3", style: { margin: 0, maxWidth: "22ch" } }, /* @__PURE__ */ React.createElement(RichText, { value: t.bigstat.title })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("p", { className: "reveal" }, t.bigstat.p1), /* @__PURE__ */ React.createElement("p", { className: "reveal", "data-delay": "1", style: { marginTop: 14 } }, t.bigstat.p2)))));
}
function How({ t }) {
  return /* @__PURE__ */ React.createElement("section", { className: "how", id: "como" }, /* @__PURE__ */ React.createElement("div", { className: "wrap" }, /* @__PURE__ */ React.createElement("div", { className: "sec-head" }, /* @__PURE__ */ React.createElement("div", { className: "index-tag" }, t.how.index), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "eyebrow" }, t.how.eyebrow), /* @__PURE__ */ React.createElement("h2", { className: "display h2" }, /* @__PURE__ */ React.createElement(RichText, { value: t.how.title })))), /* @__PURE__ */ React.createElement("p", { className: "body-l reveal", style: { color: "rgba(255,255,255,0.7)", maxWidth: "60ch", marginTop: -40, marginBottom: 0 } }, t.how.sub), /* @__PURE__ */ React.createElement("div", { className: "steps" }, t.how.steps.map((s, i) => /* @__PURE__ */ React.createElement("article", { className: "step reveal", key: i, "data-delay": String(i + 1) }, /* @__PURE__ */ React.createElement("div", { className: "num" }, s.num, " \xB7 ", s.tag), /* @__PURE__ */ React.createElement("h3", null, /* @__PURE__ */ React.createElement(RichText, { value: s.title })), /* @__PURE__ */ React.createElement("p", null, s.desc), /* @__PURE__ */ React.createElement("div", { className: "visual" }, /* @__PURE__ */ React.createElement(StepDiagram, { idx: i })))))));
}
function StepDiagram({ idx }) {
  if (idx === 0) {
    return /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 300 180", style: { width: "100%", height: "100%", display: "block" } }, /* @__PURE__ */ React.createElement("defs", null, /* @__PURE__ */ React.createElement("pattern", { id: "hexG", width: "20", height: "22", patternUnits: "userSpaceOnUse" }, /* @__PURE__ */ React.createElement("path", { d: "M10 0 L20 6 L20 16 L10 22 L0 16 L0 6 Z", fill: "none", stroke: "rgba(255,255,255,0.08)" }))), /* @__PURE__ */ React.createElement("rect", { width: "300", height: "180", fill: "url(#hexG)" }), /* @__PURE__ */ React.createElement("polygon", { points: "80,50 200,40 230,90 220,140 70,135", fill: "rgba(242,183,1,0.18)", stroke: "#F2B701", strokeWidth: "1.5" }), /* @__PURE__ */ React.createElement("polygon", { points: "80,50 200,40 230,90 220,140 70,135", fill: "none", stroke: "#FFE074", strokeWidth: "0.5", strokeDasharray: "2 3" }), /* @__PURE__ */ React.createElement("circle", { cx: "80", cy: "50", r: "3", fill: "#F2B701" }), /* @__PURE__ */ React.createElement("circle", { cx: "200", cy: "40", r: "3", fill: "#F2B701" }), /* @__PURE__ */ React.createElement("circle", { cx: "230", cy: "90", r: "3", fill: "#F2B701" }), /* @__PURE__ */ React.createElement("circle", { cx: "220", cy: "140", r: "3", fill: "#F2B701" }), /* @__PURE__ */ React.createElement("circle", { cx: "70", cy: "135", r: "3", fill: "#F2B701" }), /* @__PURE__ */ React.createElement("text", { x: "240", y: "65", fontFamily: "JetBrains Mono, monospace", fontSize: "9", fill: "rgba(255,255,255,0.65)" }, "azim 184\xB0"), /* @__PURE__ */ React.createElement("text", { x: "240", y: "80", fontFamily: "JetBrains Mono, monospace", fontSize: "9", fill: "rgba(255,255,255,0.65)" }, "tilt 8\xB0"), /* @__PURE__ */ React.createElement("text", { x: "240", y: "95", fontFamily: "JetBrains Mono, monospace", fontSize: "9", fill: "rgba(255,255,255,0.65)" }, "62 m\xB2"));
  }
  if (idx === 1) {
    return /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 300 180", style: { width: "100%", height: "100%", display: "block" } }, Array.from({ length: 48 }).map((_, i) => {
      const h = 20 + Math.abs(Math.sin(i / 48 * Math.PI * 4)) * 110 + Math.random() * 0;
      return /* @__PURE__ */ React.createElement("rect", { key: i, x: 10 + i * 6, y: 170 - h, width: "3.5", height: h, fill: i % 2 ? "#F2B701" : "#E89512", opacity: 0.5 + i % 7 * 0.05 });
    }), /* @__PURE__ */ React.createElement("line", { x1: "10", y1: "170", x2: "300", y2: "170", stroke: "rgba(255,255,255,0.2)" }), /* @__PURE__ */ React.createElement("text", { x: "10", y: "20", fontFamily: "JetBrains Mono, monospace", fontSize: "9", fill: "rgba(255,255,255,0.65)" }, "GHI W/m\xB2 \xB7 8760 hr"));
  }
  if (idx === 2) {
    const months = [220, 240, 290, 310, 330, 340, 320, 320, 290, 260, 230, 210];
    return /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 300 180", style: { width: "100%", height: "100%", display: "block" } }, months.map((v, i) => /* @__PURE__ */ React.createElement("rect", { key: i, x: 20 + i * 22, y: 170 - v / 2.4, width: "14", height: v / 2.4, fill: "#F2B701", opacity: 0.85 })), /* @__PURE__ */ React.createElement("line", { x1: "20", y1: "170", x2: "284", y2: "170", stroke: "rgba(255,255,255,0.2)" }), /* @__PURE__ */ React.createElement("text", { x: "20", y: "20", fontFamily: "JetBrains Mono, monospace", fontSize: "9", fill: "rgba(255,255,255,0.65)" }, "kWh / mes \xB7 pvlib output"), /* @__PURE__ */ React.createElement("text", { x: "248", y: "170", fontFamily: "JetBrains Mono, monospace", fontSize: "9", fill: "rgba(255,255,255,0.55)", textAnchor: "end" }, "Dic"), /* @__PURE__ */ React.createElement("text", { x: "20", y: "170", fontFamily: "JetBrains Mono, monospace", fontSize: "9", fill: "rgba(255,255,255,0.55)" }, "Ene"));
  }
  return /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 300 180", style: { width: "100%", height: "100%", display: "block" } }, /* @__PURE__ */ React.createElement("line", { x1: "20", y1: "100", x2: "280", y2: "100", stroke: "rgba(255,255,255,0.25)", strokeDasharray: "3 3" }), /* @__PURE__ */ React.createElement("path", { d: "M20 145 Q 100 130 160 100 T 280 30", fill: "none", stroke: "#F2B701", strokeWidth: "2" }), /* @__PURE__ */ React.createElement("circle", { cx: "160", cy: "100", r: "5", fill: "#F2B701" }), /* @__PURE__ */ React.createElement("line", { x1: "160", y1: "100", x2: "160", y2: "170", stroke: "#F2B701", strokeDasharray: "2 3", opacity: "0.5" }), /* @__PURE__ */ React.createElement("text", { x: "160", y: "160", fontFamily: "JetBrains Mono, monospace", fontSize: "9", fill: "#FFE074", textAnchor: "middle" }, "payback \xB7 mes 23"), /* @__PURE__ */ React.createElement("text", { x: "20", y: "20", fontFamily: "JetBrains Mono, monospace", fontSize: "9", fill: "rgba(255,255,255,0.65)" }, "MXN acumulado \xB7 tarifa CFE 1D"), /* @__PURE__ */ React.createElement("text", { x: "280", y: "40", fontFamily: "JetBrains Mono, monospace", fontSize: "9", fill: "#FFE074", textAnchor: "end" }, "+$184k @ 10yr"));
}
Object.assign(window, { Nav, Hero, Marquee, BigStat, How });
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
  return /* @__PURE__ */ React.createElement("section", { className: "calc", id: "calc" }, /* @__PURE__ */ React.createElement("div", { className: "wrap" }, /* @__PURE__ */ React.createElement("div", { className: "sec-head" }, /* @__PURE__ */ React.createElement("div", { className: "index-tag" }, t.calc.index), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "eyebrow" }, t.calc.eyebrow), /* @__PURE__ */ React.createElement("h2", { className: "display h2" }, /* @__PURE__ */ React.createElement(RichText, { value: t.calc.title })))), /* @__PURE__ */ React.createElement("p", { className: "body-l reveal", style: { maxWidth: "60ch", marginTop: -40, marginBottom: 48 } }, t.calc.sub), /* @__PURE__ */ React.createElement("div", { className: "calc-shell reveal" }, /* @__PURE__ */ React.createElement("div", { className: "calc-form" }, /* @__PURE__ */ React.createElement("div", { className: "form-eyebrow" }, /* @__PURE__ */ React.createElement("span", { className: "dot" }), /* @__PURE__ */ React.createElement("span", { className: "eyebrow" }, t.calc.eyebrow)), /* @__PURE__ */ React.createElement("h3", null, /* @__PURE__ */ React.createElement(RichText, { value: t.calc.form_title })), /* @__PURE__ */ React.createElement("p", { className: "sub" }, t.calc.form_sub), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, t.calc.f_cp), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "text",
      inputMode: "numeric",
      maxLength: 5,
      value: cp,
      onChange: (e) => setCp(e.target.value.replace(/\D/g, "").slice(0, 5)),
      placeholder: t.calc.f_cp_placeholder
    }
  )), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, t.calc.f_type), /* @__PURE__ */ React.createElement("div", { className: "seg" }, ["casa", "negocio", "industria"].map((k, i) => /* @__PURE__ */ React.createElement("button", { key: k, className: type === k ? "is-active" : "", onClick: () => setType(k) }, t.calc.f_type_opts[i])))), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, t.calc.f_consumo), /* @__PURE__ */ React.createElement("div", { className: "seg" }, ["bajo", "medio", "alto"].map((k, i) => /* @__PURE__ */ React.createElement("button", { key: k, className: consumo === k ? "is-active" : "", onClick: () => setConsumo(k) }, t.calc.f_consumo_opts[i])))), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, t.calc.f_area), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "number",
      min: 10,
      max: 5e3,
      step: 5,
      value: area,
      onChange: (e) => setArea(e.target.value)
    }
  )), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, t.calc.f_orientacion), /* @__PURE__ */ React.createElement("div", { className: "seg", style: { gridTemplateColumns: "repeat(4, 1fr)" } }, ["sur", "este", "oeste", "plano"].map((k, i) => /* @__PURE__ */ React.createElement("button", { key: k, className: orientacion === k ? "is-active" : "", onClick: () => setOrientacion(k) }, t.calc.f_orientacion_opts[i]))))), /* @__PURE__ */ React.createElement("div", { className: "calc-result" }, /* @__PURE__ */ React.createElement("div", { className: "eyebrow" }, t.calc.result_eyebrow), /* @__PURE__ */ React.createElement("h3", { className: "h3", style: { margin: "6px 0 0", color: "var(--paper)" } }, t.calc.result_title), /* @__PURE__ */ React.createElement("div", { className: "grid" }, /* @__PURE__ */ React.createElement("div", { className: "cell" }, /* @__PURE__ */ React.createElement("div", { className: "label" }, t.calc.r_kwh), /* @__PURE__ */ React.createElement("div", { className: "val" }, fmtN(result.kwhYear), /* @__PURE__ */ React.createElement("span", { className: "unit" }, "kWh/a\xF1o"))), /* @__PURE__ */ React.createElement("div", { className: "cell" }, /* @__PURE__ */ React.createElement("div", { className: "label" }, t.calc.r_mxn), /* @__PURE__ */ React.createElement("div", { className: "val" }, fmtMXN(result.mxnSaved), /* @__PURE__ */ React.createElement("span", { className: "unit" }, "/a\xF1o"))), /* @__PURE__ */ React.createElement("div", { className: "cell" }, /* @__PURE__ */ React.createElement("div", { className: "label" }, t.calc.r_payback), /* @__PURE__ */ React.createElement("div", { className: "val" }, result.paybackMonths, /* @__PURE__ */ React.createElement("span", { className: "unit" }, "meses"))), /* @__PURE__ */ React.createElement("div", { className: "cell" }, /* @__PURE__ */ React.createElement("div", { className: "label" }, t.calc.r_panels), /* @__PURE__ */ React.createElement("div", { className: "val" }, result.panels, /* @__PURE__ */ React.createElement("span", { className: "unit" }, "paneles \xB7 ", result.kWp, " kWp")))), /* @__PURE__ */ React.createElement("div", { className: "foot" }, t.calc.foot.map((f, i) => /* @__PURE__ */ React.createElement("span", { key: i }, f))), /* @__PURE__ */ React.createElement("div", { className: "cta-row" }, /* @__PURE__ */ React.createElement("a", { href: "/estimar", className: "btn btn-accent" }, t.calc.r_cta_p, " ", /* @__PURE__ */ React.createElement(Icon.arrow, null)), /* @__PURE__ */ React.createElement("button", { className: "btn btn-ghost", style: { color: "var(--paper)", borderColor: "rgba(255,255,255,0.3)" }, onClick: onOpenLead }, t.calc.r_cta_g))))));
}
function Diff({ t }) {
  return /* @__PURE__ */ React.createElement("section", { className: "pillars-section", id: "producto" }, /* @__PURE__ */ React.createElement("div", { className: "wrap" }, /* @__PURE__ */ React.createElement("div", { className: "sec-head" }, /* @__PURE__ */ React.createElement("div", { className: "index-tag" }, t.diff.index), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "eyebrow" }, t.diff.eyebrow), /* @__PURE__ */ React.createElement("h2", { className: "display h2" }, /* @__PURE__ */ React.createElement(RichText, { value: t.diff.title })))), /* @__PURE__ */ React.createElement("p", { className: "body-l reveal", style: { maxWidth: "60ch", marginTop: -40, marginBottom: 48 } }, t.diff.sub), /* @__PURE__ */ React.createElement("div", { className: "pillars reveal" }, t.diff.pillars.map((p, i) => /* @__PURE__ */ React.createElement("article", { className: "pillar", key: i }, /* @__PURE__ */ React.createElement("div", { className: "pillar__head" }, /* @__PURE__ */ React.createElement("span", { className: "pillar__num" }, "0", i + 1), /* @__PURE__ */ React.createElement("span", { className: "pillar__line" }), /* @__PURE__ */ React.createElement("span", { className: "pillar__eyebrow" }, p.eyebrow)), /* @__PURE__ */ React.createElement("h3", null, /* @__PURE__ */ React.createElement(RichText, { value: p.title })), /* @__PURE__ */ React.createElement("p", null, p.desc), /* @__PURE__ */ React.createElement("span", { className: "pillar__chip" }, /* @__PURE__ */ React.createElement("span", { className: "led" }), p.chip))))));
}
function Showcase({ t }) {
  const shots = t.showcase.shots;
  const imgs = [
    "/landing/shots/estimar-map.jpg",
    "/landing/shots/estimar-result.jpg",
    "/landing/shots/estimar-financial.jpg"
  ];
  const sectionRef = React.useRef(null);
  const trackRef = React.useRef(null);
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
      if (!raf) raf = requestAnimationFrame(() => {
        raf = 0;
        update();
      });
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
  return /* @__PURE__ */ React.createElement("section", { className: "showcase", ref: sectionRef }, /* @__PURE__ */ React.createElement("div", { className: "showcase-pin" }, /* @__PURE__ */ React.createElement("div", { className: "head" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "eyebrow" }, t.showcase.eyebrow), /* @__PURE__ */ React.createElement("h2", { className: "display h2", style: { marginTop: 12 } }, /* @__PURE__ */ React.createElement(RichText, { value: t.showcase.title }))), /* @__PURE__ */ React.createElement("p", null, t.showcase.sub)), /* @__PURE__ */ React.createElement("div", { className: "scroller", ref: trackRef }, shots.map((s, i) => /* @__PURE__ */ React.createElement("div", { className: "shot", key: i }, /* @__PURE__ */ React.createElement("div", { className: "frame" }, /* @__PURE__ */ React.createElement("img", { src: imgs[i], alt: s.title, loading: "lazy", decoding: "async" })), /* @__PURE__ */ React.createElement("div", { className: "meta" }, /* @__PURE__ */ React.createElement("h4", null, s.title), /* @__PURE__ */ React.createElement("span", { className: "num" }, s.num, " \xB7 ", s.tag)), /* @__PURE__ */ React.createElement("p", null, s.desc))))));
}
function ShotMap() {
  return /* @__PURE__ */ React.createElement("div", { className: "mock-map" }, /* @__PURE__ */ React.createElement("div", { className: "roof", style: { top: "22%", left: "18%", width: "70px", height: "44px", transform: "rotate(-8deg)" } }), /* @__PURE__ */ React.createElement("div", { className: "roof", style: { top: "30%", left: "38%", width: "120px", height: "78px", transform: "rotate(4deg)" } }), /* @__PURE__ */ React.createElement("div", { className: "roof", style: { top: "58%", left: "24%", width: "84px", height: "56px", transform: "rotate(-12deg)" } }), /* @__PURE__ */ React.createElement("div", { className: "roof", style: { top: "62%", left: "52%", width: "98px", height: "62px", transform: "rotate(2deg)" } }), /* @__PURE__ */ React.createElement("div", { className: "roof", style: { top: "16%", left: "60%", width: "70px", height: "48px", transform: "rotate(14deg)" } }), /* @__PURE__ */ React.createElement("div", { className: "label", style: { top: "22%", left: "32%" } }, "62 m\xB2 \xB7 8.4 kWp"), /* @__PURE__ */ React.createElement("div", { className: "label", style: { top: "62%", left: "70%" } }, "148 m\xB2 \xB7 22 kWp"), /* @__PURE__ */ React.createElement("div", { className: "label", style: { bottom: "12%", left: "12%", background: "rgba(242,183,1,0.95)", color: "#14110A" } }, "\u25CF 142 techos \xB7 CDMX-03 \xB7 tarifa 1D detectada"));
}
function ShotDashboard() {
  return /* @__PURE__ */ React.createElement("div", { className: "mock-dash" }, /* @__PURE__ */ React.createElement("div", { className: "topbar" }, /* @__PURE__ */ React.createElement("span", { className: "dot" }), /* @__PURE__ */ React.createElement("span", null, "solarscan.mx / cartera / cadena-bajio"), /* @__PURE__ */ React.createElement("span", { style: { marginLeft: "auto", opacity: 0.5 } }, "v0.4.1")), /* @__PURE__ */ React.createElement("div", { className: "body" }, /* @__PURE__ */ React.createElement("div", { className: "kpis" }, /* @__PURE__ */ React.createElement("div", { className: "kpi" }, /* @__PURE__ */ React.createElement("div", { className: "l" }, "techos"), /* @__PURE__ */ React.createElement("div", { className: "v" }, "14")), /* @__PURE__ */ React.createElement("div", { className: "kpi" }, /* @__PURE__ */ React.createElement("div", { className: "l" }, "kWp total"), /* @__PURE__ */ React.createElement("div", { className: "v" }, "186", /* @__PURE__ */ React.createElement("span", { className: "u" }, "kWp"))), /* @__PURE__ */ React.createElement("div", { className: "kpi" }, /* @__PURE__ */ React.createElement("div", { className: "l" }, "ahorro/a\xF1o"), /* @__PURE__ */ React.createElement("div", { className: "v" }, "$1.47M", /* @__PURE__ */ React.createElement("span", { className: "u" }, "MXN"))), /* @__PURE__ */ React.createElement("div", { className: "kpi" }, /* @__PURE__ */ React.createElement("div", { className: "l" }, "payback medio"), /* @__PURE__ */ React.createElement("div", { className: "v" }, "26", /* @__PURE__ */ React.createElement("span", { className: "u" }, "meses")))), /* @__PURE__ */ React.createElement("div", { className: "map" }, /* @__PURE__ */ React.createElement("div", { className: "pin p1" }), /* @__PURE__ */ React.createElement("div", { className: "pin p2" }), /* @__PURE__ */ React.createElement("div", { className: "pin p3" })), /* @__PURE__ */ React.createElement("div", { className: "right" }, /* @__PURE__ */ React.createElement("div", { className: "row" }, /* @__PURE__ */ React.createElement("span", null, "Le\xF3n-Norte"), /* @__PURE__ */ React.createElement("strong", null, "18 meses")), /* @__PURE__ */ React.createElement("div", { className: "row" }, /* @__PURE__ */ React.createElement("span", null, "Irapuato-01"), /* @__PURE__ */ React.createElement("strong", null, "22 meses")), /* @__PURE__ */ React.createElement("div", { className: "row" }, /* @__PURE__ */ React.createElement("span", null, "Celaya-Centro"), /* @__PURE__ */ React.createElement("strong", null, "24 meses")), /* @__PURE__ */ React.createElement("div", { className: "row" }, /* @__PURE__ */ React.createElement("span", null, "Salamanca"), /* @__PURE__ */ React.createElement("strong", null, "31 meses")), /* @__PURE__ */ React.createElement("div", { className: "row" }, /* @__PURE__ */ React.createElement("span", null, "Quer\xE9taro-Sur"), /* @__PURE__ */ React.createElement("strong", null, "33 meses")), /* @__PURE__ */ React.createElement("div", { className: "chart" }, /* @__PURE__ */ React.createElement(SolarLiveChart, null)))));
}
function ShotReport() {
  return /* @__PURE__ */ React.createElement("div", { className: "mock-report" }, /* @__PURE__ */ React.createElement("div", { className: "meta" }, "FOL-2026-0518-CP03100 \xB7 4 PP"), /* @__PURE__ */ React.createElement("h5", null, "Reporte t\xE9cnico \u2014 Casa, CDMX-03"), /* @__PURE__ */ React.createElement("div", { className: "meta", style: { marginTop: -4 } }, "generaci\xF3n \xB7 payback \xB7 sensibilidad \xB7 disclaimer"), /* @__PURE__ */ React.createElement("div", { className: "bars" }, /* @__PURE__ */ React.createElement("div", { className: "bar", style: { "--w": "80%" } }), /* @__PURE__ */ React.createElement("div", { className: "bar", style: { "--w": "65%" } }), /* @__PURE__ */ React.createElement("div", { className: "bar", style: { "--w": "92%" } }), /* @__PURE__ */ React.createElement("div", { className: "bar", style: { "--w": "48%" } }), /* @__PURE__ */ React.createElement("div", { className: "bar", style: { "--w": "70%" } })), /* @__PURE__ */ React.createElement("div", { className: "rows" }, /* @__PURE__ */ React.createElement("div", { className: "row" }, /* @__PURE__ */ React.createElement("span", null, "Generaci\xF3n anual"), /* @__PURE__ */ React.createElement("strong", null, "11,840 kWh")), /* @__PURE__ */ React.createElement("div", { className: "row" }, /* @__PURE__ */ React.createElement("span", null, "Ahorro anual"), /* @__PURE__ */ React.createElement("strong", null, "$22,496 MXN")), /* @__PURE__ */ React.createElement("div", { className: "row" }, /* @__PURE__ */ React.createElement("span", null, "Payback"), /* @__PURE__ */ React.createElement("strong", null, "23 meses")), /* @__PURE__ */ React.createElement("div", { className: "row" }, /* @__PURE__ */ React.createElement("span", null, "Tarifa CFE"), /* @__PURE__ */ React.createElement("strong", null, "1D \xB7 subsidiada")), /* @__PURE__ */ React.createElement("div", { className: "row" }, /* @__PURE__ */ React.createElement("span", null, "Validaci\xF3n"), /* @__PURE__ */ React.createElement("strong", null, "\xB1 8% \xB7 pvlib"))));
}
function Casos({ t }) {
  return /* @__PURE__ */ React.createElement("section", { className: "casos" }, /* @__PURE__ */ React.createElement("div", { className: "wrap" }, /* @__PURE__ */ React.createElement("div", { className: "sec-head" }, /* @__PURE__ */ React.createElement("div", { className: "index-tag" }, t.casos.index), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "eyebrow" }, t.casos.eyebrow), /* @__PURE__ */ React.createElement("h2", { className: "display h2" }, /* @__PURE__ */ React.createElement(RichText, { value: t.casos.title })))), /* @__PURE__ */ React.createElement("p", { className: "body-l reveal", style: { maxWidth: "62ch", marginTop: -40, marginBottom: 48 } }, t.casos.sub), /* @__PURE__ */ React.createElement("div", { className: "casos-grid reveal" }, t.casos.items.map((c, i) => {
    const IconCmp = Icon[c.icon];
    return /* @__PURE__ */ React.createElement("article", { className: "caso", key: i }, /* @__PURE__ */ React.createElement("div", { className: "icon" }, IconCmp && /* @__PURE__ */ React.createElement(IconCmp, null)), /* @__PURE__ */ React.createElement("div", { className: "tag" }, c.tag), /* @__PURE__ */ React.createElement("h3", null, /* @__PURE__ */ React.createElement(RichText, { value: c.title })), /* @__PURE__ */ React.createElement("p", null, c.desc), /* @__PURE__ */ React.createElement("ul", { className: "bullets" }, c.bullets.map((b, j) => /* @__PURE__ */ React.createElement("li", { key: j }, b))));
  }))));
}
Object.assign(window, { Calc, Diff, Showcase, Casos });
function Scanner({ t }) {
  const [lock, setLock] = React.useState(null);
  const rows = lock ? [
    { n: "ID", lab: "Techo #" + lock.id, val: lock.col },
    { n: "\xC1REA", lab: lock.m2 + " m\xB2 \xFAtiles", val: "azim " + lock.azi + "\xB0" },
    { n: "kWp", lab: lock.kwp + " kWp potencial", val: lock.optimo ? "\u25CF \xF3ptimo" : "\u25CF viable" }
  ] : t.scanner.idle_rows;
  return /* @__PURE__ */ React.createElement("section", { className: "scanner", id: "escaner" }, /* @__PURE__ */ React.createElement("div", { className: "wrap" }, /* @__PURE__ */ React.createElement("div", { className: "sec-head" }, /* @__PURE__ */ React.createElement("div", { className: "index-tag" }, t.scanner.index), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "eyebrow" }, t.scanner.eyebrow), /* @__PURE__ */ React.createElement("h2", { className: "display h2" }, /* @__PURE__ */ React.createElement(RichText, { value: t.scanner.title })))), /* @__PURE__ */ React.createElement("div", { className: "scan-grid" }, /* @__PURE__ */ React.createElement("div", { className: "scan-copy" }, /* @__PURE__ */ React.createElement("p", { className: "body-l reveal" }, t.scanner.sub), /* @__PURE__ */ React.createElement("div", { className: "scan-readout" }, rows.map((r, i) => /* @__PURE__ */ React.createElement("div", { className: "row", key: i }, /* @__PURE__ */ React.createElement("span", { className: "n" }, r.n), /* @__PURE__ */ React.createElement("span", { className: "lab" }, r.lab), /* @__PURE__ */ React.createElement("span", { className: "val" }, r.val)))), /* @__PURE__ */ React.createElement("p", { className: "reveal", style: { marginTop: 24, fontFamily: "var(--mono)", fontSize: 12, letterSpacing: "0.1em", textTransform: "uppercase", color: "rgba(255,255,255,0.45)" } }, t.scanner.hint)), /* @__PURE__ */ React.createElement("div", { className: "scan-stage reveal" }, /* @__PURE__ */ React.createElement("span", { className: "corner c-tl" }, t.scanner.c_tl), /* @__PURE__ */ React.createElement("span", { className: "corner c-tr" }, "\u25CF live"), /* @__PURE__ */ React.createElement("span", { className: "corner c-bl" }, t.scanner.c_bl), /* @__PURE__ */ React.createElement(SolarScanner, { onLock: setLock })))));
}
const FuenteIcons = {
  sat: /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.5" }, /* @__PURE__ */ React.createElement("path", { d: "M5 13a7 7 0 0 1 6 6" }), /* @__PURE__ */ React.createElement("path", { d: "M5 17a3 3 0 0 1 2 2" }), /* @__PURE__ */ React.createElement("rect", { x: "13", y: "3", width: "8", height: "8", rx: "1", transform: "rotate(45 17 7)" })),
  map: /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.5" }, /* @__PURE__ */ React.createElement("polygon", { points: "3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" }), /* @__PURE__ */ React.createElement("line", { x1: "9", y1: "3", x2: "9", y2: "18" }), /* @__PURE__ */ React.createElement("line", { x1: "15", y1: "6", x2: "15", y2: "21" })),
  bolt: /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.5" }, /* @__PURE__ */ React.createElement("polygon", { points: "13 2 3 14 12 14 11 22 21 10 12 10 13 2" })),
  grid: /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.5" }, /* @__PURE__ */ React.createElement("rect", { x: "3", y: "3", width: "7", height: "7" }), /* @__PURE__ */ React.createElement("rect", { x: "14", y: "3", width: "7", height: "7" }), /* @__PURE__ */ React.createElement("rect", { x: "3", y: "14", width: "7", height: "7" }), /* @__PURE__ */ React.createElement("rect", { x: "14", y: "14", width: "7", height: "7" })),
  cloud: /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.5" }, /* @__PURE__ */ React.createElement("path", { d: "M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" })),
  sun: /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.5" }, /* @__PURE__ */ React.createElement("circle", { cx: "12", cy: "12", r: "4" }), /* @__PURE__ */ React.createElement("path", { d: "M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" })),
  code: /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.5" }, /* @__PURE__ */ React.createElement("polyline", { points: "16 18 22 12 16 6" }), /* @__PURE__ */ React.createElement("polyline", { points: "8 6 2 12 8 18" })),
  db: /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.5" }, /* @__PURE__ */ React.createElement("ellipse", { cx: "12", cy: "5", rx: "9", ry: "3" }), /* @__PURE__ */ React.createElement("path", { d: "M3 5v14a9 3 0 0 0 18 0V5" }), /* @__PURE__ */ React.createElement("path", { d: "M3 12a9 3 0 0 0 18 0" }))
};
function Fuentes({ t }) {
  const [scanIdx, setScanIdx] = React.useState(0);
  const nodes = t.fuentes.nodes;
  React.useEffect(() => {
    const id = setInterval(() => setScanIdx((i) => (i + 1) % nodes.length), 1100);
    return () => clearInterval(id);
  }, [nodes.length]);
  return /* @__PURE__ */ React.createElement("section", { className: "fuentes", id: "fuentes" }, /* @__PURE__ */ React.createElement("div", { className: "wrap" }, /* @__PURE__ */ React.createElement("div", { className: "sec-head" }, /* @__PURE__ */ React.createElement("div", { className: "index-tag" }, t.fuentes.index), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "eyebrow" }, t.fuentes.eyebrow), /* @__PURE__ */ React.createElement("h2", { className: "display h2" }, /* @__PURE__ */ React.createElement(RichText, { value: t.fuentes.title })))), /* @__PURE__ */ React.createElement("p", { className: "body-l f-sub reveal" }, t.fuentes.sub), /* @__PURE__ */ React.createElement("div", { className: "f-live" }, /* @__PURE__ */ React.createElement("span", { className: "pulse" }), t.fuentes.live), /* @__PURE__ */ React.createElement("div", { className: "net-grid reveal" }, nodes.map((n, i) => /* @__PURE__ */ React.createElement(
    "div",
    {
      className: "net-node" + (i === scanIdx ? " scan" : ""),
      "data-status": n.status,
      key: i
    },
    /* @__PURE__ */ React.createElement("div", { className: "net-top" }, /* @__PURE__ */ React.createElement("span", { className: "net-icon" }, FuenteIcons[n.icon]), /* @__PURE__ */ React.createElement("span", { className: "net-status " + n.status })),
    /* @__PURE__ */ React.createElement("div", { className: "net-name" }, n.name),
    /* @__PURE__ */ React.createElement("div", { className: "net-meta" }, /* @__PURE__ */ React.createElement("span", null, n.meta), n.status !== "off" ? /* @__PURE__ */ React.createElement("span", { className: "net-eq" }, /* @__PURE__ */ React.createElement("i", null), /* @__PURE__ */ React.createElement("i", null), /* @__PURE__ */ React.createElement("i", null), /* @__PURE__ */ React.createElement("i", null)) : /* @__PURE__ */ React.createElement("span", null, t.fuentes.soon))
  ))), /* @__PURE__ */ React.createElement("div", { className: "roadmap" }, /* @__PURE__ */ React.createElement("div", { className: "roadmap-label" }, t.fuentes.roadmap_label), /* @__PURE__ */ React.createElement("div", { className: "roadmap-chips" }, t.fuentes.roadmap.map((c, i) => /* @__PURE__ */ React.createElement("span", { className: "rm-chip", key: i }, c))))));
}
Object.assign(window, { Scanner, Fuentes });
function Pilotos({ t }) {
  return /* @__PURE__ */ React.createElement("section", { className: "pilotos" }, /* @__PURE__ */ React.createElement("div", { className: "wrap" }, /* @__PURE__ */ React.createElement("div", { className: "sec-head" }, /* @__PURE__ */ React.createElement("div", { className: "index-tag" }, t.pilotos.index), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "eyebrow" }, t.pilotos.eyebrow), /* @__PURE__ */ React.createElement("h2", { className: "display h2" }, /* @__PURE__ */ React.createElement(RichText, { value: t.pilotos.title })))), /* @__PURE__ */ React.createElement("div", { className: "pilotos-row reveal" }, /* @__PURE__ */ React.createElement("blockquote", { className: "quote-card" }, /* @__PURE__ */ React.createElement("p", { className: "quote" }, t.pilotos.quote), /* @__PURE__ */ React.createElement("div", { className: "attr" }, /* @__PURE__ */ React.createElement("strong", null, t.pilotos.quote_attr_role), /* @__PURE__ */ React.createElement("div", { style: { marginTop: 4, opacity: 0.7 } }, t.pilotos.quote_attr_co))), /* @__PURE__ */ React.createElement("aside", { className: "logos-card" }, /* @__PURE__ */ React.createElement("div", { className: "lbl" }, t.pilotos.logos_lbl), /* @__PURE__ */ React.createElement("div", { className: "logos-grid" }, t.pilotos.logos.map((l, i) => /* @__PURE__ */ React.createElement("div", { className: "logo-cell", key: i }, l)))), /* @__PURE__ */ React.createElement("aside", { className: "logos-card" }, /* @__PURE__ */ React.createElement("div", { className: "lbl" }, "Stack \xB7 open source"), /* @__PURE__ */ React.createElement("div", { className: "logos-grid" }, /* @__PURE__ */ React.createElement("div", { className: "logo-cell" }, "pvlib \xB7 NREL"), /* @__PURE__ */ React.createElement("div", { className: "logo-cell" }, "PVGIS"), /* @__PURE__ */ React.createElement("div", { className: "logo-cell" }, "OSMnx"), /* @__PURE__ */ React.createElement("div", { className: "logo-cell" }, "FastAPI"))))));
}
function Planes({ t, onOpenLead }) {
  return /* @__PURE__ */ React.createElement("section", { className: "planes", id: "planes" }, /* @__PURE__ */ React.createElement("div", { className: "wrap" }, /* @__PURE__ */ React.createElement("div", { className: "sec-head" }, /* @__PURE__ */ React.createElement("div", { className: "index-tag" }, "IX \xB7 Planes"), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "eyebrow" }, t.planes.eyebrow), /* @__PURE__ */ React.createElement("h2", { className: "display h2" }, /* @__PURE__ */ React.createElement(RichText, { value: t.planes.title })))), /* @__PURE__ */ React.createElement("p", { className: "body-l reveal", style: { maxWidth: "60ch", marginTop: -40, marginBottom: 48 } }, t.planes.sub), /* @__PURE__ */ React.createElement("div", { className: "planes-grid reveal" }, t.planes.items.map((p, i) => /* @__PURE__ */ React.createElement("article", { className: "plan" + (p.featured ? " is-featured" : ""), key: i }, p.ribbon && /* @__PURE__ */ React.createElement("div", { className: "ribbon" }, p.ribbon), /* @__PURE__ */ React.createElement("div", { className: "eyebrow" }, p.name), /* @__PURE__ */ React.createElement("h3", null, p.name), /* @__PURE__ */ React.createElement("p", { className: "pitch" }, p.pitch), /* @__PURE__ */ React.createElement("div", { className: "price-row" }, /* @__PURE__ */ React.createElement("span", { className: "currency" }, p.price === "0" ? "MXN" : p.price === "Custom" || p.price === "A medida" ? "" : "$"), /* @__PURE__ */ React.createElement("span", { className: "num" }, p.price), /* @__PURE__ */ React.createElement("span", { className: "per" }, "\xB7 ", p.per)), /* @__PURE__ */ React.createElement("ul", { className: "features" }, p.features.map((f, j) => /* @__PURE__ */ React.createElement("li", { key: j, className: f.on ? "" : "muted" }, f.t))), /* @__PURE__ */ React.createElement("div", { className: "cta" }, /* @__PURE__ */ React.createElement(
    "button",
    {
      className: "btn " + (p.cta_kind === "primary" ? "btn-accent" : "btn-ghost"),
      onClick: onOpenLead
    },
    p.cta,
    " ",
    /* @__PURE__ */ React.createElement(Icon.arrow, null)
  )))))));
}
function FAQ({ t }) {
  return /* @__PURE__ */ React.createElement("section", { className: "faq" }, /* @__PURE__ */ React.createElement("div", { className: "wrap" }, /* @__PURE__ */ React.createElement("div", { className: "sec-head" }, /* @__PURE__ */ React.createElement("div", { className: "index-tag" }, "X \xB7 FAQ"), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "eyebrow" }, t.faq.eyebrow), /* @__PURE__ */ React.createElement("h2", { className: "display h2" }, /* @__PURE__ */ React.createElement(RichText, { value: t.faq.title })))), /* @__PURE__ */ React.createElement("p", { className: "body-l reveal", style: { maxWidth: "60ch", marginTop: -40, marginBottom: 48, textAlign: "left" } }, t.faq.sub), /* @__PURE__ */ React.createElement("div", { className: "faq-list" }, t.faq.items.map((it, i) => /* @__PURE__ */ React.createElement("details", { className: "faq-item", key: i }, /* @__PURE__ */ React.createElement("summary", null, /* @__PURE__ */ React.createElement("span", { className: "idx" }, "0", i + 1), /* @__PURE__ */ React.createElement("span", { className: "q" }, it.q), /* @__PURE__ */ React.createElement("span", { className: "toggle" }, "+")), /* @__PURE__ */ React.createElement("div", { className: "a" }, it.a))))));
}
function CTAFinal({ t, leadOpen, leadFormRef }) {
  return /* @__PURE__ */ React.createElement("section", { className: "cta-final", id: "cta" }, /* @__PURE__ */ React.createElement("div", { className: "wrap cta-final__inner" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "index-tag", style: { color: "rgba(255,255,255,0.5)" } }, "XI \xB7 Lead capture"), /* @__PURE__ */ React.createElement("div", { className: "eyebrow", style: { marginTop: 20 } }, t.cta_final.eyebrow), /* @__PURE__ */ React.createElement("h2", { className: "display h2" }, /* @__PURE__ */ React.createElement(RichText, { value: t.cta_final.title })), /* @__PURE__ */ React.createElement("p", { className: "lede" }, t.cta_final.lede), /* @__PURE__ */ React.createElement("ul", { className: "promise", style: { listStyle: "none", margin: 0, padding: 0 } }, t.cta_final.promise.map((p, i) => /* @__PURE__ */ React.createElement("li", { key: i }, p)))), /* @__PURE__ */ React.createElement(LeadForm, { t, formRef: leadFormRef, highlight: leadOpen })));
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
    return /* @__PURE__ */ React.createElement("div", { className: "lead-card is-sent", ref: formRef }, /* @__PURE__ */ React.createElement("div", { className: "check" }, "\u2713"), /* @__PURE__ */ React.createElement("h3", null, t.cta_final.sent_title), /* @__PURE__ */ React.createElement("p", { style: { color: "var(--ink-3)", marginTop: 10, lineHeight: 1.5 } }, t.cta_final.sent_sub));
  }
  return /* @__PURE__ */ React.createElement(
    "form",
    {
      className: "lead-card",
      onSubmit,
      ref: formRef,
      style: { outline: highlighting ? "3px solid var(--accent)" : "none", outlineOffset: 6, transition: "outline-color 1.2s" }
    },
    /* @__PURE__ */ React.createElement("div", { className: "small" }, t.cta_final.form_small),
    /* @__PURE__ */ React.createElement("h3", null, /* @__PURE__ */ React.createElement(RichText, { value: t.cta_final.form_title })),
    /* @__PURE__ */ React.createElement("div", { className: "field", style: { marginTop: 18 } }, /* @__PURE__ */ React.createElement("label", null, t.cta_final.f_name), /* @__PURE__ */ React.createElement("input", { type: "text", value: name, onChange: (e) => setName(e.target.value), required: true })),
    /* @__PURE__ */ React.createElement("div", { className: "row2" }, /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, t.cta_final.f_phone), /* @__PURE__ */ React.createElement("input", { type: "tel", value: phone, onChange: (e) => setPhone(e.target.value), placeholder: t.cta_final.f_phone_ph, required: true })), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, t.cta_final.f_email), /* @__PURE__ */ React.createElement("input", { type: "email", value: email, onChange: (e) => setEmail(e.target.value), required: true }))),
    /* @__PURE__ */ React.createElement("div", { className: "row2" }, /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, t.cta_final.f_cp), /* @__PURE__ */ React.createElement("input", { type: "text", inputMode: "numeric", maxLength: 5, value: cp, onChange: (e) => setCp(e.target.value.replace(/\D/g, "").slice(0, 5)) })), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, t.cta_final.f_type), /* @__PURE__ */ React.createElement("select", { value: type, onChange: (e) => setType(e.target.value) }, ["casa", "negocio", "industria"].map((k, i) => /* @__PURE__ */ React.createElement("option", { key: k, value: k }, t.cta_final.f_type_opts[i]))))),
    /* @__PURE__ */ React.createElement("div", { className: "row2" }, /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, t.cta_final.f_consumo), /* @__PURE__ */ React.createElement("select", { value: consumo, onChange: (e) => setConsumo(e.target.value) }, ["bajo", "medio", "alto"].map((k, i) => /* @__PURE__ */ React.createElement("option", { key: k, value: k }, t.cta_final.f_consumo_opts[i])))), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", null, t.cta_final.f_timeline), /* @__PURE__ */ React.createElement("select", { value: timeline, onChange: (e) => setTimeline(e.target.value) }, /* @__PURE__ */ React.createElement("option", { value: "" }, "\u2014"), t.cta_final.f_timeline_opts.map((o, i) => /* @__PURE__ */ React.createElement("option", { key: i, value: o }, o))))),
    /* @__PURE__ */ React.createElement("label", { className: "file-up" + (file ? " has-file" : ""), style: { marginTop: 12 } }, /* @__PURE__ */ React.createElement(Icon.upload, { className: "ico" }), /* @__PURE__ */ React.createElement("span", null, file ? t.cta_final.f_receipt_picked + " \xB7 " + file.name : t.cta_final.f_receipt), /* @__PURE__ */ React.createElement(
      "input",
      {
        type: "file",
        accept: ".pdf,.jpg,.jpeg,.png",
        onChange: (e) => {
          var _a;
          return setFile(((_a = e.target.files) == null ? void 0 : _a[0]) || null);
        },
        style: { display: "none" }
      }
    )),
    /* @__PURE__ */ React.createElement("button", { type: "submit", className: "btn btn-accent submit" }, t.cta_final.submit, " ", /* @__PURE__ */ React.createElement(Icon.arrow, null)),
    /* @__PURE__ */ React.createElement("p", { className: "legal" }, t.cta_final.legal_a, /* @__PURE__ */ React.createElement("a", { href: "#" }, t.cta_final.legal_link), t.cta_final.legal_b)
  );
}
function Footer({ t }) {
  return /* @__PURE__ */ React.createElement("footer", { className: "lp-foot", id: "api" }, /* @__PURE__ */ React.createElement("div", { className: "wrap" }, /* @__PURE__ */ React.createElement("div", { className: "word display" }, /* @__PURE__ */ React.createElement(RichText, { value: t.footer.word })), /* @__PURE__ */ React.createElement("div", { className: "top" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h5", null, "Solarscan MX"), /* @__PURE__ */ React.createElement("p", { style: { color: "rgba(255,255,255,0.7)", maxWidth: "32ch", lineHeight: 1.55, marginTop: 8 } }, "Estimador de potencial solar para techos en M\xE9xico. Open source \xB7 Apache-2.0."), /* @__PURE__ */ React.createElement("p", { style: { color: "rgba(255,255,255,0.5)", marginTop: 16, fontFamily: "var(--mono)", fontSize: 12 } }, "hola@solarscan.mx")), t.footer.cols.map((c, i) => /* @__PURE__ */ React.createElement("div", { key: i }, /* @__PURE__ */ React.createElement("h5", null, c.h), c.links.map((l, j) => /* @__PURE__ */ React.createElement("a", { key: j, href: "#" }, l))))), /* @__PURE__ */ React.createElement("div", { className: "bottom" }, /* @__PURE__ */ React.createElement("div", null, t.footer.legal), /* @__PURE__ */ React.createElement("div", null, t.footer.legal_r))));
}
Object.assign(window, { Pilotos, Planes, FAQ, CTAFinal, Footer });
const TWEAK_DEFAULTS = (
  /*EDITMODE-BEGIN*/
  {
    "palette": "solar",
    "density": "default",
    "lang": "es"
  }
);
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
    function onKey(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);
  return /* @__PURE__ */ React.createElement("div", { className: "sx-prompt-modal-bg", onClick: onClose }, /* @__PURE__ */ React.createElement("div", { className: "sx-prompt-modal", onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ React.createElement("button", { className: "close", onClick: onClose, "aria-label": "Close" }, "\u2715"), /* @__PURE__ */ React.createElement("h2", null, t.prompts_modal.title), /* @__PURE__ */ React.createElement("p", { className: "sub" }, t.prompts_modal.sub), window.SX_VIDEO_PROMPTS.map((p, i) => /* @__PURE__ */ React.createElement("div", { className: "prompt-block", key: i }, /* @__PURE__ */ React.createElement("div", { className: "label" }, p.slot), /* @__PURE__ */ React.createElement("h3", null, p.title), /* @__PURE__ */ React.createElement("div", { className: "meta" }, p.meta.map((m, j) => /* @__PURE__ */ React.createElement("span", { key: j }, m))), /* @__PURE__ */ React.createElement("textarea", { readOnly: true, value: p.prompt }), /* @__PURE__ */ React.createElement("div", { className: "actions" }, /* @__PURE__ */ React.createElement(
    "button",
    {
      className: copiedIdx === i ? "copied" : "",
      onClick: () => copy(p.prompt, i)
    },
    copiedIdx === i ? "\u2713 " + t.prompts_modal.copied : t.prompts_modal.copy
  ), /* @__PURE__ */ React.createElement("button", { onClick: () => {
    const blob = new Blob([p.prompt], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `solarscan-prompt-${i + 1}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  } }, "\u2193 .txt"))))));
}
function SXTweaks({ tweaks, setTweak }) {
  return /* @__PURE__ */ React.createElement(TweaksPanel, { title: "Tweaks \xB7 Solarscan" }, /* @__PURE__ */ React.createElement(TweakSection, { title: "Paleta" }, /* @__PURE__ */ React.createElement(
    TweakColor,
    {
      label: "Color base",
      value: tweaks.palette,
      onChange: (v) => setTweak("palette", v),
      options: [
        ["#F2B701", "#FAF6EC", "#14110A"],
        ["#C95A3A", "#F4ECDD", "#2A140A"],
        ["#2E9F65", "#FBFAF6", "#0E1410"]
      ]
    }
  ), /* @__PURE__ */ React.createElement(
    TweakRadio,
    {
      label: "",
      value: tweaks.palette,
      onChange: (v) => setTweak("palette", v),
      options: [
        { value: "solar", label: "Solar" },
        { value: "adobe", label: "Adobe" },
        { value: "mint", label: "Forest" }
      ]
    }
  )), /* @__PURE__ */ React.createElement(TweakSection, { title: "Densidad" }, /* @__PURE__ */ React.createElement(
    TweakRadio,
    {
      label: "Espaciado",
      value: tweaks.density,
      onChange: (v) => setTweak("density", v),
      options: [
        { value: "cozy", label: "Cozy" },
        { value: "default", label: "Default" },
        { value: "airy", label: "Airy" }
      ]
    }
  )), /* @__PURE__ */ React.createElement(TweakSection, { title: "Idioma" }, /* @__PURE__ */ React.createElement(
    TweakRadio,
    {
      label: "Lang",
      value: tweaks.lang,
      onChange: (v) => setTweak("lang", v),
      options: [
        { value: "es", label: "Espa\xF1ol" },
        { value: "en", label: "English" }
      ]
    }
  )));
}
function App() {
  const [tweaks, setTweak] = useTweaks(TWEAK_DEFAULTS);
  const [leadHighlight, setLeadHighlight] = useState(0);
  const leadFormRef = useRef(null);
  const lang = tweaks.lang || "es";
  const t = window.SX_COPY[lang] || window.SX_COPY.es;
  const paletteAttr = tweaks.palette === "mint" ? "mint" : tweaks.palette === "adobe" ? "adobe" : "solar";
  const densityAttr = tweaks.density === "default" ? null : tweaks.density;
  useReveal();
  const navSections = [
    { id: "top", label: lang === "es" ? "Inicio" : "Home" },
    { id: "como", label: lang === "es" ? "C\xF3mo funciona" : "How" },
    { id: "escaner", label: lang === "es" ? "Esc\xE1ner" : "Scanner" },
    { id: "calc", label: lang === "es" ? "Calculadora" : "Calculator" },
    { id: "producto", label: lang === "es" ? "Producto" : "Product" },
    { id: "fuentes", label: lang === "es" ? "Fuentes" : "Sources" },
    { id: "planes", label: lang === "es" ? "Planes" : "Pricing" },
    { id: "cta", label: lang === "es" ? "Cotizar" : "Quote" }
  ];
  function setLang(l) {
    setTweak("lang", l);
  }
  function openLead() {
    setLeadHighlight((x) => x + 1);
    if (leadFormRef.current) {
      const y = leadFormRef.current.getBoundingClientRect().top + window.pageYOffset - 80;
      window.scrollTo({ top: y, behavior: "smooth" });
    }
  }
  return /* @__PURE__ */ React.createElement(
    "div",
    {
      className: "sx-landing",
      "data-palette": paletteAttr,
      ...densityAttr ? { "data-density": densityAttr } : {}
    },
    /* @__PURE__ */ React.createElement(Nav, { t, lang, setLang, onOpenLead: openLead }),
    /* @__PURE__ */ React.createElement(Hero, { t }),
    /* @__PURE__ */ React.createElement(Marquee, { items: t.marquee }),
    /* @__PURE__ */ React.createElement(BigStat, { t }),
    /* @__PURE__ */ React.createElement(How, { t }),
    /* @__PURE__ */ React.createElement(Scanner, { t }),
    /* @__PURE__ */ React.createElement(Calc, { t, onOpenLead: openLead }),
    /* @__PURE__ */ React.createElement(Diff, { t }),
    /* @__PURE__ */ React.createElement(Showcase, { t }),
    /* @__PURE__ */ React.createElement(Fuentes, { t }),
    /* @__PURE__ */ React.createElement(Casos, { t }),
    /* @__PURE__ */ React.createElement(Pilotos, { t }),
    /* @__PURE__ */ React.createElement(Planes, { t, onOpenLead: openLead }),
    /* @__PURE__ */ React.createElement(FAQ, { t }),
    /* @__PURE__ */ React.createElement(CTAFinal, { t, leadOpen: leadHighlight, leadFormRef }),
    /* @__PURE__ */ React.createElement(Footer, { t }),
    /* @__PURE__ */ React.createElement(ScrollProgress, null),
    /* @__PURE__ */ React.createElement(SideDots, { sections: navSections })
  );
}
ReactDOM.createRoot(document.getElementById("root")).render(/* @__PURE__ */ React.createElement(App, null));
