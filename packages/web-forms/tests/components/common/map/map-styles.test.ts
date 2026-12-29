import {
  getDrawStyles,
  getMultiFeatureStyles,
  getPhantomPointStyle,
  getSavedStyles,
  getScaleStrokeColor,
  getSelectedStyles,
  getUnselectedStyles,
  setDefaultColors,
} from '@getodk/web-forms/components/common/map/map-styles.ts';
import Feature from 'ol/Feature';
import { LineString, MultiPoint, Point, Polygon } from 'ol/geom';
import { Style } from 'ol/style';
import CircleStyle from 'ol/style/Circle';
import { describe, it, expect } from 'vitest';

describe('Map Styles', () => {
  const featureIdProp = 'id';
  const selectedPropName = 'selectedId';
  const savedPropName = 'savedId';
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
  const iconMock: string = expect.any(String);
  const hasNoSprite = ['!', ['has', 'odk_sprite_x']];
  const featureStrokeWidth = ['case', ['has', 'odk_stroke_width'], ['get', 'odk_stroke_width'], 4];

  it('returns style rules for unselected state', () => {
    const [pointRule, featureRule, hitToleranceRule] = getUnselectedStyles(
      featureIdProp,
      selectedPropName,
      savedPropName
    );

    expect(pointRule).toEqual({
      filter: [
        'all',
        ['in', ['geometry-type'], ['literal', ['Point']]],
        ['!=', ['get', 'id'], ['var', 'selectedId']],
        ['!=', ['get', 'id'], ['var', 'savedId']],
        hasNoSprite,
      ],
      style: {
        'icon-src': iconMock,
        'icon-width': 40,
        'icon-height': 40,
        'icon-anchor': [0.5, 0.95],
        'icon-anchor-x-units': 'fraction',
        'icon-anchor-y-units': 'fraction',
      },
    });

    expect(featureRule).toEqual({
      filter: [
        'all',
        ['in', ['geometry-type'], ['literal', ['LineString', 'Polygon']]],
        ['!=', ['get', 'id'], ['var', 'selectedId']],
        ['!=', ['get', 'id'], ['var', 'savedId']],
      ],
      style: {
        'stroke-width': featureStrokeWidth,
        'stroke-color': ['get', 'odk_stroke'],
        'fill-color': ['get', 'odk_fill'],
      },
    });

    expect(hitToleranceRule).toEqual({
      filter: [
        'all',
        ['in', ['geometry-type'], ['literal', ['LineString']]],
        ['!=', ['get', 'id'], ['var', 'selectedId']],
        ['!=', ['get', 'id'], ['var', 'savedId']],
      ],
      style: {
        'stroke-width': ['case', ['>', featureStrokeWidth, 20], featureStrokeWidth, 20],
        'stroke-color': 'rgba(255, 255, 255, 0.1)',
      },
    });
  });

  it('returns style rules for selected state', () => {
    const [pointRule, featureRule] = getSelectedStyles(
      featureIdProp,
      selectedPropName,
      savedPropName
    );

    expect(pointRule).toEqual({
      filter: [
        'all',
        ['in', ['geometry-type'], ['literal', ['Point']]],
        ['==', ['get', 'id'], ['var', 'selectedId']],
        ['!=', ['get', 'id'], ['var', 'savedId']],
        hasNoSprite,
      ],
      style: [
        {
          'circle-radius': 30,
          'circle-fill-color': 'rgba(171, 220, 234, 0.7)',
          'circle-displacement': [0, 22],
        },
        {
          'icon-src': iconMock,
          'icon-width': 40,
          'icon-height': 40,
          'icon-anchor': [0.5, 0.95],
          'icon-anchor-x-units': 'fraction',
          'icon-anchor-y-units': 'fraction',
        },
        {
          'icon-src': iconMock,
          'icon-width': 50,
          'icon-height': 50,
          'icon-anchor': [0.5, 0.95],
          'icon-anchor-x-units': 'fraction',
          'icon-anchor-y-units': 'fraction',
        },
      ],
    });

    expect(featureRule).toEqual({
      filter: [
        'all',
        ['in', ['geometry-type'], ['literal', ['LineString', 'Polygon']]],
        ['==', ['get', 'id'], ['var', 'selectedId']],
        ['!=', ['get', 'id'], ['var', 'savedId']],
      ],
      style: [
        {
          'stroke-width': ['+', ['*', featureStrokeWidth, 1.5], 14],
          'stroke-color': 'rgba(171, 220, 234, 0.7)',
          'fill-color': 'transparent',
        },
        {
          'stroke-width': featureStrokeWidth,
          'stroke-color': ['get', 'odk_stroke'],
          'fill-color': ['get', 'odk_fill'],
        },
        {
          'stroke-width': ['*', featureStrokeWidth, 1.5],
          'stroke-color': ['var', 'odk_selected_stroke'],
        },
      ],
    });
  });

  it('returns style rules for saved state', () => {
    const [pointRule, featureRule] = getSavedStyles(featureIdProp, savedPropName);

    expect(pointRule).toEqual({
      filter: [
        'all',
        ['in', ['geometry-type'], ['literal', ['Point']]],
        ['==', ['get', 'id'], ['var', 'savedId']],
        hasNoSprite,
      ],
      style: [
        {
          'icon-src': iconMock,
          'icon-width': 40,
          'icon-height': 40,
          'icon-anchor': [0.5, 0.95],
          'icon-anchor-x-units': 'fraction',
          'icon-anchor-y-units': 'fraction',
        },
        {
          'icon-src': iconMock,
          'icon-width': 40,
          'icon-height': 40,
          'icon-anchor': [0.5, 0.95],
          'icon-anchor-x-units': 'fraction',
          'icon-anchor-y-units': 'fraction',
        },
        {
          'icon-src': iconMock,
          'icon-width': 50,
          'icon-height': 50,
          'icon-anchor': [0.5, 0.95],
          'icon-anchor-x-units': 'fraction',
          'icon-anchor-y-units': 'fraction',
        },
      ],
    });

    expect(featureRule).toEqual({
      filter: [
        'all',
        ['in', ['geometry-type'], ['literal', ['LineString', 'Polygon']]],
        ['==', ['get', 'id'], ['var', 'savedId']],
      ],
      style: [
        {
          'stroke-width': ['+', ['*', featureStrokeWidth, 1.5], 14],
          'stroke-color': 'rgba(34, 197, 94, 0.6)',
          'fill-color': 'transparent',
        },
        {
          'stroke-width': featureStrokeWidth,
          'stroke-color': ['get', 'odk_stroke'],
          'fill-color': ['get', 'odk_fill'],
        },
        {
          'stroke-width': ['*', featureStrokeWidth, 1.5],
          'stroke-color': ['var', 'odk_saved_stroke'],
        },
      ],
    });
  });

  it('adds a sprite rule for each state when there is a sprite sheet', () => {
    const styles = getMultiFeatureStyles(featureIdProp, selectedPropName, savedPropName);
    const stylesWithImage = getMultiFeatureStyles(
      featureIdProp,
      selectedPropName,
      savedPropName,
      'image-src'
    );

    const markerRuleIndexes = [3, 6, 9];
    const isMarkerRule = (index: number) => markerRuleIndexes.includes(index);

    expect(stylesWithImage.filter((_, index) => !isMarkerRule(index))).toEqual(styles);
    expect(markerRuleIndexes.map((index) => stylesWithImage[index]?.filter)).toEqual([
      [
        'all',
        ['in', ['geometry-type'], ['literal', ['Point']]],
        ['has', 'odk_sprite_x'],
        ['!=', ['get', 'id'], ['var', 'selectedId']],
        ['!=', ['get', 'id'], ['var', 'savedId']],
      ],
      [
        'all',
        ['in', ['geometry-type'], ['literal', ['Point']]],
        ['has', 'odk_sprite_x'],
        ['==', ['get', 'id'], ['var', 'selectedId']],
        ['!=', ['get', 'id'], ['var', 'savedId']],
      ],
      [
        'all',
        ['in', ['geometry-type'], ['literal', ['Point']]],
        ['has', 'odk_sprite_x'],
        ['==', ['get', 'id'], ['var', 'savedId']],
      ],
    ]);
    expect(stylesWithImage.at(-1)?.style).toEqual({
      'icon-src': 'image-src',
      'icon-size': [86, 84],
      'icon-offset': ['array', ['get', 'odk_saved_sprite_x'], ['get', 'odk_saved_sprite_y']],
      'icon-scale': [60 / 86, 60 / 84],
      'icon-anchor': [0.5, 0.95],
      'icon-anchor-x-units': 'fraction',
      'icon-anchor-y-units': 'fraction',
    });
  });

  it('sets the default colors only where the feature has none', () => {
    const feature = new Feature({ odk_stroke: '#ff0000' });

    setDefaultColors(feature);

    expect(feature.get('odk_stroke')).toBe('#ff0000');
    expect(feature.get('odk_fill')).toBe('rgba(213, 238, 245, 0.8)');
    expect(getScaleStrokeColor(feature)).toBe('#ff0000');
    expect(getScaleStrokeColor(new Feature({ odk_stroke: '#3aa5c5' }))).toBe('#3399cc');
  });

  it('returns the phantom point style', () => {
    const style = getPhantomPointStyle();
    expect(style).toBeInstanceOf(Style);
    const image = style?.getImage() as CircleStyle;
    expect(image).toBeInstanceOf(CircleStyle);
    expect(image.getRadius()).toBe(4);
    expect(image.getFill()?.getColor()).toBe('#0a80a3');
    expect(image.getStroke()?.getColor()).toBe('#0a80a3');
    expect(image.getStroke()?.getWidth()).toBe(2);
  });

  describe('getDrawStyles', () => {
    const isFeatureSelectedProp = 'isSelected';
    const selectedVertexIndexProp = 'selectedVertexIndex';
    const drawStyleFunction = getDrawStyles(isFeatureSelectedProp, selectedVertexIndexProp);
    const lineCoords = [
      [0, 0],
      [1, 1],
      [2, 2],
    ];

    const expectVertexStyle = (
      image: CircleStyle,
      borderColor: string,
      fillColor: string,
      size = 8
    ) => {
      expect(image).toBeInstanceOf(CircleStyle);
      expect(image.getRadius()).toBe(size);
      expect(image.getFill()?.getColor()).toBe(fillColor);
      expect(image.getStroke()?.getColor()).toBe(borderColor);
      expect(image.getStroke()?.getWidth()).toBe(2);
    };

    const expectFeatureDrawStyle = (
      style: Style,
      strokeColor: string,
      strokeWidth: number,
      fillColor: string
    ) => {
      expect(style).toBeInstanceOf(Style);
      expect(style.getStroke()?.getColor()).toBe(strokeColor);
      expect(style.getStroke()?.getWidth()).toBe(strokeWidth);
      expect(style.getFill()?.getColor()).toBe(fillColor);
    };

    it('returns empty array for feature with no coordinates', () => {
      const feature = new Feature({ geometry: new LineString([]) });
      const styles = drawStyleFunction(feature, 0);
      expect(styles).toEqual([]);
    });

    it('returns draw styles for unselected LineString feature', () => {
      const feature = new Feature({ geometry: new LineString(lineCoords) });
      feature.set(isFeatureSelectedProp, false);
      const styles = drawStyleFunction(feature, 0) as Style[];
      expect(styles.length).toBe(4);

      const featureStyle = styles[0]!;
      expectFeatureDrawStyle(featureStyle, '#75c3da', 4, 'rgba(213, 238, 245, 0.8)');

      const unselectedStyle = styles[1]!;
      const unselectedImage = unselectedStyle.getImage() as CircleStyle;
      expectVertexStyle(unselectedImage, '#75c3da', '#ffffff');
      const unselectedGeom = unselectedStyle.getGeometryFunction()(feature) as MultiPoint;
      expect(unselectedGeom).toBeInstanceOf(MultiPoint);
      expect(unselectedGeom.getCoordinates()).toEqual([
        [0, 0],
        [1, 1],
      ]);

      const lastStyle = styles[2]!;
      const lastImage = lastStyle.getImage() as CircleStyle;
      expectVertexStyle(lastImage, '#0a80a3', '#ffffff');
      const lastGeom = lastStyle.getGeometryFunction()(feature) as Point;
      expect(lastGeom).toBeInstanceOf(Point);
      expect(lastGeom.getCoordinates()).toEqual([2, 2]);

      const selectedStyle = styles[3]!;
      const selectedGeom = selectedStyle.getGeometryFunction()(feature);
      expect(selectedGeom).toBeUndefined();
    });

    it('returns draw styles for selected LineString feature with no vertex selected', () => {
      const feature = new Feature({ geometry: new LineString(lineCoords) });
      feature.set(isFeatureSelectedProp, true);
      const styles = drawStyleFunction(feature, 0) as Style[];
      expect(styles.length).toBe(4);

      const featureStyle = styles[0]!;
      expectFeatureDrawStyle(featureStyle, '#0a80a3', 4, 'rgba(213, 238, 245, 0.8)');

      const unselectedStyle = styles[1]!;
      const unselectedImage = unselectedStyle.getImage() as CircleStyle;
      expectVertexStyle(unselectedImage, '#0a80a3', '#ffffff');

      const lastStyle = styles[2]!;
      const lastGeom = lastStyle.getGeometryFunction()(feature) as Point;
      expect(lastGeom.getCoordinates()).toEqual([2, 2]);

      const selectedStyle = styles[3]!;
      const selectedGeom = selectedStyle.getGeometryFunction()(feature);
      expect(selectedGeom).toBeUndefined();
    });

    it('returns draw styles for selected LineString feature with a vertex selected', () => {
      const feature = new Feature({ geometry: new LineString(lineCoords) });
      feature.set(isFeatureSelectedProp, true);
      feature.set(selectedVertexIndexProp, 1);
      const styles = drawStyleFunction(feature, 0) as Style[];
      expect(styles.length).toBe(4);

      const featureStyle = styles[0]!;
      expectFeatureDrawStyle(featureStyle, '#75c3da', 4, 'rgba(213, 238, 245, 0.8)');

      const unselectedStyle = styles[1]!;
      const unselectedImage = unselectedStyle.getImage() as CircleStyle;
      expectVertexStyle(unselectedImage, '#75c3da', '#ffffff');

      const lastStyle = styles[2]!;
      const lastGeom = lastStyle.getGeometryFunction()(feature) as Point;
      expect(lastGeom.getCoordinates()).toEqual([2, 2]);

      const selectedStyle = styles[3]!;
      const selectedImage = selectedStyle.getImage() as CircleStyle;
      expectVertexStyle(selectedImage, '#ffffff', '#0a80a3');
      const selectedGeom = selectedStyle.getGeometryFunction()(feature) as Point;
      expect(selectedGeom).toBeInstanceOf(Point);
      expect(selectedGeom.getCoordinates()).toEqual([1, 1]);
    });

    it('returns draw styles for unselected Polygon feature', () => {
      const coords = [
        [
          [0, 0],
          [1, 1],
          [2, 2],
          [0, 0],
        ],
      ];
      const feature = new Feature({ geometry: new Polygon(coords) });
      feature.set(isFeatureSelectedProp, false);
      const styles = drawStyleFunction(feature, 0) as Style[];
      expect(styles.length).toBe(4);

      const featureStyle = styles[0]!;
      expectFeatureDrawStyle(featureStyle, '#75c3da', 4, 'rgba(213, 238, 245, 0.8)');

      const unselectedStyle = styles[1]!;
      const unselectedGeom = unselectedStyle.getGeometryFunction()(feature) as MultiPoint;
      expect(unselectedGeom).toBeInstanceOf(MultiPoint);
      expect(unselectedGeom.getCoordinates()).toEqual([
        [0, 0],
        [1, 1],
        [2, 2],
      ]);

      const lastStyle = styles[2]!;
      const lastGeom = lastStyle.getGeometryFunction()(feature) as Point;
      expect(lastGeom).toBeInstanceOf(Point);
      expect(lastGeom.getCoordinates()).toEqual([2, 2]);

      const selectedStyle = styles[3]!;
      const selectedGeom = selectedStyle.getGeometryFunction()(feature);
      expect(selectedGeom).toBeUndefined();
    });
  });
});
