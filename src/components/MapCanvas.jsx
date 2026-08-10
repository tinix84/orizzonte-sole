import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import { Icon } from "./Icon";

const EMPTY_COLLECTION = { type: "FeatureCollection", features: [] };

const MAP_STYLE = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "© OpenStreetMap contributors",
      maxzoom: 19,
    },
    ingv: {
      type: "raster",
      tiles: ["/api/tiles/hillshade/{z}/{x}/{y}.png"],
      tileSize: 256,
      minzoom: 4,
      maxzoom: 18,
      attribution: "TINITALY 1.1 © INGV — CC BY 4.0",
    },
  },
  layers: [
    { id: "osm", type: "raster", source: "osm" },
    {
      id: "ingv-hillshade",
      type: "raster",
      source: "ingv",
      paint: {
        "raster-opacity": 0.44,
        "raster-saturation": -0.65,
        "raster-contrast": 0.18,
      },
    },
  ],
};

function Toggle({ active, onClick, children }) {
  return (
    <button type="button" className="layer-row" onClick={onClick} aria-pressed={active}>
      <span>{children}</span><span className={`switch ${active ? "on" : ""}`}><span /></span>
    </button>
  );
}

export function MapCanvas({ point, result, onMapPoint, gpsAccuracy, isCalculating }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const clickHandlerRef = useRef(onMapPoint);
  const [mapReady, setMapReady] = useState(false);
  const [layers, setLayers] = useState({ relief: true, ray: true, result: true });

  useEffect(() => { clickHandlerRef.current = onMapPoint; }, [onMapPoint]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: MAP_STYLE,
      center: [12.4, 42.45],
      zoom: 5.35,
      minZoom: 4.4,
      maxZoom: 19,
      attributionControl: false,
    });
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-right");
    map.addControl(new maplibregl.FullscreenControl(), "bottom-right");
    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-left");
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 120, unit: "metric" }), "bottom-left");
    map.on("load", () => {
      map.addSource("analysis", { type: "geojson", data: EMPTY_COLLECTION });
      map.addLayer({
        id: "analysis-ray-outline",
        type: "line",
        source: "analysis",
        filter: ["==", ["get", "kind"], "ray"],
        paint: { "line-color": "#ffffff", "line-width": 5, "line-opacity": 0.86 },
      });
      map.addLayer({
        id: "analysis-ray",
        type: "line",
        source: "analysis",
        filter: ["==", ["get", "kind"], "ray"],
        paint: { "line-color": "#eaa800", "line-width": 2.5, "line-opacity": 0.98 },
      });
      map.addLayer({
        id: "obstacle-point",
        type: "circle",
        source: "analysis",
        filter: ["==", ["get", "kind"], "obstacle"],
        paint: {
          "circle-radius": 7,
          "circle-color": "#df3f36",
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 3,
        },
      });
      map.addLayer({
        id: "obstacle-label",
        type: "symbol",
        source: "analysis",
        filter: ["==", ["get", "kind"], "obstacle"],
        layout: {
          "text-field": ["get", "label"],
          "text-size": 12,
          "text-offset": [0, 1.35],
          "text-anchor": "top",
        },
        paint: {
          "text-color": "#9d2823",
          "text-halo-color": "#ffffff",
          "text-halo-width": 1.5,
        },
      });
      setMapReady(true);
    });
    map.on("click", (event) => {
      clickHandlerRef.current?.({
        latitude: event.lngLat.lat,
        longitude: event.lngLat.lng,
        source: "map",
      });
    });
    map.getCanvas().style.cursor = "crosshair";
    mapRef.current = map;
    return () => {
      markerRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapReady || !mapRef.current) return;
    const map = mapRef.current;
    markerRef.current?.remove();
    const element = document.createElement("div");
    element.className = `observation-marker ${result?.status || "idle"}`;
    element.innerHTML = '<span class="marker-core"></span><span class="marker-pulse"></span>';
    markerRef.current = new maplibregl.Marker({ element, anchor: "center" })
      .setLngLat([point.longitude, point.latitude])
      .addTo(map);
    if (point.source === "gps" || point.source === "map" || result) {
      map.easeTo({ center: [point.longitude, point.latitude], zoom: Math.max(map.getZoom(), 11.8), duration: 850 });
    }
  }, [mapReady, point, result]);

  useEffect(() => {
    if (!mapReady || !mapRef.current) return;
    const source = mapRef.current.getSource("analysis");
    if (!source || !result) {
      source?.setData(EMPTY_COLLECTION);
      return;
    }
    source.setData({
      type: "FeatureCollection",
      features: [
        { ...result.ray, properties: { ...result.ray.properties, kind: "ray" } },
        {
          type: "Feature",
          geometry: {
            type: "Point",
            coordinates: [result.terrain.obstacle.longitude, result.terrain.obstacle.latitude],
          },
          properties: {
            kind: "obstacle",
            label: `Ostacolo ${result.terrain.obstacle.distance_km.toLocaleString("it-IT")} km`,
          },
        },
      ],
    });
  }, [mapReady, result]);

  useEffect(() => {
    if (!mapReady || !mapRef.current) return;
    const map = mapRef.current;
    map.setLayoutProperty("ingv-hillshade", "visibility", layers.relief ? "visible" : "none");
    ["analysis-ray", "analysis-ray-outline"].forEach((id) => map.setLayoutProperty(id, "visibility", layers.ray ? "visible" : "none"));
    ["obstacle-point", "obstacle-label"].forEach((id) => map.setLayoutProperty(id, "visibility", layers.result ? "visible" : "none"));
  }, [layers, mapReady]);

  return (
    <section className="map-region" aria-label="Mappa dettagliata dell'Italia">
      <div ref={containerRef} className="map-canvas" />
      <div className="map-top-status">
        <span className={`live-dot ${isCalculating ? "working" : ""}`} />
        {isCalculating ? "Calcolo DEM 10 m in corso…" : "TINITALY 1.1 · clicca un punto sulla mappa"}
      </div>
      {gpsAccuracy != null && (
        <div className="gps-map-chip"><Icon name="gps" size={14} /> GPS ± {Math.round(gpsAccuracy)} m</div>
      )}
      <div className="layer-control">
        <div className="layer-title"><Icon name="layers" size={17} /> Layer</div>
        <Toggle active={layers.relief} onClick={() => setLayers((value) => ({ ...value, relief: !value.relief }))}>
          <Icon name="mountain" size={16} /> Rilievo INGV
        </Toggle>
        <Toggle active={layers.result} onClick={() => setLayers((value) => ({ ...value, result: !value.result }))}>
          <Icon name="eye" size={16} /> Ostacolo dominante
        </Toggle>
        <Toggle active={layers.ray} onClick={() => setLayers((value) => ({ ...value, ray: !value.ray }))}>
          <Icon name="ray" size={16} /> Raggio solare
        </Toggle>
        <div className="mini-legend">
          <span><i className="free" />Libera</span><span><i className="marginal" />Marginale</span>
          <span><i className="blocked" />Bloccata</span><span><i className="sunset" />Tramontato</span>
        </div>
      </div>
    </section>
  );
}
