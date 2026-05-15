"""Métricas IoU / Precision / Recall / F1 sobre footprints geométricos.

Permite calibrar la detección OSM (Fase 2) contra ground truth manual.
Sunscan-app no tenía ningún sistema de calibración — número de techos
detectado ≠ techos reales sin forma de medir el gap.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    import geopandas as gpd


@dataclass(frozen=True)
class DetectionMetrics:
    """Métricas estándar de detección (IoU + matriz de confusión a nivel polígono)."""

    iou_mean: float           # IoU promedio sobre matches
    precision: float          # TP / (TP + FP)
    recall: float             # TP / (TP + FN)
    f1: float                 # 2 PR / (P+R)
    true_positives: int
    false_positives: int
    false_negatives: int
    iou_threshold: float


def _iou(geom_a, geom_b) -> float:
    """IoU entre dos geometrías Shapely."""
    inter = geom_a.intersection(geom_b).area
    if inter == 0:
        return 0.0
    union = geom_a.union(geom_b).area
    return inter / union if union > 0 else 0.0


def evaluate_detection(
    predicted: gpd.GeoDataFrame,
    ground_truth: gpd.GeoDataFrame,
    iou_threshold: float = 0.5,
) -> DetectionMetrics:
    """Empareja predicciones con ground truth por máximo IoU y calcula métricas.

    Args:
        predicted: GeoDataFrame con geometrías detectadas (e.g. OSM buildings).
        ground_truth: GeoDataFrame con verdad terreno (anotación manual / catastro).
        iou_threshold: IoU mínimo para considerar match positivo (default 0.5).

    Returns:
        DetectionMetrics con TP/FP/FN, IoU medio, precision, recall, F1.

    Note:
        Ambos GeoDataFrames deben estar en el MISMO CRS proyectado (no WGS84)
        para que los cálculos de área tengan sentido.
    """
    if predicted.crs != ground_truth.crs:
        raise ValueError(
            f"CRS mismatch: predicted={predicted.crs}, ground_truth={ground_truth.crs}"
        )
    if predicted.crs is None or predicted.crs.is_geographic:
        raise ValueError(
            "Ambos GeoDataFrames deben estar en CRS proyectado (no geográfico). "
            f"Recibido: {predicted.crs}"
        )

    matched_gt = set()
    matched_pred = set()
    iou_values = []

    # Greedy matching por IoU descendente
    candidates = []
    for i, pred_geom in enumerate(predicted.geometry):
        for j, gt_geom in enumerate(ground_truth.geometry):
            iou = _iou(pred_geom, gt_geom)
            if iou >= iou_threshold:
                candidates.append((iou, i, j))

    candidates.sort(reverse=True)
    for iou, i, j in candidates:
        if i in matched_pred or j in matched_gt:
            continue
        matched_pred.add(i)
        matched_gt.add(j)
        iou_values.append(iou)

    tp = len(matched_pred)
    fp = len(predicted) - tp
    fn = len(ground_truth) - len(matched_gt)

    precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    f1 = 2 * precision * recall / (precision + recall) if (precision + recall) > 0 else 0.0
    iou_mean = sum(iou_values) / len(iou_values) if iou_values else 0.0

    return DetectionMetrics(
        iou_mean=iou_mean,
        precision=precision,
        recall=recall,
        f1=f1,
        true_positives=tp,
        false_positives=fp,
        false_negatives=fn,
        iou_threshold=iou_threshold,
    )
