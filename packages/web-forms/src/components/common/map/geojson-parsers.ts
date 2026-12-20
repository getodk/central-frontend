/**
 * IMPORTANT: OpenLayers is not statically imported here to enable bundling them into a separate chunk.
 * This prevents unnecessary bloat in the main application bundle, reducing initial load times and improving performance.
 *
 * This file is for GeoJSON logic, which should not use OpenLayers types directly.
 */
import type { ReferenceGeometryItem, SelectItem } from '@getodk/xforms-engine';
import type { Feature, FeatureCollection, Geometry, LineString, Point, Polygon } from 'geojson';

const PROPERTY_PREFIX = 'odk_'; // Avoids conflicts with OpenLayers (for example, geometry).

// WebGL style rules cannot read a property with a hyphen in its name.
const getPropertyName = (key: string) => PROPERTY_PREFIX + key.replace('-', '_');

const STYLE_NAME = {
  markerColor: 'marker-color',
  markerSymbol: 'marker-symbol',
  stroke: 'stroke',
  strokeWidth: 'stroke-width',
  fill: 'fill',
};

export const STYLE_PROPERTY = {
  markerColor: getPropertyName(STYLE_NAME.markerColor),
  markerSymbol: getPropertyName(STYLE_NAME.markerSymbol),
  stroke: getPropertyName(STYLE_NAME.stroke),
  strokeWidth: getPropertyName(STYLE_NAME.strokeWidth),
  fill: getPropertyName(STYLE_NAME.fill),
};

const RESERVED_MAP_PROPERTIES = [
  'itextId',
  'geometry',
  ...Object.values(STYLE_NAME),
  '__version',
  '__trunkVersion',
  '__branchId',
];

const HEX_COLOR = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;
const HEX_RADIX = 16;
const FILL_OPACITY = 0.8;
const GRAPHEME_SEGMENTER = new Intl.Segmenter();
// These characters break the marker image, and every styled point loses its style.
const INVALID_SYMBOL = /^[\p{C}&<]/u;

type Coordinates = [longitude: number, latitude: number];

type ODKFeature = ReferenceGeometryItem | SelectItem | string;

// Longitude is first for GeoJSON and latitude is second.
export const toGeoJsonCoordinateArray = (
  longitude: number,
  latitude: number,
  altitude: number | null | undefined,
  accuracy: number | null | undefined
): number[] => {
  const coords = [];
  if (
    isValidLatitude(latitude) &&
    isValidLongitude(longitude) &&
    !isNullLocation(latitude, longitude)
  ) {
    coords.push(longitude, latitude);

    if (isAccuracyProvided(accuracy)) {
      coords.push(isAltitudeProvided(altitude) ? altitude! : 0, accuracy!);
    } else if (isAltitudeProvided(altitude)) {
      coords.push(altitude!);
    }
  }

  return coords;
};

export const isNullLocation = (lat: number | null | undefined, lon: number | null | undefined) => {
  return lat === 0 && lon === 0;
};

export const isValidLatitude = (lat: number | null | undefined) => {
  return lat != null && Number.isFinite(lat) && Math.abs(lat) <= 90;
};

export const isValidLongitude = (lon: number | null | undefined) => {
  return lon != null && Number.isFinite(lon) && Math.abs(lon) <= 180;
};

export const isAltitudeProvided = (alt: number | null | undefined) => {
  return alt != null && Number.isFinite(alt);
};

export const isAccuracyProvided = (acc: number | null | undefined) => {
  return acc != null && Number.isFinite(acc);
};

const parseGeoJSONCoordinates = (geometry: string): [Coordinates, ...Coordinates[]] | undefined => {
  const coordinates: Coordinates[] = [];
  for (const coord of geometry.split(';')) {
    const [lat, lon, alt, acc] = coord.trim().split(/\s+/).map(Number);
    if (!isValidLatitude(lat) || !isValidLongitude(lon) || isNullLocation(lat, lon)) {
      // eslint-disable-next-line no-console -- Skip silently to match Collect behaviour.
      console.warn(`Invalid geo point coordinates: ${geometry}`);
      return;
    }

    const parsedCoords = toGeoJsonCoordinateArray(lon!, lat!, alt, acc) as Coordinates;
    coordinates.push(parsedCoords);
  }

  return coordinates.length ? (coordinates as [Coordinates, ...Coordinates[]]) : undefined;
};

const createGeoJSONGeometry = (coords: [Coordinates, ...Coordinates[]]): Geometry => {
  if (coords.length === 1) {
    return { type: 'Point', coordinates: coords[0] };
  }

  const [firstLongitude, firstLatitude] = coords[0];
  const [lastLongitude, lastLatitude] = coords[coords.length - 1]!; // ! because coords.length > 1

  if (firstLongitude === lastLongitude && firstLatitude === lastLatitude) {
    return { type: 'Polygon', coordinates: [coords] };
  }

  return { type: 'LineString', coordinates: coords };
};

