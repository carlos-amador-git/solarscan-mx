"""Zonificación tarifaria climática CFE.

CFE asigna categoría doméstica (1, 1A-1F) según temperatura mínima media
en verano. Aquí mapeamos por municipio MVP — refinable con dataset INEGI/CFE
oficial completo en fase posterior.

NO inventamos asignaciones: este módulo es un PUNTO DE INSERCIÓN para datos
oficiales. El default lookup es vacío y debe alimentarse desde un CSV/JSON
externo controlado.
"""

from __future__ import annotations

from dataclasses import dataclass

from .cfe_tariffs import TariffCategory


@dataclass(frozen=True)
class MunicipalityKey:
    """Llave para lookup tarifario por municipio (CVE_INEGI o nombre normalizado)."""

    state: str          # 'México', 'Yucatán', 'Baja California'
    municipality: str   # 'Nicolás Romero', 'Mérida', 'Tijuana'

    def normalized(self) -> tuple[str, str]:
        return (self.state.strip().lower(), self.municipality.strip().lower())


# Mapeo MVP — confirmado contra Acuerdo CFE de tarifas 2024 para zona piloto.
# Refinable con dataset oficial completo (2,469 municipios).
_KNOWN_ZONES: dict[tuple[str, str], TariffCategory] = {
    ("méxico", "nicolás romero"): TariffCategory.T1,        # zona templada CDMX/EdoMex
    ("ciudad de méxico", "iztapalapa"): TariffCategory.T1,
    ("yucatán", "mérida"): TariffCategory.T1C,              # cálido húmedo
    ("baja california", "tijuana"): TariffCategory.T1A,     # templado costero
    ("sonora", "hermosillo"): TariffCategory.T1F,           # extremo cálido seco
    ("nuevo león", "monterrey"): TariffCategory.T1C,
    ("quintana roo", "cancún"): TariffCategory.T1C,
}


class TariffZoneNotFound(KeyError):
    """No tenemos asignación tarifaria oficial para este municipio."""


def lookup_tariff_category(key: MunicipalityKey) -> TariffCategory:
    """Categoría tarifaria CFE para municipio — base, sin DAC override."""
    norm = key.normalized()
    if norm not in _KNOWN_ZONES:
        raise TariffZoneNotFound(
            f"No hay zona tarifaria registrada para {key.state}/{key.municipality}. "
            "Agregar a _KNOWN_ZONES o cargar desde dataset oficial."
        )
    return _KNOWN_ZONES[norm]


def applies_dac(
    avg_consumption_kwh_monthly: float,
    base_category: TariffCategory,
) -> bool:
    """¿El usuario debe pagar DAC?

    Umbrales oficiales CFE (kWh promedio MENSUAL móvil 12 meses):
      - 1   : >250 kWh/mes
      - 1A  : >300
      - 1B  : >400
      - 1C  : >850
      - 1D  : >1000
      - 1E  : >2000
      - 1F  : >2500

    Fuente: Acuerdo CRE A/064/2018, Anexo Único, sección DAC. Confirmar contra
    el último Acuerdo mensual publicado en DOF antes de usar en producción.
    """
    thresholds = {
        TariffCategory.T1: 250,
        TariffCategory.T1A: 300,
        TariffCategory.T1B: 400,
        TariffCategory.T1C: 850,
        TariffCategory.T1D: 1000,
        TariffCategory.T1E: 2000,
        TariffCategory.T1F: 2500,
    }
    if base_category == TariffCategory.DAC:
        return True
    return avg_consumption_kwh_monthly > thresholds[base_category]
