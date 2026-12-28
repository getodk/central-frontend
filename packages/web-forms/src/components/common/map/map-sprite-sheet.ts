import markerShapes from '@getodk/web-forms/assets/images/map-marker-shapes.svg?raw';
import { asArray, rgbaToLcha } from 'ol/color';

export const SPRITE_WIDTH = 86;
export const SPRITE_HEIGHT = 84;
const COLUMNS = 23;
// A sheet with more sprites can be too big for a phone to draw, and its points show as black squares.
export const MAX_SPRITES = 552;

export const DEFAULT_PIN_COLOR = '#0a80a3'; // odk-blue-600
export const SAVED_PIN_COLOR = '#22c55e';
const LIGHT_SYMBOL_COLOR = '#ffffff';
const DARK_SYMBOL_COLOR = '#000000';
// A marker color darker than this gets a white symbol, so the symbol stays readable.
const DARK_LIGHTNESS_LIMIT = 76;

const SPRITE_CENTER_X = SPRITE_WIDTH / 2;
// The middle of the round head of the pin.
const PIN_SYMBOL_Y = 32;
const CIRCLE_SYMBOL_Y = SPRITE_HEIGHT / 2;
const SYMBOL_FONT_SIZE = 34;
// Centers the symbol vertically.
const SYMBOL_OFFSET_Y = '0.35em';

export type SpritePosition = readonly [x: number, y: number];

const isDarkColor = (color: string) => {
  const [lightness = 0] = rgbaToLcha(asArray(color));
  return lightness < DARK_LIGHTNESS_LIMIT;
};

const drawSymbol = (symbol: string, backgroundColor: string, y: number) => {
  const color = isDarkColor(backgroundColor) ? LIGHT_SYMBOL_COLOR : DARK_SYMBOL_COLOR;
  return `<text x="${SPRITE_CENTER_X}" y="${y}" dy="${SYMBOL_OFFSET_Y}" text-anchor="middle" font-family="Roboto, Arial, sans-serif" font-weight="bold" font-size="${SYMBOL_FONT_SIZE}" fill="${color}">${symbol}</text>`;
};

export const drawPin = (color: string, symbol?: string) => {
  if (symbol) {
    const text = drawSymbol(symbol, color, PIN_SYMBOL_Y);
    return `<use href="#pin" fill="${color}" filter="url(#pin-shadow)"/>${text}`;
  }

  return `<use href="#pin-with-hole" fill="${color}" filter="url(#pin-shadow)"/><use href="#pin-hole"/>`;
};

export const drawCircle = (color: string, symbol: string) => {
  const text = drawSymbol(symbol, color, CIRCLE_SYMBOL_Y);
  return `<use href="#circle-border"/><use href="#circle" fill="${color}"/>${text}`;
};

export const getSpritePosition = (index: number): SpritePosition => {
  const x = (index % COLUMNS) * SPRITE_WIDTH;
  const y = Math.floor(index / COLUMNS) * SPRITE_HEIGHT;
  return [x, y];
};

/**
 * Returns one image with all the sprites.
 */
export const createSpriteSheet = (sprites: string[]) => {
  const width = Math.min(sprites.length, COLUMNS) * SPRITE_WIDTH;
  const height = Math.ceil(sprites.length / COLUMNS) * SPRITE_HEIGHT;

  // Keeps a wide symbol inside its own sprite.
  const clip = `<clipPath id="sprite-clip"><rect width="${SPRITE_WIDTH}" height="${SPRITE_HEIGHT}"/></clipPath>`;
  const placedSprites = sprites.map((sprite, index) => {
    const [x, y] = getSpritePosition(index);
    return `<g transform="translate(${x} ${y})" clip-path="url(#sprite-clip)">${sprite}</g>`;
  });

  // The viewBox lets the browser draw the image sharp at any size.
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    markerShapes +
    clip +
    placedSprites.join('') +
    '</svg>';

  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
};

/**
 * Returns the image of a pin with no symbol, used when a point has no style.
 */
export const createPinImage = (color: string) => createSpriteSheet([drawPin(color)]);
