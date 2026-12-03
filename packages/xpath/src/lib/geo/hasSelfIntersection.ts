import { isSamePoint, type Geopoint } from './Geopoint.ts';
import { collectLines } from './Geotrace.ts';
import type { GeotraceLine } from './GeotraceLine.ts';

// 1 or -1 for a turn to either side, 0 when the three points are in a straight line.
const turnDirection = (from: Geopoint, via: Geopoint, to: Geopoint): number => {
  const crossProduct =
    (via.latitude - from.latitude) * (to.longitude - from.longitude) -
    (to.latitude - from.latitude) * (via.longitude - from.longitude);

  return Math.sign(crossProduct);
};

const isBetween = (value: number, oneEnd: number, otherEnd: number) => {
  return value >= Math.min(oneEnd, otherEnd) && value <= Math.max(oneEnd, otherEnd);
};

const isOnSegment = (direction: number, point: Geopoint, segment: GeotraceLine) => {
  return (
    direction === 0 &&
    isBetween(point.latitude, segment.start.latitude, segment.end.latitude) &&
    isBetween(point.longitude, segment.start.longitude, segment.end.longitude)
  );
};

const crossesOrTouches = (first: GeotraceLine, second: GeotraceLine) => {
  const firstStartDirection = turnDirection(first.start, second.start, second.end);
  const firstEndDirection = turnDirection(first.end, second.start, second.end);
  const secondStartDirection = turnDirection(first.start, first.end, second.start);
  const secondEndDirection = turnDirection(first.start, first.end, second.end);
  const crosses =
    firstStartDirection * firstEndDirection < 0 && secondStartDirection * secondEndDirection < 0;

  return (
    crosses ||
    isOnSegment(firstStartDirection, first.start, second) ||
    isOnSegment(firstEndDirection, first.end, second) ||
    isOnSegment(secondStartDirection, second.start, first) ||
    isOnSegment(secondEndDirection, second.end, first)
  );
};

const neighboursOverlap = (earlier: GeotraceLine, later: GeotraceLine) => {
  const earlierStartDirection = turnDirection(earlier.start, later.start, later.end);
  if (isOnSegment(earlierStartDirection, earlier.start, later)) {
    return true;
  }

  const laterEndDirection = turnDirection(earlier.start, earlier.end, later.end);
  return isOnSegment(laterEndDirection, later.end, earlier);
};

const pairIntersects = (
  segments: readonly GeotraceLine[],
  index: number,
  laterIndex: number,
  isClosed: boolean
) => {
  const segment = segments[index]!;
  const later = segments[laterIndex]!;
  if (laterIndex === index + 1) {
    return neighboursOverlap(segment, later);
  }

  const isFirstAndLastSegment = index === 0 && laterIndex === segments.length - 1;
  const meetAtClosingPoint = isClosed && isFirstAndLastSegment;
  return !meetAtClosingPoint && crossesOrTouches(segment, later);
};

export const hasSelfIntersection = (points: readonly Geopoint[]): boolean => {
  const first = points[0];
  const last = points[points.length - 1];
  if (first == null || last == null) {
    return false;
  }

  const segments = collectLines(points).filter((line) => !isSamePoint(line.start, line.end));
  const isClosed = isSamePoint(first, last);

  for (let index = 0; index < segments.length; index++) {
    for (let laterIndex = index + 1; laterIndex < segments.length; laterIndex++) {
      if (pairIntersects(segments, index, laterIndex, isClosed)) {
        return true;
      }
    }
  }

  return false;
};
