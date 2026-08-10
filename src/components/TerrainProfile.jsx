import { formatDecimal } from "../lib/format";

function pathFrom(points) {
  return points.map((point, index) => `${index ? "L" : "M"}${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(" ");
}

export function TerrainProfile({ result }) {
  if (!result) {
    return <div className="chart-empty">Il profilo altimetrico apparirà dopo il calcolo.</div>;
  }
  const profile = result.profile;
  const width = 820;
  const height = 238;
  const padding = { left: 54, right: 18, top: 28, bottom: 38 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const maxDistance = Math.max(...profile.map((point) => point.distance_km));
  const terrainValues = profile.map((point) => point.curvature_corrected_m);
  const observer = result.terrain.observer_elevation_m + 1.7;
  const slope = Math.tan((result.astronomy.apparent_altitude_deg * Math.PI) / 180);
  const rayEnd = observer + slope * maxDistance * 1000;
  const minY = Math.floor((Math.min(...terrainValues, observer, rayEnd) - 80) / 100) * 100;
  const maxY = Math.ceil((Math.max(...terrainValues, observer, rayEnd) + 80) / 100) * 100;
  const scaleX = (distance) => padding.left + (distance / maxDistance) * plotWidth;
  const scaleY = (elevation) => padding.top + ((maxY - elevation) / (maxY - minY || 1)) * plotHeight;
  const terrain = profile.map((point) => ({ x: scaleX(point.distance_km), y: scaleY(point.curvature_corrected_m) }));
  const terrainPath = pathFrom(terrain);
  const areaPath = `${terrainPath} L${scaleX(maxDistance)},${scaleY(minY)} L${scaleX(0)},${scaleY(minY)} Z`;
  const rayPath = `M${scaleX(0)},${scaleY(observer)} L${scaleX(maxDistance)},${scaleY(rayEnd)}`;
  const obstacle = result.terrain.obstacle;
  const obstacleProfile = profile.reduce((best, point) => Math.abs(point.distance_km - obstacle.distance_km) < Math.abs(best.distance_km - obstacle.distance_km) ? point : best, profile[0]);
  const obstacleX = scaleX(obstacle.distance_km);
  const obstacleY = scaleY(obstacleProfile.curvature_corrected_m);
  const xTicks = Array.from({ length: 7 }, (_, index) => (maxDistance / 6) * index);
  const yTicks = Array.from({ length: 5 }, (_, index) => minY + ((maxY - minY) / 4) * index);

  return (
    <div className="terrain-chart-wrap">
      <div className="chart-title-row">
        <h2>Profilo altimetrico verso {formatDecimal(result.astronomy.azimuth_deg, 2)}°</h2>
        <span>Ostacolo dominante: {formatDecimal(obstacle.distance_km, 2)} km · {Math.round(obstacle.elevation_m)} m</span>
      </div>
      <svg className="terrain-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Profilo altimetrico TinItaly lungo il raggio solare">
        <defs>
          <linearGradient id="terrain-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#58a85b" stopOpacity=".4"/><stop offset="1" stopColor="#58a85b" stopOpacity=".06"/></linearGradient>
        </defs>
        <rect x={padding.left} y={padding.top} width={plotWidth} height={plotHeight} fill="#fbfcfc" stroke="#dfe5e6" />
        {xTicks.map((tick) => <g key={`x-${tick}`}><line x1={scaleX(tick)} x2={scaleX(tick)} y1={padding.top} y2={padding.top + plotHeight} className="chart-grid"/><text x={scaleX(tick)} y={height - 17} textAnchor="middle" className="axis-label">{Math.round(tick)}</text></g>)}
        {yTicks.map((tick) => <g key={`y-${tick}`}><line x1={padding.left} x2={padding.left + plotWidth} y1={scaleY(tick)} y2={scaleY(tick)} className="chart-grid"/><text x={padding.left - 9} y={scaleY(tick) + 4} textAnchor="end" className="axis-label">{Math.round(tick)}</text></g>)}
        <path d={areaPath} fill="url(#terrain-fill)" />
        <path d={terrainPath} fill="none" stroke="#20853c" strokeWidth="2" />
        <path d={rayPath} fill="none" stroke="#0d68e8" strokeWidth="1.7" strokeDasharray="6 4" />
        <line x1={obstacleX} x2={obstacleX} y1={obstacleY - 42} y2={padding.top + plotHeight} stroke="#df3f36" strokeWidth="1.2" strokeDasharray="3 3" />
        <circle cx={obstacleX} cy={obstacleY} r="4.5" fill="#df3f36" stroke="#fff" strokeWidth="2" />
        <text x={Math.min(obstacleX + 8, width - 165)} y={Math.max(obstacleY - 27, 18)} className="obstacle-label-svg">ostacolo dominante</text>
        <text x={Math.min(obstacleX + 8, width - 165)} y={Math.max(obstacleY - 13, 32)} className="obstacle-value-svg">{formatDecimal(obstacle.distance_km, 2)} km · {Math.round(obstacle.elevation_m)} m</text>
        <text x={padding.left + plotWidth * .66} y={scaleY(observer + slope * maxDistance * 660) - 7} className="ray-label-svg">linea di vista apparente</text>
        <text x={width / 2} y={height - 2} textAnchor="middle" className="axis-title">Distanza (km)</text>
        <text x="14" y={height / 2} textAnchor="middle" className="axis-title" transform={`rotate(-90 14 ${height / 2})`}>Quota corretta (m)</text>
      </svg>
    </div>
  );
}
