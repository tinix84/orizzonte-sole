Original prompt: webapp per inserire coordinate e verificare la visibilità dell’eclissi del 12 agosto 2026, riproducendo il metodo dell’articolo Media INAF.

## Stato

- Sostituito il modello dimostrativo con TINITALY 1.1 reale via WCS (10 m).
- Ray tracing del profilo fino a 120 km: 12.001 campioni, curvatura e rifrazione terrestre.
- Astronomia topocentrica con JPL DE440s/Skyfield, rifrazione apparente e sovrapposizione dei dischi Sole/Luna.
- Mappa MapLibre dettagliata con OpenStreetMap, hillshade INGV, marker, raggio e ostacolo dominante.
- Profili interattivi di terreno ed evoluzione dell’eclissi.
- GPS/servizi di localizzazione del computer con precisione dichiarata e gestione completa di negazione, indisponibilità e timeout.
- Backend FastAPI con cache locale di GeoTIFF e tile hillshade.
- Build Vite verificata; API e frontend avviati su `127.0.0.1`.

## QA

- Bologna 44.4949, 11.3426 alle 20:20: 12.001 campioni; 92,12% di copertura; altezza apparente 0,45°; azimut 291,01°; orizzonte 0,25°; margine +0,20°.
- Cambio orario a 20:38: stato aggiornato a Sole tramontato, 59,62%, altezza −3,00°.
- Toggle hillshade verificato.
- Clic sulla mappa verificato: coordinate aggiornate da 44.49490/11.34260 a 44.49518/11.36646 e risultato ricalcolato automaticamente da Marginale a Libera.
- Viewport mobile 390 × 844 senza overflow orizzontale; pannello GPS portato prima della mappa per rendere naturale il flusso d’uso.
- Test GPS: l’interfaccia entra nello stato di localizzazione e gestisce correttamente permesso negato e timeout; il browser di QA non ha fornito una posizione fisica.
