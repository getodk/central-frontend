import {
  type BaseLayerId,
  DEFAULT_BASE_LAYER_ID,
} from '@getodk/web-forms/components/common/map/base-layers.ts';
import type { MapProvider } from '@getodk/web-forms/lib/client-options.ts';
import { toGeoJsonCoordinateArray } from '@getodk/web-forms/components/common/map/geojson-parsers.ts';
import {
  getModeConfig,
  type Mode,
  MODES,
  SINGLE_FEATURE_TYPES,
  type SingleFeatureType,
} from '@getodk/web-forms/components/common/map/getModeConfig.ts';
import {
  formatODKValue,
  isWebGLAvailable,
} from '@getodk/web-forms/components/common/map/map-helpers.ts';
import {
  getDrawStyles,
  getMultiFeatureStyles,
  getSavedStyles,
  getScaleStrokeColor,
  SAVED_STROKE_PROPERTY,
  SELECTED_STROKE_PROPERTY,
} from '@getodk/web-forms/components/common/map/map-styles.ts';
import {
  FEATURE_ID_PROPERTY,
  IS_SELECTED_PROPERTY,
  SAVED_ID_PROPERTY,
  SELECTED_ID_PROPERTY,
  SELECTED_VERTEX_INDEX_PROPERTY,
  useMapFeatures,
  type UseMapFeatures,
} from '@getodk/web-forms/components/common/map/useMapFeatures.ts';
import {
  useBaseLayer,
  type UseBaseLayer,
} from '@getodk/web-forms/components/common/map/useBaseLayer.ts';
import {
  useReferenceLayer,
  type UseReferenceLayer,
} from '@getodk/web-forms/components/common/map/useReferenceLayer.ts';
import {
  useMapInteractions,
  type UseMapInteractions,
} from '@getodk/web-forms/components/common/map/useMapInteractions.ts';
import {
  COORDINATE_LAYOUT_XYZM,
  DEFAULT_VIEW_CENTER,
  MIN_ZOOM,
  useMapViewControls,
  type UseMapViewControls,
} from '@getodk/web-forms/components/common/map/useMapViewControls.ts';
import type { PlaceSearchResult } from '@getodk/web-forms/components/common/map/usePlaceSearch.ts';
import {
  deleteVertexFromFeature,
  getVertexByIndex,
  updateVertexCoordinate,
} from '@getodk/web-forms/components/common/map/vertex-geometry.ts';
import type { Feature as GeoJsonFeature, FeatureCollection } from 'geojson';
import { Map, View } from 'ol';
import { Attribution, Zoom } from 'ol/control';
import type { Coordinate } from 'ol/coordinate';
import Feature from 'ol/Feature';
import { LineString, Polygon, SimpleGeometry } from 'ol/geom';
import { defaults as defaultInteractions } from 'ol/interaction';
import VectorLayer from 'ol/layer/Vector';
import WebGLVectorLayer from 'ol/layer/WebGLVector';
import { fromLonLat, get as getProjection } from 'ol/proj';
import VectorSource from 'ol/source/Vector';
import { shared as iconImageCache } from 'ol/style/IconImageCache';
import { TRANSLATE } from '@getodk/web-forms/lib/constants/injection-keys.ts';
import type { Translate } from '@getodk/web-forms/lib/locale/useLocale.ts';
import { computed, inject, shallowRef, watch } from 'vue';

export const STATES = {
  LOADING: 'loading',
  READY: 'ready',
  ERROR: 'error',
  CAPTURING: 'capturing',
} as const;

const DEFAULT_VIEW_PROJECTION = 'EPSG:3857';

export const ODK_VALUE_PROPERTY = 'odk_value';

interface MapContainer extends HTMLElement {
  mapInstance?: Map;
}

const exposeMapOnContainer = (map: Map, mapContainer: MapContainer) => {
  mapContainer.mapInstance = map;
};

const removeMapFromContainer = (map: Map) => {
  const mapContainer: MapContainer | undefined = map.getTargetElement();
  if (mapContainer) {
    delete mapContainer.mapInstance;
  }
};

