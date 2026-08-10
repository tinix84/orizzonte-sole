import { formatDecimal } from "../lib/format";

function linePath(points) {
  return points.map((point, index) => `${index ? "L" : "M"}${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(" ");
}

export function EclipseTimeline({ result, selectedTime, onSelectTime }) {
  if (!result) return <div className="chart-empty">L’evoluzione dell’eclissi apparirà dopo il calcolo.</div>;
  const data = result.timeline;
  const width = 500;
  const height = 238;
  const padding = { left: 42, right: 38, top: 36, bottom: 38 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const maxAltitude = Math.max(8, ...data.map((point) => point.apparent_altitude_deg));
  const minAltitude = Math.min(-1, ...data.map((point) => point.apparent_altitude_deg));
  const xFor = (index) => padding.left + (index / (data.length - 1)) * plotWidth;
  const yCoverage = (value) => padding.top + ((100 - value) / 100) * plotHeight;
  const yAltitude = (value) => padding.top + ((maxAltitude - value) / (maxAltitude - minAltitude)) * plotHeight;
  const coveragePath = linePath(data.map((point, index) => ({ x: xFor(index), y: yCoverage(point.coverage_percent) })));
  const altitudePath = linePath(data.map((point, index) => ({ x: xFor(index), y: yAltitude(point.apparent_altitude_deg) })));
  const selectedIndex = data.reduce((best, point, index) => Math.abs(Number(point.time.replace(":", "")) - Number(selectedTime.replace(":", ""))) < Math.abs(Number(data[best].time.replace(":", "")) - Number(selectedTime.replace(":", ""))) ? index : best, 0);
  const selected = data[selectedIndex];
  const ticks = [0, Math.floor((data.length - 1) / 3), Math.floor(((data.length - 1) * 2) / 3), data.length - 1];

  const handleClick = (event) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - bounds.left - (padding.left / width) * bounds.width) / ((plotWidth / width) * bounds.width)));
    const index = Math.round(ratio * (data.length - 1));
    onSelectTime(data[index].time);
  };

  return (
    <div className="timeline-chart-wrap">
      <div className="chart-title-row timeline-title">
        <h2>Evoluzione dell’eclissi</h2>
        <span>Massimo osservabile {result.maximum_observable.time} · {formatDecimal(result.maximum_observable.coverage_percent, 1)}%</span>
      </div>
      <svg className="timeline-chart" viewBox={`0 0 ${width} ${height}`} onClick={handleClick} role="img" aria-label="Grafico interattivo della copertura e dell'altezza del Sole">
        <rect x={padding.left} y={padding.top} width={plotWidth} height={plotHeight} fill="#fbfcfc" stroke="#dfe5e6" />
        {[0, 25, 50, 75, 100].map((tick) => <g key={tick}><line x1={padding.left} x2={padding.left + plotWidth} y1={yCoverage(tick)} y2={yCoverage(tick)} className="chart-grid"/><text x={padding.left - 7} y={yCoverage(tick) + 4} textAnchor="end" className="axis-label">{tick}</text></g>)}
        {ticks.map((index) => <text key={index} x={xFor(index)} y={height - 17} textAnchor="middle" className="axis-label">{data[index].time}</text>)}
        <path d={coveragePath} fill="none" stroke="#15983d" strokeWidth="2.2" />
        <path d={altitudePath} fill="none" stroke="#ed7f1b" strokeWidth="2" />
        <line x1={xFor(selectedIndex)} x2={xFor(selectedIndex)} y1={padding.top} y2={padding.top + plotHeight} stroke="#0868e8" strokeWidth="1.4" />
        <circle cx={xFor(selectedIndex)} cy={yCoverage(selected.coverage_percent)} r="4.5" fill="#15983d" stroke="#fff" strokeWidth="2" />
        <circle cx={xFor(selectedIndex)} cy={yAltitude(selected.apparent_altitude_deg)} r="4.5" fill="#ed7f1b" stroke="#fff" strokeWidth="2" />
        <g transform={`translate(${padding.left + 8} 17)`}><line x1="0" x2="15" y1="0" y2="0" stroke="#15983d" strokeWidth="2.2"/><text x="20" y="4" className="legend-svg">Copertura</text><line x1="90" x2="105" y1="0" y2="0" stroke="#ed7f1b" strokeWidth="2.2"/><text x="110" y="4" className="legend-svg">Altezza apparente</text></g>
        <text x={width / 2} y={height - 2} textAnchor="middle" className="axis-title">Ora locale CEST</text>
      </svg>
    </div>
  );
}
