import {
  bind,
  body,
  group,
  head,
  html,
  input,
  mainInstance,
  model,
  repeat,
  t,
  title,
} from '@getodk/common/test-utils/xform-dsl/index.ts';
import { describe, expect, it } from 'vitest';
import { stringAnswer } from '../../../scenario/answer/ExpectedStringAnswer.ts';
import { AnswerResult, Scenario } from '../../../scenario/jr/Scenario.ts';
import { ANSWER_CALCULATION_ERROR } from '../../../scenario/jr/validation/ValidateOutcome.ts';

describe('XPath function support: `intersects`', () => {
  const SQUARE =
    '1.0 32.0 0.0 0.0;1.0 32.004 0.0 0.0;1.004 32.004 0.0 0.0;1.004 32.0 0.0 0.0;1.0 32.0 0.0 0.0';
  const BOW_TIE =
    '1.0 32.0 0.0 0.0;1.004 32.004 0.0 0.0;1.0 32.004 0.0 0.0;1.004 32.0 0.0 0.0;1.0 32.0 0.0 0.0';
  const CLOSED_TRACE = '1.0 32.0 0.0 0.0;1.0 32.004 0.0 0.0;1.004 32.002 0.0 0.0;1.0 32.0 0.0 0.0';
  const CONSTRAINT_MESSAGE = 'This shape crosses itself';
  const INTERSECTS_CALCULATION = "if(intersects(/data/shape), 'true', 'false')";

  const initShapeForm = async (defaultShape = '') => {
    return Scenario.init(
      'intersects shape',
      html(
        head(
          title('intersects shape'),
          model(
            mainInstance(
              t('data id="intersects-shape"', t('shape', defaultShape), t('result'), t('reason'))
            ),
            bind('/data/shape')
              .type('geoshape')
              .constraint('not(intersects(.))')
              .withAttribute('jr', 'constraintMsg', CONSTRAINT_MESSAGE),
            bind('/data/result').type('string').calculate(INTERSECTS_CALCULATION),
            bind('/data/reason').type('string').relevant('intersects(/data/shape)')
          )
        ),
        body(input('/data/shape'), input('/data/reason'))
      )
    );
  };

  const initValueForm = async (type: string, value: string) => {
    return Scenario.init(
      'intersects value',
      html(
        head(
          title('intersects value'),
          model(
            mainInstance(t('data id="intersects-value"', t('shape', value), t('result'))),
            bind('/data/shape').type(type),
            bind('/data/result').type('string').calculate(INTERSECTS_CALCULATION)
          )
        ),
        body(input('/data/shape'))
      )
    );
  };

  it('shows the follow-up question only while the shape crosses itself', async () => {
    const scenario = await initShapeForm();
    expect(scenario.getInstanceNode('/data/reason')).toBeNonRelevant();

    scenario.answer('/data/shape', BOW_TIE);
    expect(scenario.getInstanceNode('/data/reason')).toBeRelevant();

    scenario.answer('/data/shape', SQUARE);
    expect(scenario.getInstanceNode('/data/reason')).toBeNonRelevant();
  });

  it('evaluates each repeat instance against its own shape', async () => {
    const scenario = await Scenario.init(
      'intersects repeat',
      html(
        head(
          title('intersects repeat'),
          model(
            mainInstance(
              t(
                'data id="intersects-repeat"',
                t('plots', t('shape', SQUARE), t('result')),
                t('plots', t('shape', BOW_TIE), t('result'))
              )
            ),
            bind('/data/plots/shape').type('geoshape').constraint('not(intersects(.))'),
            bind('/data/plots/result')
              .type('string')
              .calculate("if(intersects(../shape), 'true', 'false')")
          )
        ),
        body(group('/data/plots', repeat('/data/plots', input('/data/plots/shape'))))
      )
    );

    expect(scenario.answerOf('/data/plots[1]/result')).toEqualAnswer(stringAnswer('false'));
    expect(scenario.answerOf('/data/plots[2]/result')).toEqualAnswer(stringAnswer('true'));
    expect(scenario.answerOf('/data/plots[1]/shape')).toHaveValidityStatus(AnswerResult.OK);
    expect(scenario.answerOf('/data/plots[2]/shape')).toHaveValidityStatus(
      AnswerResult.CONSTRAINT_VIOLATED
    );
  });

  describe('constraint', () => {
    it('rejects a shape that crosses itself and accepts it once fixed', async () => {
      const scenario = await initShapeForm();

      const crossing = scenario.answer('/data/shape', BOW_TIE);
      expect(crossing).toHaveValidityStatus(AnswerResult.CONSTRAINT_VIOLATED);
      expect(crossing).toHaveConstraintMessage(CONSTRAINT_MESSAGE);

      expect(scenario.answer('/data/shape', SQUARE)).toHaveValidityStatus(AnswerResult.OK);
    });

    it('rejects a default shape that crosses itself', async () => {
      const scenario = await initShapeForm(BOW_TIE);

      expect(scenario.answerOf('/data/shape')).toHaveValidityStatus(
        AnswerResult.CONSTRAINT_VIOLATED
      );
    });

    it('keeps checking the shape when the submission is edited', async () => {
      const scenario = await initShapeForm(SQUARE);

      const edited = await scenario.editCurrentInstance();

      expect(edited.answerOf('/data/shape')).toEqualAnswer(stringAnswer(SQUARE));
      expect(edited.answerOf('/data/result')).toEqualAnswer(stringAnswer('false'));
      expect(edited.answer('/data/shape', BOW_TIE)).toHaveValidityStatus(
        AnswerResult.CONSTRAINT_VIOLATED
      );
    });
  });

  describe('value types', () => {
    it('is false for a closed geotrace, which the engine stores as empty', async () => {
      const scenario = await initValueForm('geotrace', CLOSED_TRACE);

      expect(scenario.answerOf('/data/shape')).toEqualAnswer(stringAnswer(''));
      expect(scenario.answerOf('/data/result')).toEqualAnswer(stringAnswer('false'));
    });

    it('produces an error when a text value is not a geotrace or geoshape', async () => {
      const scenario = await initValueForm('string', 'blah');

      const validate = scenario.getValidationOutcome();
      expect(validate.failedPrompt).toBe(scenario.indexOf('/data/result'));
      expect(validate.outcome).toBe(ANSWER_CALCULATION_ERROR);
    });
  });
});
