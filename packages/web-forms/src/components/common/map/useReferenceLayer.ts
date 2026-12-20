import { useMarkerSprites } from '@getodk/web-forms/components/common/map/useMarkerSprites.ts';
import {
  getReferenceStyle,
  setReferenceColors,
} from '@getodk/web-forms/components/common/map/map-styles.ts';
import { DEFAULT_GEOJSON_PROJECTION } from '@getodk/web-forms/components/common/map/useMapViewControls.ts';
import type { FeatureCollection } from 'geojson';
import type { Map } from 'ol';
import GeoJSON from 'ol/format/GeoJSON';
import WebGLVectorLayer from 'ol/layer/WebGLVector';
import VectorSource from 'ol/source/Vector';

export interface UseReferenceLayer {
  loadFeatures: (geoJSON: FeatureCollection) => void;
  teardown: () => void;
}

export const REFERENCE_LAYER_INDEX = 1;

export function useReferenceLayer(mapInstance: Map): UseReferenceLayer {
  const referenceSource = new VectorSource();
  const referenceLayer = new WebGLVectorLayer({
    source: referenceSource,
    style: getReferenceStyle(),
    disableHitDetection: true,
  });
  mapInstance.getLayers().insertAt(REFERENCE_LAYER_INDEX, referenceLayer);
  const markerSprites = useMarkerSprites(referenceLayer, (spriteSheetSrc) => {
    return getReferenceStyle(spriteSheetSrc);
  });

  const loadFeatures = (geoJSON: FeatureCollection) => {
    const features = new GeoJSON().readFeatures(geoJSON, {
      dataProjection: DEFAULT_GEOJSON_PROJECTION,
      featureProjection: mapInstance.getView().getProjection(),
    });

    features.forEach((feature) => {
      setReferenceColors(feature);
      markerSprites.setCircleSprite(feature);
    });
    markerSprites.showNewSprites();
    referenceSource.clear(true);
    referenceSource.addFeatures(features);
  };

  const teardown = () => {
    referenceLayer.dispose();
    mapInstance.removeLayer(referenceLayer);
  };

  return { loadFeatures, teardown };
}
