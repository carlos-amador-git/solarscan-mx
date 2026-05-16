"""Genera data/cfe_divisiones_a064_2018.csv desde el PDF oficial del A/064.

Lee el .txt producido por `pdftotext -layout` (split('\n'), no splitlines(),
porque form-feeds rompen splitlines pero no split) y produce el CSV de
municipio → división tarifaria para las 17 divisiones del Acuerdo CRE A/064/2018.

Estrategia: para cada (estado, división) tenemos un rango EXACTO de líneas
del .txt verificado manualmente contra /tmp/anexo_a064.txt con grep -n.
Cualquier ampliación de cobertura debe agregar un bloque con su rango verificado.

NOTA sobre line_1idx: los índices son 1-based para alinearse con grep -n y wc -l.
El parser usa `lines[ln - 1]` para cada ln en lines_1idx.

Uso:
    pdftotext -layout data/sources/acuerdo_cre_a064_2018.pdf /tmp/a064.txt
    python scripts/extract_a064_divisions.py /tmp/a064.txt
"""
from __future__ import annotations

import csv
import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
OUTPUT_CSV = REPO_ROOT / "data" / "cfe_divisiones_a064_2018.csv"


BLOQUES: list[dict] = [
    # ── T24 Baja California (línea 1767) ────────────────────────────────────────
    {
        "estado": "Baja California",
        "division": "Baja California",
        "lines_1idx": [1769],
        "raw_filter": r"\bBaja California\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 24, p.43",
        "all_flag": True,
    },
    # ── T25 Baja California Sur (línea 1771) ────────────────────────────────────
    {
        "estado": "Baja California Sur",
        "division": "Baja California Sur",
        "lines_1idx": [1773],
        "raw_filter": r"\bBaja California Sur\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 25, p.43",
        "all_flag": True,
    },
    # Sonora — 3 municipios fronterizos en BCS (líneas 1774 y 1776; estado en 1775)
    {
        "estado": "Sonora",
        "division": "Baja California Sur",
        "lines_1idx": [1774, 1776],
        "raw_filter": None,
        "fuente": "Acuerdo CRE A/064/2018, Tabla 25, p.43",
    },
    # ── T26 Bajío (línea 1778) ──────────────────────────────────────────────────
    # Guanajuato: estado en línea 1785, municipios en 1780-1784 y 1786-1790
    {
        "estado": "Guanajuato",
        "division": "Bajío",
        "lines_1idx": list(range(1780, 1791)),
        "raw_filter": r"\bGuanajuato\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 26, p.44",
    },
    # Aguascalientes: estado en 1792, municipios en 1791-1793
    {
        "estado": "Aguascalientes",
        "division": "Bajío",
        "lines_1idx": list(range(1791, 1794)),
        "raw_filter": r"\bAguascalientes\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 26, p.44",
    },
    # Zacatecas: estado en 1800, municipios en 1794-1806
    {
        "estado": "Zacatecas",
        "division": "Bajío",
        "lines_1idx": list(range(1794, 1807)),
        "raw_filter": r"\bZacatecas\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 26, p.44",
    },
    # Querétaro: estado en 1809, municipios en 1807-1811
    {
        "estado": "Querétaro",
        "division": "Bajío",
        "lines_1idx": list(range(1807, 1812)),
        "raw_filter": r"\bQuerétaro\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 26, p.44",
    },
    # Hidalgo: estado en 1814, municipios en 1812-1816
    {
        "estado": "Hidalgo",
        "division": "Bajío",
        "lines_1idx": list(range(1812, 1817)),
        "raw_filter": r"\bHidalgo\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 26, p.44",
    },
    # Jalisco: estado en 1819, municipios en 1817-1821
    {
        "estado": "Jalisco",
        "division": "Bajío",
        "lines_1idx": list(range(1817, 1822)),
        "raw_filter": r"\bJalisco\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 26, p.44",
    },
    # San Luis Potosí: estado en 1823, municipios en 1822-1824
    {
        "estado": "San Luis Potosí",
        "division": "Bajío",
        "lines_1idx": list(range(1822, 1825)),
        "raw_filter": r"\bSan Luis Potosí\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 26, p.44",
    },
    # Michoacán de Ocampo (continuación p.44): estado en 1832, municipios 1831-1833
    {
        "estado": "Michoacán de Ocampo",
        "division": "Bajío",
        "lines_1idx": list(range(1831, 1834)),
        "raw_filter": r"\bMichoacán de Ocampo\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 26, p.44",
    },
    # Durango — estado en 1834 mismo renglón (inline)
    {
        "estado": "Durango",
        "division": "Bajío",
        "lines_1idx": [1834],
        "raw_filter": r"\bDurango\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 26, p.44",
    },
    # Coahuila de Zaragoza — estado en 1835 mismo renglón (inline)
    {
        "estado": "Coahuila de Zaragoza",
        "division": "Bajío",
        "lines_1idx": [1835],
        "raw_filter": r"\bCoahuila de Zaragoza\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 26, p.44",
    },
    # ── T27 Centro Occidente (línea 1837) ──────────────────────────────────────
    # Colima: estado en 1840, municipios en 1839-1841
    {
        "estado": "Colima",
        "division": "Centro Occidente",
        "lines_1idx": list(range(1839, 1842)),
        "raw_filter": r"\bColima\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 27, p.44",
    },
    # Guanajuato — inline en 1842
    {
        "estado": "Guanajuato",
        "division": "Centro Occidente",
        "lines_1idx": [1842],
        "raw_filter": r"\bGuanajuato\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 27, p.44",
    },
    # Guerrero: estado en 1844, municipios en 1843-1845
    {
        "estado": "Guerrero",
        "division": "Centro Occidente",
        "lines_1idx": list(range(1843, 1846)),
        "raw_filter": r"\bGuerrero\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 27, p.44",
    },
    # Jalisco: estado en 1849, municipios en 1846-1852
    {
        "estado": "Jalisco",
        "division": "Centro Occidente",
        "lines_1idx": list(range(1846, 1853)),
        "raw_filter": r"\bJalisco\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 27, p.44",
    },
    # Michoacán de Ocampo: estado en 1863, municipios en 1853-1873
    {
        "estado": "Michoacán de Ocampo",
        "division": "Centro Occidente",
        "lines_1idx": list(range(1853, 1874)),
        "raw_filter": r"\bMichoacán de Ocampo\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 27, p.44",
    },
    # ── T28 Centro Oriente (línea 1875) ────────────────────────────────────────
    # Tlaxcala — inline en 1877
    {
        "estado": "Tlaxcala",
        "division": "Centro Oriente",
        "lines_1idx": [1877],
        "raw_filter": r"\bTlaxcala\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 28, p.45",
    },
    # Guerrero — inline en 1878
    {
        "estado": "Guerrero",
        "division": "Centro Oriente",
        "lines_1idx": [1878],
        "raw_filter": r"\bGuerrero\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 28, p.45",
    },
    # Hidalgo: estado en 1885, municipios en 1879-1891
    {
        "estado": "Hidalgo",
        "division": "Centro Oriente",
        "lines_1idx": list(range(1879, 1892)),
        "raw_filter": r"\bHidalgo\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 28, p.45",
    },
    # Estado de México — inline en 1892
    {
        "estado": "Estado de México",
        "division": "Centro Oriente",
        "lines_1idx": [1892],
        "raw_filter": r"\bEstado de México\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 28, p.45",
    },
    # Morelos — inline en 1893
    {
        "estado": "Morelos",
        "division": "Centro Oriente",
        "lines_1idx": [1893],
        "raw_filter": r"\bMorelos\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 28, p.45",
    },
    # Oaxaca: estado en 1895, municipios en 1894-1896
    {
        "estado": "Oaxaca",
        "division": "Centro Oriente",
        "lines_1idx": list(range(1894, 1897)),
        "raw_filter": r"\bOaxaca\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 28, p.45",
    },
    # Veracruz de Ignacio de la Llave: estado en 1903-1904 (nombre partido), munis 1903-1904
    # NOTA: el nombre del estado ocupa la columna izquierda en dos renglones (1903 y 1904).
    # Los municipios están en esas mismas líneas mezclados. raw_filter quita la etiqueta.
    {
        "estado": "Veracruz de Ignacio de la Llave",
        "division": "Centro Oriente",
        "lines_1idx": [1903, 1904],
        "raw_filter": r"\bVeracruz de Ignacio de la\b|\bLlave\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 28, p.45",
    },
    # Puebla: estado en 1925, municipios en 1905-1945
    {
        "estado": "Puebla",
        "division": "Centro Oriente",
        "lines_1idx": list(range(1905, 1946)),
        "raw_filter": r"\bPuebla\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 28, p.45",
    },
    # ── T29 Centro Sur (línea 1947) ─────────────────────────────────────────────
    # Guerrero — todos los municipios (inline 1949)
    {
        "estado": "Guerrero",
        "division": "Centro Sur",
        "lines_1idx": [1949],
        "raw_filter": r"\bGuerrero\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 29, p.46",
        "all_flag": True,
    },
    # Morelos — todos los municipios (inline 1950)
    {
        "estado": "Morelos",
        "division": "Centro Sur",
        "lines_1idx": [1950],
        "raw_filter": r"\bMorelos\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 29, p.46",
        "all_flag": True,
    },
    # Estado de México: estado en 1956, municipios en 1951-1961
    {
        "estado": "Estado de México",
        "division": "Centro Sur",
        "lines_1idx": list(range(1951, 1962)),
        "raw_filter": r"\bEstado de México\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 29, p.46",
    },
    # Michoacán de Ocampo: estado en 1963, municipios en 1962-1964
    {
        "estado": "Michoacán de Ocampo",
        "division": "Centro Sur",
        "lines_1idx": list(range(1962, 1965)),
        "raw_filter": r"\bMichoacán de Ocampo\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 29, p.46",
    },
    # Puebla (continuación p.46): estado en 1970, municipios en 1969-1971
    {
        "estado": "Puebla",
        "division": "Centro Sur",
        "lines_1idx": list(range(1969, 1972)),
        "raw_filter": r"\bPuebla\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 29, p.46",
    },
    # ── T30 Golfo Centro (línea 1973) ───────────────────────────────────────────
    # Tamaulipas: estado en 1977, municipios en 1975-1979
    {
        "estado": "Tamaulipas",
        "division": "Golfo Centro",
        "lines_1idx": list(range(1975, 1980)),
        "raw_filter": r"\bTamaulipas\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 30, p.46",
    },
    # San Luis Potosí: estado en 1986, municipios en 1980-1992
    {
        "estado": "San Luis Potosí",
        "division": "Golfo Centro",
        "lines_1idx": list(range(1980, 1993)),
        "raw_filter": r"\bSan Luis Potosí\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 30, p.46",
    },
    # Veracruz de Ignacio de la Llave: estado en 1995+1997, municipios en 1993-1999
    # NOTA: nombre del estado partido en 1995 ("Veracruz de Ignacio de la") y 1997 ("Llave")
    {
        "estado": "Veracruz de Ignacio de la Llave",
        "division": "Golfo Centro",
        "lines_1idx": list(range(1993, 2000)),
        "raw_filter": r"\bVeracruz de Ignacio de la\b|\bLlave\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 30, p.46",
    },
    # Hidalgo: estado en 2003, municipios en 2000-2006
    {
        "estado": "Hidalgo",
        "division": "Golfo Centro",
        "lines_1idx": list(range(2000, 2007)),
        "raw_filter": r"\bHidalgo\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 30, p.46",
    },
    # Querétaro — inline en 2007
    {
        "estado": "Querétaro",
        "division": "Golfo Centro",
        "lines_1idx": [2007],
        "raw_filter": r"\bQuerétaro\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 30, p.46",
    },
    # Puebla — inline en 2008
    {
        "estado": "Puebla",
        "division": "Golfo Centro",
        "lines_1idx": [2008],
        "raw_filter": r"\bPuebla\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 30, p.46",
    },
    # Guanajuato — inline en 2009
    {
        "estado": "Guanajuato",
        "division": "Golfo Centro",
        "lines_1idx": [2009],
        "raw_filter": r"\bGuanajuato\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 30, p.46",
    },
    # Zacatecas — inline en 2010
    {
        "estado": "Zacatecas",
        "division": "Golfo Centro",
        "lines_1idx": [2010],
        "raw_filter": r"\bZacatecas\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 30, p.46",
    },
    # Nuevo León — inline en 2011 (solo Dr. Arroyo)
    {
        "estado": "Nuevo León",
        "division": "Golfo Centro",
        "lines_1idx": [2011],
        "raw_filter": r"\bNuevo León\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 30, p.46",
    },
    # ── T31 Golfo Norte (línea 2013) ────────────────────────────────────────────
    {
        "estado": "Nuevo León",
        "division": "Golfo Norte",
        "lines_1idx": list(range(2015, 2026)),
        "raw_filter": r"\bNuevo León\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 31, p.46",
    },
    # Coahuila de Zaragoza: estado en 2029, municipios en 2026-2032
    {
        "estado": "Coahuila de Zaragoza",
        "division": "Golfo Norte",
        "lines_1idx": list(range(2026, 2033)),
        "raw_filter": r"\bCoahuila de Zaragoza\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 31, p.46",
    },
    # Tamaulipas: estado en 2034, municipios en 2033-2035
    {
        "estado": "Tamaulipas",
        "division": "Golfo Norte",
        "lines_1idx": list(range(2033, 2036)),
        "raw_filter": r"\bTamaulipas\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 31, p.46",
    },
    # ── T32 Jalisco (línea 2041) ────────────────────────────────────────────────
    # Sinaloa — inline en 2043
    {
        "estado": "Sinaloa",
        "division": "Jalisco",
        "lines_1idx": [2043],
        "raw_filter": r"\bSinaloa\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 32, p.47",
    },
    # Zacatecas — inline en 2044
    {
        "estado": "Zacatecas",
        "division": "Jalisco",
        "lines_1idx": [2044],
        "raw_filter": r"\bZacatecas\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 32, p.47",
    },
    # Michoacán de Ocampo — inline en 2045
    {
        "estado": "Michoacán de Ocampo",
        "division": "Jalisco",
        "lines_1idx": [2045],
        "raw_filter": r"\bMichoacán de Ocampo\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 32, p.47",
    },
    # Nayarit: estado en 2048, municipios en 2046-2050
    {
        "estado": "Nayarit",
        "division": "Jalisco",
        "lines_1idx": list(range(2046, 2051)),
        "raw_filter": r"\bNayarit\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 32, p.47",
    },
    # Jalisco: estado en 2061, municipios en 2051-2071
    {
        "estado": "Jalisco",
        "division": "Jalisco",
        "lines_1idx": list(range(2051, 2072)),
        "raw_filter": r"\bJalisco\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 32, p.47",
    },
    # ── T33 Noroeste (línea 2073) ───────────────────────────────────────────────
    {
        "estado": "Sonora",
        "division": "Noroeste",
        "lines_1idx": list(range(2075, 2088)),
        "raw_filter": r"\bSonora\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 33, p.47",
    },
    # Sinaloa — inline en 2088-2090 (estado en 2089)
    {
        "estado": "Sinaloa",
        "division": "Noroeste",
        "lines_1idx": list(range(2088, 2091)),
        "raw_filter": r"\bSinaloa\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 33, p.47",
    },
    # Durango — inline en 2091
    {
        "estado": "Durango",
        "division": "Noroeste",
        "lines_1idx": [2091],
        "raw_filter": r"\bDurango\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 33, p.47",
    },
    # ── T34 Norte (línea 2093) ──────────────────────────────────────────────────
    # Chihuahua — todos los municipios (inline 2095)
    {
        "estado": "Chihuahua",
        "division": "Norte",
        "lines_1idx": [2095],
        "raw_filter": r"\bChihuahua\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 34, p.48",
        "all_flag": True,
    },
    # Durango — todos los municipios (inline 2096)
    {
        "estado": "Durango",
        "division": "Norte",
        "lines_1idx": [2096],
        "raw_filter": r"\bDurango\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 34, p.48",
        "all_flag": True,
    },
    # Coahuila de Zaragoza: estado en 2098, municipios en 2097-2099
    {
        "estado": "Coahuila de Zaragoza",
        "division": "Norte",
        "lines_1idx": list(range(2097, 2100)),
        "raw_filter": r"\bCoahuila de Zaragoza\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 34, p.48",
    },
    # ── T35 Oriente (línea 2105) ────────────────────────────────────────────────
    # Veracruz de Ignacio de la Llave: estado en 2126-2127, municipios en 2107-2146
    # NOTA: nombre del estado partido en dos líneas (2126 "Veracruz de Ignacio de la"
    # y 2127 "Llave"). raw_filter quita ambas etiquetas.
    {
        "estado": "Veracruz de Ignacio de la Llave",
        "division": "Oriente",
        "lines_1idx": list(range(2107, 2147)),
        "raw_filter": r"\bVeracruz de Ignacio de la\b|\bLlave\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 35, p.48",
    },
    # Hidalgo — inline en 2147
    {
        "estado": "Hidalgo",
        "division": "Oriente",
        "lines_1idx": [2147],
        "raw_filter": r"\bHidalgo\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 35, p.48",
    },
    # Oaxaca: estado en 2153, municipios en 2148-2158
    {
        "estado": "Oaxaca",
        "division": "Oriente",
        "lines_1idx": list(range(2148, 2159)),
        "raw_filter": r"\bOaxaca\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 35, p.48",
    },
    # Puebla: estado en 2163, municipios en 2159-2176
    # (continúa después del page-break en 2173-2176)
    {
        "estado": "Puebla",
        "division": "Oriente",
        "lines_1idx": list(range(2159, 2177)),
        "raw_filter": r"\bPuebla\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 35, p.48",
    },
    # Tabasco — inline en 2177
    {
        "estado": "Tabasco",
        "division": "Oriente",
        "lines_1idx": [2177],
        "raw_filter": r"\bTabasco\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 35, p.49",
    },
    # ── T36 Peninsular (línea 2179) ─────────────────────────────────────────────
    {
        "estado": "Yucatán",
        "division": "Peninsular",
        "lines_1idx": [2181],
        "raw_filter": r"\bYucatán\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 36, p.49",
        "all_flag": True,
    },
    # Quintana Roo — todos los municipios (inline 2182)
    {
        "estado": "Quintana Roo",
        "division": "Peninsular",
        "lines_1idx": [2182],
        "raw_filter": r"\bQuintana Roo\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 36, p.49",
        "all_flag": True,
    },
    # Campeche: estado en 2184, municipios en 2183-2185
    {
        "estado": "Campeche",
        "division": "Peninsular",
        "lines_1idx": list(range(2183, 2186)),
        "raw_filter": r"\bCampeche\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 36, p.49",
    },
    # ── T37 Sureste (línea 2187) ────────────────────────────────────────────────
    # Campeche — inline en 2189 (solo Palizada)
    {
        "estado": "Campeche",
        "division": "Sureste",
        "lines_1idx": [2189],
        "raw_filter": r"\bCampeche\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 37, p.49",
    },
    # Chiapas: estado en 2201, municipios en 2190-2212
    {
        "estado": "Chiapas",
        "division": "Sureste",
        "lines_1idx": list(range(2190, 2213)),
        "raw_filter": r"\bChiapas\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 37, p.49",
    },
    # Guerrero — inline en 2213 (solo Pilcaya)
    {
        "estado": "Guerrero",
        "division": "Sureste",
        "lines_1idx": [2213],
        "raw_filter": r"\bGuerrero\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 37, p.49",
    },
    # Oaxaca: estado en 2224, municipios en 2214-2409 (incluyendo page-breaks)
    # Esta es la tabla más grande (~570 municipios). Los page-breaks en 2235-2238,
    # 2301-2304, 2367-2370 son paginación del PDF y no afectan el parser.
    {
        "estado": "Oaxaca",
        "division": "Sureste",
        "lines_1idx": list(range(2214, 2410)),
        "raw_filter": r"\bOaxaca\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 37, p.49-52",
    },
    # Puebla — inline en 2410 (solo Coxcatlán y Chila)
    {
        "estado": "Puebla",
        "division": "Sureste",
        "lines_1idx": [2410],
        "raw_filter": r"\bPuebla\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 37, p.52",
    },
    # Tabasco: estado en 2412, municipios en 2411-2413
    {
        "estado": "Tabasco",
        "division": "Sureste",
        "lines_1idx": list(range(2411, 2414)),
        "raw_filter": r"\bTabasco\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 37, p.52",
    },
    # Veracruz de Ignacio de la Llave: estado en 2414+2416, municipio en 2415
    {
        "estado": "Veracruz de Ignacio de la Llave",
        "division": "Sureste",
        "lines_1idx": [2414, 2415, 2416],
        "raw_filter": r"\bVeracruz de Ignacio de la\b|\bLlave\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 37, p.52",
    },
    # ── T38 Valle De México Sur (línea 2418) ────────────────────────────────────
    {
        "estado": "Ciudad de México",
        "division": "Valle De México Sur",
        "lines_1idx": [2420, 2422],
        "raw_filter": r"\bCiudad de México\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 38, p.52",
    },
    {
        "estado": "Estado de México",
        "division": "Valle De México Sur",
        "lines_1idx": list(range(2423, 2430)),
        "raw_filter": r"\bEstado de México\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 38, p.52",
    },
    # ── T39 Valle De México Centro (línea 2435) ─────────────────────────────────
    {
        "estado": "Ciudad de México",
        "division": "Valle De México Centro",
        "lines_1idx": list(range(2437, 2440)),
        "raw_filter": r"\bCiudad de México\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 39, p.53",
    },
    {
        "estado": "Estado de México",
        "division": "Valle De México Centro",
        "lines_1idx": list(range(2440, 2443)),
        "raw_filter": r"\bEstado de México\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 39, p.53",
    },
    # ── T40 Valle De México Norte (línea 2444) ──────────────────────────────────
    {
        "estado": "Ciudad de México",
        "division": "Valle De México Norte",
        "lines_1idx": [2446],
        "raw_filter": r"\bCiudad de México\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 40, p.53",
    },
    {
        "estado": "Estado de México",
        "division": "Valle De México Norte",
        "lines_1idx": list(range(2447, 2456)),
        "raw_filter": r"\bEstado de México\b",
        "fuente": "Acuerdo CRE A/064/2018, Tabla 40, p.53",
    },
]

