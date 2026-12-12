const getDeclaredSize = (svg: SVGSVGElement, attribute: 'height' | 'width'): number | null => {
  if (!svg.hasAttribute(attribute)) {
    return null;
  }

  const svgDimension = svg[attribute].baseVal;
  if (svgDimension.unitType === SVGLength.SVG_LENGTHTYPE_PERCENTAGE || svgDimension.value <= 0) {
    return null;
  }

  return svgDimension.value;
};

const getViewBox = (svg: SVGSVGElement): string | null => {
  const width = getDeclaredSize(svg, 'width');
  const height = getDeclaredSize(svg, 'height');
  if (width != null && height != null) {
    return `0 0 ${width} ${height}`;
  }

  const drawing = svg.getBBox();
  if (drawing.width > 0 && drawing.height > 0) {
    return `${drawing.x} ${drawing.y} ${drawing.width} ${drawing.height}`;
  }

  return null;
};

// The SVG has to be in the page, or the size of its drawing can't be measured.
export const makeResponsive = (svg: SVGSVGElement) => {
  const viewBox = svg.getAttribute('viewBox') ?? getViewBox(svg);
  if (viewBox == null) {
    return;
  }

  svg.setAttribute('viewBox', viewBox);
  svg.removeAttribute('width');
  svg.removeAttribute('height');
};
