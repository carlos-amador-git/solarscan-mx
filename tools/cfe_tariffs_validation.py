"""Sprint F4 — Validación de tarifas CFE 2026 (Gemini punto ciego B).

Hipótesis (Gemini cross-audit 2026-05-16):
    `data/cfe_tariffs_2026_abril.json` puede estar desactualizado contra el
    portal público de CFE.

Hallazgo crítico (descubierto en este sprint):
    app.cfe.mx devuelve **HTTP 403** a TODO acceso programático (requests,
    headless fetch, ctx_fetch_and_index). El portal protege con WAF/bot
    challenge — la única vía de obtener tarifas vigentes es navegador real
    autenticado o mirror oficial (CRE / Diario Oficial).

Implicación:
    NO podemos validar automáticamente contra la fuente. **Gemini blind
    spot B se confirma parcialmente** — no es que las tarifas sean
    necesariamente incorrectas, sino que **no tenemos mecanismo de
    detección automática de drift**. El proceso real depende de un
    re-scrape manual con sesión browser.

Lo que sí hace este script:
    1. Sanity check estructural del dataset (claves obligatorias,
       bloques ascendentes, precios en rango plausible, IVA correcto).
    2. Cobertura: ¿todas las categorías 1, 1A-1F, DAC están presentes?
    3. Round-trip vía TariffLoader: ¿el JSON construye TariffSchedule
       válidos sin excepciones para todas las categorías × temporadas?
    4. Freshness gate: alerta 🟡 si dataset > 30 días, 🔴 si > 60.
    5. Documenta procedimiento manual de actualización.

Salida: .context/CFE-TARIFFS-VALIDATION.md + .json

Uso: .venv/bin/python tools/cfe_tariffs_validation.py
"""

from __future__ import annotations

import json
import sys
import time
from dataclasses import dataclass, field
from datetime import UTC, date, datetime
from pathlib import Path

from solarscan_mx.economics.cfe_tariffs import TariffCategory
from solarscan_mx.economics.tariff_loader import (
    build_dac_price,
    build_schedule,
)

DATASET_PATH = Path("data/cfe_tariffs_2026_abril.json")
OUT_MD = Path(".context/CFE-TARIFFS-VALIDATION.md")
OUT_JSON = Path(".context/CFE-TARIFFS-VALIDATION.json")

# Rango plausible MXN/kWh para tarifas domésticas mexicanas 2024-2026.
# Subsidiadas (1A-1F básico): 0.5-1.5. DAC y bloque excedente: 3-8.
PRICE_MIN = 0.4
PRICE_MAX = 9.0

REQUIRED_CATEGORIES = {"1", "1A", "1B", "1C", "1D", "1E", "1F", "DAC"}
DAC_REGIONS = {
    "Baja California",
    "Baja California Sur",
    "Central",
    "Noroeste",
    "Norte y Noreste",
    "Sur y Peninsular",
}

SPANISH_MONTHS = {
    "enero": 1, "febrero": 2, "marzo": 3, "abril": 4,
    "mayo": 5, "junio": 6, "julio": 7, "agosto": 8,
    "septiembre": 9, "octubre": 10, "noviembre": 11, "diciembre": 12,
}


@dataclass
class Issue:
    severity: str  # "info" | "warn" | "error"
    where: str
    message: str


@dataclass
class Report:
    dataset_path: str
    scraped_at: str | None
    dataset_month: str | None
    dataset_year: int | None
    days_since_scraped: int | None
    freshness_status: str  # "ok" | "stale_yellow" | "stale_red" | "unknown"
    structural_issues: list[Issue] = field(default_factory=list)
    coverage_issues: list[Issue] = field(default_factory=list)
    roundtrip_issues: list[Issue] = field(default_factory=list)
    sanity_issues: list[Issue] = field(default_factory=list)
    summary: dict = field(default_factory=dict)


def _days_since(iso: str | None) -> int | None:
    if not iso:
        return None
    try:
        d = datetime.fromisoformat(iso.replace("Z", "+00:00"))
    except ValueError:
        return None
    if d.tzinfo is None:
        d = d.replace(tzinfo=UTC)
    return (datetime.now(UTC) - d).days


def _check_structure(d: dict, issues: list[Issue]) -> None:
    for key in ("tariffs", "iva_included", "currency"):
        if key not in d:
            issues.append(Issue("error", "root", f"falta clave obligatoria '{key}'"))
    if d.get("currency") != "MXN":
        issues.append(Issue("warn", "root", f"currency inesperada: {d.get('currency')}"))
    if d.get("iva_included") is not False:
        issues.append(
            Issue(
                "info", "root",
                f"iva_included={d.get('iva_included')} — confirma que el "
                "loader aplica IVA correctamente (esperado: precios SIN IVA)."
            )
        )


