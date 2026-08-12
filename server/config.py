from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
CACHE_DIR = DATA_DIR / "cache"
EPHEMERIS_DIR = DATA_DIR / "ephemeris"

TINITALY_WCS_URL = "https://tinitaly.pi.ingv.it/TINItaly_1_1/wcs"
TINITALY_WMS_URL = "https://tinitaly.pi.ingv.it/TINItaly_1_1/wms"
TINITALY_COVERAGE_ID = "TINItaly_1_1__tinitaly_dem"

DEM_CRS = "EPSG:32632"
DEM_RESOLUTION_M = 10.0
DEM_BOUNDS = (312500.0, 3930000.0, 1320000.0, 5222500.0)

# Fallback DEM for rays that leave the Italian extent (Svizzera, Austria, Francia…).
# Copernicus GLO-30, 1°x1° cloud-optimized GeoTIFF, EPSG:4326, nessuna chiave API.
COPERNICUS_BASE_URL = "https://copernicus-dem-30m.s3.amazonaws.com"
COPERNICUS_RESOLUTION_M = 30.0
COPERNICUS_PIXEL_DEG = 1.0 / 3600.0
DEFAULT_MAX_DISTANCE_M = 120_000.0
EARTH_RADIUS_M = 6_371_008.8
TERRESTRIAL_REFRACTION_COEFFICIENT = 0.13
OBSERVER_EYE_HEIGHT_M = 1.7

for directory in (CACHE_DIR, EPHEMERIS_DIR):
    directory.mkdir(parents=True, exist_ok=True)
