from __future__ import annotations

import math
from functools import lru_cache
from pathlib import Path

import httpx
from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .astronomy import (
    eclipse_timeline,
    local_datetime,
    maximum_observable,
    solar_eclipse_state,
)
from .config import CACHE_DIR, TINITALY_WMS_URL
from .dem import TinItalyClient, TinItalyError, profile_payload

app = FastAPI(
    title="Orizzonte Sole API",
    version="2.0.0",
    description="Visibilità reale dell'eclissi del 12 agosto 2026 con TinItaly 1.1.",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5173", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class AnalyzeRequest(BaseModel):
    latitude: float = Field(ge=35.0, le=48.5)
    longitude: float = Field(ge=5.0, le=20.5)
    local_time: str = Field(default="20:20:00", pattern=r"^\d{2}:\d{2}(:\d{2})?$")
    max_distance_km: float = Field(default=120.0, ge=1.0, le=120.0)


@lru_cache(maxsize=1)
def dem_client() -> TinItalyClient:
    return TinItalyClient()


def classify(apparent_altitude: float, horizon_angle: float) -> tuple[str, float]:
    margin = apparent_altitude - horizon_angle
    if apparent_altitude < 0:
        return "sunset", margin
    if margin > 0.3:
        return "free", margin
    if margin >= -0.3:
        return "marginal", margin
    return "blocked", margin


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "dem": "TINITALY 1.1",
        "resolution_m": 10,
        "cache_files": len(list(CACHE_DIR.glob("*.tif"))),
    }


@app.post("/api/analyze")
def analyze(request: AnalyzeRequest):
    when = local_datetime(request.local_time)
    # First pass uses sea-level elevation only to obtain the Sun direction.
    preliminary = solar_eclipse_state(
        request.latitude, request.longitude, 0.0, when
    )
    try:
        ray = dem_client().sample_ray(
            latitude=request.latitude,
            longitude=request.longitude,
            azimuth_deg=preliminary["azimuth_deg"],
            max_distance_m=request.max_distance_km * 1000.0,
        )
    except TinItalyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    astronomy = solar_eclipse_state(
        request.latitude,
        request.longitude,
        ray.observer_elevation_m,
        when,
    )
    status, margin = classify(
        astronomy["apparent_altitude_deg"], ray.horizon_angle_deg
    )
    timeline = eclipse_timeline(
        request.latitude, request.longitude, ray.observer_elevation_m
    )
    for point in timeline:
        point_status, point_margin = classify(
            point["apparent_altitude_deg"], ray.horizon_angle_deg
        )
        point["status"] = point_status
        point["margin_deg"] = round(point_margin, 5)

    obstacle_index = ray.obstacle_index
    obstacle_distance = float(ray.distances_m[obstacle_index])
    obstacle_elevation = float(ray.elevations_m[obstacle_index])
    return {
        "request": {
            "latitude": request.latitude,
            "longitude": request.longitude,
            "local_time": request.local_time,
        },
        "status": status,
        "margin_deg": round(margin, 6),
        "astronomy": {
            key: round(value, 8) if isinstance(value, float) else value
            for key, value in astronomy.items()
        },
        "terrain": {
            "observer_elevation_m": round(ray.observer_elevation_m, 2),
            "horizon_angle_deg": round(ray.horizon_angle_deg, 6),
            "sample_count": int(len(ray.distances_m)),
            "resolution_m": 10,
            "radius_km": round(request.max_distance_km, 2),
            "obstacle": {
                "distance_km": round(obstacle_distance / 1000.0, 4),
                "elevation_m": round(obstacle_elevation, 2),
                "latitude": round(ray.obstacle_latitude, 7),
                "longitude": round(ray.obstacle_longitude, 7),
                "horizon_angle_deg": round(
                    float(ray.horizon_angles_deg[obstacle_index]), 6
                ),
            },
            "cache_hits": ray.cache_hits,
            "cache_misses": ray.cache_misses,
            "curvature": True,
            "terrestrial_refraction_coefficient": 0.13,
        },
        "ray": {
            "type": "Feature",
            "geometry": {
                "type": "LineString",
                "coordinates": [
                    [request.longitude, request.latitude],
                    [ray.end_longitude, ray.end_latitude],
                ],
            },
            "properties": {"azimuth_deg": astronomy["azimuth_deg"]},
        },
        "profile": profile_payload(ray),
        "timeline": timeline,
        "maximum_observable": maximum_observable(timeline),
        "sources": {
            "dem": "TINITALY 1.1 — INGV — 10 m — CC BY 4.0",
            "ephemeris": "JPL DE440s via Skyfield",
            "wcs": "https://tinitaly.pi.ingv.it/TINItaly_1_1/wcs",
        },
    }


def _tile_bounds_3857(z: int, x: int, y: int):
    origin = 20_037_508.342789244
    tile_span = (2 * origin) / (2**z)
    min_x = -origin + x * tile_span
    max_x = min_x + tile_span
    max_y = origin - y * tile_span
    min_y = max_y - tile_span
    return min_x, min_y, max_x, max_y


@app.get("/api/tiles/hillshade/{z}/{x}/{y}.png")
def hillshade_tile(z: int, x: int, y: int):
    if z < 4 or z > 18:
        raise HTTPException(status_code=404, detail="Zoom non supportato")
    tile_dir = CACHE_DIR / "hillshade" / str(z) / str(x)
    tile_dir.mkdir(parents=True, exist_ok=True)
    tile_path = tile_dir / f"{y}.png"
    if tile_path.exists() and tile_path.stat().st_size > 100:
        return Response(tile_path.read_bytes(), media_type="image/png")
    bounds = _tile_bounds_3857(z, x, y)
    params = {
        "service": "WMS",
        "version": "1.1.1",
        "request": "GetMap",
        "layers": "tinitaly_hshd",
        "styles": "",
        "format": "image/png",
        "transparent": "true",
        "srs": "EPSG:3857",
        "bbox": ",".join(str(value) for value in bounds),
        "width": 256,
        "height": 256,
    }
    try:
        response = httpx.get(
            TINITALY_WMS_URL, params=params, timeout=60.0, follow_redirects=True
        )
        response.raise_for_status()
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"WMS INGV non disponibile: {exc}") from exc
    tile_path.write_bytes(response.content)
    return Response(response.content, media_type="image/png")
