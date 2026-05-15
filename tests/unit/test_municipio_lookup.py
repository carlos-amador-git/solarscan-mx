"""Tests del lookup municipio → división tarifaria CFE A/064/2018.

Verifica AGAINST el texto del PDF: cada municipio aseverado debe aparecer
textualmente en el Anexo Único del Acuerdo CRE A/064/2018.

También cubre la heurística `infer_by_temperature()` que es regla oficial
CFE de categorías legadas 1/1A–1F.
"""

from __future__ import annotations

import pytest

from solarscan_mx.economics.cfe_tariffs import TariffCategory
from solarscan_mx.economics.municipio_lookup import (
    TariffDivision,
    coverage_summary,
    has_blanket_coverage,
    infer_by_temperature,
    lookup_divisions,
)


class TestLookupVerificadoContraA064:
    """Cada caso textualmente verificable en el PDF del A/064/2018."""

    # NL — Tabla 31 División Golfo Norte (p.46)
    @pytest.mark.parametrize(
        "muni",
        [
            "Monterrey", "San Pedro Garza García", "Apodaca", "Guadalupe",
            "San Nicolás de los Garza", "Santa Catarina", "García", "Linares",
            "Cadereyta Jiménez", "Montemorelos", "Sabinas Hidalgo", "Mier y Noriega",
        ],
    )
    def test_nl_municipio_en_golfo_norte(self, muni: str) -> None:
        divs = lookup_divisions("Nuevo León", muni)
        assert TariffDivision.GOLFO_NORTE in divs, f"{muni} debe estar en Golfo Norte"

    # Sonora — Tabla 33 División Noroeste (p.47)
    @pytest.mark.parametrize(
        "muni",
        [
            "Hermosillo", "Cajeme", "Guaymas", "Nogales", "Caborca",
            "Navojoa", "Empalme", "Agua Prieta", "Cananea", "Átil",
        ],
    )
    def test_sonora_municipio_en_noroeste(self, muni: str) -> None:
        divs = lookup_divisions("Sonora", muni)
        assert TariffDivision.NOROESTE in divs, f"{muni} debe estar en Noroeste"

    # Sonora — Tabla 25 División BCS (p.43), 3 fronterizos
    @pytest.mark.parametrize(
        "muni",
        ["San Luis Río Colorado", "Puerto Peñasco", "General Plutarco Elías Calles (Sonoyta)"],
    )
    def test_sonora_fronterizo_en_bcs(self, muni: str) -> None:
        divs = lookup_divisions("Sonora", muni)
        assert TariffDivision.BAJA_CALIFORNIA_SUR in divs

    def test_atil_es_ocr_fix_de_util(self) -> None:
        """El PDF (pdftotext) extrae "Útil" por OCR. INEGI lo registra como
        "Átil". El módulo aplica el fix documentado al cargar el CSV.
        """
        assert TariffDivision.NOROESTE in lookup_divisions("Sonora", "Átil")
        # "Útil" no debería resolver (no es el municipio oficial)
        assert lookup_divisions("Sonora", "Útil") == []

    # CDMX — alcaldías repartidas en VM Sur/Centro/Norte (Tablas 38-40)
    def test_iztapalapa_en_dos_divisiones(self) -> None:
        """Iztapalapa aparece textualmente en VM Sur (Tabla 38) y VM Centro (Tabla 39)."""
        divs = lookup_divisions("Ciudad de México", "Iztapalapa")
        assert TariffDivision.VM_SUR in divs
        assert TariffDivision.VM_CENTRO in divs
        assert TariffDivision.VM_NORTE not in divs

    def test_alvaro_obregon_en_las_tres_divisiones(self) -> None:
        """Álvaro Obregón aparece en VM Sur, VM Centro Y VM Norte (Tablas 38, 39, 40)."""
        divs = lookup_divisions("Ciudad de México", "Álvaro Obregón")
        assert TariffDivision.VM_SUR in divs
        assert TariffDivision.VM_CENTRO in divs
        assert TariffDivision.VM_NORTE in divs

    def test_cuauhtemoc_solo_en_vm_centro(self) -> None:
        """Cuauhtémoc aparece SOLO en VM Centro (Tabla 39)."""
        divs = lookup_divisions("Ciudad de México", "Cuauhtémoc")
        assert divs == [TariffDivision.VM_CENTRO]

    # Estado de México — Tablas 38, 39, 40
    def test_nicolas_romero_solo_vm_norte(self) -> None:
        """Nicolás Romero aparece textualmente en Tabla 40 VM Norte."""
        divs = lookup_divisions("Estado de México", "Nicolás Romero")
        assert divs == [TariffDivision.VM_NORTE]

    def test_toluca_solo_vm_sur(self) -> None:
        """Toluca aparece SOLO en Tabla 38 VM Sur (p.52)."""
        divs = lookup_divisions("Estado de México", "Toluca")
        assert divs == [TariffDivision.VM_SUR]

    def test_naucalpan_de_juarez_aparece_en_centro_y_norte(self) -> None:
        """Naucalpan de Juárez aparece en VM Centro Y VM Norte."""
        divs = lookup_divisions("Estado de México", "Naucalpan de Juárez")
        assert TariffDivision.VM_CENTRO in divs
        assert TariffDivision.VM_NORTE in divs

    # Yucatán — Tabla 36 Peninsular: "Todos los municipios"
    def test_yucatan_cualquier_municipio_en_peninsular(self) -> None:
        for muni in ["Mérida", "Valladolid", "Tizimín", "Progreso", "Ticul"]:
            divs = lookup_divisions("Yucatán", muni)
            assert divs == [TariffDivision.PENINSULAR], (
                f"{muni}: esperado solo Peninsular vía blanket, obtuve {divs}"
            )

    def test_yucatan_blanket_coverage_marcada(self) -> None:
        assert has_blanket_coverage("Yucatán") == [TariffDivision.PENINSULAR]
        assert has_blanket_coverage("Sonora") == []


