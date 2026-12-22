import {
  type ModeCapabilities,
  SINGLE_FEATURE_TYPES,
  type SingleFeatureType,
} from '@getodk/web-forms/components/common/map/getModeConfig.ts';
import { useMarkerSprites } from '@getodk/web-forms/components/common/map/useMarkerSprites.ts';
import {
  getMultiFeatureStyles,
  getScaleStrokeColor,
  SAVED_STROKE_PROPERTY,
  SELECTED_STROKE_PROPERTY,
  setDefaultColors,
} from '@getodk/web-forms/components/common/map/map-styles.ts';
import { ODK_VALUE_PROPERTY } from '@getodk/web-forms/components/common/map/useMapBlock.ts';
import {
  COORDINATE_LAYOUT_XYZM,
  DEFAULT_GEOJSON_PROJECTION,
  type UseMapViewControls,
} from '@getodk/web-forms/components/common/map/useMapViewControls.ts';
import type { Feature as GeoJsonFeature, FeatureCollection } from 'geojson';
import { Map } from 'ol';
import type { Coordinate } from 'ol/coordinate';
import { intersects } from 'ol/extent';
import Feature from 'ol/Feature';
import GeoJSON from 'ol/format/GeoJSON';
import { LineString, Point, Polygon } from 'ol/geom';
import type WebGLVectorLayer from 'ol/layer/WebGLVector';
import type VectorSource from 'ol/source/Vector';
import { shallowRef, watch } from 'vue';

export interface UseMapFeatures {
  createFeatureFromGeoJSON: (geoJsonFeature: GeoJsonFeature) => Feature | undefined;
  createFeatureFromType: (
    type: SingleFeatureType | undefined,
    coords: Coordinate | Coordinate[] | Coordinate[][]
  ) => Feature | undefined;
  findAndSaveFeature: (
    source: VectorSource,
    value: GeoJsonFeature | undefined,
    forceCenter: boolean
  ) => void;
  getSavedFeature: () => Feature | undefined;
  getSavedFeatureValue: () => string;
  getSelectedFeature: () => Feature | undefined;
  getSelectedFeatureProperties: () => Record<string, string> | undefined;
  isSavedFeatureSelected: () => boolean;
  loadAndSaveSingleFeature: (source: VectorSource, feature: Feature) => void;
  loadFeatureCollection: (source: VectorSource, geoJSON: FeatureCollection) => void;
  saveSelectedFeature: () => void;
  selectFeature: (feature: Feature | undefined, vertexIndex?: number) => void;
  saveFeature: (feature: Feature | undefined) => void;
}

export const FEATURE_ID_PROPERTY = 'odk_feature_id';
export const SELECTED_VERTEX_INDEX_PROPERTY = 'odk_selected_vertex_index';
export const SAVED_ID_PROPERTY = 'odk_saved_id';
export const SELECTED_ID_PROPERTY = 'odk_selected_id';
export const IS_SELECTED_PROPERTY = 'odk_is_selected';

