import {
  REFERENCE_LAYER_INDEX,
  useReferenceLayer,
} from '@getodk/web-forms/components/common/map/useReferenceLayer.ts';
import type { FeatureCollection } from 'geojson';
import { Map as OlMap } from 'ol';
import TileLayer from 'ol/layer/Tile';
import VectorLayer from 'ol/layer/Vector';
import type WebGLVectorLayer from 'ol/layer/WebGLVector';
import { describe, expect, it, vi } from 'vitest';

describe('useReferenceLayer', () => {
  const pointCollection = (...longitudes: number[]): FeatureCollection => ({
    type: 'FeatureCollection',
    features: longitudes.map((longitude) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [longitude, 1] },
      properties: {},
    })),
  });

  const getReferenceLayer = (mapInstance: OlMap) => {
    return mapInstance.getLayers().item(REFERENCE_LAYER_INDEX) as WebGLVectorLayer;
  };

  it('places the reference layer right above the base layer and below the answer layer', () => {
    const baseLayer = new TileLayer();
    const answerLayer = new VectorLayer();
    const mapInstance = new OlMap({ layers: [baseLayer, answerLayer] });

    useReferenceLayer(mapInstance);

    const layers = mapInstance.getLayers().getArray();
    expect(layers).toEqual([baseLayer, getReferenceLayer(mapInstance), answerLayer]);
  });

  it('replaces the previous features on each load', () => {
    const mapInstance = new OlMap({ layers: [new TileLayer()] });
    const referenceLayer = useReferenceLayer(mapInstance);
    const source = getReferenceLayer(mapInstance).getSource()!;

    referenceLayer.loadFeatures(pointCollection(32.001, 32.002));
    referenceLayer.loadFeatures(pointCollection(32.003));

    expect(source.getFeatures().length).toBe(1);
  });

  it('disposes the layer and removes it from the map on teardown', () => {
    const baseLayer = new TileLayer();
    const answerLayer = new VectorLayer();
    const mapInstance = new OlMap({ layers: [baseLayer, answerLayer] });
    const referenceLayer = useReferenceLayer(mapInstance);
    const layer = getReferenceLayer(mapInstance);
    const dispose = vi.spyOn(layer, 'dispose');

    referenceLayer.teardown();

    expect(dispose).toHaveBeenCalledOnce();
    expect(mapInstance.getLayers().getArray()).toEqual([baseLayer, answerLayer]);
  });
});
