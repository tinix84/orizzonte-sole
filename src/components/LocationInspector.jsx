import { Icon } from "./Icon";
import { formatDecimal, statusMeta } from "../lib/format";

function Metric({ icon, label, value, unit = "" }) {
  return (
    <div className="result-metric">
      <span><Icon name={icon} size={17} />{label}</span>
      <strong>{value}{unit}</strong>
    </div>
  );
}

export function LocationInspector({
  coordinates,
  onCoordinateChange,
  localTime,
  onTimeChange,
  onAnalyze,
  onLocate,
  gpsAccuracy,
  locating,
  loading,
  result,
  error,
}) {
  const meta = result ? statusMeta[result.status] : null;
  return (
    <aside className="inspector">
      <div className="inspector-scroll">
        <h1>Dove osserverai?</h1>
        <div className="coordinate-field">
          <label htmlFor="latitude">Latitudine</label>
          <div><input id="latitude" inputMode="decimal" value={coordinates.latitude} onChange={(event) => onCoordinateChange("latitude", event.target.value)} /><span>°</span></div>
        </div>
        <div className="coordinate-field">
          <label htmlFor="longitude">Longitudine</label>
          <div><input id="longitude" inputMode="decimal" value={coordinates.longitude} onChange={(event) => onCoordinateChange("longitude", event.target.value)} /><span>°</span></div>
        </div>

        <button className="gps-button" type="button" onClick={onLocate} disabled={locating || loading}>
          <Icon name="gps" size={19} /> {locating ? "Cerco la posizione…" : "Usa posizione GPS"}
        </button>
        <div className="accuracy-line">
          {gpsAccuracy != null ? `Precisione dichiarata ± ${Math.round(gpsAccuracy)} m` : "Il browser mostrerà la precisione del rilevamento"}
        </div>

        <button className="analyze-button" type="button" onClick={onAnalyze} disabled={loading || locating}>
          <Icon name="ray" size={18} /> {loading ? "Calcolo in corso…" : "Calcola questo punto"}
        </button>

        <label className="time-field" htmlFor="local-time">
          <span><Icon name="clock" size={18} /> Orario locale</span>
          <input id="local-time" type="time" step="60" min="19:10" max="20:40" value={localTime} onChange={(event) => onTimeChange(event.target.value)} />
        </label>

        <div className={`calculation-progress ${loading ? "active" : ""}`}>
          <span className="progress-ring" />
          <span>{loading ? "Campionamento DEM fino a 120 km…" : result ? `${result.terrain.sample_count.toLocaleString("it-IT")} campioni DEM reali` : "Pronto per il calcolo sul punto"}</span>
        </div>

        {error && <div className="error-box" role="alert">{error}</div>}

        {result ? (
          <section className={`scientific-result ${result.status}`} aria-live="polite">
            <div className="result-heading"><span className="status-disc" /><strong>{meta.label}</strong></div>
            <p>{meta.sentence}</p>
            <Metric icon="sun" label="Copertura" value={formatDecimal(result.astronomy.coverage_percent, 2)} unit="%" />
            <Metric icon="mountain" label="Altezza apparente" value={formatDecimal(result.astronomy.apparent_altitude_deg, 2)} unit="°" />
            <Metric icon="compass" label="Azimut" value={formatDecimal(result.astronomy.azimuth_deg, 2)} unit="°" />
            <Metric icon="horizon" label="Orizzonte reale" value={formatDecimal(result.terrain.horizon_angle_deg, 2)} unit="°" />
            <Metric icon="horizon" label="Margine" value={`${result.margin_deg >= 0 ? "+" : ""}${formatDecimal(result.margin_deg, 2)}`} unit="°" />
          </section>
        ) : (
          <div className="result-placeholder">
            <Icon name="location" size={27} />
            <strong>Seleziona un punto</strong>
            <p>Inserisci le coordinate, usa il GPS oppure clicca sulla mappa.</p>
          </div>
        )}

        {result && (
          <div className="technical-list">
            <div><Icon name="database" size={17} /><span><strong>{result.terrain.sample_count.toLocaleString("it-IT")}</strong> campioni {result.terrain.dem_name}</span></div>
            <div><Icon name="gps" size={17} /><span>Risoluzione <strong>{result.terrain.resolution_m} m</strong></span></div>
            <div><Icon name="ray" size={17} /><span>Raggio <strong>{result.terrain.radius_km} km</strong></span></div>
            <div><Icon name="horizon" size={17} /><span>Curvatura + rifrazione</span></div>
          </div>
        )}
      </div>
      <div className="source-credit">Dati: {result?.sources?.dem ?? "TINITALY 1.1 — INGV · CC BY 4.0"}</div>
    </aside>
  );
}
