<div align="center">

# Orizzonte Sole

### L’eclissi del 12 agosto 2026, calcolata sul tuo orizzonte reale.

![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.128-009688?logo=fastapi&logoColor=white)
![MapLibre](https://img.shields.io/badge/MapLibre-GL-396CB2)
![DEM](https://img.shields.io/badge/TINITALY-10%20m-25863B)

</div>

Webapp full-stack per verificare, punto per punto, se il Sole eclissato sarà visibile oppure nascosto dal terreno italiano. Inserisci le coordinate, clicca sulla mappa o usa la posizione del computer: l’app ricostruisce il profilo dell’orizzonte verso il Sole usando il DEM ufficiale TINITALY.

## Funzionalità

- DEM **TINITALY 1.1 / INGV** alla risoluzione nativa di 10 m.
- Fallback **Copernicus GLO-30** a 30 m per i punti fuori dall'estensione italiana (Svizzera, Austria, Francia…), scelto per intero raggio e mai a metà linea di vista.
- Ray tracing con **12.001 campioni fino a 120 km** per ogni punto.
- Curvatura terrestre e rifrazione atmosferica terrestre.
- Effemeridi topocentriche **JPL DE440s** tramite Skyfield.
- Copertura del disco solare calcolata dalla sovrapposizione Sole/Luna.
- Mappa MapLibre zoomabile con OpenStreetMap, hillshade INGV, raggio e ostacolo dominante.
- Profilo altimetrico ed evoluzione temporale dell’eclissi.
- Geolocalizzazione del browser con accuratezza dichiarata dal dispositivo.
- Cache locale dei corridoi GeoTIFF e delle tile cartografiche.

## Architettura

```mermaid
flowchart LR
    U["Browser · GPS · coordinate"] --> F["React + MapLibre"]
    F --> A["FastAPI"]
    A --> E["Skyfield · JPL DE440s"]
    A --> W["TINITALY WCS · DEM 10 m"]
    A --> G["Copernicus GLO-30 · DEM 30 m"]
    F --> M["OSM + TINITALY WMS"]
    A --> C["Cache locale GeoTIFF"]
```

La webapp non scarica l’intero mosaico nazionale: il backend richiede a INGV soltanto i corridoi attraversati dal raggio di vista e li conserva nella cache locale. La decisione tecnica è documentata in [ADR-001](docs/ADR-001-real-dem-architecture.md).

## Avvio locale

Requisiti: Node.js 20+ e Python 3.11+.

```bash
git clone https://github.com/tinix84/orizzonte-sole.git
cd orizzonte-sole

npm install
python3 -m venv .venv-dem
source .venv-dem/bin/activate          # Windows: .venv-dem\Scripts\activate
pip install -r server/requirements.txt
npm run dev
```

`npm run dev` avvia l'API con il `python` dell'ambiente attivo, quindi l'ambiente
va attivato nella shell da cui si lancia (venv, conda o altro).

Apri [http://127.0.0.1:5173](http://127.0.0.1:5173). Frontend e API partono insieme; FastAPI ascolta su `127.0.0.1:8000`.

## Precisione e limiti

Il terreno viene campionato ogni 10 m, ma il risultato non è una garanzia osservativa. L’esito dipende anche dall’accuratezza delle coordinate, dalla quota reale dell’osservatore, dalla rifrazione atmosferica effettiva e da ostacoli non rappresentati nel DEM, come alberi ed edifici. Il primo calcolo di un corridoio non presente in cache richiede rete e può impiegare alcuni secondi.

## Fonti e attribuzioni

- [TINITALY 1.1 — INGV](https://tinitaly.pi.ingv.it/), dati CC BY 4.0.
- [Copernicus DEM GLO-30 — ESA/Airbus](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM), modello di superficie: include edifici e vegetazione.
- [Media INAF — Mappa di visibilità dell’eclissi del 12 agosto](https://www.media.inaf.it/2026/07/28/mappa-visibilita-eclissi-12-agosto-italia/).
- [OpenStreetMap](https://www.openstreetmap.org/copyright), cartografia di base.

Il progetto non è affiliato a INGV, INAF, JPL o OpenStreetMap.