export function useMapFeatures(
  mapInstance: Map,
  capabilities: ModeCapabilities,
  viewControls: UseMapViewControls,
  multiFeatureLayer: WebGLVectorLayer
): UseMapFeatures {
  const selectedFeature = shallowRef<Feature | undefined>();
  const savedFeature = shallowRef<Feature | undefined>();
  const markerSprites = useMarkerSprites(multiFeatureLayer, (spriteSheetSrc) => {
    return getMultiFeatureStyles(
      FEATURE_ID_PROPERTY,
      SELECTED_ID_PROPERTY,
      SAVED_ID_PROPERTY,
      spriteSheetSrc
    );
  });

  const createFeatureFromGeoJSON = (geoJsonFeature: GeoJsonFeature): Feature | undefined => {
    const feature: Feature | Feature[] = new GeoJSON().readFeature(geoJsonFeature, {
      dataProjection: DEFAULT_GEOJSON_PROJECTION,
      featureProjection: mapInstance.getView().getProjection(),
    });

    if (Array.isArray(feature)) {
      return feature[0];
    }

    return feature;
  };

  const createFeatureFromType = (
    type: SingleFeatureType | undefined,
    coords: Coordinate | Coordinate[] | Coordinate[][]
  ): Feature | undefined => {
    if (type === SINGLE_FEATURE_TYPES.SHAPE) {
      return new Feature({
        geometry: new Polygon(coords as Coordinate[][], COORDINATE_LAYOUT_XYZM),
      });
    }

    if (type === SINGLE_FEATURE_TYPES.TRACE) {
      return new Feature({
        geometry: new LineString(coords as Coordinate[], COORDINATE_LAYOUT_XYZM),
      });
    }

    if (type === SINGLE_FEATURE_TYPES.POINT) {
      return new Feature({ geometry: new Point(coords as Coordinate, COORDINATE_LAYOUT_XYZM) });
    }
  };

  /**
   * Single-feature modes: places a newly built feature onto the empty layer and marks it saved.
   */
  const loadAndSaveSingleFeature = (source: VectorSource, feature: Feature) => {
    source.clear(true);
    source.addFeature(feature);
    saveFeature(feature);
    viewControls.fitToAllFeatures(source);
  };

  const loadFeatureCollection = (source: VectorSource, geoJSON: FeatureCollection): void => {
    const features = new GeoJSON().readFeatures(geoJSON, {
      dataProjection: DEFAULT_GEOJSON_PROJECTION,
      featureProjection: mapInstance.getView().getProjection(),
    });

    features.forEach((feature) => {
      if (!feature.get(FEATURE_ID_PROPERTY)) {
        feature.set(FEATURE_ID_PROPERTY, crypto.randomUUID());
      }
      setDefaultColors(feature);
      markerSprites.setPinSprite(feature);
    });
    markerSprites.showNewSprites();

    source.addFeatures(features);
    viewControls.fitToAllFeatures(source);
  };

  const selectFeature = (feature: Feature | undefined, vertexIndex?: number) => {
    if (capabilities.canSelectFeatureOrVertex) {
      selectedFeature.value?.set(IS_SELECTED_PROPERTY, false);
      selectedFeature.value?.set(SELECTED_VERTEX_INDEX_PROPERTY, undefined);
      feature?.set(SELECTED_VERTEX_INDEX_PROPERTY, vertexIndex);
      feature?.set(IS_SELECTED_PROPERTY, true);
    }
    selectedFeature.value = feature;
  };

  const isSavedFeatureSelected = (): boolean => {
    const featureId = savedFeature.value?.get(FEATURE_ID_PROPERTY) as string;
    const selectedId = selectedFeature.value?.get(FEATURE_ID_PROPERTY) as string;
    return featureId?.length > 0 && featureId === selectedId;
  };

  const updateFeaturesStyle = (propName: string, strokePropName: string, feature?: Feature) => {
    if (multiFeatureLayer.updateStyleVariables) {
      multiFeatureLayer.updateStyleVariables({
        [propName]: (feature?.get(FEATURE_ID_PROPERTY) as string) ?? '',
        [strokePropName]: getScaleStrokeColor(feature),
      });
    }
  };

  /**
   * Locates a feature already loaded in the collection (by ODK value) and marks it saved.
   * Typically used in multi-feature mode.
   */
  const findAndSaveFeature = (
    source: VectorSource,
    value: GeoJsonFeature | undefined,
    forceCenter = false
  ): void => {
    if (!value || source.isEmpty()) {
      saveFeature(undefined);
      return;
    }

    const featureToSave = source.forEachFeature((feature) => {
      const featureProps = feature.getProperties();
      if (featureProps?.[ODK_VALUE_PROPERTY] === value.properties?.[ODK_VALUE_PROPERTY]) {
        return feature;
      }
    });

    if (!featureToSave) {
      return;
    }

    saveFeature(featureToSave);

    if (forceCenter || !isFeatureInMapViewPort(featureToSave)) {
      viewControls.centerFeatureLocation(featureToSave);
    }
  };

  const isFeatureInMapViewPort = (feature: Feature): boolean => {
    const viewExtent = mapInstance.getView().calculateExtent(mapInstance.getSize());
    const featureExtent = feature.getGeometry()?.getExtent();
    if (!featureExtent) {
      return false;
    }

    return intersects(viewExtent, featureExtent);
  };

  const saveSelectedFeature = () => saveFeature(selectedFeature.value);

  const saveFeature = (feature: Feature | undefined) => (savedFeature.value = feature);

  const getSelectedFeature = (): Feature | undefined => selectedFeature.value;

  const getSavedFeature = (): Feature | undefined => savedFeature.value;

  const getSavedFeatureValue = () => {
    return (getSavedFeature()?.getProperties()?.[ODK_VALUE_PROPERTY] as string) ?? '';
  };

  const getSelectedFeatureProperties = () => selectedFeature.value?.getProperties();

  watch(
    () => selectedFeature.value,
    (newSelectedFeature) => {
      updateFeaturesStyle(SELECTED_ID_PROPERTY, SELECTED_STROKE_PROPERTY, newSelectedFeature);
      if (newSelectedFeature && !capabilities.canSelectFeatureOrVertex) {
        viewControls.centerFeatureLocation(newSelectedFeature);
      }
    }
  );

  watch(
    () => savedFeature.value,
    (newSavedFeature) => {
      updateFeaturesStyle(SAVED_ID_PROPERTY, SAVED_STROKE_PROPERTY, newSavedFeature);
    }
  );

  return {
    createFeatureFromGeoJSON,
    createFeatureFromType,
    findAndSaveFeature,
    getSavedFeature,
    getSavedFeatureValue,
    getSelectedFeature,
    getSelectedFeatureProperties,
    isSavedFeatureSelected,
    loadAndSaveSingleFeature,
    loadFeatureCollection,
    saveFeature,
    saveSelectedFeature,
    selectFeature,
  };
}
