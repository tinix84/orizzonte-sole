# Orizzonte Sole — design system operativo

## Superficie

- Shell scientifica a schermo intero, header 52–58 px.
- Rail di ispezione sinistra 320 px.
- Mappa come superficie primaria.
- Dock inferiore 260–310 px per profilo DEM ed evoluzione dell'eclissi.
- Su mobile: mappa a tutta larghezza e rail/dock come sezioni impilate.

## Colori

- Background: `#f6f8f8`
- Superficie: `#ffffff`
- Testo principale: `#18282f`
- Testo secondario: `#617078`
- Bordi: `#d8e0e2`
- Selezione: `#0868e8`
- Libera: `#15983d`
- Marginale: `#f4b400`
- Bloccata: `#df3f36`
- Tramontato: `#9da7ad`
- Raggio solare: `#efa900`

## Tipografia

- Wordmark: Fraunces/Georgia 24 px.
- UI: DM Sans/Avenir/system sans.
- Heading rail: 20 px / 700.
- Controlli: 13–14 px / 500–600.
- Metriche: 18 px / 600 con numeri tabulari.
- Caption cartografiche: 11–12 px.

## Componenti

- `AppHeader`: wordmark, stato DEM, data, azioni.
- `LocationInspector`: coordinate, GPS, accuratezza, orario, calcolo.
- `ResultPanel`: stato semantico e metriche scientifiche.
- `MapCanvas`: MapLibre, base OSM, rilievo INGV, marker e ray.
- `LayerControl`: base, rilievo, raggio, overlay locale.
- `TerrainProfile`: quota DEM, orizzonte corretto, ostacolo dominante.
- `EclipseTimeline`: oscuramento e altezza apparente nel tempo.
- `SourceFooter`: attribuzione OSM e TinItaly CC BY 4.0.

## Copia consentita sopra la piega

- Orizzonte Sole
- TINITALY 1.1 · DEM 10 m
- 12 agosto 2026
- Dove osserverai?
- Latitudine
- Longitudine
- Usa posizione GPS
- Calcola questo punto
- Orario locale
- Visuale libera / Marginale / Bloccato dai monti / Sole tramontato
- Copertura
- Altezza apparente
- Azimut
- Orizzonte reale
- Margine
- Profilo altimetrico
- Evoluzione dell'eclissi

## Icone

SVG outline 1.7 px: GPS/navigation, orologio, Sole, montagna, bussola, layer, occhio, target, info, zoom e fullscreen.
