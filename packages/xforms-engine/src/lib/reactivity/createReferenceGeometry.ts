import type { Accessor } from 'solid-js';
import { createMemo } from 'solid-js';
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

const readGeometries = (
  control: ReferenceGeometryControl,
  itemNodes: readonly EngineXPathNode[]
): readonly string[] => {
  return itemNodes
    .map((contextNode) => {
      return control.evaluator.evaluateString(GEOMETRY_EXPRESSION, { contextNode }).value ?? '';
    })
    .filter((geometry) => geometry.trim() !== '');
};

const createGeometryList = (
  control: ReferenceGeometryControl,
  itemset: ItemsetDefinition
): Accessor<readonly string[]> => {
  const itemNodes = createCycleGuardedItemNodes(control, itemset);

  return createMemo(() => readGeometries(control, itemNodes()), undefined, {
    equals: (previous, current) => {
      return (
        previous.length === current.length &&
        previous.every((geometry, index) => geometry === current[index])
      );
    },
  });
};

/**
 * Creates a reactive list with the geometry of every item in the itemset of an input.
 * Items without a geometry are left out.
 */
export const createReferenceGeometry = (
  control: ReferenceGeometryControl
): Accessor<readonly string[] | null> => {
  const { itemset } = control.definition.bodyElement;
  if (itemset == null) {
    return () => null;
  }

  return control.scope.runTask(() => createGeometryList(control, itemset));
};
