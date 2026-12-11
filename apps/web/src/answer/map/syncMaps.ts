import type { Map as MapLibreMap } from 'maplibre-gl';

// Esquelet P2 (dueño: Aimé — P11 Mapes). Sincronitzador bidireccional de càmera sense bucles.
export function syncMaps(mapA: MapLibreMap, mapB: MapLibreMap): () => void {
  let syncing = false;

  const mirror = (source: MapLibreMap, target: MapLibreMap) => {
    if (syncing) return;
    syncing = true;
    target.jumpTo({
      center: source.getCenter(),
      zoom: source.getZoom(),
      bearing: source.getBearing(),
      pitch: source.getPitch(),
    });
    syncing = false;
  };

  const onMoveA = () => mirror(mapA, mapB);
  const onMoveB = () => mirror(mapB, mapA);

  mapA.on('move', onMoveA);
  mapB.on('move', onMoveB);

  return () => {
    mapA.off('move', onMoveA);
    mapB.off('move', onMoveB);
  };
}
