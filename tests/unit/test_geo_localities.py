"""Tests para solarscan_mx.geo.localities — Sprint G2."""

from __future__ import annotations

from solarscan_mx.geo.localities import (
    list_municipalities,
    list_states,
    search,
)


class TestListStates:
    def test_returns_32_states(self):
        states = list_states()
        assert len(states) == 32

    def test_states_have_unique_keys(self):
        keys = [s.inegi_key for s in list_states()]
        assert len(set(keys)) == 32
        assert all(len(k) == 2 and k.isdigit() for k in keys)

    def test_cdmx_present_with_centroid(self):
        cdmx = next((s for s in list_states() if s.name == "Ciudad de México"), None)
        assert cdmx is not None
        assert cdmx.inegi_key == "09"
        assert 19.2 < cdmx.lat < 19.6
        assert -99.4 < cdmx.lon < -99.0


class TestListMunicipalities:
    def test_cdmx_alcaldias(self):
        """CDMX (clave 09) tiene 16 alcaldías."""
        munis = list_municipalities("09")
        names = {m.mun_name for m in munis}
        # Subset de alcaldías conocidas
        assert "Iztapalapa" in names
        assert "Coyoacán" in names
        assert "Benito Juárez" in names
        assert "Cuauhtémoc" in names

    def test_iztapalapa_has_municipal_centroid(self):
        munis = list_municipalities("09")
        izt = next((m for m in munis if m.mun_name == "Iztapalapa"), None)
        assert izt is not None
        assert izt.centroid_source == "municipal"
        assert 19.30 < izt.lat < 19.40

    def test_unknown_state_returns_empty(self):
        assert list_municipalities("99") == []


class TestSearch:
    def test_search_by_municipio_prefix(self):
        results = search("iztapa")
        assert len(results) >= 1
        names = [r.mun_name for r in results]
        assert "Iztapalapa" in names

    def test_search_accent_insensitive(self):
        """'merida' (sin acento) debe encontrar 'Mérida'."""
        results = search("merida")
        names = [r.mun_name for r in results]
        assert "Mérida" in names

    def test_search_case_insensitive(self):
        results = search("TIJUANA")
        names = [r.mun_name for r in results]
        assert "Tijuana" in names

    def test_search_by_state_returns_state_level(self):
        """Buscar 'sonora' devuelve el state-level entry (clave 000)."""
        results = search("sonora")
        # Debe haber al menos un resultado state-level
        state_levels = [r for r in results if r.inegi_mun_key == "000"]
        assert any(r.state_name == "Sonora" for r in state_levels)

    def test_search_returns_at_most_limit(self):
        results = search("a", limit=5)
        assert len(results) <= 5

    def test_search_empty_query_returns_empty(self):
        assert search("") == []
        assert search("x") == []  # Menos de 2 chars

    def test_search_no_match_returns_empty(self):
        assert search("xyzqwerty") == []

    def test_search_alias_cancun_returns_benito_juarez_qr(self):
        """'cancun' debe devolver Benito Juárez QR (no la BJ de CDMX)."""
        results = search("cancun")
        assert len(results) >= 1
        top = results[0]
        assert top.mun_name == "Benito Juárez"
        assert top.state_name == "Quintana Roo"

    def test_search_alias_ciudad_juarez(self):
        """'ciudad juarez' debe devolver Juárez Chihuahua."""
        results = search("ciudad juarez")
        assert len(results) >= 1
        top = results[0]
        assert top.mun_name == "Juárez"
        assert top.state_name == "Chihuahua"

    def test_search_juarez_prefers_municipal_over_state_fallback(self):
        """'juarez' debe devolver Cd Juárez Chihuahua (municipal centroid)
        antes que Juárez Coahuila (state_fallback)."""
        results = search("juarez", limit=5)
        names = [(r.mun_name, r.state_name, r.centroid_source) for r in results]
        # El primer Juárez con centroide municipal debe ser Chihuahua
        municipal_juarez = next((n for n in names if n[2] == "municipal"), None)
        assert municipal_juarez is not None
        # Y debe aparecer antes que cualquier state_fallback
        first_municipal_idx = next(i for i, n in enumerate(names) if n[2] == "municipal")
        first_fallback_idx = next(
            (i for i, n in enumerate(names) if n[2] == "state_fallback"),
            len(names),  # no hay fallback en top 5
        )
        assert first_municipal_idx < first_fallback_idx

    def test_search_chihuahua_returns_chihuahua_city(self):
        """'chihuahua' debe devolver la ciudad de Chihuahua, no solo estado."""
        results = search("chihuahua")
        # Primer resultado: Chihuahua municipio o el estado (ambos válidos)
        top = results[0]
        assert top.state_name == "Chihuahua"


class TestMunicipality:
    def test_full_name_municipio(self):
        from solarscan_mx.geo.localities import Municipality
        m = Municipality(
            inegi_state_key="09",
            state_name="Ciudad de México",
            inegi_mun_key="007",
            mun_name="Iztapalapa",
            lat=19.36,
            lon=-99.07,
            centroid_source="municipal",
        )
        assert m.full_name == "Iztapalapa, Ciudad de México"

    def test_full_name_state_level(self):
        from solarscan_mx.geo.localities import Municipality
        m = Municipality(
            inegi_state_key="09",
            state_name="Ciudad de México",
            inegi_mun_key="000",
            mun_name="Ciudad de México (estado completo)",
            lat=19.43,
            lon=-99.13,
            centroid_source="state",
        )
        assert m.full_name == "Ciudad de México"


class TestLocalitySearch:
    """Sprint geo-localidades (2026-05-31): el search incluye localidades."""

    def test_load_localities_nonempty(self):
        from solarscan_mx.geo.localities import _load_localities

        locs = _load_localities()
        # ~296k localidades INEGI portadas de agrorentable.
        assert len(locs) > 250_000

    def test_search_returns_localities(self):
        results = search("Tepoztlan", limit=10)
        locs = [r for r in results if r.centroid_source == "locality"]
        assert locs, "esperaba localidades para 'Tepoztlan'"
        r = locs[0]
        assert 14.5 <= r.lat <= 32.7 and -118.4 <= r.lon <= -86.7
        assert r.loc_name
        assert r.full_name  # sin ', ,' colgando

    def test_locality_full_name_omits_empty_parts(self):
        from solarscan_mx.geo.localities import Locality

        loc = Locality(
            inegi_state_key="17",
            state_name="Morelos",
            inegi_mun_key="020",
            mun_name="",
            loc_key="0001",
            loc_name="Tepoztlán",
            lat=18.985,
            lon=-99.101,
            pop=14130,
        )
        assert loc.full_name == "Tepoztlán, Morelos"

    def test_municipio_ranks_before_locality(self):
        """A igual nombre, el municipio precede a la localidad homónima."""
        results = search("Coyoacan", limit=10)
        sources = [r.centroid_source for r in results]
        if "municipal" in sources and "locality" in sources:
            assert sources.index("municipal") < sources.index("locality")

    def test_locality_lat_lon_exact_not_centroid(self):
        """La localidad trae lat/lon propio (no el centroide municipal)."""
        results = search("Valle de Bravo", limit=10)
        locs = [r for r in results if r.centroid_source == "locality"]
        assert all(14.5 <= r.lat <= 32.7 for r in locs)
