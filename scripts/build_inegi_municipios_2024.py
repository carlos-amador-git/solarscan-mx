"""Sprint G2 — construye dataset INEGI municipios 2024 para búsqueda geográfica.

Estrategia híbrida:
  1. Base: 32 estados con clave INEGI + centroide hardcoded (datos públicos
     bien conocidos — capitales estatales).
  2. Municipios: se extraen de `data/cfe_divisiones_a064_2018.csv` (2208 filas).
     El CSV no tiene centroides por municipio.
  3. Para los municipios sin centroide, usamos el centroide del estado como
     fallback. Esto significa que al buscar un municipio, el mapa centra
     en la capital del estado y el usuario refina con click. Aceptable MVP.
  4. Top-50 municipios populosos (CDMX alcaldías, Guadalajara, Monterrey, etc.)
     reciben centroide específico hardcoded para experiencia mejor.

Output: data/inegi_municipios_2024.csv con columnas:
    inegi_state_key (2 dígitos, "01"-"32")
    state_name
    inegi_mun_key (3 dígitos, "001"-"...")
    mun_name
    lat (centroide municipio si disponible, else centroide estado)
    lon
    centroid_source ("municipal" | "state_fallback")

Uso: .venv/bin/python scripts/build_inegi_municipios_2024.py
"""

from __future__ import annotations

import csv
import sys
import unicodedata
from pathlib import Path

# 32 entidades federativas MX con clave INEGI (2 dígitos) y centroide
# aproximado de la capital estatal (datos públicos, sin scraping).
STATES: dict[str, dict] = {
    "Aguascalientes": {"key": "01", "lat": 21.8853, "lon": -102.2916},
    "Baja California": {"key": "02", "lat": 32.5149, "lon": -117.0382},
    "Baja California Sur": {"key": "03", "lat": 24.1426, "lon": -110.3128},
    "Campeche": {"key": "04", "lat": 19.8302, "lon": -90.5349},
    "Coahuila de Zaragoza": {"key": "05", "lat": 25.4232, "lon": -101.0053},
    "Coahuila": {"key": "05", "lat": 25.4232, "lon": -101.0053},  # alias
    "Colima": {"key": "06", "lat": 19.2433, "lon": -103.7247},
    "Chiapas": {"key": "07", "lat": 16.7569, "lon": -93.1292},
    "Chihuahua": {"key": "08", "lat": 28.6353, "lon": -106.0889},
    "Ciudad de México": {"key": "09", "lat": 19.4326, "lon": -99.1332},
    "Distrito Federal": {"key": "09", "lat": 19.4326, "lon": -99.1332},  # alias legacy
    "Durango": {"key": "10", "lat": 24.0277, "lon": -104.6532},
    "Guanajuato": {"key": "11", "lat": 21.0190, "lon": -101.2574},
    "Guerrero": {"key": "12", "lat": 17.5506, "lon": -99.5040},
    "Hidalgo": {"key": "13", "lat": 20.0911, "lon": -98.7624},
    "Jalisco": {"key": "14", "lat": 20.6597, "lon": -103.3496},
    "México": {"key": "15", "lat": 19.4969, "lon": -99.7233},
    "Estado de México": {"key": "15", "lat": 19.4969, "lon": -99.7233},  # alias
    "Michoacán de Ocampo": {"key": "16", "lat": 19.7008, "lon": -101.1846},
    "Michoacán": {"key": "16", "lat": 19.7008, "lon": -101.1846},  # alias
    "Morelos": {"key": "17", "lat": 18.9244, "lon": -99.2210},
    "Nayarit": {"key": "18", "lat": 21.7514, "lon": -104.8455},
    "Nuevo León": {"key": "19", "lat": 25.6866, "lon": -100.3161},
    "Oaxaca de Juárez": {"key": "20", "lat": 17.0732, "lon": -96.7266},
    "Oaxaca": {"key": "20", "lat": 17.0732, "lon": -96.7266},  # alias
    "Puebla": {"key": "21", "lat": 19.0414, "lon": -98.2063},
    "Querétaro": {"key": "22", "lat": 20.5888, "lon": -100.3899},
    "Quintana Roo": {"key": "23", "lat": 21.1619, "lon": -86.8515},
    "San Luis Potosí": {"key": "24", "lat": 22.1565, "lon": -100.9855},
    "Sinaloa": {"key": "25", "lat": 24.8091, "lon": -107.3940},
    "Sonora": {"key": "26", "lat": 29.0729, "lon": -110.9559},
    "Tabasco": {"key": "27", "lat": 17.9892, "lon": -92.9281},
    "Tamaulipas": {"key": "28", "lat": 23.7369, "lon": -99.1411},
    "Tlaxcala": {"key": "29", "lat": 19.3139, "lon": -98.2404},
    "Veracruz de Ignacio de la Llave": {"key": "30", "lat": 19.1738, "lon": -96.1342},
    "Veracruz": {"key": "30", "lat": 19.1738, "lon": -96.1342},  # alias
    "Yucatán": {"key": "31", "lat": 20.9674, "lon": -89.5926},
    "Zacatecas": {"key": "32", "lat": 22.7709, "lon": -102.5832},
}

