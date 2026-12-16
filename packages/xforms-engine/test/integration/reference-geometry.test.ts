import {
  bind,
  body,
  group,
  head,
  html,
  input,
  instance,
  mainInstance,
  model,
  repeat,
  t,
  title,
} from '@getodk/common/test-utils/xform-dsl/index.ts';
import type { XFormsElement } from '@getodk/common/test-utils/xform-dsl/XFormsElement.ts';
import { assert, describe, expect, it } from 'vitest';
import { Scenario } from '../scenario/jr/Scenario.ts';

describe('Reference geometry', () => {
  const POINT = '1.001 32.001 0.0 0.0';
  const TRACE = '1.002 32.0 0.0 0.0;1.002 32.002 0.0 0.0';
  const SHAPE = '1.004 32.0 0.0 0.0;1.004 32.002 0.0 0.0;1.006 32.002 0.0 0.0;1.004 32.0 0.0 0.0';

  const OTHER_SHAPE =
    '2.004 32.0 0.0 0.0;2.004 32.002 0.0 0.0;2.006 32.002 0.0 0.0;2.004 32.0 0.0 0.0';

  const datasetItem = (name: string, kind: string, geometry: string): XFormsElement => {
    return t('item', t('name', name), t('kind', kind), t('geometry', geometry));
  };

  const itemset = (nodeset: string, valueRef: string): XFormsElement => {
    return t(
      `itemset nodeset="${nodeset}"`,
      t(`value ref="${valueRef}"`),
      t(`label ref="${valueRef}"`)
    );
  };

  const referenceGeometryOf = (scenario: Scenario, reference: string) => {
    const { nodeType, currentState } = scenario.getInstanceNode(reference);

    assert(nodeType === 'input');

    return currentState.referenceGeometry;
  };

  const DATASET_FORM = html(
    head(
      title('Reference geometry'),
      model(
        mainInstance(
          t("data id='reference-geometry'", t('kind'), t('all'), t('filtered'), t('plain'))
        ),
        instance(
          'plots',
          datasetItem('well', 'point', POINT),
          datasetItem('path', 'line', TRACE),
          datasetItem('field', 'area', SHAPE),
          datasetItem('unmapped', 'area', '')
        ),
        bind('/data/kind').type('string'),
        bind('/data/all').type('geoshape'),
        bind('/data/filtered').type('geotrace'),
        bind('/data/plain').type('geopoint')
      )
    ),
    body(
      input('/data/kind'),
      input('/data/all', itemset("instance('plots')/root/item", 'name')),
      input('/data/filtered', itemset("instance('plots')/root/item[kind = /data/kind]", 'name')),
      input('/data/plain')
    )
  );

  const REPEAT_FORM = html(
    head(
      title('Reference geometry'),
      model(
        mainInstance(
          t(
            "data id='reference-geometry'",
            t('plots jr:template=""', t('geometry')),
            t('plots', t('geometry')),
            t('outside')
          )
        ),
        bind('/data/plots/geometry').type('geoshape'),
        bind('/data/outside').type('geoshape')
      )
    ),
    body(
      group(
        '/data/plots',
        repeat(
          '/data/plots',
          input('/data/plots/geometry', itemset("/data/plots[./geometry != '']", 'geometry'))
        )
      ),
      input('/data/outside', itemset("/data/plots[./geometry != '']", 'geometry'))
    )
  );

  it('lists the geometry of every dataset row that has one', async () => {
    const scenario = await Scenario.init('Reference geometry', DATASET_FORM);

    expect(referenceGeometryOf(scenario, '/data/all')).toEqual([POINT, TRACE, SHAPE]);
  });

  it('is null for a question without an itemset', async () => {
    const scenario = await Scenario.init('Reference geometry', DATASET_FORM);

    expect(referenceGeometryOf(scenario, '/data/plain')).toBeNull();
  });

  it('follows the choice filter as the answer it depends on changes', async () => {
    const scenario = await Scenario.init('Reference geometry', DATASET_FORM);
    expect(referenceGeometryOf(scenario, '/data/filtered')).toEqual([]);

    scenario.answer('/data/kind', 'line');
    expect(referenceGeometryOf(scenario, '/data/filtered')).toEqual([TRACE]);

    scenario.answer('/data/kind', 'area');
    expect(referenceGeometryOf(scenario, '/data/filtered')).toEqual([SHAPE]);
  });

  it('follows the repeat as instances are answered, edited, added and removed', async () => {
    const scenario = await Scenario.init('Reference geometry from a repeat', REPEAT_FORM);
    expect(referenceGeometryOf(scenario, '/data/outside')).toEqual([]);

    scenario.answer('/data/plots[1]/geometry', OTHER_SHAPE);
    expect(referenceGeometryOf(scenario, '/data/outside')).toEqual([OTHER_SHAPE]);

    scenario.answer('/data/plots[1]/geometry', SHAPE);
    expect(referenceGeometryOf(scenario, '/data/outside')).toEqual([SHAPE]);

    scenario.createNewRepeat('/data/plots');
    scenario.answer('/data/plots[2]/geometry', OTHER_SHAPE);
    expect(referenceGeometryOf(scenario, '/data/outside')).toEqual([SHAPE, OTHER_SHAPE]);
    expect(referenceGeometryOf(scenario, '/data/plots[2]/geometry')).toEqual([SHAPE, OTHER_SHAPE]);

    scenario.removeRepeat('/data/plots[1]');
    expect(referenceGeometryOf(scenario, '/data/outside')).toEqual([OTHER_SHAPE]);
  });
});