# Correcciones de transcripción documentadas (errores OCR de pdftotext).
# Cada una conserva fuente y motivo. Una entrada nueva debe documentarse aquí.
OCR_FIXES = {
    # Sonora — el PDF dice "Útil" pero el municipio oficial INEGI es "Átil".
    # Acuerdo CRE A/064/2018 Tabla 33 p.47 línea 2075: "Aconchi, Agua Prieta,
    # Alamos, Altar, Arivechi, Arizpe, Útil, Bacadéhuachi". Error de OCR: la
    # tilde y acento agudo de "Á" se interpretó como "Ú".
    "Útil": "Átil",
    # Oaxaca Sureste línea 2319 — "San , edro Comitancillo". El PDF tiene un
    # quiebre de columna que parte "Pedro" → "P" queda al final de la línea
    # anterior fusionado con coma, y "edro" inicia la siguiente como token suelto.
    # pdftotext -layout lo captura como "San , edro Comitancillo".
    # El municipio oficial INEGI es "San Pedro Comitancillo".
    "edro Comitancillo": "San Pedro Comitancillo",
}

# Patrón para limpiar encabezados de página que aparecen dentro de rangos grandes.
# Las páginas del PDF incluyen "Anexo Único del A/064/2018  <número>" y la
# línea con form-feed "\x0c" seguida de "Entidad  Municipios".
# Estos artefactos caen dentro de rangos multi-página (p.ej. Oaxaca Sureste).
_PAGE_HEADER_RE = re.compile(
    r"Anexo\s+Único\s+del\s+A/064/2018[^\n]*"
    r"|\x0c[^\n]*"
    r"|Entidad\s+Municipios",
    re.IGNORECASE,
)


