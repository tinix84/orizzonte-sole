# ADR-001: Calcolo reale della visibilità con TinItaly 1.1

**Stato:** Accepted
**Data:** 2026-08-09
**Decisore:** progetto Orizzonte Sole

## Contesto

La webapp deve calcolare la visibilità dell'eclissi del 12 agosto 2026 da un punto italiano usando il DEM TinItaly 1.1 a 10 m, la posizione topocentrica di Sole e Luna, curvatura terrestre e rifrazione. Deve inoltre funzionare con coordinate digitate, click sulla mappa e posizione GPS del browser.

Il mosaico nazionale TinItaly contiene oltre 13 miliardi di celle e non è ragionevole scaricarlo integralmente sul computer. Il servizio ufficiale INGV espone però il DEM via WCS 2.0.1 e il rilievo via WMS/WMTS.

## Decisione

Usare un'architettura locale full-stack:

- React + Vite + MapLibre GL per l'interfaccia e la mappa;
- FastAPI per calcoli e accesso controllato ai servizi INGV;
- TinItaly WCS per scaricare solo corridoi DEM necessari al raggio di vista;
- cache locale dei GeoTIFF, senza scaricare il mosaico nazionale;
- Skyfield + JPL DE440s per effemeridi topocentriche di Sole e Luna;
- ray-tracing a passo 10 m fino a 120 km sul punto selezionato;
- modello terrestre con raggio efficace per la rifrazione del raggio terreno e rifrazione astronomica di Bennett per l'altezza apparente del Sole;
- Geolocation API del browser per GPS/posizione di rete, con visualizzazione dell'accuratezza dichiarata dal sistema.

## Opzioni considerate

### A. Solo browser

| Dimensione | Valutazione |
|---|---|
| Complessità | Media |
| Precisione | Bassa/Media |
| Prestazioni | Scarse su grandi raster |
| Manutenibilità | Media |

**Pro:** nessun backend.
**Contro:** CORS, memoria, lettura GeoTIFF e calcolo di 12.001 campioni risultano fragili; le effemeridi e la cache sono meno controllabili.

### B. Download dell'intero DEM nazionale

| Dimensione | Valutazione |
|---|---|
| Complessità | Media |
| Precisione | Alta |
| Spazio disco | Molto alto |
| Avvio iniziale | Molto lento |

**Pro:** calcoli successivi veloci e offline.
**Contro:** decine di GB e download sproporzionato per un'app locale.

### C. Backend locale + WCS on demand

| Dimensione | Valutazione |
|---|---|
| Complessità | Alta |
| Precisione | Alta sul punto |
| Spazio disco | Crescita controllata dalla cache |
| Avvio iniziale | Rapido; primo punto dipende dalla rete INGV |

**Pro:** DEM ufficiale a 10 m, massimo dettaglio sul punto, cache riutilizzabile, nessun dataset nazionale duplicato.
**Contro:** il primo calcolo richiede rete e può durare alcuni secondi; la disponibilità dipende dal WCS INGV.

## Conseguenze

- Il risultato del punto usa dati reali e riproducibili, non euristiche.
- Ogni calcolo riporta provenienza, numero di campioni, risoluzione e distanza analizzata.
- La mappa può mostrare il rilievo INGV e il raggio con l'ostacolo dominante.
- Un'intera mappa nazionale a 10 m non viene calcolata in tempo reale: il dettaglio massimo viene prodotto sul punto e sull'area locale richiesta.
- Il GPS del computer può essere una stima Wi-Fi/IP; l'app deve sempre mostrare `coords.accuracy`.

## Azioni

1. Implementare client WCS e cache GeoTIFF.
2. Implementare effemeridi e percentuale di oscuramento.
3. Implementare ray-tracing e profilo altimetrico.
4. Collegare MapLibre, WMS INGV, click mappa e GPS.
5. Verificare Bologna, Alpi occidentali e Golfo di Napoli.
