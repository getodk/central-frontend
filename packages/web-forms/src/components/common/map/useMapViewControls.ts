import {
  isNullLocation,
  toGeoJsonCoordinateArray,
} from '@getodk/web-forms/components/common/map/geojson-parsers.ts';
import { createCurrentLocationStyle } from '@getodk/web-forms/components/common/map/map-styles.ts';
import type { PlaceSearchResult } from '@getodk/web-forms/components/common/map/usePlaceSearch.ts';
import type { TimerID } from '@getodk/common/types/timers.ts';
import { Map, type View } from 'ol';
import type { Coordinate } from 'ol/coordinate';
import { easeOut } from 'ol/easing';
import { getCenter, isEmpty as isExtendEmpty, type Extent } from 'ol/extent';
import Feature from 'ol/Feature';
import { Point } from 'ol/geom';
import VectorLayer from 'ol/layer/Vector';
import { fromLonLat, toLonLat, transformExtent } from 'ol/proj';
import type { Size } from 'ol/size';
import VectorSource from 'ol/source/Vector';
import { getDistance } from 'ol/sphere';
import { shallowRef, watch } from 'vue';

type LocationWatchID = ReturnType<typeof navigator.geolocation.watchPosition>;

export const DISTANCE_CATEGORY = {
  UNKNOWN: 'unknown',
  SHORT: 'short',
  MID: 'mid',
  LONG: 'long',
} as const;

export type DistanceCategory = (typeof DISTANCE_CATEGORY)[keyof typeof DISTANCE_CATEGORY];

interface BrowserLocation extends Pick<
  GeolocationCoordinates,
  'accuracy' | 'altitude' | 'latitude' | 'longitude'
> {}

export interface UseMapViewControls {
  centerFeatureLocation: (feature: Feature) => void;
  centerFullWorldView: () => void;
  fitToAllFeatures: (featureSource: VectorSource) => void;
  showPlace: (place: PlaceSearchResult) => void;
  getUserCurrentLocation: () => BrowserLocation | undefined;
  stopWatchingCurrentLocation: () => void;
  watchCurrentLocation: (onSuccess: () => void, onError: () => void) => void;
}

export const COORDINATE_LAYOUT_XYZM = 'XYZM';
export const DEFAULT_GEOJSON_PROJECTION = 'EPSG:4326';
export const DEFAULT_VIEW_CENTER = [0, 0];
export const MIN_ZOOM = 2;
const MAX_ZOOM = 19;
const PLACE_ZOOM = 17;
const INTERMEDIATE_ZOOM = 4;
const LONG_DISTANCE_THRESHOLD_METERS = 50 * 1000;
const SHORT_DISTANCE_THRESHOLD_METERS = 1000;
const GEOLOCATION_TIMEOUT_MS = 30 * 1000; // Field environments need more time and reduces false “no signal” warnings.
const GEOLOCATION_CACHE_MS = 1000; // Reduces map accuracy and location indicator refreshes.
const ANIMATION_TIME_MS = 1000;
const DEBOUNCE_DELAY_MS = 500;
const SMALL_DEVICE_WIDTH = 576;
const FIT_PADDING = [70, 70, 70, 70];

