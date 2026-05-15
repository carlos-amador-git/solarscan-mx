"""Tests Sprint 5A — P1.1 municipio_lookup.

Cubre:
- Lookup por estado + municipio (hits y misses)
- Normalización (acentos, mayúsculas, aliases CDMX/Edomex/NL)
- Heurística temperatura (todos los umbrales CFE)
- Cobertura mínima por estado (≥10 entradas para cada uno de los 5 piloto)
"""

from __future__ import annotations

import pytest

from solarscan_mx.economics.cfe_tariffs import TariffCategory
from solarscan_mx.economics.municipio_lookup import (
    coverage_summary,
    infer_by_temperature,
    lookup_municipio,
)


class TestLookupMunicipio:
    """Lookups directos contra el CSV v1."""

    @pytest.mark.parametrize(
        "estado,municipio,expected",
        [
            # CDMX
            ("Ciudad de México", "Iztapalapa", TariffCategory.T1),
            ("Ciudad de México", "Cuauhtémoc", TariffCategory.T1),
            # Edomex
            ("México", "Nicolás Romero", TariffCategory.T1),
            ("México", "Naucalpan de Juárez", TariffCategory.T1),
            # Yucatán
            ("Yucatán", "Mérida", TariffCategory.T1C),
            ("Yucatán", "Progreso", TariffCategory.T1C),
            # Sonora — Hermosillo es el canónico (Gemini criterio b)
            ("Sonora", "Hermosillo", TariffCategory.T1F),
            ("Sonora", "Ciudad Obregón", TariffCategory.T1E),
            ("Sonora", "Nogales", TariffCategory.T1B),
            # Nuevo León
            ("Nuevo León", "Monterrey", TariffCategory.T1C),
            ("Nuevo León", "Linares", TariffCategory.T1B),
        ],
    )
    def test_known_municipios_hit(
        self, estado: str, municipio: str, expected: TariffCategory
    ) -> None:
        """≥10 municipios conocidos cubriendo los 5 estados piloto."""
        assert lookup_municipio(estado, municipio) == expected

    def test_hermosillo_explicit_1f(self) -> None:
        """Gemini criterio b: Hermosillo → 1F explícito."""
        assert lookup_municipio("Sonora", "Hermosillo") == TariffCategory.T1F

    def test_cdmx_templada_1(self) -> None:
        """Gemini criterio b: CDMX zona templada → 1."""
        for alcaldia in ["Iztapalapa", "Coyoacán", "Cuauhtémoc", "Tlalpan"]:
            assert lookup_municipio("Ciudad de México", alcaldia) == TariffCategory.T1

    def test_municipio_inexistente_devuelve_none(self) -> None:
        assert lookup_municipio("Chiapas", "Tuxtla Gutiérrez") is None
        assert lookup_municipio("Sonora", "Pueblo Inventado") is None

    def test_estado_inexistente_devuelve_none(self) -> None:
        assert lookup_municipio("Atlantis", "Mérida") is None


class TestNormalizacion:
    """Acentos, mayúsculas, espacios, aliases."""

    def test_acentos_ignorados(self) -> None:
        assert lookup_municipio("Yucatan", "Merida") == TariffCategory.T1C
        assert lookup_municipio("Yucatán", "Mérida") == TariffCategory.T1C

    def test_capitalizacion_irrelevante(self) -> None:
        assert lookup_municipio("YUCATÁN", "mérida") == TariffCategory.T1C
        assert lookup_municipio("yucatán", "MÉRIDA") == TariffCategory.T1C

    def test_espacios_ignorados(self) -> None:
        assert lookup_municipio("  Yucatán  ", "  Mérida  ") == TariffCategory.T1C

    def test_alias_cdmx(self) -> None:
        for alias in ["CDMX", "DF", "Distrito Federal", "Ciudad de México"]:
            assert lookup_municipio(alias, "Iztapalapa") == TariffCategory.T1

    def test_alias_edomex(self) -> None:
        for alias in ["México", "EdoMex", "Edo Mex", "Estado de México"]:
            assert lookup_municipio(alias, "Nicolás Romero") == TariffCategory.T1

    def test_alias_nuevo_leon(self) -> None:
        assert lookup_municipio("NL", "Monterrey") == TariffCategory.T1C
        assert lookup_municipio("Nuevo León", "Monterrey") == TariffCategory.T1C


class TestInferByTemperature:
    """Heurística oficial CFE por temperatura mínima media de verano."""

    @pytest.mark.parametrize(
        "temp,expected",
        [
            (33.5, TariffCategory.T1F),   # ≥33 → 1F
            (33.0, TariffCategory.T1F),   # frontera exacta
            (32.5, TariffCategory.T1E),   # ≥32 → 1E
            (31.5, TariffCategory.T1D),   # ≥31 → 1D
            (30.5, TariffCategory.T1C),   # ≥30 → 1C
            (28.5, TariffCategory.T1B),   # ≥28 → 1B
            (25.5, TariffCategory.T1A),   # ≥25 → 1A
            (22.0, TariffCategory.T1),    # <25 → 1 templado
            (15.0, TariffCategory.T1),    # frío
        ],
    )
    def test_thresholds_oficiales(self, temp: float, expected: TariffCategory) -> None:
        assert infer_by_temperature(temp) == expected

    def test_fronteras_exactas(self) -> None:
        """Los umbrales son inclusivos (≥)."""
        assert infer_by_temperature(33.0) == TariffCategory.T1F
        assert infer_by_temperature(32.999) == TariffCategory.T1E
        assert infer_by_temperature(25.0) == TariffCategory.T1A
        assert infer_by_temperature(24.999) == TariffCategory.T1


class TestCobertura:
    """Verifica que el CSV cubre los 5 estados piloto con N>=10 municipios cada uno."""

    def test_los_5_estados_presentes(self) -> None:
        summary = coverage_summary()
        assert "ciudad de mexico" in summary
        assert "mexico" in summary
        assert "yucatan" in summary
        assert "sonora" in summary
        assert "nuevo leon" in summary

    def test_cobertura_minima_por_estado(self) -> None:
        summary = coverage_summary()
        # CDMX 16 alcaldías oficiales, EdoMex >15, Yuc/Sonora/NL >=10 cada uno
        assert summary["ciudad de mexico"] >= 16
        assert summary["mexico"] >= 15
        assert summary["yucatan"] >= 10
        assert summary["sonora"] >= 10
        assert summary["nuevo leon"] >= 10
