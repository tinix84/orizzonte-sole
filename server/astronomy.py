from __future__ import annotations

import math
from datetime import datetime, timedelta, timezone
from functools import lru_cache
from zoneinfo import ZoneInfo

import numpy as np
from skyfield.api import Loader, wgs84

from .config import EPHEMERIS_DIR

SUN_RADIUS_KM = 695_700.0
MOON_RADIUS_KM = 1_737.4
ROME = ZoneInfo("Europe/Rome")


@lru_cache(maxsize=1)
def _skyfield_assets():
    loader = Loader(str(EPHEMERIS_DIR), verbose=False)
    timescale = loader.timescale()
    ephemeris = loader("de440s.bsp")
    return timescale, ephemeris


def local_datetime(local_time: str) -> datetime:
    parts = [int(piece) for piece in local_time.split(":")]
    while len(parts) < 3:
        parts.append(0)
    return datetime(2026, 8, 12, parts[0], parts[1], parts[2], tzinfo=ROME)


def _refraction_bennett(geometric_altitude_deg: float) -> float:
    if geometric_altitude_deg < -1.0 or geometric_altitude_deg > 89.9:
        return 0.0
    denominator = math.tan(
        math.radians(
            geometric_altitude_deg + 10.3 / (geometric_altitude_deg + 5.11)
        )
    )
    if abs(denominator) < 1e-9:
        return 0.0
    return (1.02 / denominator) / 60.0


def _circle_overlap_fraction(
    sun_radius_rad: float, moon_radius_rad: float, separation_rad: float
) -> float:
    r_s = sun_radius_rad
    r_m = moon_radius_rad
    d = separation_rad
    if d >= r_s + r_m:
        return 0.0
    if d <= abs(r_s - r_m):
        overlap = math.pi * min(r_s, r_m) ** 2
        return min(1.0, overlap / (math.pi * r_s**2))
    a_s = math.acos((d * d + r_s * r_s - r_m * r_m) / (2 * d * r_s))
    a_m = math.acos((d * d + r_m * r_m - r_s * r_s) / (2 * d * r_m))
    kite = 0.5 * math.sqrt(
        max(
            0.0,
            (-d + r_s + r_m)
            * (d + r_s - r_m)
            * (d - r_s + r_m)
            * (d + r_s + r_m),
        )
    )
    overlap = r_s * r_s * a_s + r_m * r_m * a_m - kite
    return min(1.0, max(0.0, overlap / (math.pi * r_s**2)))


def solar_eclipse_state(
    latitude: float,
    longitude: float,
    elevation_m: float,
    when_local: datetime,
) -> dict:
    timescale, ephemeris = _skyfield_assets()
    earth = ephemeris["earth"]
    sun = ephemeris["sun"]
    moon = ephemeris["moon"]
    observer = earth + wgs84.latlon(
        latitude_degrees=latitude,
        longitude_degrees=longitude,
        elevation_m=elevation_m,
    )
    when_utc = when_local.astimezone(timezone.utc)
    time = timescale.from_datetime(when_utc)
    observation = observer.at(time)
    sun_apparent = observation.observe(sun).apparent()
    moon_apparent = observation.observe(moon).apparent()
    altitude, azimuth, sun_distance = sun_apparent.altaz()
    moon_distance = moon_apparent.distance()
    separation = sun_apparent.separation_from(moon_apparent).radians
    sun_radius = math.asin(SUN_RADIUS_KM / sun_distance.km)
    moon_radius = math.asin(MOON_RADIUS_KM / moon_distance.km)
    coverage = 100.0 * _circle_overlap_fraction(sun_radius, moon_radius, separation)
    magnitude = max(0.0, (sun_radius + moon_radius - separation) / (2 * sun_radius))
    geometric_altitude = altitude.degrees
    refraction = _refraction_bennett(geometric_altitude)
    apparent_altitude = geometric_altitude + refraction

    return {
        "local_time": when_local.isoformat(),
        "utc_time": when_utc.isoformat(),
        "coverage_percent": float(coverage),
        "magnitude": float(magnitude),
        "geometric_altitude_deg": float(geometric_altitude),
        "refraction_deg": float(refraction),
        "apparent_altitude_deg": float(apparent_altitude),
        "azimuth_deg": float(azimuth.degrees),
        "sun_angular_radius_deg": math.degrees(sun_radius),
        "moon_angular_radius_deg": math.degrees(moon_radius),
        "separation_deg": math.degrees(separation),
    }


def eclipse_timeline(
    latitude: float,
    longitude: float,
    elevation_m: float,
    step_minutes: int = 2,
) -> list[dict]:
    start = datetime(2026, 8, 12, 19, 10, tzinfo=ROME)
    end = datetime(2026, 8, 12, 20, 40, tzinfo=ROME)
    points: list[dict] = []
    current = start
    while current <= end:
        state = solar_eclipse_state(latitude, longitude, elevation_m, current)
        points.append(
            {
                "time": current.strftime("%H:%M"),
                "coverage_percent": round(state["coverage_percent"], 4),
                "apparent_altitude_deg": round(state["apparent_altitude_deg"], 5),
                "azimuth_deg": round(state["azimuth_deg"], 5),
            }
        )
        current += timedelta(minutes=step_minutes)
    return points


def maximum_observable(timeline: list[dict]) -> dict:
    visible = [point for point in timeline if point["apparent_altitude_deg"] >= 0]
    source = visible or timeline
    return max(source, key=lambda point: point["coverage_percent"])
