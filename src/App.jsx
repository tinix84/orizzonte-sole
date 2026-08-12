import { useCallback, useEffect, useRef, useState } from "react";
import { getHealth, analyzePoint } from "./lib/api";
import { Icon } from "./components/Icon";
import { LocationInspector } from "./components/LocationInspector";
import { MapCanvas } from "./components/MapCanvas";
import { TerrainProfile } from "./components/TerrainProfile";
import { EclipseTimeline } from "./components/EclipseTimeline";

const INITIAL = { latitude: "44.4949", longitude: "11.3426" };

export default function App() {
  const [coordinates, setCoordinates] = useState(INITIAL);
  const [point, setPoint] = useState({ latitude: 44.4949, longitude: 11.3426, source: "initial" });
  const [localTime, setLocalTime] = useState("20:20");
  const [gpsAccuracy, setGpsAccuracy] = useState(null);
  const [locating, setLocating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [health, setHealth] = useState(null);
  const requestCounter = useRef(0);
  const initialized = useRef(false);

  const runAnalysis = useCallback(async (override = {}) => {
    const latitude = Number(override.latitude ?? coordinates.latitude);
    const longitude = Number(override.longitude ?? coordinates.longitude);
    const time = override.localTime ?? localTime;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      setError("Inserisci coordinate numeriche valide.");
      return;
    }
    if (latitude < 35 || latitude > 48.5 || longitude < 5 || longitude > 20.5) {
      setError("Il punto deve trovarsi nell’area coperta: Italia e Alpi circostanti.");
      return;
    }
    const requestId = ++requestCounter.current;
    setLoading(true);
    setError("");
    setPoint({ latitude, longitude, source: override.source || "form" });
    setCoordinates({ latitude: latitude.toFixed(5), longitude: longitude.toFixed(5) });
    try {
      const payload = await analyzePoint({ latitude, longitude, localTime: time });
      if (requestId === requestCounter.current) {
        setResult(payload);
        getHealth().then(setHealth).catch(() => {});
      }
    } catch (analysisError) {
      if (requestId === requestCounter.current) {
        setError(analysisError.message);
        setResult(null);
      }
    } finally {
      if (requestId === requestCounter.current) setLoading(false);
    }
  }, [coordinates.latitude, coordinates.longitude, localTime]);

  useEffect(() => {
    getHealth().then(setHealth).catch(() => setHealth({ status: "offline" }));
  }, []);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    runAnalysis({ latitude: 44.4949, longitude: 11.3426, localTime: "20:20", source: "initial" });
  }, [runAnalysis]);

  const handleMapPoint = useCallback(({ latitude, longitude, source }) => {
    runAnalysis({ latitude, longitude, localTime, source });
  }, [localTime, runAnalysis]);

  const handleLocate = () => {
    if (!navigator.geolocation) {
      setError("Questo browser non espone la posizione del computer.");
      return;
    }
    setLocating(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setGpsAccuracy(coords.accuracy);
        setLocating(false);
        runAnalysis({
          latitude: coords.latitude,
          longitude: coords.longitude,
          localTime,
          source: "gps",
        });
      },
      (positionError) => {
        setLocating(false);
        const messages = {
          1: "Permesso posizione negato. Abilitalo nelle impostazioni del browser.",
          2: "Il computer non riesce a determinare la posizione.",
          3: "La richiesta GPS è scaduta: riprova vicino a una rete conosciuta.",
        };
        setError(messages[positionError.code] || "Posizione non disponibile.");
      },
      { enableHighAccuracy: true, timeout: 18000, maximumAge: 0 },
    );
  };

  return (
    <div className="precision-app">
      <header className="app-header">
        <div className="brand">Orizzonte Sole</div>
        <div className="dataset-state">
          <span className={`dataset-check ${health?.status === "ok" ? "online" : ""}`}>{health?.status === "ok" ? "✓" : "!"}</span>
          <span>TINITALY 10 m · Copernicus 30 m</span>
          {health?.cache_files != null && <small>{health.cache_files} blocchi in cache</small>}
        </div>
        <div className="event-date"><span className="calendar-icon">12</span><span>12 agosto 2026</span></div>
        <a className="header-info" href="https://tinitaly.pi.ingv.it/" target="_blank" rel="noreferrer" aria-label="Informazioni sui dati TinItaly"><Icon name="info" size={19} /></a>
      </header>

      <main className="app-body">
        <LocationInspector
          coordinates={coordinates}
          onCoordinateChange={(key, value) => setCoordinates((current) => ({ ...current, [key]: value }))}
          localTime={localTime}
          onTimeChange={setLocalTime}
          onAnalyze={() => runAnalysis()}
          onLocate={handleLocate}
          gpsAccuracy={gpsAccuracy}
          locating={locating}
          loading={loading}
          result={result}
          error={error}
        />

        <section className="main-stage">
          <MapCanvas
            point={point}
            result={result}
            onMapPoint={handleMapPoint}
            gpsAccuracy={gpsAccuracy}
            isCalculating={loading}
          />
          <section className="analysis-dock">
            <TerrainProfile result={result} />
            <EclipseTimeline result={result} selectedTime={localTime} onSelectTime={setLocalTime} />
          </section>
        </section>
      </main>
    </div>
  );
}