def _check_coverage(d: dict, issues: list[Issue]) -> None:
    present = set(d.get("tariffs", {}).keys())
    missing = REQUIRED_CATEGORIES - present
    extra = present - REQUIRED_CATEGORIES
    for cat in sorted(missing):
        issues.append(Issue("error", "tariffs", f"categoría faltante: {cat}"))
    for cat in sorted(extra):
        issues.append(Issue("warn", "tariffs", f"categoría inesperada: {cat}"))

    dac = d.get("tariffs", {}).get("DAC", {})
    dac_regions = {r["region"] for r in dac.get("regional_prices", [])}
    missing_regions = DAC_REGIONS - dac_regions
    for r in sorted(missing_regions):
        issues.append(Issue("error", "tariffs.DAC", f"región DAC faltante: {r}"))


def _check_block_prices(label: str, blocks: list[dict], issues: list[Issue]) -> None:
    if not blocks:
        issues.append(Issue("error", label, "blocks vacíos"))
        return
    prev_upper: float | None = 0.0
    last_price: float | None = None
    for i, b in enumerate(blocks):
        is_last = i == len(blocks) - 1
        upper = b.get("upper_kwh_cumulative")
        price = b.get("price_mxn_per_kwh")
        if not is_last and upper is None:
            issues.append(Issue("error", label, f"bloque {i}: upper_kwh_cumulative=None pero no es último"))
        if is_last and upper is not None:
            issues.append(Issue("error", label, "último bloque debe tener upper_kwh_cumulative=None"))
        if upper is not None and prev_upper is not None and upper <= prev_upper:
            issues.append(Issue("error", label, f"bloque {i}: upper={upper} no es ascendente vs {prev_upper}"))
        if price is None or not isinstance(price, (int, float)):
            issues.append(Issue("error", label, f"bloque {i}: price_mxn_per_kwh inválido ({price})"))
            continue
        if not (PRICE_MIN <= price <= PRICE_MAX):
            issues.append(
                Issue("warn", label,
                      f"bloque {i} ({b.get('label')}): precio {price} fuera de rango "
                      f"plausible [{PRICE_MIN}, {PRICE_MAX}]")
            )
        if last_price is not None and price < last_price:
            issues.append(
                Issue("warn", label,
                      f"bloque {i}: precio {price} es MENOR que el anterior {last_price}, "
                      "tarifas escalonadas normalmente suben con consumo")
            )
        prev_upper = upper
        last_price = price


def _check_sanity(d: dict, issues: list[Issue]) -> None:
    tariffs = d.get("tariffs", {})
    for cat, node in tariffs.items():
        if "blocks" in node:
            _check_block_prices(f"{cat}", node["blocks"], issues)
        if "summer" in node:
            _check_block_prices(f"{cat}/summer", node["summer"].get("blocks", []), issues)
        if "out_of_summer" in node:
            _check_block_prices(f"{cat}/out_of_summer", node["out_of_summer"].get("blocks", []), issues)
        if cat == "DAC":
            fixed = node.get("fixed_charge_mxn")
            if not isinstance(fixed, (int, float)) or fixed < 0:
                issues.append(Issue("error", "DAC", f"fixed_charge_mxn inválido: {fixed}"))
            for r in node.get("regional_prices", []):
                region = r.get("region", "?")
                prices = [
                    r.get("summer_price_mxn_per_kwh"),
                    r.get("out_of_summer_price_mxn_per_kwh"),
                    r.get("single_price_mxn_per_kwh"),
                ]
                valid_prices = [p for p in prices if p is not None]
                if not valid_prices:
                    issues.append(Issue("error", f"DAC/{region}", "ningún precio definido"))
                for p in valid_prices:
                    if not (PRICE_MIN <= p <= PRICE_MAX):
                        issues.append(
                            Issue("warn", f"DAC/{region}",
                                  f"precio {p} fuera de rango plausible")
                        )


