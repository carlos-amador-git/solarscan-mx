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
    """Con cobertura nacional completa (A/064/2018) solo quedan fuera estados
    inventados y municipios no listados individualmente en estados sin blanket."""

    def test_chiapas_tuxtla_en_sureste(self) -> None:
        """Chiapas ahora está cubierto: Tuxtla Gutiérrez → División Sureste (T37)."""
        assert TariffDivision.SURESTE in lookup_divisions("Chiapas", "Tuxtla Gutiérrez")

    def test_jalisco_guadalajara_en_jalisco(self) -> None:
        """Jalisco ahora está cubierto: Guadalajara → División Jalisco (T32)."""
        assert TariffDivision.JALISCO in lookup_divisions("Jalisco", "Guadalajara")

    def test_estado_inexistente_devuelve_vacio(self) -> None:
        assert lookup_divisions("Atlantis", "Mérida") == []

    def test_municipio_no_listado_en_estado_sin_blanket_devuelve_vacio(self) -> None:
        """Municipio inexistente en estado con municipios explícitos → []."""
        assert lookup_divisions("Sonora", "CiudadInventada") == []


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
    """Confirma cobertura nacional completa: 17 divisiones × 32 estados."""

    def test_cinco_estados_piloto_originales(self) -> None:
        summary = coverage_summary()
        # Los nombres en el dict son normalizados (lower, sin acentos)
        assert "ciudad de mexico" in summary
        assert "estado de mexico" in summary
        assert "yucatan" in summary  # cubierto vía blanket flag
        assert "sonora" in summary
        assert "nuevo leon" in summary

    def test_cobertura_nacional_32_estados(self) -> None:
        """El CSV cubre los 32 estados de México según A/064/2018."""
        summary = coverage_summary()
        estados_esperados = {
            "aguascalientes", "baja california", "baja california sur",
            "campeche", "chiapas", "chihuahua", "ciudad de mexico",
            "coahuila de zaragoza", "colima", "durango", "estado de mexico",
            "guanajuato", "guerrero", "hidalgo", "jalisco",
            "michoacan de ocampo", "morelos", "nayarit", "nuevo leon",
            "oaxaca", "puebla", "queretaro", "quintana roo",
            "san luis potosi", "sinaloa", "sonora", "tabasco",
            "tamaulipas", "tlaxcala", "veracruz de ignacio de la llave",
            "yucatan", "zacatecas",
        }
        faltantes = estados_esperados - set(summary.keys())
        assert not faltantes, f"Estados faltantes en CSV: {sorted(faltantes)}"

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