# Top municipios populosos con centroide específico (no fallback al estado).
# Datos públicos (Wikipedia / INEGI 2020 census centroids). 50 entries.
MUNI_CENTROIDS: dict[tuple[str, str], tuple[float, float]] = {
    # CDMX alcaldías
    ("09", "Álvaro Obregón"): (19.3589, -99.2086),
    ("09", "Azcapotzalco"): (19.4853, -99.1844),
    ("09", "Benito Juárez"): (19.3725, -99.1565),
    ("09", "Coyoacán"): (19.3494, -99.1620),
    ("09", "Cuajimalpa de Morelos"): (19.3590, -99.2918),
    ("09", "Cuauhtémoc"): (19.4351, -99.1469),
    ("09", "Gustavo A. Madero"): (19.4849, -99.1132),
    ("09", "Iztacalco"): (19.3995, -99.0974),
    ("09", "Iztapalapa"): (19.3573, -99.0671),
    ("09", "La Magdalena Contreras"): (19.3217, -99.2178),
    ("09", "Miguel Hidalgo"): (19.4400, -99.2030),
    ("09", "Milpa Alta"): (19.1922, -99.0233),
    ("09", "Tláhuac"): (19.2855, -99.0148),
    ("09", "Tlalpan"): (19.2940, -99.1638),
    ("09", "Venustiano Carranza"): (19.4400, -99.1083),
    ("09", "Xochimilco"): (19.2570, -99.1031),
    # Estado de México top
    ("15", "Ecatepec de Morelos"): (19.6010, -99.0593),
    ("15", "Naucalpan de Juárez"): (19.4750, -99.2391),
    ("15", "Nezahualcóyotl"): (19.4111, -99.0103),
    ("15", "Toluca"): (19.2926, -99.6569),
    ("15", "Tlalnepantla de Baz"): (19.5410, -99.1956),
    ("15", "Nicolás Romero"): (19.6235, -99.3163),
    ("15", "Cuautitlán Izcalli"): (19.6453, -99.2122),
    ("15", "Atizapán de Zaragoza"): (19.5550, -99.2589),
    # Jalisco
    ("14", "Guadalajara"): (20.6597, -103.3496),
    ("14", "Zapopan"): (20.7239, -103.3858),
    ("14", "Tlaquepaque"): (20.6418, -103.2940),
    ("14", "Tonalá"): (20.6225, -103.2342),
    # Nuevo León
    ("19", "Monterrey"): (25.6866, -100.3161),
    ("19", "Guadalupe"): (25.6770, -100.2596),
    ("19", "San Nicolás de los Garza"): (25.7415, -100.3022),
    ("19", "Apodaca"): (25.7800, -100.1881),
    ("19", "General Escobedo"): (25.7960, -100.3187),
    ("19", "San Pedro Garza García"): (25.6601, -100.4023),
    ("19", "Santa Catarina"): (25.6731, -100.4583),
    # Puebla
    ("21", "Puebla"): (19.0414, -98.2063),
    # Coahuila
    ("05", "Saltillo"): (25.4232, -101.0053),
    ("05", "Torreón"): (25.5428, -103.4068),
    # Sonora
    ("26", "Hermosillo"): (29.0729, -110.9559),
    ("26", "Cajeme"): (27.4823, -109.9416),  # Ciudad Obregón
    ("26", "San Luis Río Colorado"): (32.4528, -114.7726),
    ("26", "Puerto Peñasco"): (31.3145, -113.5350),
    # Baja California
    ("02", "Tijuana"): (32.5149, -117.0382),
    ("02", "Mexicali"): (32.6245, -115.4523),
    ("02", "Ensenada"): (31.8667, -116.6000),
    # Chihuahua (Sprint H6 expansion)
    ("08", "Juárez"): (31.7333, -106.4869),  # Ciudad Juárez
    ("08", "Chihuahua"): (28.6353, -106.0889),
    ("08", "Delicias"): (28.1900, -105.4694),
    ("08", "Cuauhtémoc"): (28.4053, -106.8689),
    ("08", "Hidalgo del Parral"): (26.9319, -105.6664),
    # Durango (Sprint H6)
    ("10", "Durango"): (24.0277, -104.6532),
    ("10", "Gómez Palacio"): (25.5683, -103.4969),
    ("10", "Lerdo"): (25.5378, -103.5306),
    ("10", "Santiago Papasquiaro"): (25.0419, -105.4203),
    # Guanajuato (Sprint H6)
    ("11", "León"): (21.1250, -101.6864),
    ("11", "Irapuato"): (20.6747, -101.3556),
    ("11", "Celaya"): (20.5292, -100.8158),
    ("11", "Guanajuato"): (21.0190, -101.2574),
    ("11", "Salamanca"): (20.5733, -101.1933),
    ("11", "San Miguel de Allende"): (20.9144, -100.7458),
    # Estado de México adicional (Sprint H6)
    ("15", "Chimalhuacán"): (19.4150, -98.9528),
    ("15", "Chalco"): (19.2647, -98.8989),
    ("15", "Coacalco de Berriozábal"): (19.6353, -99.1003),
    ("15", "Cuautitlán"): (19.6722, -99.1786),
    ("15", "Ixtapaluca"): (19.3175, -98.8819),
    ("15", "La Paz"): (19.3625, -98.9494),
    ("15", "Tecámac"): (19.7142, -99.0431),
    ("15", "Texcoco"): (19.5028, -98.8825),
    ("15", "Tultitlán"): (19.6450, -99.1664),
    ("15", "Valle de Chalco Solidaridad"): (19.2939, -98.9094),
    # San Luis Potosí (Sprint H6)
    ("24", "San Luis Potosí"): (22.1565, -100.9855),
    ("24", "Soledad de Graciano Sánchez"): (22.1828, -100.9367),
    ("24", "Ciudad Valles"): (21.9981, -99.0153),
    ("24", "Matehuala"): (23.6541, -100.6378),
    # Sinaloa (Sprint H6)
    ("25", "Culiacán"): (24.8091, -107.3940),
    ("25", "Mazatlán"): (23.2494, -106.4111),
    ("25", "Ahome"): (25.9180, -109.0489),  # Los Mochis
    ("25", "Guasave"): (25.5681, -108.4717),
    # Sonora adicional (Sprint H6)
    ("26", "Nogales"): (31.3097, -110.9436),
    ("26", "Navojoa"): (27.0717, -109.4422),
    ("26", "Guaymas"): (27.9181, -110.9011),
    ("26", "Agua Prieta"): (31.3253, -109.5494),
    # Veracruz (Sprint H6)
    ("30", "Veracruz"): (19.1738, -96.1342),
    ("30", "Xalapa"): (19.5438, -96.9103),
    ("30", "Coatzacoalcos"): (18.1500, -94.4500),
    ("30", "Poza Rica de Hidalgo"): (20.5333, -97.4500),
    ("30", "Orizaba"): (18.8497, -97.0992),
    ("30", "Córdoba"): (18.8839, -96.9347),
    # Tamaulipas (Sprint H6)
    ("28", "Reynosa"): (26.0922, -98.2778),
    ("28", "Matamoros"): (25.8800, -97.5044),
    ("28", "Nuevo Laredo"): (27.4861, -99.5072),
    ("28", "Tampico"): (22.2553, -97.8686),
    ("28", "Victoria"): (23.7369, -99.1411),  # Ciudad Victoria
    # Coahuila adicional (Sprint H6)
    ("05", "Monclova"): (26.9100, -101.4225),
    ("05", "Piedras Negras"): (28.6919, -100.5236),
    ("05", "Acuña"): (29.3225, -100.9508),
    # Jalisco adicional (Sprint H6)
    ("14", "Puerto Vallarta"): (20.6534, -105.2253),
    ("14", "Tepatitlán de Morelos"): (20.8147, -102.7613),
    ("14", "Lagos de Moreno"): (21.3567, -101.9270),
    # Michoacán (Sprint H6)
    ("16", "Morelia"): (19.7008, -101.1846),
    ("16", "Uruapan"): (19.4108, -102.0517),
    ("16", "Zamora"): (19.9847, -102.2864),
    ("16", "Lázaro Cárdenas"): (17.9583, -102.2003),
    # Hidalgo (Sprint H6)
    ("13", "Pachuca de Soto"): (20.1011, -98.7592),
    ("13", "Tulancingo de Bravo"): (20.0837, -98.3589),
    ("13", "Tula de Allende"): (20.0539, -99.3411),
    # Tabasco (Sprint H6)
    ("27", "Centro"): (17.9892, -92.9281),  # Villahermosa
    # Querétaro adicional (Sprint H6)
    ("22", "San Juan del Río"): (20.3833, -100.0000),
    ("22", "El Marqués"): (20.6736, -100.2719),
    # Chiapas (Sprint H6)
    ("07", "Tuxtla Gutiérrez"): (16.7569, -93.1292),
    ("07", "Tapachula"): (14.9036, -92.2611),
    ("07", "San Cristóbal de las Casas"): (16.7372, -92.6378),
    # Zacatecas (Sprint H6)
    ("32", "Zacatecas"): (22.7709, -102.5832),
    ("32", "Fresnillo"): (23.1755, -102.8728),
    ("32", "Guadalupe"): (22.7475, -102.5181),
    # Guerrero (Sprint H6)
    ("12", "Acapulco de Juárez"): (16.8638, -99.8826),
    ("12", "Chilpancingo de los Bravo"): (17.5506, -99.5040),
    ("12", "Iguala de la Independencia"): (18.3429, -99.5403),
    # Nayarit (Sprint H6)
    ("18", "Tepic"): (21.5039, -104.8956),
    ("18", "Bahía de Banderas"): (20.7461, -105.3464),
    # Morelos (Sprint H6)
    ("17", "Cuernavaca"): (18.9244, -99.2210),
    ("17", "Cuautla"): (18.8164, -98.9508),
    ("17", "Jiutepec"): (18.8825, -99.1739),
    # Quintana Roo adicional (Sprint H6, Benito Juárez ya es Cancún)
    ("23", "Othón P. Blanco"): (18.5036, -88.3056),  # Chetumal
    ("23", "Cozumel"): (20.5108, -86.9458),
    # Puebla adicional (Sprint H6)
    ("21", "Tehuacán"): (18.4619, -97.3925),
    ("21", "San Pedro Cholula"): (19.0639, -98.3036),
    ("21", "Atlixco"): (18.9061, -98.4344),
    # Yucatán adicional (Sprint H6)
    ("31", "Valladolid"): (20.6892, -88.2017),
    ("31", "Progreso"): (21.2814, -89.6661),
    # Tlaxcala (Sprint H6)
    ("29", "Tlaxcala"): (19.3139, -98.2404),
    ("29", "Apizaco"): (19.4150, -98.1383),
    # Oaxaca adicional (Sprint H6)
    ("20", "Salina Cruz"): (16.1731, -95.1981),
    ("20", "Juchitán de Zaragoza"): (16.4361, -95.0203),
    # Campeche (Sprint H6)
    ("04", "Campeche"): (19.8302, -90.5349),
    ("04", "Carmen"): (18.6428, -91.8225),  # Ciudad del Carmen
    # BCS (Sprint H6)
    ("03", "La Paz"): (24.1426, -110.3128),
    ("03", "Los Cabos"): (22.8905, -109.9167),
    ("03", "Loreto"): (26.0119, -111.3486),
    # Querétaro
    ("22", "Querétaro"): (20.5888, -100.3899),
    # Aguascalientes
    ("01", "Aguascalientes"): (21.8853, -102.2916),
    # Yucatán
    ("31", "Mérida"): (20.9674, -89.5926),
    # Quintana Roo
    ("23", "Benito Juárez"): (21.1619, -86.8515),  # Cancún
    ("23", "Solidaridad"): (20.6296, -87.0739),  # Playa del Carmen
}

