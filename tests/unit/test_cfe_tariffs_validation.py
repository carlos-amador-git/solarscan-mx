"""Tests para tools/cfe_tariffs_validation.

Garantizan que el validador detecte regresiones obvias en el dataset
oficial CFE (estructura, cobertura, sanity, round-trip).
"""

from __future__ import annotations

import importlib.util
import json
import sys
from datetime import UTC
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / "tools" / "cfe_tariffs_validation.py"


@pytest.fixture(scope="module")
def validator_module():
    spec = importlib.util.spec_from_file_location("cfe_validation", SCRIPT)
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    sys.modules["cfe_validation"] = mod
    spec.loader.exec_module(mod)
    return mod


def test_dataset_passes_full_validation(validator_module, monkeypatch):
    monkeypatch.chdir(ROOT)
    rep = validator_module.run()
    assert rep.summary["errors"] == 0, (
        f"Dataset oficial tiene errors: "
        f"{[i.__dict__ for i in rep.structural_issues + rep.coverage_issues + rep.roundtrip_issues if i.severity=='error']}"
    )


def test_missing_category_is_error(validator_module, tmp_path, monkeypatch):
    """Si falta una categoría (ej. 1F), el validador debe marcar error."""
    monkeypatch.chdir(ROOT)
    src = json.loads((ROOT / "data" / "cfe_tariffs_2026_abril.json").read_text())
    src["tariffs"].pop("1F")
    dest = tmp_path / "cfe_broken.json"
    dest.write_text(json.dumps(src, ensure_ascii=False))
    monkeypatch.setattr(validator_module, "DATASET_PATH", dest)
    rep = validator_module.run()
    assert rep.summary["errors"] >= 1
    assert any("1F" in i.message for i in rep.coverage_issues)


def test_unreasonable_price_is_warning(validator_module, tmp_path, monkeypatch):
    """Un precio > 9 MXN/kWh dispara warning de sanity."""
    monkeypatch.chdir(ROOT)
    src = json.loads((ROOT / "data" / "cfe_tariffs_2026_abril.json").read_text())
    src["tariffs"]["1"]["blocks"][0]["price_mxn_per_kwh"] = 99.0  # absurdo
    dest = tmp_path / "cfe_outlier.json"
    dest.write_text(json.dumps(src, ensure_ascii=False))
    monkeypatch.setattr(validator_module, "DATASET_PATH", dest)
    rep = validator_module.run()
    assert rep.summary["warnings"] >= 1


def test_freshness_status_ok_for_recent(validator_module):
    """Dataset con scraped_at hoy → status 'ok'."""
    from datetime import datetime
    iso = datetime.now(UTC).isoformat()
    days, status = validator_module._freshness(iso, None, None)
    assert days is not None and days <= 1
    assert status == "ok"


def test_freshness_status_stale_red_for_old(validator_module):
    """Dataset con scraped_at hace 90 días → 'stale_red'."""
    from datetime import datetime, timedelta
    iso = (datetime.now(UTC) - timedelta(days=90)).isoformat()
    days, status = validator_module._freshness(iso, None, None)
    assert days is not None and days >= 89
    assert status == "stale_red"
