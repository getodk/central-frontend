import { imageMapSvg } from '@getodk/web-forms/lib/format/purify.ts';
import { describe, expect, it } from 'vitest';

describe('imageMapSvg', () => {
  const SVG = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="200" height="100">
  <defs><linearGradient id="gradient"><stop offset="0" stop-color="#0000ff"></stop></linearGradient></defs>
  <style>.region { stroke: #000000; }</style><script>window.imageMapScriptRan = true;</script>
  <rect id="head" class="region" width="100" height="100" fill="url(#gradient)" style="opacity: 0.5" onclick="window.imageMapScriptRan = true" data-odk-selected=""></rect>
  <a href="https://example.invalid"><rect id="linked" width="1" height="1"></rect></a>
  <rect id="animated" width="1" height="1"><set attributeName="fill" to="#ff0000"></set></rect><foreignObject width="1" height="1"><iframe xmlns="http://www.w3.org/1999/xhtml" src="https://example.invalid"></iframe></foreignObject>
  <use id="copy" xlink:href="#head"></use>
</svg>`;

  const SANITIZED_SVG = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="200" height="100">
  <defs><linearGradient id="gradient"><stop offset="0" stop-color="#0000ff"></stop></linearGradient></defs>
  <style>.region { stroke: #000000; }</style>
  <rect id="head" class="region" width="100" height="100" fill="url(#gradient)" style="opacity: 0.5"></rect>
  <rect id="linked" width="1" height="1"></rect>
  <rect id="animated" width="1" height="1"></rect>
  <use id="copy" xlink:href="#head"></use>
</svg>`;

  it('returns the SVG without its unsafe parts when it is sanitized', () => {
    expect(imageMapSvg(SVG)!.outerHTML).toBe(SANITIZED_SVG);
  });

  it.each([
    '<image href="https://example.invalid/a.png"></image>',
    '<image xlink:href="//example.invalid/a.png"></image>',
    '<rect style="fill: url(https://example.invalid/a.svg#a)"></rect>',
    '<style>@import "https://example.invalid/a.css";</style>',
  ])('removes the external address when the SVG has %s', (content) => {
    expect(imageMapSvg(`<svg>${content}</svg>`)!.outerHTML).not.toContain('//example.invalid');
  });

  it('keeps the pictures embedded in the SVG', () => {
    const svg = '<svg><image href="data:image/png;base64,iVBO//8AAA=="></image></svg>';
    expect(imageMapSvg(svg)!.outerHTML).toBe(svg);
  });

  it('returns null when the file is not an SVG', () => {
    expect(imageMapSvg('not an image')).toBeNull();
  });
});