def parse_block_text(text: str, raw_filter: str | None) -> list[str]:
    # Quitar encabezados de página (artefactos de paginación PDF)
    text = _PAGE_HEADER_RE.sub(" ", text)
    if raw_filter:
        # Aplicar filtro SOLO en líneas individuales al inicio de cada renglón
        # (la etiqueta del estado siempre empieza la línea, con un espacio).
        # Esto evita borrar municipios homónimos al estado (p.ej. "Zacatecas").
        filtered_lines = []
        for ln in text.split("\n"):
            # Si el renglón empieza con el patrón de estado (poca o ninguna
            # sangría antes de la etiqueta), lo removemos de esa línea.
            stripped = re.sub(r"^\s*" + raw_filter + r"\s*", "", ln)
            filtered_lines.append(stripped)
        text = "\n".join(filtered_lines)
    text = text.replace("\n", " ").strip().rstrip(".")
    text = re.sub(r"\s+", " ", text)
    parts = re.split(r"\s*,\s*", text)
    if parts:
        last = parts[-1]
        m = re.split(r"\s+(?:y|e)\s+", last, maxsplit=1)
        if len(m) == 2:
            parts[-1] = m[0].strip()
            parts.append(m[1].strip())
    munis: list[str] = []
    for p in parts:
        p = p.strip().rstrip(".")
        if not p:
            continue
        if p.lower() == "todos los municipios":
            continue
        munis.append(p)
    return munis