export function useMapViewControls(mapInstance: Map): UseMapViewControls {
  const watchLocation = shallowRef<LocationWatchID | undefined>();
  const userCurrentLocation = shallowRef<BrowserLocation | undefined>();
  const userCurrentLocationFeature = shallowRef<Feature<Point> | undefined>();
  const debounceTimer = shallowRef<TimerID | undefined>();

  const currentLocationSource = new VectorSource();
  const currentLocationLayer = new VectorLayer({
    source: currentLocationSource,
    style: createCurrentLocationStyle(mapInstance),
  });
  mapInstance.addLayer(currentLocationLayer);

  const fitToAllFeatures = (source: VectorSource): void => {
    if (source.isEmpty()) {
      return;
    }

    const extent = source.getExtent();
    if (!extent || isExtendEmpty(extent)) {
      return;
    }

    fitToExtent(extent);
  };

  const fitToExtent = (extent: Extent): void => {
    const view = mapInstance.getView();
    const center = getCenter(extent);
    view.cancelAnimations();
    if (isAtWorldZoom(view)) {
      jumpToExtent(view, extent);
      return;
    }

    const distance = evaluateDistance(view, center);
    if (distance === DISTANCE_CATEGORY.LONG) {
      view.animate(
        { zoom: INTERMEDIATE_ZOOM, duration: ANIMATION_TIME_MS, easing: easeOut },
        { center: center, duration: ANIMATION_TIME_MS, easing: easeOut },
        (isCompleted: boolean) => {
          if (isCompleted) {
            jumpToExtent(view, extent);
          }
        }
      );
      return;
    }

    view.fit(extent, {
      padding: FIT_PADDING,
      duration: getZoomDuration(distance),
      maxZoom: MAX_ZOOM,
    });
  };

  const jumpToExtent = (view: View, extent: Extent): void => {
    view.fit(extent, { padding: FIT_PADDING, duration: 0, maxZoom: MAX_ZOOM });
  };

  const isAtWorldZoom = (view: View) => {
    const zoom = view.getZoom();
    const worldZoom = view.getConstrainedZoom(MIN_ZOOM);
    return zoom !== undefined && worldZoom !== undefined && zoom <= worldZoom;
  };

  const onGeolocationSuccess = (position: GeolocationPosition, onSuccess: () => void) => {
    if (debounceTimer.value) {
      clearTimeout(debounceTimer.value);
    }
    debounceTimer.value = setTimeout(() => {
      if (!watchLocation.value) {
        return;
      }
      const { latitude, longitude, altitude, accuracy } = position.coords;
      userCurrentLocation.value = { latitude, longitude, altitude, accuracy };
      onSuccess();
    }, DEBOUNCE_DELAY_MS);
  };

  const onGeolocationError = (onError: () => void) => {
    stopWatchingCurrentLocation();
    onError();
  };

  const watchCurrentLocation = (onSuccess: () => void, onError: () => void): void => {
    if (watchLocation.value) {
      const userCoords = userCurrentLocationFeature.value?.getGeometry()?.getCoordinates();
      if (userCoords) {
        transitionToLocation(userCoords, MAX_ZOOM);
        onSuccess();
      }

      return;
    }

    if (!navigator.geolocation) {
      onGeolocationError(onError);
      return;
    }

    watchLocation.value = navigator.geolocation.watchPosition(
      (position) => onGeolocationSuccess(position, onSuccess),
      () => onGeolocationError(onError),
      {
        enableHighAccuracy: true,
        timeout: GEOLOCATION_TIMEOUT_MS,
        maximumAge: GEOLOCATION_CACHE_MS,
      }
    );
  };

  const stopWatchingCurrentLocation = () => {
    if (debounceTimer.value) {
      clearTimeout(debounceTimer.value);
      debounceTimer.value = undefined;
    }

    if (watchLocation.value) {
      navigator.geolocation.clearWatch(watchLocation.value);
      watchLocation.value = undefined;
    }

    userCurrentLocation.value = undefined;
    currentLocationSource.clear(true);
  };

  const resolveTargetViewSettings = (extent: Extent, view: View, size: Size) => {
    const ZOOM_BUFFER = 1;
    const currentResolution = view.getResolutionForExtent(extent, size);
    const currentZoom = view.getZoomForResolution(currentResolution) ?? 0;
    const targetZoom = currentZoom - ZOOM_BUFFER; // For better aesthetics.
    return targetZoom > 1 ? Math.min(targetZoom, MAX_ZOOM) : MAX_ZOOM;
  };

  const centerFeatureLocation = (feature: Feature): void => {
    const geometry = feature.getGeometry();
    const view = mapInstance.getView();
    const size = mapInstance.getSize();
    const extent = geometry?.getExtent() ?? [];
    if (!geometry || !view || !size || isExtendEmpty(extent)) {
      return;
    }

    const mapWidth = size[0] ?? 0;
    const pixelOffsetY = mapWidth < SMALL_DEVICE_WIDTH ? -130 : 0;
    const pixelOffsetX = mapWidth < SMALL_DEVICE_WIDTH ? 0 : -70;

    const zoom = resolveTargetViewSettings(extent, view, size);
    const resolution = view.getResolutionForZoom(zoom);

    const xOffsetInMapUnits = -pixelOffsetX * resolution;
    const yOffsetInMapUnits = -pixelOffsetY * resolution;

    // Turning angles into usable numbers
    const rotation = view.getRotation();
    const cosRotation = Math.cos(rotation);
    const sinRotation = Math.sin(rotation);

    const [featureCenterLong, featureCenterLat] = getCenter(extent);
    if (
      featureCenterLong == null ||
      featureCenterLat == null ||
      isNullLocation(featureCenterLat, featureCenterLong)
    ) {
      return;
    }
    const targetCoordinates = [
      featureCenterLong - xOffsetInMapUnits * cosRotation + yOffsetInMapUnits * sinRotation,
      featureCenterLat - xOffsetInMapUnits * sinRotation - yOffsetInMapUnits * cosRotation,
    ];

    transitionToLocation(targetCoordinates, zoom);
  };

  const evaluateDistance = (view: View, targetCoords: Coordinate): DistanceCategory => {
    const currentCenter = view.getCenter();
    const isFullWorld = (center: Coordinate) => center.every((c) => c === 0);
    if (
      !currentCenter ||
      !targetCoords ||
      isFullWorld(currentCenter) ||
      isFullWorld(targetCoords)
    ) {
      return DISTANCE_CATEGORY.UNKNOWN;
    }

    const distanceMeters = getDistance(toLonLat(currentCenter), toLonLat(targetCoords));
    if (distanceMeters <= SHORT_DISTANCE_THRESHOLD_METERS) {
      return DISTANCE_CATEGORY.SHORT;
    }

    if (distanceMeters > LONG_DISTANCE_THRESHOLD_METERS) {
      return DISTANCE_CATEGORY.LONG;
    }

    return DISTANCE_CATEGORY.MID;
  };

  const getZoomDuration = (distance: DistanceCategory) => {
    if (distance === DISTANCE_CATEGORY.SHORT || distance === DISTANCE_CATEGORY.UNKNOWN) {
      return ANIMATION_TIME_MS;
    }

    return 0;
  };

  const transitionToLocation = (targetCoords: Coordinate, targetZoom: number) => {
    const view = mapInstance.getView();
    view.cancelAnimations();
    if (isAtWorldZoom(view)) {
      view.animate({ center: targetCoords, zoom: targetZoom, duration: 0 });
      return;
    }

    const distance = evaluateDistance(view, targetCoords);
    const zoomDuration = getZoomDuration(distance);

    if (distance === DISTANCE_CATEGORY.LONG) {
      view.animate(
        { zoom: INTERMEDIATE_ZOOM, duration: ANIMATION_TIME_MS, easing: easeOut },
        { center: targetCoords, duration: ANIMATION_TIME_MS, easing: easeOut },
        { zoom: targetZoom, duration: zoomDuration, easing: easeOut }
      );
      return;
    }

    view.animate({
      center: targetCoords,
      zoom: targetZoom,
      duration: zoomDuration,
      easing: easeOut,
    });
  };

  const showPlace = (place: PlaceSearchResult): void => {
    if (!place.isArea) {
      const center = fromLonLat(getCenter(place.lonLatViewport));
      transitionToLocation(center, PLACE_ZOOM);
      return;
    }
    const projection = mapInstance.getView().getProjection();
    const extent = transformExtent(place.lonLatViewport, DEFAULT_GEOJSON_PROJECTION, projection);
    fitToExtent(extent);
  };

  watch(
    () => userCurrentLocation.value,
    (newLocation) => {
      const canCenterView = !userCurrentLocationFeature.value;
      userCurrentLocationFeature.value = undefined;
      currentLocationSource.clear(true);
      if (!newLocation) {
        return;
      }

      const coords = toGeoJsonCoordinateArray(
        newLocation.longitude,
        newLocation.latitude,
        newLocation.altitude,
        newLocation.accuracy
      );
      const parsedCoords = fromLonLat(coords);
      userCurrentLocationFeature.value = new Feature({
        geometry: new Point(parsedCoords, COORDINATE_LAYOUT_XYZM),
      });
      userCurrentLocationFeature.value.set('accuracy', newLocation.accuracy);

      currentLocationSource.addFeature(userCurrentLocationFeature.value);

      if (canCenterView) {
        transitionToLocation(parsedCoords, MAX_ZOOM);
      }
    }
  );

  return {
    centerFeatureLocation,
    centerFullWorldView: () => transitionToLocation(DEFAULT_VIEW_CENTER, MIN_ZOOM),
    fitToAllFeatures,
    showPlace,
    getUserCurrentLocation: () => userCurrentLocation.value,
    stopWatchingCurrentLocation,
    watchCurrentLocation,
  };
}