CFE_CSV = Path("data/cfe_divisiones_a064_2018.csv")
OUT_CSV = Path("data/inegi_municipios_2024.csv")


def normalize(s: str) -> str:
    s = unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower().strip()
    return s


def main() -> int:
    if not CFE_CSV.exists():
        print(f"ERROR: {CFE_CSV} no existe", file=sys.stderr)
        return 1

    # 1. Indexar estados con sus claves canónicas (normalizado).
    state_by_norm: dict[str, dict] = {}
    canonical_name: dict[str, str] = {}  # state_key → canonical state name
    for name, meta in STATES.items():
        n = normalize(name)
        state_by_norm[n] = meta
        # Primer match por key se queda como canónico (orden en STATES dict)
        if meta["key"] not in canonical_name:
            canonical_name[meta["key"]] = name

    # 2. Leer cfe_divisiones, extraer únicos (estado, municipio).
    municipios: set[tuple[str, str]] = set()
    estados_vistos: set[str] = set()
    with open(CFE_CSV, encoding="utf-8") as f:
        for row in csv.DictReader(f):
            estado = row["estado"].strip()
            municipio = row["municipio"].strip()
            estados_vistos.add(estado)
            if municipio == "<TODOS_LOS_MUNICIPIOS>":
                continue
            municipios.add((estado, municipio))

    # 2.b. Asegurar que los municipios populosos de MUNI_CENTROIDS estén
    # presentes aunque su estado use <TODOS_LOS_MUNICIPIOS> en el CFE CSV
    # (caso Yucatán/Mérida, BC/Tijuana, Sonora/Hermosillo, etc.). Sin esto
    # la búsqueda por nombre no los encuentra.
    for (skey, muni), _coords in MUNI_CENTROIDS.items():
        estado_name = canonical_name.get(skey)
        if not estado_name:
            continue
        municipios.add((estado_name, muni))

    print(f"Estados en CFE CSV: {len(estados_vistos)}", file=sys.stderr)
    print(f"Municipios únicos extraídos: {len(municipios)}", file=sys.stderr)

    # 3. Construir output.
    rows: list[dict] = []
    mun_seq: dict[str, int] = {}  # estado_key → counter para inegi_mun_key
    unmatched_states: set[str] = set()

    for estado, municipio in sorted(municipios):
        n = normalize(estado)
        meta = state_by_norm.get(n)
        if not meta:
            unmatched_states.add(estado)
            continue
        skey = meta["key"]
        mun_seq[skey] = mun_seq.get(skey, 0) + 1
        mun_key = f"{mun_seq[skey]:03d}"

        cent = MUNI_CENTROIDS.get((skey, municipio))
        if cent:
            lat, lon = cent
            src = "municipal"
        else:
            lat, lon = meta["lat"], meta["lon"]
            src = "state_fallback"

        rows.append({
            "inegi_state_key": skey,
            "state_name": canonical_name[skey],
            "inegi_mun_key": mun_key,
            "mun_name": municipio,
            "lat": round(lat, 4),
            "lon": round(lon, 4),
            "centroid_source": src,
        })

    if unmatched_states:
        print(f"WARN: estados sin match en STATES dict: {unmatched_states}", file=sys.stderr)

    # 4. Add "todos los municipios" entries as state-level entries
    # (para que el usuario que busque solo "Veracruz" centre el mapa).
    # Las claves municipales 000 reservadas para "estado completo".
    for skey, name in canonical_name.items():
        meta = STATES[name]
        rows.append({
            "inegi_state_key": skey,
            "state_name": name,
            "inegi_mun_key": "000",
            "mun_name": f"{name} (estado completo)",
            "lat": meta["lat"],
            "lon": meta["lon"],
            "centroid_source": "state",
        })

    # 5. Escribir CSV ordenado.
    rows.sort(key=lambda r: (r["inegi_state_key"], r["inegi_mun_key"]))
    with open(OUT_CSV, "w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(
            f,
            fieldnames=[
                "inegi_state_key", "state_name",
                "inegi_mun_key", "mun_name",
                "lat", "lon", "centroid_source",
            ],
        )
        writer.writeheader()
        writer.writerows(rows)

    # Resumen
    n_municipal = sum(1 for r in rows if r["centroid_source"] == "municipal")
    n_state_fb = sum(1 for r in rows if r["centroid_source"] == "state_fallback")
    n_state = sum(1 for r in rows if r["centroid_source"] == "state")
    print(f"\nTotal rows: {len(rows)}", file=sys.stderr)
    print(f"  con centroide municipal: {n_municipal}", file=sys.stderr)
    print(f"  con centroide state_fallback: {n_state_fb}", file=sys.stderr)
    print(f"  state-level (clave 000): {n_state}", file=sys.stderr)
    print(f"\nOutput: {OUT_CSV}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