export const parseGeoJSONGeometry = (coords: string): Geometry | undefined => {
  const parsedCoords = parseGeoJSONCoordinates(coords);
  if (parsedCoords) {
    return createGeoJSONGeometry(parsedCoords);
  }
};

const parseColor = (value: string, opacity?: number) => {
  const hex = HEX_COLOR.exec(value)?.[1];
  if (!hex) {
    return;
  }

  const digits = hex.length === 3 ? hex.replace(/./g, '$&$&') : hex;
  if (opacity === undefined) {
    return `#${digits.toLowerCase()}`;
  }

  const red = parseInt(digits.slice(0, 2), HEX_RADIX);
  const green = parseInt(digits.slice(2, 4), HEX_RADIX);
  const blue = parseInt(digits.slice(4, 6), HEX_RADIX);
  return `rgba(${red}, ${green}, ${blue}, ${opacity})`;
};

const parseStrokeWidth = (value: string) => {
  const width = Number(value);
  if (value === '' || !Number.isFinite(width) || width < 0) {
    return;
  }
  return width;
};

/**
 * Returns the first character or emoji.
 */
const parseMarkerSymbol = (value: string) => {
  // A null in a GeoJSON file arrives as the text "null".
  if (value === 'null') {
    return;
  }

  const [first] = GRAPHEME_SEGMENTER.segment(value);
  if (!first || INVALID_SYMBOL.test(first.segment)) {
    return;
  }

  return first.segment.toUpperCase();
};

/**
 * Returns the value in the type the map needs. An invalid style value returns undefined.
 */
const parseReservedProperty = (key: string, value: string) => {
  if (key === STYLE_NAME.stroke || key === STYLE_NAME.markerColor) {
    return parseColor(value);
  }

  if (key === STYLE_NAME.markerSymbol) {
    return parseMarkerSymbol(value);
  }

  if (key === STYLE_NAME.fill) {
    return parseColor(value, FILL_OPACITY);
  }

  if (key === STYLE_NAME.strokeWidth) {
    return parseStrokeWidth(value);
  }

  return value;
};

const normalizeODKFeature = (odkFeature: ODKFeature) => {
  const feature =
    typeof odkFeature === 'string' ? { geometry: odkFeature, properties: [] } : odkFeature;

  if ('geometry' in feature) {
    return {
      label: feature.geometry,
      value: feature.geometry,
      properties: [['geometry', feature.geometry], ...feature.properties],
    };
  }

  return {
    ...feature,
    label: feature.label?.asString,
  };
};

export const createFeatureCollectionAndProps = (odkFeatures: readonly ODKFeature[] | undefined) => {
  const orderedExtraPropsMap = new Map<string, Array<[key: string, value: string]>>();
  const features: Feature[] = [];

  odkFeatures?.forEach((odkFeature) => {
    const normalizedFeature = normalizeODKFeature(odkFeature);

    const orderedProps: Array<[string, string]> = [];
    const reservedProps: Record<string, number | string> = {
      [PROPERTY_PREFIX + 'label']: normalizedFeature.label,
      [PROPERTY_PREFIX + 'value']: normalizedFeature.value,
    };

    normalizedFeature.properties.forEach(([key = '', value = '']) => {
      if (RESERVED_MAP_PROPERTIES.includes(key)) {
        const propName = getPropertyName(key);
        const parsedValue = parseReservedProperty(key, value.trim());
        if (parsedValue !== undefined) {
          reservedProps[propName] ??= parsedValue;
        }
      } else {
        orderedProps.push([key, value.trim()]);
      }
    });

    if (orderedProps.length) {
      orderedExtraPropsMap.set(normalizedFeature.value, orderedProps);
    }

    const geometry = reservedProps[PROPERTY_PREFIX + 'geometry'];
    if (typeof geometry !== 'string' || !geometry.length) {
      // eslint-disable-next-line no-console -- Skip silently to match Collect behaviour.
      console.warn(`Missing or empty geometry for option: ${normalizedFeature.value}`);
      return;
    }

    const geoJSONCoords = parseGeoJSONCoordinates(geometry);
    if (!geoJSONCoords) {
      // eslint-disable-next-line no-console -- Skip silently to match Collect behaviour.
      console.warn(`Missing geo points for option: ${normalizedFeature.value}`);
      return;
    }

    features.push({
      type: 'Feature',
      geometry: createGeoJSONGeometry(geoJSONCoords),
      properties: reservedProps,
    });
  });

  return {
    featureCollection: { type: 'FeatureCollection', features },
    orderedExtraPropsMap,
  };
};

export const getGeometryFromJSON = (json: string): Geometry | undefined => {
  try {
    const geojson = JSON.parse(json) as FeatureCollection<LineString | Point | Polygon>;
    return geojson?.features?.[0]?.geometry;
  } catch {
    // eslint-disable-next-line no-console -- Skip silently to match createFeatureCollectionAndProps
    console.warn('Invalid GeoJSON', json);
    return;
  }
};