def _check_roundtrip(d: dict, issues: list[Issue]) -> None:
    """Construye TariffSchedule para todas las categorías × temporadas relevantes."""
    for cat_str in ("1", "1A", "1B", "1C", "1D", "1E", "1F"):
        try:
            category = TariffCategory(cat_str)
        except ValueError as e:
            issues.append(Issue("error", f"roundtrip/{cat_str}", f"categoría no en enum: {e}"))
            continue
        if cat_str == "1":
            try:
                build_schedule(d, category)
            except Exception as e:  # noqa: BLE001
                issues.append(Issue("error", f"roundtrip/{cat_str}", f"build_schedule falló: {e}"))
        else:
            for season in ("summer", "out_of_summer"):
                try:
                    build_schedule(d, category, season=season)
                except Exception as e:  # noqa: BLE001
                    issues.append(
                        Issue("error", f"roundtrip/{cat_str}/{season}",
                              f"build_schedule falló: {e}")
                    )
    # DAC roundtrip
    for region in DAC_REGIONS:
        try:
            build_dac_price(d, region, season="summer")
            build_dac_price(d, region, season="out_of_summer")
        except Exception as e:  # noqa: BLE001
            issues.append(Issue("error", f"roundtrip/DAC/{region}", f"build_dac_price falló: {e}"))


def _freshness(scraped_at: str | None, month: str | None, year: int | None) -> tuple[int | None, str]:
    """Devuelve (days_since_scraped, status)."""
    days = _days_since(scraped_at)
    if days is None and month and year:
        # Fallback: deduce desde month+year (asumimos día 1 del mes)
        m = SPANISH_MONTHS.get(str(month).lower())
        if m:
            ref = date(int(year), m, 1)
            today = date.today()
            days = (today - ref).days
    if days is None:
        return None, "unknown"
    if days > 60:
        return days, "stale_red"
    if days > 30:
        return days, "stale_yellow"
    return days, "ok"


def run() -> Report:
    d = json.loads(DATASET_PATH.read_text(encoding="utf-8"))

    days, status = _freshness(d.get("scraped_at"), d.get("month"), d.get("year"))

    rep = Report(
        dataset_path=str(DATASET_PATH),
        scraped_at=d.get("scraped_at"),
        dataset_month=str(d.get("month")) if d.get("month") else None,
        dataset_year=d.get("year"),
        days_since_scraped=days,
        freshness_status=status,
    )

    _check_structure(d, rep.structural_issues)
    _check_coverage(d, rep.coverage_issues)
    _check_sanity(d, rep.sanity_issues)
    _check_roundtrip(d, rep.roundtrip_issues)

    all_issues = (
        rep.structural_issues + rep.coverage_issues
        + rep.sanity_issues + rep.roundtrip_issues
    )
    rep.summary = {
        "total_issues": len(all_issues),
        "errors": sum(1 for i in all_issues if i.severity == "error"),
        "warnings": sum(1 for i in all_issues if i.severity == "warn"),
        "info": sum(1 for i in all_issues if i.severity == "info"),
        "freshness_status": status,
        "days_since_scraped": days,
    }
    return rep


def _emit_issues(lines: list[str], title: str, issues: list[Issue]) -> None:
    if not issues:
        lines.append(f"### {title}")
        lines.append("")
        lines.append("✅ Sin hallazgos.")
        lines.append("")
        return
    lines.append(f"### {title}")
    lines.append("")
    lines.append("| Severidad | Ubicación | Mensaje |")
    lines.append("|---|---|---|")
    for i in issues:
        emoji = {"error": "🔴", "warn": "🟡", "info": "🔵"}[i.severity]
        msg = i.message.replace("|", "\\|")
        lines.append(f"| {emoji} {i.severity} | {i.where} | {msg} |")
    lines.append("")


