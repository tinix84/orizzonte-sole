from __future__ import annotations

import hashlib
import math
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass
from pathlib import Path

import httpx
import numpy as np
import rasterio
from pyproj import Transformer

from .config import (
    CACHE_DIR,
    DEFAULT_MAX_DISTANCE_M,
    DEM_BOUNDS,
    DEM_CRS,
    DEM_RESOLUTION_M,
    EARTH_RADIUS_M,
    OBSERVER_EYE_HEIGHT_M,
    TERRESTRIAL_REFRACTION_COEFFICIENT,
    TINITALY_COVERAGE_ID,
    TINITALY_WCS_URL,
)


@dataclass(frozen=True)
class RayResult:
    distances_m: np.ndarray
    elevations_m: np.ndarray
    horizon_angles_deg: np.ndarray
    observer_elevation_m: float
    horizon_angle_deg: float
    obstacle_index: int
    obstacle_latitude: float
    obstacle_longitude: float
    end_latitude: float
    end_longitude: float
    cache_hits: int
    cache_misses: int


class TinItalyError(RuntimeError):
    pass


class TinItalyClient:
    def __init__(self) -> None:
        self.to_dem = Transformer.from_crs("EPSG:4326", DEM_CRS, always_xy=True)
        self.to_wgs84 = Transformer.from_crs(DEM_CRS, "EPSG:4326", always_xy=True)

    @staticmethod
    def _cache_path(bounds: tuple[float, float, float, float]) -> Path:
        key = ":".join(f"{value:.1f}" for value in bounds)
        digest = hashlib.sha1(key.encode("utf-8")).hexdigest()[:20]
        return CACHE_DIR / f"dem-{digest}.tif"

    @staticmethod
    def _clip_bounds(bounds: tuple[float, float, float, float]):
        min_x, min_y, max_x, max_y = bounds
        dem_min_x, dem_min_y, dem_max_x, dem_max_y = DEM_BOUNDS
        return (
            max(dem_min_x, min_x),
            max(dem_min_y, min_y),
            min(dem_max_x, max_x),
            min(dem_max_y, max_y),
        )

    def _fetch_coverage(
        self, bounds: tuple[float, float, float, float]
    ) -> tuple[Path, bool]:
        clipped = self._clip_bounds(bounds)
        min_x, min_y, max_x, max_y = clipped
        if min_x >= max_x or min_y >= max_y:
            raise TinItalyError("Il raggio richiesto è fuori dall'estensione TinItaly.")
        path = self._cache_path(clipped)
        if path.exists() and path.stat().st_size > 1024:
            return path, True
        params = [
            ("service", "WCS"),
            ("version", "2.0.1"),
            ("request", "GetCoverage"),
            ("coverageId", TINITALY_COVERAGE_ID),
            ("format", "image/tiff"),
            ("subset", f"E({min_x:.1f},{max_x:.1f})"),
            ("subset", f"N({min_y:.1f},{max_y:.1f})"),
        ]
        temporary = path.with_suffix(".part")
        try:
            with httpx.Client(timeout=120.0, follow_redirects=True) as client:
                response = client.get(TINITALY_WCS_URL, params=params)
                response.raise_for_status()
            content_type = response.headers.get("content-type", "")
            if "tiff" not in content_type and not response.content.startswith((b"II", b"MM")):
                raise TinItalyError("Il servizio WCS non ha restituito un GeoTIFF valido.")
            temporary.write_bytes(response.content)
            temporary.replace(path)
        except Exception as exc:
            if temporary.exists():
                temporary.unlink()
            raise TinItalyError(f"Errore TinItaly WCS: {exc}") from exc
        return path, False

    @staticmethod
    def _sample_file(path: Path, xs: np.ndarray, ys: np.ndarray) -> np.ndarray:
        with rasterio.open(path) as dataset:
            sampled = list(dataset.sample(zip(xs.tolist(), ys.tolist()), indexes=1, masked=True))
            values = np.array(
                [
                    np.nan
                    if np.ma.is_masked(value[0]) or not np.isfinite(float(value[0]))
                    else float(value[0])
                    for value in sampled
                ],
                dtype=np.float64,
            )
        values[(values < -1000) | (values > 9000)] = np.nan
        return values

    def sample_ray(
        self,
        latitude: float,
        longitude: float,
        azimuth_deg: float,
        max_distance_m: float = DEFAULT_MAX_DISTANCE_M,
        step_m: float = DEM_RESOLUTION_M,
    ) -> RayResult:
        x0, y0 = self.to_dem.transform(longitude, latitude)
        distances = np.arange(0.0, max_distance_m + step_m, step_m, dtype=np.float64)
        azimuth = math.radians(azimuth_deg)
        xs = x0 + np.sin(azimuth) * distances
        ys = y0 + np.cos(azimuth) * distances
        elevations = np.full(distances.shape, np.nan, dtype=np.float64)
        chunk_samples = max(1, int(10_000 / step_m))
        tasks = []
        for start in range(0, len(distances), chunk_samples):
            stop = min(len(distances), start + chunk_samples)
            chunk_x = xs[start:stop]
            chunk_y = ys[start:stop]
            padding = 2 * step_m
            bounds = (
                math.floor((float(np.min(chunk_x)) - padding) / step_m) * step_m,
                math.floor((float(np.min(chunk_y)) - padding) / step_m) * step_m,
                math.ceil((float(np.max(chunk_x)) + padding) / step_m) * step_m,
                math.ceil((float(np.max(chunk_y)) + padding) / step_m) * step_m,
            )
            tasks.append((start, stop, bounds))

        cache_hits = 0
        cache_misses = 0

        def load(task):
            start, stop, bounds = task
            path, hit = self._fetch_coverage(bounds)
            return start, stop, self._sample_file(path, xs[start:stop], ys[start:stop]), hit

        with ThreadPoolExecutor(max_workers=4) as executor:
            futures = [executor.submit(load, task) for task in tasks]
            for future in as_completed(futures):
                start, stop, values, hit = future.result()
                elevations[start:stop] = values
                if hit:
                    cache_hits += 1
                else:
                    cache_misses += 1

        if not np.isfinite(elevations[0]):
            finite_nearby = elevations[: min(20, len(elevations))]
            finite_nearby = finite_nearby[np.isfinite(finite_nearby)]
            observer_elevation = float(finite_nearby[0]) if finite_nearby.size else 0.0
        else:
            observer_elevation = float(elevations[0])
        elevations = np.nan_to_num(elevations, nan=0.0)
        effective_radius = EARTH_RADIUS_M / (1.0 - TERRESTRIAL_REFRACTION_COEFFICIENT)
        curvature_drop = distances**2 / (2.0 * effective_radius)
        relative_height = (
            elevations - observer_elevation - OBSERVER_EYE_HEIGHT_M - curvature_drop
        )
        angles = np.full_like(distances, -90.0)
        valid = distances > 0
        angles[valid] = np.degrees(np.arctan2(relative_height[valid], distances[valid]))
        obstacle_index = int(np.argmax(angles))
        horizon_angle = max(0.0, float(angles[obstacle_index]))
        obstacle_lon, obstacle_lat = self.to_wgs84.transform(
            float(xs[obstacle_index]), float(ys[obstacle_index])
        )
        end_lon, end_lat = self.to_wgs84.transform(float(xs[-1]), float(ys[-1]))
        return RayResult(
            distances_m=distances,
            elevations_m=elevations,
            horizon_angles_deg=angles,
            observer_elevation_m=observer_elevation,
            horizon_angle_deg=horizon_angle,
            obstacle_index=obstacle_index,
            obstacle_latitude=obstacle_lat,
            obstacle_longitude=obstacle_lon,
            end_latitude=end_lat,
            end_longitude=end_lon,
            cache_hits=cache_hits,
            cache_misses=cache_misses,
        )


def profile_payload(ray: RayResult, max_points: int = 700) -> list[dict]:
    total = len(ray.distances_m)
    indices = np.unique(np.linspace(0, total - 1, min(max_points, total), dtype=int))
    if ray.obstacle_index not in indices:
        indices = np.sort(np.append(indices, ray.obstacle_index))
    effective_radius = EARTH_RADIUS_M / (1.0 - TERRESTRIAL_REFRACTION_COEFFICIENT)
    curvature_drop = ray.distances_m[indices] ** 2 / (2.0 * effective_radius)
    return [
        {
            "distance_km": round(float(ray.distances_m[index] / 1000.0), 4),
            "elevation_m": round(float(ray.elevations_m[index]), 2),
            "curvature_corrected_m": round(
                float(ray.elevations_m[index] - curvature_drop[position]), 2
            ),
            "horizon_angle_deg": round(float(ray.horizon_angles_deg[index]), 6),
        }
        for position, index in enumerate(indices)
    ]