def main(txt_path: str) -> None:
    # split('\n') no splitlines() — ver comentario en BLOQUES sobre form-feeds.
    lines = Path(txt_path).read_text(encoding="utf-8").split("\n")

    rows: list[dict] = []
    seen: set[tuple[str, str, str]] = set()

    for b in BLOQUES:
        text = "\n".join(lines[ln - 1] for ln in b["lines_1idx"])
        if b.get("all_flag"):
            key = (b["estado"], "<TODOS_LOS_MUNICIPIOS>", b["division"])
            if key not in seen:
                seen.add(key)
                rows.append({
                    "estado": b["estado"],
                    "municipio": "<TODOS_LOS_MUNICIPIOS>",
                    "division": b["division"],
                    "fuente": b["fuente"],
                })
            continue
        munis = parse_block_text(text, b["raw_filter"])
        munis_fixed = [OCR_FIXES.get(m, m) for m in munis]
        local_seen: set[str] = set()
        for m in munis_fixed:
            k = m.lower()
            if k in local_seen:
                continue
            local_seen.add(k)
            key = (b["estado"], k, b["division"])
            if key in seen:
                continue
            seen.add(key)
            rows.append({
                "estado": b["estado"],
                "municipio": m,
                "division": b["division"],
                "fuente": b["fuente"],
            })

    OUTPUT_CSV.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT_CSV.open("w", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["estado", "municipio", "division", "fuente"])
        w.writeheader()
        for r in rows:
            w.writerow(r)
    print(f"escrito: {OUTPUT_CSV}  ({len(rows)} filas)")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("uso: python extract_a064_divisions.py /tmp/anexo_a064.txt", file=sys.stderr)
        sys.exit(2)
    main(sys.argv[1])