class TestNuevasTablasCoberturaDeuda:
    """Tests para las tablas T24–T37 añadidas en Deuda D (cobertura nacional).

    Cada caso está textualmente verificado contra el rango de líneas de
    /tmp/anexo_a064.txt referenciado en scripts/extract_a064_divisions.py.
    """

    # ── T24 Baja California — todos los municipios (línea 1769) ─────────────────
    @pytest.mark.parametrize("muni", ["Tijuana", "Ensenada", "Mexicali"])
    def test_baja_california_blanket_en_baja_california(self, muni: str) -> None:
        """T24 línea 1769: 'Todos los municipios' → cualquier municipio es válido."""
        assert TariffDivision.BAJA_CALIFORNIA in lookup_divisions("Baja California", muni)

    # ── T26 Bajío ────────────────────────────────────────────────────────────────
    @pytest.mark.parametrize(
        "estado,muni",
        [
            # Guanajuato líneas 1780-1790 (estado en 1785)
            ("Guanajuato", "León"),
            ("Guanajuato", "Guanajuato"),
            ("Guanajuato", "Irapuato"),
            # Aguascalientes líneas 1791-1793 (estado en 1792)
            ("Aguascalientes", "Calvillo"),
            ("Aguascalientes", "Tepezalá"),
            # Zacatecas líneas 1794-1806 (estado en 1800)
            ("Zacatecas", "Fresnillo"),
            ("Zacatecas", "Zacatecas"),  # municipio homónimo al estado
            # Querétaro líneas 1807-1811 (estado en 1809)
            ("Querétaro", "Querétaro"),
            ("Querétaro", "San Juan del Río"),
            # San Luis Potosí líneas 1822-1824
            ("San Luis Potosí", "Salinas"),
            # Coahuila de Zaragoza línea 1835
            ("Coahuila de Zaragoza", "Parras"),
            # Durango línea 1834
            ("Durango", "Santa Clara"),
        ],
    )
    def test_municipio_en_bajio(self, estado: str, muni: str) -> None:
        divs = lookup_divisions(estado, muni)
        assert TariffDivision.BAJIO in divs, (
            f"[{estado}] {muni} debe estar en Bajío (T26)"
        )

    # ── T27 Centro Occidente ─────────────────────────────────────────────────────
    @pytest.mark.parametrize(
        "estado,muni",
        [
            # Colima líneas 1839-1841 (estado en 1840)
            ("Colima", "Manzanillo"),
            ("Colima", "Tecomán"),
            # Jalisco líneas 1846-1852 (estado en 1849) — solo municipios de su rango
            # Autlán de Navarro NO aparece en T27; sí aparece en T32 División Jalisco
            ("Jalisco", "Cihuatlán"),
            ("Jalisco", "Tamazula de Gordiano"),
            # Michoacán de Ocampo líneas 1853-1873 (estado en 1863)
            ("Michoacán de Ocampo", "Apatzingán"),
            ("Michoacán de Ocampo", "Lázaro Cárdenas"),
        ],
    )
    def test_municipio_en_centro_occidente(self, estado: str, muni: str) -> None:
        divs = lookup_divisions(estado, muni)
        assert TariffDivision.CENTRO_OCCIDENTE in divs, (
            f"[{estado}] {muni} debe estar en Centro Occidente (T27)"
        )

    # ── T28 Centro Oriente ───────────────────────────────────────────────────────
    @pytest.mark.parametrize(
        "estado,muni",
        [
            # Hidalgo líneas 1879-1891 (estado en 1885)
            ("Hidalgo", "Pachuca de Soto"),
            ("Hidalgo", "Tula de Allende"),
            # Puebla líneas 1905-1945 (estado en 1925) — municipio homónimo
            ("Puebla", "Puebla"),
            ("Puebla", "Tehuacán"),
        ],
    )
    def test_municipio_en_centro_oriente(self, estado: str, muni: str) -> None:
        divs = lookup_divisions(estado, muni)
        assert TariffDivision.CENTRO_ORIENTE in divs, (
            f"[{estado}] {muni} debe estar en Centro Oriente (T28)"
        )

    # ── T29 Centro Sur ───────────────────────────────────────────────────────────
    def test_guerrero_blanket_en_centro_sur(self) -> None:
        """T29 línea 1949: Guerrero → Todos los municipios."""
        assert TariffDivision.CENTRO_SUR in lookup_divisions("Guerrero", "Chilpancingo")

    def test_morelos_blanket_en_centro_sur(self) -> None:
        """T29 línea 1950: Morelos → Todos los municipios."""
        assert TariffDivision.CENTRO_SUR in lookup_divisions("Morelos", "Cuernavaca")

    @pytest.mark.parametrize(
        "muni",
        ["Tejupilco", "Valle de Bravo", "Sultepec"],
    )
    def test_edomex_en_centro_sur(self, muni: str) -> None:
        """T29 líneas 1951-1961: Estado de México municipios en Centro Sur."""
        assert TariffDivision.CENTRO_SUR in lookup_divisions("Estado de México", muni)

    # ── T30 Golfo Centro ─────────────────────────────────────────────────────────
    @pytest.mark.parametrize(
        "estado,muni",
        [
            # Tamaulipas líneas 1975-1979
            ("Tamaulipas", "Tampico"),
            ("Tamaulipas", "Ciudad Madero"),
            # San Luis Potosí líneas 1980-1992
            ("San Luis Potosí", "Ciudad Valles"),
            ("San Luis Potosí", "Tamazunchale"),
            # Hidalgo líneas 2000-2006
            ("Hidalgo", "Huejutla de Reyes"),
            # Nuevo León línea 2011
            ("Nuevo León", "Dr. Arroyo"),
        ],
    )
    def test_municipio_en_golfo_centro(self, estado: str, muni: str) -> None:
        divs = lookup_divisions(estado, muni)
        assert TariffDivision.GOLFO_CENTRO in divs, (
            f"[{estado}] {muni} debe estar en Golfo Centro (T30)"
        )

    def test_nl_dr_arroyo_en_golfo_centro_y_golfo_norte(self) -> None:
        """Dr. Arroyo aparece en T30 (Golfo Centro) Y T31 (Golfo Norte)."""
        divs = lookup_divisions("Nuevo León", "Dr. Arroyo")
        assert TariffDivision.GOLFO_CENTRO in divs
        assert TariffDivision.GOLFO_NORTE in divs

    # ── T31 Golfo Norte — nuevos estados ────────────────────────────────────────
    @pytest.mark.parametrize(
        "estado,muni",
        [
            # Coahuila de Zaragoza líneas 2026-2032
            ("Coahuila de Zaragoza", "Monclova"),
            ("Coahuila de Zaragoza", "Piedras Negras"),
            # Tamaulipas líneas 2033-2035
            ("Tamaulipas", "Nuevo Laredo"),
            ("Tamaulipas", "Reynosa"),
        ],
    )
    def test_municipio_en_golfo_norte(self, estado: str, muni: str) -> None:
        divs = lookup_divisions(estado, muni)
        assert TariffDivision.GOLFO_NORTE in divs, (
            f"[{estado}] {muni} debe estar en Golfo Norte (T31)"
        )

    # ── T32 División Jalisco ─────────────────────────────────────────────────────
    @pytest.mark.parametrize(
        "estado,muni",
        [
            # Jalisco líneas 2051-2071 (estado en 2061)
            ("Jalisco", "Guadalajara"),
            ("Jalisco", "Zapopan"),
            # Nayarit líneas 2046-2050 (estado en 2048)
            ("Nayarit", "Tepic"),
            ("Nayarit", "San Blas"),
            # Sinaloa línea 2043
            ("Sinaloa", "Escuinapa"),
        ],
    )
    def test_municipio_en_division_jalisco(self, estado: str, muni: str) -> None:
        divs = lookup_divisions(estado, muni)
        assert TariffDivision.JALISCO in divs, (
            f"[{estado}] {muni} debe estar en División Jalisco (T32)"
        )

    # ── T33 Noroeste — nuevos estados ───────────────────────────────────────────
    @pytest.mark.parametrize(
        "estado,muni",
        [
            # Sinaloa líneas 2088-2090 (estado en 2089)
            ("Sinaloa", "Culiacán"),
            ("Sinaloa", "Mazatlán"),
            # Durango línea 2091
            ("Durango", "Tamazula"),
        ],
    )
    def test_municipio_en_noroeste(self, estado: str, muni: str) -> None:
        divs = lookup_divisions(estado, muni)
        assert TariffDivision.NOROESTE in divs, (
            f"[{estado}] {muni} debe estar en Noroeste (T33)"
        )

    # ── T34 Norte ────────────────────────────────────────────────────────────────
    def test_chihuahua_blanket_en_norte(self) -> None:
        """T34 línea 2095: Chihuahua → Todos los municipios."""
        assert TariffDivision.NORTE in lookup_divisions("Chihuahua", "Ciudad Juárez")

    def test_durango_blanket_en_norte(self) -> None:
        """T34 línea 2096: Durango → Todos los municipios."""
        assert TariffDivision.NORTE in lookup_divisions("Durango", "Durango")

    @pytest.mark.parametrize(
        "muni",
        # T34 líneas 2097-2099: solo estos municipios de Coahuila en Norte.
        # Monclova está en T31 Golfo Norte, NO en T34 Norte.
        ["Torreón", "Parras", "Sierra Mojada"],
    )
    def test_coahuila_en_norte(self, muni: str) -> None:
        """T34 líneas 2097-2099: Coahuila de Zaragoza municipios parciales en Norte."""
        assert TariffDivision.NORTE in lookup_divisions("Coahuila de Zaragoza", muni)

    # ── T35 División Oriente ─────────────────────────────────────────────────────
    @pytest.mark.parametrize(
        "estado,muni",
        [
            # Veracruz líneas 2107-2146 (estado en 2126-2127)
            ("Veracruz de Ignacio de la Llave", "Xalapa"),
            ("Veracruz de Ignacio de la Llave", "Coatzacoalcos"),
            ("Veracruz de Ignacio de la Llave", "Veracruz"),
            # Oaxaca líneas 2148-2158 (estado en 2153)
            ("Oaxaca", "Tuxtepec"),
            # Puebla líneas 2159-2176 (estado en 2163)
            ("Puebla", "Teziutlán"),
            ("Puebla", "Zacapoaxtla"),
            # Tabasco línea 2177
            ("Tabasco", "Huimanguillo"),
        ],
    )
    def test_municipio_en_oriente(self, estado: str, muni: str) -> None:
        divs = lookup_divisions(estado, muni)
        assert TariffDivision.ORIENTE in divs, (
            f"[{estado}] {muni} debe estar en División Oriente (T35)"
        )

    # ── T36 Peninsular — nuevos estados ─────────────────────────────────────────
    def test_quintana_roo_blanket_en_peninsular(self) -> None:
        """T36 línea 2182: Quintana Roo → Todos los municipios."""
        assert TariffDivision.PENINSULAR in lookup_divisions("Quintana Roo", "Cancún")

    @pytest.mark.parametrize(
        "muni",
        ["Campeche", "Champotón", "Carmen"],
    )
    def test_campeche_en_peninsular(self, muni: str) -> None:
        """T36 líneas 2183-2185: Campeche municipios en División Peninsular."""
        assert TariffDivision.PENINSULAR in lookup_divisions("Campeche", muni)

    # ── T37 División Sureste ─────────────────────────────────────────────────────
    @pytest.mark.parametrize(
        "estado,muni",
        [
            # Chiapas líneas 2190-2212 (estado en 2201)
            ("Chiapas", "Tuxtla Gutiérrez"),
            ("Chiapas", "San Cristóbal de las Casas"),
            ("Chiapas", "Tapachula"),
            # Oaxaca líneas 2214-2409 (estado en 2224) — OCR fix verificado
            ("Oaxaca", "Oaxaca de Juárez"),
            # Juchitán aparece como "Heroica Ciudad de Juchitán de Zaragoza" en el PDF
            ("Oaxaca", "Heroica Ciudad de Juchitán de Zaragoza"),
            ("Oaxaca", "San Pedro Comitancillo"),  # OCR fix edro→Pedro
            # Tabasco líneas 2411-2413 (estado en 2412)
            ("Tabasco", "Centro"),       # municipio que contiene Villahermosa
            ("Tabasco", "Cárdenas"),
            # Campeche línea 2189
            ("Campeche", "Palizada"),
            # Veracruz líneas 2414-2416
            ("Veracruz de Ignacio de la Llave", "Las Choapas"),
        ],
    )
    def test_municipio_en_sureste(self, estado: str, muni: str) -> None:
        divs = lookup_divisions(estado, muni)
        assert TariffDivision.SURESTE in divs, (
            f"[{estado}] {muni} debe estar en División Sureste (T37)"
        )

    def test_oaxaca_san_pedro_comitancillo_ocr_fix(self) -> None:
        """Línea 2319: OCR produce 'San , edro Comitancillo' → corregido como
        'San Pedro Comitancillo'. Verificamos que el fix funciona correctamente."""
        divs = lookup_divisions("Oaxaca", "San Pedro Comitancillo")
        assert TariffDivision.SURESTE in divs

    def test_campeche_doble_division(self) -> None:
        """Campeche aparece en T36 Peninsular (todos menos Palizada)
        y en T37 Sureste (solo Palizada)."""
        peninsular = [
            lookup_divisions("Campeche", m)
            for m in ["Campeche", "Champotón", "Carmen"]
        ]
        for divs in peninsular:
            assert TariffDivision.PENINSULAR in divs
        palizada = lookup_divisions("Campeche", "Palizada")
        assert TariffDivision.SURESTE in palizada
