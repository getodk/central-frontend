import type { Accessor } from 'solid-js';
import { createMemo } from 'solid-js';
import type {
  MapStyleName,
  MapStyleProperty,
  ReferenceGeometryItem,
} from '../../client/InputNode.ts';
import type { EvaluationContext } from '../../instance/internal-api/EvaluationContext.ts';
import type { EngineXPathNode } from '../../integration/xpath/adapter/kind.ts';
import type { InputControlDefinition } from '../../parse/body/control/InputControlDefinition.ts';
import type { ItemsetDefinition } from '../../parse/body/control/ItemsetDefinition.ts';
import { createCycleGuardedItemNodes } from './createItemCollection.ts';

interface ReferenceGeometryControl extends EvaluationContext {
  readonly definition: {
    readonly bodyElement: InputControlDefinition;
  };
}

const GEOMETRY_EXPRESSION = 'geometry';
const STYLE_EXPRESSIONS: readonly MapStyleName[] = [
  'marker-color',
  'marker-symbol',
  'stroke',
  'stroke-width',
  'fill',
];

const readValue = (
  control: ReferenceGeometryControl,
  contextNode: EngineXPathNode,
  expression: string
) => {
  return control.evaluator.evaluateString(expression, { contextNode }).value ?? '';
};

const readStyleProperties = (
  control: ReferenceGeometryControl,
  contextNode: EngineXPathNode
): readonly MapStyleProperty[] => {
  return STYLE_EXPRESSIONS.map((name): MapStyleProperty => {
    return [name, readValue(control, contextNode, name)];
  }).filter(([, value]) => value !== '');
};

const readItems = (
  control: ReferenceGeometryControl,
  itemNodes: readonly EngineXPathNode[]
): readonly ReferenceGeometryItem[] => {
  const items: ReferenceGeometryItem[] = [];
  for (const contextNode of itemNodes) {
    const geometry = readValue(control, contextNode, GEOMETRY_EXPRESSION);
    if (geometry.trim() === '') {
      continue;
    }

    items.push({ geometry, properties: readStyleProperties(control, contextNode) });
  }

  return items;
};

const isSameItemList = (
  previous: readonly ReferenceGeometryItem[],
  current: readonly ReferenceGeometryItem[]
) => {
  if (previous.length !== current.length) {
    return false;
  }

  return previous.every((item, index) => {
    const other = current[index];
    if (item.geometry !== other?.geometry || item.properties.length !== other.properties.length) {
      return false;
    }

    return item.properties.every(([name, value], propertyIndex) => {
      const [otherName, otherValue] = other.properties[propertyIndex] ?? [];
      return name === otherName && value === otherValue;
    });
  });
};

const createItemList = (
  control: ReferenceGeometryControl,
  itemset: ItemsetDefinition
): Accessor<readonly ReferenceGeometryItem[]> => {
  const itemNodes = createCycleGuardedItemNodes(control, itemset);

  return createMemo(() => readItems(control, itemNodes()), undefined, { equals: isSameItemList });
};

/**
 * Creates a reactive list with the geometry and the map style properties of every item in the itemset of an input.
 * Items without a geometry are left out.
 */
export const createReferenceGeometry = (
  control: ReferenceGeometryControl
): Accessor<readonly ReferenceGeometryItem[] | null> => {
  const { itemset } = control.definition.bodyElement;
  if (itemset == null) {
    return () => null;
  }

  return control.scope.runTask(() => createItemList(control, itemset));
};
