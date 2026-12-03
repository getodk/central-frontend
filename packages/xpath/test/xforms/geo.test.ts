import { beforeEach, describe, expect, it } from 'vitest';
import type { XFormsTestContext } from '../helpers.ts';
import { createXFormsTestContext } from '../helpers.ts';

describe('geo functions', () => {
  let testContext: XFormsTestContext;

  beforeEach(() => {
    testContext = createXFormsTestContext();
  });

  const SHAPE1 =
    '7.9377 -11.5845 0 0;7.9324 -11.5902 0 0;7.927 -11.5857 0 0;7.925 -11.578 0 0;7.9267 -11.5722 0 0;7.9325 -11.5708 0 0;7.9372 -11.5737 0 0;7.9393 -11.579 0 0;7.9377 -11.5845 0 0';
  const TRACE1 =
    '38.253094215699576 21.756382658677467;38.25021274773806 21.756382658677467;38.25007793942195 21.763892843919166;38.25290886154963 21.763935759263404;38.25146813817506 21.758421137528785';
  const TRACE2 =
    '38.25304740874071 21.75644703234866;38.25308110946615 21.763377860443143;38.25078942453431 21.763399318115262;38.25090738066984 21.756640151397733;38.25197740258244 21.75892539347842';
  const TRACE3 =
    '38.252845204059824 21.763313487426785;38.25303055837213 21.755867675201443;38.25072202094234 21.755803302185086;38.25062091543717 21.76294870700076;38.25183417221606 21.75692982997134';
  const LINE = '7.9377 -11.5845 0 0;7.9324 -11.5902 0 0';
  const SAME = '7.9377 -11.5845 0 0;7.9377 -11.5845 0 0';

  [
    { argument: SHAPE1, expected: { area: 2333220.7737, distance: 5724.3578 } },
    { argument: `  ${SHAPE1}  `, expected: { area: 2333220.7737, distance: 5724.3578 } }, // whitespace should be trimmed
    { argument: TRACE1, expected: { area: 151451.7569, distance: 1800.6887 } },
    { argument: TRACE2, expected: { area: 122754.9414, distance: 1684.6153 } },
    { argument: TRACE3, expected: { area: 93911.4893, distance: 2076.2361 } },
    { argument: LINE, expected: { area: 0.0, distance: 861.9904 } },
    { argument: SAME, expected: { area: 0.0, distance: 0.0 } },
    { argument: '0 0;0 1', expected: { area: 0.0, distance: 111318.845 } },
    { argument: '0 0;0 90', expected: { area: 0.0, distance: 10018696.0519 } },
    { argument: '90 0;90 1', expected: { area: 0.0, distance: 0.0 } },
    { argument: '', expected: { area: 0.0, distance: NaN } },
    { argument: '90 0', expected: { area: 0.0, distance: NaN } }, // single point, no distance
  ].forEach(({ argument, expected }, i) => {
    it(`area("${argument}") works (${i + 1})`, () => {
      testContext.assertNumberRounded(`area("${argument}")`, expected.area, 10 ** 4);
    });

    it(`distance("${argument}") works (${i + 1})`, () => {
      testContext.assertNumberRounded(`distance("${argument}")`, expected.distance, 10 ** 4);
    });
  });

  // Invalid arguments (for both distance/area functions)
  [
    '5000 5000; 5000 5000', // Invalid because points exceed supported degrees
    'a', // Arbitrary string is not a valid point
  ].forEach((invalidArgument) => {
    it(`area("${invalidArgument}") returns 0`, () => {
      testContext.assertNumberValue(`area("${invalidArgument}")`, 0);
    });

    it(`distance("${invalidArgument}") fails`, () => {
      const evaluate = () => testContext.evaluator.evaluateNumber(`distance("${invalidArgument}")`);
      expect(evaluate).toThrow();
    });
  });

  [
    { argument: ['0 1', '0 0'], expected: 111318.845 },
    { argument: ['0 1', '', '0 0'], expected: 111318.845 },
    { argument: ['0 1', '0 0', '0 2'], expected: 333956.5351 },
    { argument: ['0 0', '0 2'], expected: 222637.69 },
    { argument: ['0 0 ', '  0 2'], expected: 222637.69 },
  ].forEach(({ argument, expected }, i) => {
    const expr = argument.map((arg) => `"${arg}"`).join(',');
    it(`distance(${expr}) works (${i + 1})`, () => {
      testContext.assertNumberRounded(`distance(${expr})`, expected, 10 ** 4);
    });
  });

  [['0 1', 'a']].forEach((invalidArgument) => {
    const expr = invalidArgument.map((arg) => `"${arg}"`).join(',');
    it(`distance(${expr}) fails`, () => {
      const evaluate = () => testContext.evaluator.evaluateNumber(`distance(${expr})`);
      expect(evaluate).toThrow();
    });
  });

  describe('area and distance with nodes', () => {
    beforeEach(() => {
      testContext = createXFormsTestContext(`
        <root>
          <div id="FunctionArea1">
            <div>7.9377 -11.5845 0 0</div>
            <div>7.9324 -11.5902 0 0</div>
            <div>7.927 -11.5857 0 0</div>
            <div>7.925 -11.578 0 0</div>
            <div>7.9267 -11.5722 0 0</div>
            <div>7.9325 -11.5708 0 0</div>
            <div>7.9372 -11.5737 0 0</div>
            <div>7.9393 -11.579 0 0</div>
            <div>7.9377 -11.5845 0 0</div>
          </div>
          <div id="FunctionArea2">
            <div>38.25304740874071 21.75644703234866</div>
            <div>38.25308110946615 21.763377860443143</div>
            <div>38.25078942453431 21.763399318115262</div>
            <div>38.25090738066984 21.756640151397733</div>
            <div>38.25197740258244 21.75892539347842</div>
          </div>
          <div id="FunctionArea3">
            <div>38.252845204059824 21.763313487426785</div>
            <div>38.25303055837213 21.755867675201443</div>
            <div>38.25072202094234 21.755803302185086</div>
            <div>38.25062091543717 21.76294870700076</div>
            <div>38.25183417221606 21.75692982997134</div>
          </div>
          <div id="FunctionArea4">7.9377 -11.5845 0 0;7.9324 -11.5902 0 0;7.927 -11.5857 0 0;7.925 -11.578 0 0;7.9267 -11.5722 0 0;7.9325 -11.5708 0 0;7.9372 -11.5737 0 0;7.9393 -11.579 0 0;7.9377 -11.5845 0 0</div>
        </root>`);
    });

    [
      {
        id: 'FunctionArea1',
        argument: './*',
        expected: { area: 2333220.7737033986, distance: 5724.357765366115 },
      },
      {
        id: 'FunctionArea4',
        argument: '.',
        expected: { area: 2333220.7737033986, distance: 5724.357765366115 },
      },
      {
        id: 'FunctionArea2',
        argument: './*',
        expected: { area: 122754.94136148645, distance: 1684.6153014069914 },
      },
      {
        id: 'FunctionArea3',
        argument: './*',
        expected: { area: 93911.48930565755, distance: 2076.236146373171 },
      },
    ].forEach(({ id, argument, expected }, i) => {
      it(`area(${argument}) works (${i + 1})`, () => {
        const contextNode = testContext.document.getElementById(id);

        testContext.assertNumberValue(`area(${argument})`, expected.area, {
          contextNode,
        });
      });

      it(`distance(${argument}) works (${i + 1})`, () => {
        const contextNode = testContext.document.getElementById(id);

        testContext.assertNumberValue(`distance(${argument})`, expected.distance, {
          contextNode,
        });
      });
    });
  });

  [{ expression: 'area()' }, { expression: 'distance()' }].forEach(({ expression }) => {
    it.fails(`throws error when no parameters are provided in expression ${expression}`, () => {
      testContext.evaluate(expression);
    });
  });

  describe('geofence', () => {
    const UNIT_CUBE = '0 0 0 0;0 1 0 0;1 1 0 0;1 0 0 0;0 0 0 0';

    const createContext = (point: string) => {
      return createXFormsTestContext(`
				<root>
					<point>${point}</point>
					<area>${UNIT_CUBE}</area>
				</root>
			`);
    };

    [
      { expression: '0.5 0.5 0 0', expected: true }, // inside
      { expression: '-1 0.5 0 0', expected: false }, // outside left
      { expression: '2 0.5 0 0', expected: false }, // outside right
      { expression: '0.5 2 0 0', expected: false }, // outside above
      { expression: '0.5 -1 0 0', expected: false }, // outside below
      { expression: '-1 0 0 0', expected: false }, // outside co-linear w/ bottom edge
      { expression: '-1 1 0 0', expected: false }, // outside co-linear w/ top edge
      { expression: '0 -1 0 0', expected: false }, // outside below vertex ("...They were carefully chosen to make the program work correctly when the point is vertically below a vertex.")
    ].forEach(({ expression, expected }) => {
      it(`${expression} is ${expected ? 'inside' : 'outside'} of unit cube`, () => {
        testContext = createContext(expression);
        testContext.assertBooleanValue(`geofence("${expression}", "${UNIT_CUBE}")`, expected);
        testContext.assertBooleanValue(`geofence("${expression}", /root/area)`, expected);
        testContext.assertBooleanValue(`geofence(/root/point, /root/area)`, expected);
      });
    });

    it('returns false when path evals to empty', () => {
      testContext = createContext('');
      testContext.assertBooleanValue('geofence(/root/point, /root/area)', false);
    });

    it('returns false when second parameter is empty', () => {
      testContext.assertBooleanValue('geofence("0 0 0 0", "")', false);
    });

    it('returns false when second parameter is not valid trace', () => {
      testContext.assertBooleanValue('geofence("0 0 0 0", "abc")', false);
    });

    it('returns false when second parameter is not a closed shape', () => {
      testContext.assertBooleanValue(
        'geofence("0 0 0 0", "0 0 0 0;0 1 0 0;1 1 0 0;1 0 0 0;2 0 0 0")',
        false
      );
    });

    it.fails('throws error when no parameters are provided', () => {
      testContext.evaluate('geofence()');
    });

    it.fails('throws error when only one parameter provided', () => {
      testContext.evaluate('geofence("")');
    });
  });

  describe('intersects', () => {
    const reversePath = (path: string) => path.split(';').reverse().join(';');

    [
      { name: 'square', path: '0 0;0 4;4 4;4 0;0 0', expected: false },
      { name: 'bow-tie', path: '0 0;4 4;0 4;4 0;0 0', expected: true },
      { name: 'corner placed on another edge', path: '0 0;0 4;4 4;0 2;4 0;0 0', expected: true },
      { name: 'same point twice in a row', path: '0 0;0 4;0 4;4 4;4 0;0 0', expected: false },
      { name: 'two-point shape', path: '0 0;4 4;0 0', expected: true },
      {
        name: 'field boundary with GPS values',
        path: '7.9377123 -11.5845456;7.9324789 -11.5902123;7.9270456 -11.5857789;7.9250123 -11.5780456;7.9377123 -11.5845456',
        expected: false,
      },
      {
        name: 'field boundary with corners in a crossing order',
        path: '7.9377123 -11.5845456;7.9250123 -11.5780456;7.9324789 -11.5902123;7.9270456 -11.5857789;7.9377123 -11.5845456',
        expected: true,
      },
      { name: 'two points', path: '0 0;0 4', expected: false },
      { name: 'zigzag path', path: '0 0;2 2;0 4;2 6', expected: false },
      { name: 'path that crosses itself', path: '1 1;1 3;2 3;2 2;0 2', expected: true },
      { name: 'path that walks back along itself', path: '0 0;0 4;0 2', expected: true },
      { name: 'path that ends on an earlier segment', path: '0 0;0 4;2 4;2 2;0 2', expected: true },
      {
        name: 'straight path with a detour, heading east',
        path: '0 0;0 2;1 3;0 4;0 6',
        expected: false,
      },
      {
        name: 'straight path with a detour, heading north',
        path: '0 0;2 0;3 1;4 0;6 0',
        expected: false,
      },
    ].forEach(({ name, path, expected }) => {
      it(`is ${expected} for a ${name}`, () => {
        testContext = createXFormsTestContext(`<root><path>${path}</path></root>`);

        testContext.assertBooleanValue(`intersects("${path}")`, expected);
        testContext.assertBooleanValue('intersects(/root/path)', expected);
        testContext.assertBooleanValue(`intersects("${reversePath(path)}")`, expected);
      });
    });

    [
      { name: 'a single point', value: '1 1 0 0', expected: false },
      {
        name: 'a space after each semicolon',
        value: '1 1 0 0; 1 3 0 0; 2 3 0 0; 2 2 0 0; 0 2 0 0',
        expected: true,
      },
      {
        name: 'altitude and accuracy',
        value: '1 1 100 5;1 3 200 5;2 3 300 5;2 2 400 5;0 2 500 5',
        expected: true,
      },
      { name: 'a trailing semicolon', value: '1 1;1 3;2 3;2 2;0 2;', expected: true },
    ].forEach(({ name, value, expected }) => {
      it(`is ${expected} for a value with ${name}`, () => {
        testContext.assertBooleanValue(`intersects("${value}")`, expected);
      });
    });

    it('fails for a value with coordinates that are not numbers', () => {
      const evaluate = () => testContext.evaluator.evaluateBoolean('intersects("1 1;foo bar;2 2")');

      expect(evaluate).toThrow(
        'The function "intersects" received a value that does not represent GPS coordinates'
      );
    });

    it('is false for a nearly straight path', () => {
      testContext.assertBooleanValue('intersects("45 90;43.666666666666664 87.2;46 92.1")', false);
    });

    it('is false for an empty node', () => {
      testContext = createXFormsTestContext('<root><path/></root>');

      testContext.assertBooleanValue('intersects(/root/path)', false);
    });

    it('uses the first node when the reference matches several', () => {
      testContext = createXFormsTestContext(`
        <root>
          <path>0 0;0 4;4 4;4 0;0 0</path>
          <path>0 0;4 4;0 4;4 0;0 0</path>
        </root>
      `);

      testContext.assertBooleanValue('intersects(/root/path)', false);
    });

    it('fails without arguments', () => {
      const evaluate = () => testContext.evaluator.evaluateBoolean('intersects()');

      expect(evaluate).toThrow(
        "Function 'intersects' requires a minimum of 1 parameters but was called with 0"
      );
    });

    it('fails with two arguments', () => {
      const evaluate = () => testContext.evaluator.evaluateBoolean('intersects("1 1", "2 2")');

      expect(evaluate).toThrow(
        "Function 'intersects' has a maximum of 1 parameters but was called with 2"
      );
    });
  });
});