interface MapErrorMessage {
  title: string;
  message: string;
}

interface MapBlockConfig {
  mode: Mode;
  singleFeatureType?: SingleFeatureType;
  provider: MapProvider;
  hasReferenceFeatures: boolean;
}

interface MapBlockEvents {
  onFeaturePlacement: () => void;
  onVertexSelect: (vertex: Coordinate | undefined) => void;
}

export function useMapBlock(config: MapBlockConfig, events: MapBlockEvents) {
  const t: Translate = inject(TRANSLATE)!;

  let mapInstance: Map | undefined;
  let mapInteractions: UseMapInteractions | undefined;
  let mapViewControls: UseMapViewControls | undefined;
  let mapFeatures: UseMapFeatures | undefined;
  let baseLayer: UseBaseLayer | undefined;
  let referenceLayer: UseReferenceLayer | undefined;

  const currentMode = getModeConfig(config.mode);
  const currentState = shallowRef<(typeof STATES)[keyof typeof STATES]>(STATES.LOADING);
  const transientError = shallowRef<MapErrorMessage | undefined>();
  const providerError = shallowRef<MapErrorMessage | undefined>();
  const errorMessage = computed(() => providerError.value ?? transientError.value);

  const showProviderError = () => {
    providerError.value = {
      title: t('map_block.provider_error.title'),
      message: t('map_block.provider_error.message'),
    };
  };

  const featuresSource = new VectorSource();
  const singleFeatureLayer = new VectorLayer({
    source: featuresSource,
    style:
      config.mode === MODES.DRAW
        ? getDrawStyles(IS_SELECTED_PROPERTY, SELECTED_VERTEX_INDEX_PROPERTY)
        : getSavedStyles(FEATURE_ID_PROPERTY, SAVED_ID_PROPERTY),
    updateWhileAnimating: true,
  });
  const multiFeatureLayer = new WebGLVectorLayer({
    source: featuresSource,
    style: getMultiFeatureStyles(FEATURE_ID_PROPERTY, SELECTED_ID_PROPERTY, SAVED_ID_PROPERTY),
    variables: {
      [SAVED_ID_PROPERTY]: '',
      [SELECTED_ID_PROPERTY]: '',
      [SAVED_STROKE_PROPERTY]: getScaleStrokeColor(),
      [SELECTED_STROKE_PROPERTY]: getScaleStrokeColor(),
    },
  });

  const initMap = (
    mapContainer: HTMLElement,
    geoJSON: FeatureCollection,
    savedFeatureValue: GeoJsonFeature | undefined
  ): void => {
    if (mapInstance) {
      return;
    }

    if (currentMode.capabilities.canLoadMultiFeatures && !isWebGLAvailable()) {
      currentState.value = STATES.ERROR;
      transientError.value = {
        title: t('map_block.graphics_error.title'),
        message: t('map_block.graphics_error.message'),
      };
      return;
    }

    mapInstance = new Map({
      target: mapContainer,
      layers: [],
      view: new View({
        center: DEFAULT_VIEW_CENTER,
        zoom: MIN_ZOOM,
        // Prevent map cloning at low zoom during panning, which disrupts feature selection.
        multiWorld: false,
        projection: DEFAULT_VIEW_PROJECTION,
        extent: getProjection(DEFAULT_VIEW_PROJECTION)?.getExtent(),
      }),
      controls: [new Zoom(), new Attribution({ collapsible: false })],
      interactions: defaultInteractions({ doubleClickZoom: false }),
      moveTolerance: 8, // Prevents micro-panning from suppressing click events
    });
    exposeMapOnContainer(mapInstance, mapContainer);

    baseLayer = useBaseLayer(mapInstance, config.provider, () => showProviderError());
    if (canShowReference()) {
      referenceLayer = useReferenceLayer(mapInstance);
    }
    mapViewControls = useMapViewControls(mapInstance);
    mapInteractions = useMapInteractions(
      mapInstance,
      currentMode.capabilities,
      config.singleFeatureType,
      multiFeatureLayer
    );
    mapFeatures = useMapFeatures(
      mapInstance,
      currentMode.capabilities,
      mapViewControls,
      multiFeatureLayer
    );

    initLayer(geoJSON, savedFeatureValue);
    mapInteractions.setupMapVisibilityObserver(mapContainer, () => stopWatchingCurrentLocation());
    currentState.value = STATES.READY;
  };

  const canShowReference = () => config.hasReferenceFeatures && isWebGLAvailable();

  const updateReferenceFeatures = (geoJSON: FeatureCollection | undefined) => {
    if (geoJSON) {
      referenceLayer?.loadFeatures(geoJSON);
    }
  };

  const initLayer = (geoJSON: FeatureCollection, savedFeatureValue: GeoJsonFeature | undefined) => {
    if (!mapInstance) {
      return;
    }

    if (currentMode.capabilities.canLoadMultiFeatures) {
      mapInstance.addLayer(multiFeatureLayer);
      updateFeatureCollection(geoJSON, savedFeatureValue);
      return;
    }

    mapInstance.addLayer(singleFeatureLayer);
    if (!savedFeatureValue) {
      return;
    }

    const feature = mapFeatures?.createFeatureFromGeoJSON(savedFeatureValue);
    loadAndSaveSingleFeature(feature);
  };

  const setupMapInteractions = (isReadOnly: boolean) => {
    if (!mapInstance || !mapInteractions) {
      return;
    }

    mapInteractions.removeMapInteractions();

    if (isReadOnly) {
      return;
    }

    if (currentMode.interactions.select) {
      mapInteractions.toggleSelectEvent(true, (feature, vertexIndex) => {
        mapFeatures?.selectFeature(feature, vertexIndex);
        events.onVertexSelect(getVertexByIndex(feature, vertexIndex));
      });
    }

    if (currentMode.interactions.dragFeature) {
      mapInteractions.setupFeatureDrag(singleFeatureLayer, (feature) =>
        handlePointPlacement(feature)
      );
    }

    if (currentMode.interactions.tapToAdd) {
      mapInteractions.setupTapToAddVertex(featuresSource, (feature) =>
        handlePointPlacement(feature)
      );

      if (currentMode.interactions.dragFeatureAndVertex) {
        mapInteractions.setupVertexDrag(featuresSource, (feature) => handlePointPlacement(feature));
      }
    }
  };

  const updateAndSaveFeature = (feature: Feature) => {
    feature.set(ODK_VALUE_PROPERTY, formatODKValue(feature));
    mapFeatures?.saveFeature(feature);
    // Refresh selected vertex.
    const vertexIndex = feature.get(SELECTED_VERTEX_INDEX_PROPERTY) as number | undefined;
    events.onVertexSelect(getVertexByIndex(feature, vertexIndex));
  };

  const handlePointPlacement = (feature: Feature) => {
    updateAndSaveFeature(feature);
    if (events.onFeaturePlacement) {
      events.onFeaturePlacement();
    }
  };

  const deleteVertex = () => {
    if (!canDeleteFeatureOrVertex()) {
      return;
    }

    const feature = mapFeatures?.getSelectedFeature() as Feature<LineString | Polygon>;
    const vertexIndex: number | undefined = feature?.get(SELECTED_VERTEX_INDEX_PROPERTY) as number;
    if (!feature || vertexIndex === undefined) {
      return;
    }

    mapInteractions?.pushUndoState(feature);
    const coordsLeft = deleteVertexFromFeature(feature, vertexIndex);
    if (coordsLeft > 0) {
      updateAndSaveFeature(feature);
      unselectFeature();
      return;
    }

    clearMap();
  };

  const deleteFeature = () => {
    const feature = mapFeatures?.getSelectedFeature();
    if (canDeleteFeatureOrVertex() && feature) {
      mapInteractions?.pushUndoState(feature);
      clearMap();
    }
  };

  const confirmDeleteFeature = () => {
    const feature = mapFeatures?.getSelectedFeature();
    return feature && feature.get(SELECTED_VERTEX_INDEX_PROPERTY) === undefined;
  };

  const canDeleteFeatureOrVertex = () => {
    const { canDeleteFeature, canLoadMultiFeatures } = currentMode.capabilities;
    return canDeleteFeature && !canLoadMultiFeatures;
  };

  const canUndoChange = () => {
    const { canUndoLastChange, canLoadMultiFeatures } = currentMode.capabilities;
    const hasState = !!mapInteractions?.hasUndoHistory();
    return hasState && canUndoLastChange && !canLoadMultiFeatures;
  };

  const undoLastChange = () => {
    if (canUndoChange()) {
      clearMap();
      const previousFeatureState = mapInteractions?.popUndoState();
      if (previousFeatureState) {
        featuresSource.addFeature(previousFeatureState);
        updateAndSaveFeature(previousFeatureState);
        unselectFeature();
      }
    }
  };

  const clearMap = () => {
    unselectFeature();
    clearSavedFeature();
    featuresSource.clear();
  };

  const updateFeatureCollection = (features: FeatureCollection, savedFeature?: GeoJsonFeature) => {
    loadFeatureCollection(features);
    mapFeatures?.findAndSaveFeature(featuresSource, savedFeature, true);
    fitIfNothingSaved();
  };

  const fitIfNothingSaved = () => {
    if (currentMode.capabilities.canLoadMultiFeatures && !mapFeatures?.getSavedFeature()) {
      mapViewControls?.fitToAllFeatures(featuresSource);
    }
  };

  const updateVertexCoords = (newCoords: Coordinate) => {
    if (!newCoords.length || !currentMode.capabilities.canUpdateVertexCoordinates) {
      return;
    }

    const feature = mapFeatures?.getSavedFeature() as Feature<LineString | Polygon>;
    const vertexIndex = feature?.get(SELECTED_VERTEX_INDEX_PROPERTY) as number;
    if (vertexIndex === undefined) {
      return;
    }

    mapInteractions?.pushUndoState(feature);
    updateVertexCoordinate(feature, vertexIndex, newCoords);
    updateAndSaveFeature(feature);
    mapViewControls?.fitToAllFeatures(featuresSource);
  };

  const updateFeatureCoordinates = (newCoords: Coordinate[] | Coordinate[][]) => {
    if (!newCoords.length || !currentMode.capabilities.canUpdateFeatureCoordinates) {
      return;
    }

    const existingFeature = featuresSource.getFeatures()?.[0];
    if (existingFeature) {
      modifyExistingFeature(existingFeature, newCoords);
    } else {
      createNewFeature(newCoords);
    }

    mapViewControls?.fitToAllFeatures(featuresSource);
  };

  const createNewFeature = (coords: Coordinate[] | Coordinate[][]) => {
    const newFeature = mapFeatures?.createFeatureFromType(config.singleFeatureType, coords);
    if (!newFeature) {
      return;
    }

    mapInteractions?.pushUndoState(null);
    featuresSource.addFeature(newFeature);
    updateAndSaveFeature(newFeature);
  };

  const modifyExistingFeature = (feature: Feature, coords: Coordinate[] | Coordinate[][]) => {
    const geometry = feature.getGeometry() as SimpleGeometry | undefined;
    if (!geometry) {
      return;
    }

    mapInteractions?.pushUndoState(feature);
    geometry.setCoordinates(coords, COORDINATE_LAYOUT_XYZM);
    updateAndSaveFeature(feature);
    unselectFeature();
  };

  /**
   * Places a newly built feature onto the empty layer and marks it saved.
   * Skips when the incoming geometry's ODK value already matches what's on the map,
   * So user edits coming back through the engine don't rebuild the feature.
   */
  const loadAndSaveSingleFeature = (feature: Feature | undefined) => {
    if (
      !mapInstance ||
      currentMode.capabilities.canLoadMultiFeatures ||
      !feature ||
      feature.get(ODK_VALUE_PROPERTY) === mapFeatures?.getSavedFeatureValue()
    ) {
      return;
    }

    currentState.value = STATES.LOADING;
    mapFeatures?.loadAndSaveSingleFeature(featuresSource, feature);
    mapViewControls?.fitToAllFeatures(featuresSource);
    events.onFeaturePlacement?.();
    currentState.value = STATES.READY;
  };

  const loadFeatureCollection = (geoJSON: FeatureCollection): void => {
    if (!mapInstance || !currentMode.capabilities.canLoadMultiFeatures) {
      return;
    }

    currentState.value = STATES.LOADING;
    clearMap();

    if (geoJSON.features.length) {
      mapFeatures?.loadFeatureCollection(featuresSource, geoJSON);
    } else {
      mapViewControls?.centerFullWorldView();
    }

    currentState.value = STATES.READY;
  };

  const saveCurrentLocation = () => {
    const location = mapViewControls?.getUserCurrentLocation();
    const { canSaveCurrentLocation } = currentMode.capabilities;
    if (!canSaveCurrentLocation || mapFeatures?.getSavedFeature() || !location) {
      return;
    }

    const coords = toGeoJsonCoordinateArray(
      location.longitude,
      location.latitude,
      location.altitude,
      location.accuracy
    );
    const feature = mapFeatures?.createFeatureFromType(
      SINGLE_FEATURE_TYPES.POINT,
      fromLonLat(coords)
    );

    if (feature) {
      feature.set(ODK_VALUE_PROPERTY, formatODKValue(feature));
      loadAndSaveSingleFeature(feature);
    }
  };

  const discardSavedFeature = () => {
    if (currentMode.capabilities.canLoadMultiFeatures) {
      clearSavedFeature();
      return;
    }

    if (currentMode.capabilities.canSaveCurrentLocation) {
      stopWatchingCurrentLocation();
    }
    clearMap();
  };

  const unselectFeature = () => {
    mapFeatures?.selectFeature(undefined);
    events.onVertexSelect(undefined);
  };

  const clearSavedFeature = () => mapFeatures?.saveFeature(undefined);

  const teardownMap = () => {
    stopWatchingCurrentLocation();
    mapViewControls = undefined;
    mapInteractions?.teardownMap();
    mapInteractions = undefined;
    mapFeatures = undefined;
    referenceLayer?.teardown();
    referenceLayer = undefined;
    baseLayer?.teardown();
    baseLayer = undefined;
    providerError.value = undefined;

    iconImageCache.clear();
    if (mapInstance) {
      const layers = mapInstance.getLayers().getArray();
      layers.forEach((layer) => {
        layer.dispose();
        mapInstance!.removeLayer(layer);
      });
      const olCanvas = mapInstance.getViewport().querySelector('canvas');
      if (olCanvas) {
        const gl = olCanvas.getContext('webgl') ?? olCanvas.getContext('webgl2');
        if (gl) {
          const loseContext = gl.getExtension('WEBGL_lose_context');
          if (loseContext) {
            loseContext.loseContext();
          }
        }
      }
      mapInstance.getInteractions().clear();
      mapInstance.getOverlays().clear();
      removeMapFromContainer(mapInstance);
      mapInstance.dispose();
      mapInstance.setTarget();
      mapInstance = undefined;
    }
  };

  const shouldShowMapOverlay = () => {
    const { canShowMapOverlayOnError, canShowMapOverlay } = currentMode.capabilities;
    const hasLocationFeature = !!mapViewControls?.getUserCurrentLocation();
    const hasNoRelevantFeature = !hasLocationFeature && !mapFeatures?.getSavedFeature();

    if (currentState.value === STATES.ERROR) {
      return canShowMapOverlayOnError && hasNoRelevantFeature;
    }

    return currentState.value === STATES.READY && canShowMapOverlay && hasNoRelevantFeature;
  };

  const canRemoveCurrentLocation = () => {
    return currentMode.capabilities.canRemoveCurrentLocation && !!mapFeatures?.getSavedFeature();
  };

  const canDragFeatureAndVertex = () => {
    return currentMode.interactions.tapToAdd && currentMode.interactions.dragFeatureAndVertex;
  };

  const canDragFeature = () => {
    return currentMode.interactions.tapToAdd && currentMode.interactions.dragFeature;
  };

  const canOpenAdvancedPanel = () => {
    const { singleFeatureType: type } = config;
    if (type !== SINGLE_FEATURE_TYPES.SHAPE && type !== SINGLE_FEATURE_TYPES.TRACE) {
      return false;
    }

    const { canUpdateFeatureCoordinates, canUpdateVertexCoordinates } = currentMode.capabilities;
    return canUpdateFeatureCoordinates || canUpdateVertexCoordinates;
  };

  const watchCurrentLocation = () => {
    currentState.value = STATES.CAPTURING;

    mapViewControls?.watchCurrentLocation(
      () => {
        currentState.value = STATES.READY;
        saveCurrentLocation();
      },
      () => {
        currentState.value = STATES.ERROR;
        transientError.value = {
          title: t('map_block.location_error.title'),
          message: t('map_block.location_error.message'),
        };
      }
    );
  };

  const stopWatchingCurrentLocation = () => {
    currentState.value = STATES.READY;
    mapViewControls?.stopWatchingCurrentLocation();
  };

  /**
   * The form value is gone but the map still shows a feature, so remove it.
   * Does nothing when the map already removed it itself.
   */
  const removeStaleSavedFeature = () => {
    if (mapFeatures?.getSavedFeature()) {
      discardSavedFeature();
    }
  };

  /**
   * Applies a saved feature value to the map.
   * Multi-feature mode: looks it up in the collection.
   * Single-feature mode: applies external updates (defaults, setvalue). Skips when the value matches what's on the map
   */
  const applySavedFeatureValue = (feature: GeoJsonFeature | undefined) => {
    if (currentMode.capabilities.canLoadMultiFeatures) {
      return mapFeatures?.findAndSaveFeature(
        featuresSource,
        feature,
        currentMode.capabilities.canViewProperties
      );
    }

    if (!feature) {
      removeStaleSavedFeature();
      return;
    }

    const newFeature = mapFeatures?.createFeatureFromGeoJSON(feature);
    loadAndSaveSingleFeature(newFeature);
  };

  watch(
    () => currentState.value,
    (newState) => {
      if (newState !== STATES.ERROR) {
        transientError.value = undefined;
      }
    }
  );

  return {
    currentState,
    errorMessage,
    initMap,
    teardownMap,
    updateFeatureCollection,
    updateReferenceFeatures,
    updateVertexCoords,
    updateFeatureCoordinates,
    setupMapInteractions,

    isMapEmpty: () => featuresSource.isEmpty(),
    fitToAllFeatures: () => mapViewControls?.fitToAllFeatures(featuresSource),
    getActiveBaseLayerId: () => baseLayer?.activeLayerId.value ?? DEFAULT_BASE_LAYER_ID,
    selectBaseLayer: (layerId: BaseLayerId) => baseLayer?.selectBaseLayer(layerId),
    showPlace: (place: PlaceSearchResult) => mapViewControls?.showPlace(place),
    watchCurrentLocation,
    stopWatchingCurrentLocation,
    canRemoveCurrentLocation,

    discardSavedFeature,
    saveSelectedFeature: () => mapFeatures?.saveSelectedFeature(),
    applySavedFeatureValue,
    getSavedFeature: () => mapFeatures?.getSavedFeature()?.clone(),
    getSavedFeatureValue: () => mapFeatures?.getSavedFeatureValue(),
    isSavedFeatureSelected: () => !!mapFeatures?.isSavedFeatureSelected(),

    confirmDeleteFeature,
    deleteFeature,
    deleteVertex,
    canDeleteFeatureOrVertex,
    canUndoChange,
    undoLastChange,

    isFeatureSelected: () => !!mapFeatures?.getSelectedFeature(),
    getSelectedFeatureProperties: () => mapFeatures?.getSelectedFeatureProperties(),
    selectSavedFeature: () => mapFeatures?.selectFeature(mapFeatures?.getSavedFeature()),
    unselectFeature,

    canDragFeatureAndVertex,
    canDragFeature,
    canViewProperties: () => currentMode.capabilities.canViewProperties,
    canOpenAdvancedPanel,
    shouldShowMapOverlay,
  };
}
