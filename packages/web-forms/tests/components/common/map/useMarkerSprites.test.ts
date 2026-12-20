import { useMarkerSprites } from '@getodk/web-forms/components/common/map/useMarkerSprites.ts';
import Feature from 'ol/Feature';
import { Point } from 'ol/geom';
import WebGLVectorLayer from 'ol/layer/WebGLVector';
import VectorSource from 'ol/source/Vector';
import { afterEach, describe, expect, it, vi } from 'vitest';

describe('useMarkerSprites', () => {
  const createPoint = (properties: Record<string, string>) => {
    return new Feature({ geometry: new Point([0, 0]), ...properties });
  };

  const createLayer = () => new WebGLVectorLayer({ source: new VectorSource(), style: {} });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sets a sprite on each styled pin, with a separate saved sprite when the pin has no color', async () => {
    const layer = createLayer();
    const setStyle = vi.spyOn(layer, 'setStyle');
    const getStyle = vi.fn((spriteSheetSrc: string) => ({ 'icon-src': spriteSheetSrc }));
    const markerSprites = useMarkerSprites(layer, getStyle);
    const colorPin = createPoint({ odk_marker_color: '#ff0000', odk_marker_symbol: 'A' });
    const symbolPin = createPoint({ odk_marker_symbol: 'A' });
    const defaultPin = createPoint({});

    [colorPin, symbolPin, defaultPin].forEach((pin) => markerSprites.setPinSprite(pin));
    markerSprites.showNewSprites();

    expect(colorPin.get('odk_sprite_x')).toBe(0);
    expect(colorPin.get('odk_saved_sprite_x')).toBe(0);
    expect(symbolPin.get('odk_sprite_x')).toBe(86);
    expect(symbolPin.get('odk_saved_sprite_x')).toBe(172);
    expect(defaultPin.get('odk_sprite_x')).toBeUndefined();
    await vi.waitFor(() => expect(setStyle).toHaveBeenCalledOnce());
    const spriteSheet = decodeURIComponent(getStyle.mock.calls[0]?.[0] ?? '');
    const pinColors = [...spriteSheet.matchAll(/href="#pin" fill="(#\w+)"/g)].map(([, color]) => {
      return color;
    });
    expect(pinColors).toEqual(['#ff0000', '#0a80a3', '#22c55e']);
  });

  it('removes the sprites from the points when the sprite sheet fails to load', async () => {
    vi.spyOn(HTMLImageElement.prototype, 'decode').mockRejectedValueOnce(new Error());
    const layer = createLayer();
    const setStyle = vi.spyOn(layer, 'setStyle');
    const markerSprites = useMarkerSprites(layer, (spriteSheetSrc) => ({
      'icon-src': spriteSheetSrc,
    }));
    const pin = createPoint({ odk_marker_color: '#ff0000' });
    layer.getSource()?.addFeature(pin);

    markerSprites.setPinSprite(pin);
    markerSprites.showNewSprites();

    await vi.waitFor(() => expect(pin.get('odk_sprite_x')).toBeUndefined());
    expect(setStyle).not.toHaveBeenCalled();
  });

  it('sets no sprite on a point once the sheet has 552 sprites', () => {
    const markerSprites = useMarkerSprites(createLayer(), (spriteSheetSrc) => ({
      'icon-src': spriteSheetSrc,
    }));
    const pins = Array.from({ length: 553 }, (_, index) => {
      return createPoint({ odk_marker_color: `#${index.toString(16).padStart(6, '0')}` });
    });

    pins.forEach((pin) => markerSprites.setPinSprite(pin));

    expect([pins[551]?.get('odk_sprite_x'), pins[551]?.get('odk_sprite_y')]).toEqual([1892, 1932]);
    expect(pins[552]?.get('odk_sprite_x')).toBeUndefined();
  });
});