def write_md(rep: Report, path: Path) -> None:
    fresh_emoji = {
        "ok": "✅",
        "stale_yellow": "🟡",
        "stale_red": "🔴",
        "unknown": "❓",
    }[rep.freshness_status]
    lines = [
        "# CFE-TARIFFS-VALIDATION — Sprint F4",
        "",
        f"**Fecha:** {time.strftime('%Y-%m-%d')} | **Dataset:** `{rep.dataset_path}`",
        f"**Scraped:** {rep.scraped_at} ({rep.dataset_month} {rep.dataset_year})",
        f"**Días desde scrape:** {rep.days_since_scraped} {fresh_emoji} ({rep.freshness_status})",
        "",
        "## Hallazgo crítico (Gemini blind spot B parcialmente confirmado)",
        "",
        "El portal **app.cfe.mx devuelve HTTP 403 a TODO acceso programático**",
        "(probado con `requests`, `urllib`, y el sandbox `ctx_fetch_and_index`).",
        "El portal tiene WAF/bot challenge: la única vía de obtener tarifas",
        "vigentes es navegador real, posiblemente autenticado.",
        "",
        "**Implicación:** no podemos detectar drift automáticamente. El dataset",
        "depende de re-scrape manual mensual. Esto **NO refuta** la posibilidad",
        "de que las cifras estén obsoletas, sino que **confirma el riesgo**.",
        "",
        "## Resumen",
        "",
        f"- Total issues: **{rep.summary['total_issues']}**",
        f"  - 🔴 Errors: **{rep.summary['errors']}**",
        f"  - 🟡 Warnings: **{rep.summary['warnings']}**",
        f"  - 🔵 Info: **{rep.summary['info']}**",
        "",
    ]
    _emit_issues(lines, "Estructura", rep.structural_issues)
    _emit_issues(lines, "Cobertura (categorías y regiones)", rep.coverage_issues)
    _emit_issues(lines, "Sanity de precios (rango y monotonía)", rep.sanity_issues)
    _emit_issues(lines, "Round-trip (loader)", rep.roundtrip_issues)

    lines.extend([
        "## Veredicto",
        "",
    ])
    if rep.summary["errors"] > 0:
        lines.append("🔴 **Dataset NO confiable** — errors en estructura/cobertura/round-trip.")
        lines.append("Bloquear despliegue de cambios económicos hasta resolver.")
    elif rep.freshness_status == "stale_red":
        lines.append("🔴 **Dataset >60 días** — programar re-scrape urgente.")
    elif rep.freshness_status == "stale_yellow":
        lines.append("🟡 **Dataset 30-60 días** — re-scrape recomendado.")
    elif rep.summary["warnings"] > 0:
        lines.append("🟡 **Dataset operable con caveats** — revisar warnings antes de confiar 100%.")
    else:
        lines.append("✅ **Dataset estructuralmente sano** — sin errores, frescura OK.")

    lines.extend([
        "",
        "## Procedimiento de actualización manual",
        "",
        "1. Abrir en navegador (sesión real) cada URL de `data/cfe_tariffs_*.json`:",
        "   - https://app.cfe.mx/aplicaciones/ccfe/tarifas/TarifasCRECasa/Tarifas/Tarifa1.aspx",
        "   - .../Tarifa1A.aspx, .../Tarifa1B.aspx, ..., .../Tarifa1F.aspx",
        "   - .../TarifaDAC.aspx",
        "2. Para cada página, copiar la tabla de bloques al nuevo JSON",
        "   `data/cfe_tariffs_YYYY_MES.json` siguiendo el schema actual.",
        "3. Mantener `iva_included: false` y `currency: \"MXN\"`.",
        "4. Actualizar `scraped_at` con ISO 8601 UTC.",
        "5. Correr `pytest tests/unit/test_cfe_tariffs.py tests/unit/test_tariff_loader.py`.",
        "6. Correr `.venv/bin/python tools/cfe_tariffs_validation.py` y verificar veredicto.",
        "7. Commit con mensaje `data: refresh CFE tariffs YYYY-MM`.",
        "",
        "## Recomendaciones de hardening (futuros sprints)",
        "",
        "- Considerar cargar tarifas desde **CRE / Diario Oficial** (PDFs",
        "  mensuales con resolución firmada, sin WAF).",
        "- Añadir CI check semanal que solo dispare en `freshness_status != ok`",
        "  para notificar al CEO sin bloquear despliegues.",
        "- Persistir histórico (`data/cfe_tariffs_*.json` versionado) para",
        "  poder reproducir cálculos pasados al cambiar la tarifa vigente.",
        "",
    ])
    path.write_text("\n".join(lines), encoding="utf-8")


def main() -> int:
    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    rep = run()
    OUT_JSON.write_text(
        json.dumps(
            {
                "dataset_path": rep.dataset_path,
                "scraped_at": rep.scraped_at,
                "dataset_month": rep.dataset_month,
                "dataset_year": rep.dataset_year,
                "days_since_scraped": rep.days_since_scraped,
                "freshness_status": rep.freshness_status,
                "summary": rep.summary,
                "issues": {
                    "structural": [i.__dict__ for i in rep.structural_issues],
                    "coverage": [i.__dict__ for i in rep.coverage_issues],
                    "sanity": [i.__dict__ for i in rep.sanity_issues],
                    "roundtrip": [i.__dict__ for i in rep.roundtrip_issues],
                },
            },
            indent=2, ensure_ascii=False,
        )
    )
    write_md(rep, OUT_MD)

    print(f"\nfreshness: {rep.freshness_status} ({rep.days_since_scraped} días)", file=sys.stderr)
    print(f"errors: {rep.summary['errors']} · warnings: {rep.summary['warnings']}", file=sys.stderr)
    print(f"Reporte: {OUT_MD}", file=sys.stderr)
    print(f"JSON: {OUT_JSON}", file=sys.stderr)
    return 1 if rep.summary["errors"] > 0 else 0


if __name__ == "__main__":
    raise SystemExit(main())
