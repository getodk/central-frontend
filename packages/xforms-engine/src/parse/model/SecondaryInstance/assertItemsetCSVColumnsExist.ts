import { ErrorProductionDesignPendingError } from '../../../error/ErrorProductionDesignPendingError.ts';
import type { BodyDefinition, BodyElementDefinitionArray } from '../../body/BodyDefinition.ts';
import type { ItemsetDefinition } from '../../body/control/ItemsetDefinition.ts';
import {
  getInstancePathReference,
  getUnprefixedNameExpression,
} from '../../xpath/semantic-analysis.ts';
import type { SecondaryInstancesDefinition } from './SecondaryInstancesDefinition.ts';

const CSV_ROWS_PATH = 'root/item';

const collectItemsets = (elements: BodyElementDefinitionArray): ItemsetDefinition[] => {
  return elements.flatMap((element) => {
    if ('children' in element) {
      return collectItemsets(element.children);
    }
    if ('itemset' in element && element.itemset != null) {
      return [element.itemset];
    }
    return [];
  });
};

const getRowsInstanceId = (itemset: ItemsetDefinition): string | null => {
  const reference = getInstancePathReference(itemset.nodes.expression);
  if (reference?.stepNames.join('/') !== CSV_ROWS_PATH) {
    return null;
  }
  return reference.instanceId;
};

const getFirstRowColumnNames = (
  secondaryInstances: SecondaryInstancesDefinition,
  instanceId: string
): string[] | null => {
  const firstRow = secondaryInstances.get(instanceId)?.childElements[0]?.childElements[0];
  return firstRow?.childElements.map((column) => column.qualifiedName.localName) ?? null;
};

const getReferencedColumnNames = (itemset: ItemsetDefinition): string[] => {
  const labelReferences = itemset.label?.chunks.map((chunk) => chunk.expression) ?? [];
  return [itemset.value.expression, ...labelReferences]
    .map((reference) => getUnprefixedNameExpression(reference))
    .filter((name) => name != null);
};

const assertItemsetColumnsExist = (
  secondaryInstances: SecondaryInstancesDefinition,
  itemset: ItemsetDefinition
) => {
  const instanceId = getRowsInstanceId(itemset);
  if (instanceId == null) {
    return;
  }

  const resourceURL = secondaryInstances.csvResourceURLs.get(instanceId);
  const columnNames = getFirstRowColumnNames(secondaryInstances, instanceId);
  if (resourceURL == null || columnNames == null) {
    return;
  }

  const missingName = getReferencedColumnNames(itemset).find((name) => !columnNames.includes(name));
  if (missingName != null) {
    throw new ErrorProductionDesignPendingError(
      `Column "${missingName}" used by ${itemset.parent.reference} not found in ${resourceURL.href}`
    );
  }
};

export const assertItemsetCSVColumnsExist = (
  body: BodyDefinition,
  secondaryInstances: SecondaryInstancesDefinition
) => {
  const itemsets = collectItemsets(body.elements);
  itemsets.forEach((itemset) => assertItemsetColumnsExist(secondaryInstances, itemset));
};