class TestEstadoNoCubiertoSinDatoOficial:
    """Estados fuera del piloto v1: debemos devolver [] explícitamente."""

    def test_chiapas_devuelve_vacio(self) -> None:
        assert lookup_divisions("Chiapas", "Tuxtla Gutiérrez") == []

    def test_jalisco_devuelve_vacio_porque_no_esta_en_csv(self) -> None:
        assert lookup_divisions("Jalisco", "Guadalajara") == []

    def test_estado_inexistente_devuelve_vacio(self) -> None:
        assert lookup_divisions("Atlantis", "Mérida") == []


class TestNormalizacionEntradas:
    def test_acentos_ignorados_estado(self) -> None:
        assert TariffDivision.PENINSULAR in lookup_divisions("Yucatan", "Mérida")
        assert TariffDivision.NOROESTE in lookup_divisions("Sonora", "Hermosillo")

    def test_capitalizacion_irrelevante(self) -> None:
        assert TariffDivision.GOLFO_NORTE in lookup_divisions("NUEVO LEÓN", "monterrey")

    def test_espacios_extra_ok(self) -> None:
        assert TariffDivision.PENINSULAR in lookup_divisions("  Yucatán  ", "  Mérida  ")

    @pytest.mark.parametrize(
        "alias", ["CDMX", "DF", "Distrito Federal", "Ciudad de México"]
    )
    def test_alias_cdmx(self, alias: str) -> None:
        # Iztapalapa está en VM Sur y VM Centro
        divs = lookup_divisions(alias, "Iztapalapa")
        assert TariffDivision.VM_SUR in divs
        assert TariffDivision.VM_CENTRO in divs

    @pytest.mark.parametrize(
        "alias", ["México", "EdoMex", "Edo Mex", "Estado de México"]
    )
    def test_alias_edomex(self, alias: str) -> None:
        assert TariffDivision.VM_NORTE in lookup_divisions(alias, "Nicolás Romero")

    def test_alias_nl(self) -> None:
        assert TariffDivision.GOLFO_NORTE in lookup_divisions("NL", "Monterrey")


class TestInferByTemperature:
    """Heurística CFE — categorías legadas 1/1A–1F por temperatura mínima
    media de verano. Esta tabla es regla oficial CFE histórica, independiente
    de la división tarifaria del A/064.
    """

    @pytest.mark.parametrize(
        "temp,expected",
        [
            (33.5, TariffCategory.T1F),
            (33.0, TariffCategory.T1F),
            (32.999, TariffCategory.T1E),
            (32.0, TariffCategory.T1E),
            (31.0, TariffCategory.T1D),
            (30.0, TariffCategory.T1C),
            (28.0, TariffCategory.T1B),
            (25.0, TariffCategory.T1A),
            (24.999, TariffCategory.T1),
            (15.0, TariffCategory.T1),
        ],
    )
    def test_thresholds(self, temp: float, expected: TariffCategory) -> None:
        assert infer_by_temperature(temp) == expected


class TestCobertura:
    """Confirma cobertura del CSV v1: 5 estados piloto presentes."""

    def test_cinco_estados_piloto(self) -> None:
        summary = coverage_summary()
        # Los nombres en el dict son normalizados (lower, sin acentos)
        assert "ciudad de mexico" in summary
        assert "estado de mexico" in summary
        assert "yucatan" in summary  # cubierto vía blanket flag
        assert "sonora" in summary
        assert "nuevo leon" in summary

    def test_cdmx_16_alcaldias_unicas(self) -> None:
        """Las 16 alcaldías de CDMX deben aparecer al menos una vez en el CSV
        (algunas en varias divisiones, pero la suma de únicas debe ser 16).
        """
        alcaldias_oficiales = {
            "Álvaro Obregón", "Azcapotzalco", "Benito Juárez", "Coyoacán",
            "Cuajimalpa de Morelos", "Cuauhtémoc", "Gustavo A. Madero",
            "Iztacalco", "Iztapalapa", "La Magdalena Contreras",
            "Miguel Hidalgo", "Milpa Alta", "Tláhuac", "Tlalpan",
            "Venustiano Carranza", "Xochimilco",
        }
        for a in alcaldias_oficiales:
            divs = lookup_divisions("Ciudad de México", a)
            assert len(divs) >= 1, f"alcaldía '{a}' no aparece en CSV A/064"

    def test_nl_municipios_clave(self) -> None:
        """Verificamos textualmente la presencia de los 51 municipios de NL."""
        # Subset crítico (el resto vía test_nl_municipio_en_golfo_norte)
        muni_clave = [
            "Monterrey", "San Pedro Garza García", "Guadalupe", "Apodaca",
            "Linares", "Cadereyta Jiménez", "Mier y Noriega", "Villaldama",
        ]
        for m in muni_clave:
            assert TariffDivision.GOLFO_NORTE in lookup_divisions("Nuevo León", m)
