import type { Map as MapLibreMap } from 'maplibre-gl';

// Sincronitzador bidireccional de càmera sense bucles (Aimé — P11 Mapes).
export function syncMaps(mapA: MapLibreMap, mapB: MapLibreMap): () => void {
  let syncing = false;

  const mirror = (source: MapLibreMap, target: MapLibreMap) => {
    if (syncing) return;
    syncing = true;
    try {
      target.jumpTo({
        center: source.getCenter(),
        zoom: source.getZoom(),
        bearing: source.getBearing(),
        pitch: source.getPitch(),
      });
    } finally {
      syncing = false;
    }
  };

  // Alinea immediatament el segon mapa amb el zoom i enquadrament actuals del primer.
  mirror(mapA, mapB);

  const onMoveA = () => mirror(mapA, mapB);
  const onMoveB = () => mirror(mapB, mapA);

  mapA.on('move', onMoveA);
  mapB.on('move', onMoveB);

  return () => {
    mapA.off('move', onMoveA);
    mapB.off('move', onMoveB);
  };
}
