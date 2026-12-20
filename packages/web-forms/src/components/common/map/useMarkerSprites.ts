import { STYLE_PROPERTY } from '@getodk/web-forms/components/common/map/geojson-parsers.ts';
import {
  createSpriteSheet,
  DEFAULT_PIN_COLOR,
  drawCircle,
  drawPin,
  getSpritePosition,
  MAX_SPRITES,
  SAVED_PIN_COLOR,
} from '@getodk/web-forms/components/common/map/map-sprite-sheet.ts';
import type Feature from 'ol/Feature';
import type WebGLVectorLayer from 'ol/layer/WebGLVector';
import type VectorSource from 'ol/source/Vector';
import type { FlatStyleLike } from 'ol/style/flat';

export const SPRITE_X_PROPERTY = 'odk_sprite_x';
export const SPRITE_Y_PROPERTY = 'odk_sprite_y';
export const SAVED_SPRITE_X_PROPERTY = 'odk_saved_sprite_x';
export const SAVED_SPRITE_Y_PROPERTY = 'odk_saved_sprite_y';
const SPRITE_PROPERTIES = [
  SPRITE_X_PROPERTY,
  SPRITE_Y_PROPERTY,
  SAVED_SPRITE_X_PROPERTY,
  SAVED_SPRITE_Y_PROPERTY,
];
const SPRITE_SHEET_PROPERTY = 'odk_sprite_sheet';

interface MarkerStyle {
  color?: string;
  symbol?: string;
}

export interface UseMarkerSprites {
  setCircleSprite: (feature: Feature) => void;
  setPinSprite: (feature: Feature) => void;
  showNewSprites: () => void;
}

const loadImage = async (src: string) => {
  const image = new Image();
  // Same as OpenLayers, or the browser loads the image a second time for the layer.
  image.crossOrigin = 'anonymous';
  image.src = src;

  try {
    await image.decode();
    return image;
  } catch {
    return;
  }
};

const removeSprites = (source: VectorSource) => {
  source.forEachFeature((feature) => {
    SPRITE_PROPERTIES.forEach((property) => feature.unset(property, true));
    feature.changed();
  });
};

const getMarkerStyle = (feature: Feature): MarkerStyle => {
  if (feature.getGeometry()?.getType() !== 'Point') {
    return {};
  }

  return {
    color: feature.get(STYLE_PROPERTY.markerColor) as string | undefined,
    symbol: feature.get(STYLE_PROPERTY.markerSymbol) as string | undefined,
  };
};

/**
 * A WebGL layer cannot draw text or change the color of an icon. So every color and symbol of a layer
 * is drawn once in one image, the sprite sheet, and each point stores where its sprite is in that image.
 */
export function useMarkerSprites(
  layer: WebGLVectorLayer,
  getStyle: (spriteSheetSrc: string) => FlatStyleLike
): UseMarkerSprites {
  // Maps each sprite to its place in the sheet, so points that look the same share one sprite.
  const indexBySprite = new Map<string, number>();
  let requestedSpriteSheetSrc: string | undefined;

  const addSprite = (sprite: string) => {
    const index = indexBySprite.get(sprite) ?? indexBySprite.size;
    if (index === MAX_SPRITES) {
      return;
    }

    indexBySprite.set(sprite, index);
    return getSpritePosition(index);
  };

  const setPinSprite = (feature: Feature) => {
    const { color, symbol } = getMarkerStyle(feature);
    if (!color && !symbol) {
      return;
    }

    const position = addSprite(drawPin(color ?? DEFAULT_PIN_COLOR, symbol));
    const savedPosition = addSprite(drawPin(color ?? SAVED_PIN_COLOR, symbol));
    if (!position || !savedPosition) {
      return;
    }

    const [x, y] = position;
    const [savedX, savedY] = savedPosition;
    feature.setProperties(
      {
        [SPRITE_X_PROPERTY]: x,
        [SPRITE_Y_PROPERTY]: y,
        [SAVED_SPRITE_X_PROPERTY]: savedX,
        [SAVED_SPRITE_Y_PROPERTY]: savedY,
      },
      true
    );
  };

  const setCircleSprite = (feature: Feature) => {
    const { color, symbol } = getMarkerStyle(feature);
    if (!color || !symbol) {
      return;
    }

    const position = addSprite(drawCircle(color, symbol));
    if (!position) {
      return;
    }

    const [x, y] = position;
    feature.setProperties({ [SPRITE_X_PROPERTY]: x, [SPRITE_Y_PROPERTY]: y }, true);
  };

  const showSpriteSheet = async (spriteSheetSrc: string) => {
    // OpenLayers does not redraw when an image finishes loading, so it is loaded first.
    // The points with a sprite are not drawn until then.
    const image = await loadImage(spriteSheetSrc);

    const isOutdated = spriteSheetSrc !== requestedSpriteSheetSrc;
    // A disposed layer has no source.
    const source = layer.getSource() as VectorSource | null;
    if (isOutdated || !source) {
      return;
    }

    if (!image) {
      removeSprites(source);
      // Lets the next load of features try the sheet again.
      requestedSpriteSheetSrc = undefined;
      return;
    }

    layer.set(SPRITE_SHEET_PROPERTY, image, true);
    layer.setStyle(getStyle(spriteSheetSrc));
  };

  const showNewSprites = () => {
    if (!indexBySprite.size) {
      return;
    }

    const spriteSheetSrc = createSpriteSheet([...indexBySprite.keys()]);
    if (spriteSheetSrc === requestedSpriteSheetSrc) {
      return;
    }

    requestedSpriteSheetSrc = spriteSheetSrc;
    void showSpriteSheet(spriteSheetSrc);
  };

  return { setCircleSprite, setPinSprite, showNewSprites };
}
