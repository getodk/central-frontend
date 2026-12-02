import { UnreachableError } from '@getodk/common/lib/error/UnreachableError.ts';
import type { CollectionValues } from '@getodk/common/types/collections/CollectionValues.ts';
import { expressionParser } from '@getodk/xpath/expressionParser.js';
import type {
  AbsoluteLocationPathNode,
  AnySyntaxNode,
  ArgumentNode,
  FilterExprNode,
  FilterPathExprNode,
  FunctionCallNode,
  FunctionNameNode,
  LocalPartNode,
  NumberNode,
  PrefixNode,
  RelativeLocationPathNode,
  StringLiteralNode,
} from '@getodk/xpath/static/grammar/SyntaxNode.js';
import type { AnySyntaxType } from '@getodk/xpath/static/grammar/type-names.js';
import {
  collectTypedNodes,
  findTypedPrincipalExpressionNode,
  isCompleteSubExpression,
  type TypedSyntaxNode,
} from './syntax-traversal.ts';

// prettier-ignore
type LocalNameLiteral<LocalName extends string> =
	| LocalName
	| `${string}:${LocalName}`;

interface LocalNamedFunctionNameNode<LocalName extends string> extends FunctionNameNode {
  readonly text: LocalNameLiteral<LocalName>;
}

// prettier-ignore
type LocalNamedFunctionCallLiteral<
	LocalName extends string
> = `${LocalNameLiteral<LocalName>}(${string})`;

interface LocalNamedFunctionCallNode<LocalName extends string> extends FunctionCallNode {
  readonly children: readonly [
    name: LocalNamedFunctionNameNode<LocalName>,
    ...arguments: ArgumentNode[],
  ];
  readonly text: LocalNamedFunctionCallLiteral<LocalName>;
}

const isCallToLocalNamedFunction = <LocalName extends string>(
  syntaxNode: FunctionCallNode,
  localName: LocalName
): syntaxNode is LocalNamedFunctionCallNode<LocalName> => {
  const [functionNameNode] = syntaxNode.children;
  const [localNameNode] = collectTypedNodes(['local_part', 'unprefixed_name'], functionNameNode);

  return localNameNode?.text === localName;
};

const ANY_ARGUMENT_TYPE = Symbol('ANY_ARGUMENT_TYPE');
type AnyArgumentType = typeof ANY_ARGUMENT_TYPE;

type ArgumentFilter = AnyArgumentType | readonly [AnySyntaxType, ...AnySyntaxType[]];

const hasCallSignature = (
  syntaxNode: FunctionCallNode,
  expected: readonly ArgumentFilter[]
): boolean => {
  const [, ...argumentNodes] = syntaxNode.children;

  if (argumentNodes.length === 0 && expected.length === 0) {
    return true;
  }

  if (argumentNodes.length > expected.length) {
    return false;
  }

  return expected.every((filter, i) => {
    const argumentNode = argumentNodes[i];

    if (argumentNode == null) {
      return false;
    }

    if (filter === ANY_ARGUMENT_TYPE) {
      return true;
    }

    const [firstMatch] = collectTypedNodes(filter, argumentNode);

    return firstMatch != null && isCompleteSubExpression(argumentNode, firstMatch);
  });
};

const isTranslationFunctionCall = (syntaxNode: FunctionCallNode): boolean => {
  return (
    isCallToLocalNamedFunction(syntaxNode, 'itext') &&
    hasCallSignature(syntaxNode, [
      // We don't need to check the argument type here, just its presence. We'd
      // originally checked for arguments we presume could produce a string.
      // Giving it a little more thought, it was clear that applies to any
      // conceivable argument, because anything can be cast to a string in XPath
      // semantics.
      ANY_ARGUMENT_TYPE,
    ])
  );
};

export type TranslationExpression = LocalNamedFunctionCallLiteral<'itext'>;

const findFunctionPrincipalExpressionNode = (
  expression: string
): TypedSyntaxNode<'function_call'> | null => {
  let result;
  try {
    result = expressionParser.parse(expression);
  } catch {
    return null;
  }

  const functionCallNode = findTypedPrincipalExpressionNode(['function_call'], result.rootNode);
  if (functionCallNode == null) {
    return null;
  }

  return functionCallNode;
};

/**
 * Determines if an arbitrary XPath expression is (in whole) a translation
 * expression (i.e. a call to `jr:itext`).
 *
 * @todo We may also want a companion function: `hasTranslationExpression`,
 * which could be used for `<label ref>`/`<hint ref>` or anywhere else that an
 * arbitrary expression may call `jr:itext`.
 */
export const isTranslationExpression = (
  expression: string
): expression is TranslationExpression => {
  const functionCallNode = findFunctionPrincipalExpressionNode(expression);
  if (!functionCallNode) {
    return false;
  }
  return isTranslationFunctionCall(functionCallNode);
};

export const getTranslationExpression = (expression: string): string | null => {
  const functionCallNode = findFunctionPrincipalExpressionNode(expression);
  if (!functionCallNode) {
    return null;
  }

  if (!isTranslationFunctionCall(functionCallNode)) {
    return null;
  }

  const arg = functionCallNode.children.find((child) => child.type === 'argument');
  if (!arg) {
    return null;
  }

  return arg.text;
};

const isCurrentFunctionCall = (syntaxNode: FunctionCallNode): boolean => {
  return isCallToLocalNamedFunction(syntaxNode, 'current') && hasCallSignature(syntaxNode, []);
};

/**
 * Predicate to determine if a FilterPathExpr (as currently produced by
 * `tree-sitter-xpath`) is one of:
 *
 * - `current()`
 * - `current()/...` (where `...` represents additional steps)
 * - `current()//...` (^)
 *
 * @todo XPath grammar technically also allows for FilterExpr[Predicate],
 * and our `tree-sitter-xpath` grammar/parser also allow for this. But
 * `@getodk/xpath` types do not currently acknowledge this possibility.
 */
export const isCurrentPath = (syntaxNode: FilterPathExprNode): boolean => {
  const [filterExprNode] = syntaxNode.children;
  const [anyExprNode] = filterExprNode.children;

  return anyExprNode.type === 'function_call' && isCurrentFunctionCall(anyExprNode);
};

const isInstanceFunctionCall = (syntaxNode: FunctionCallNode): boolean => {
  return (
    isCallToLocalNamedFunction(syntaxNode, 'instance') &&
    hasCallSignature(syntaxNode, [
      // Specified as `instance("id")`, but do we really care about the argument's
      // type here?
      ['argument'],
    ])
  );
};

/**
 * Predicate to determine if a FilterPathExpr (as currently produced by
 * `tree-sitter-xpath`) is one of:
 *
 * - `instance("id")`
 * - `instance("id")/...` (where `...` represents additional steps)
 * - `instance("id")//...` (^)
 *
 * @todo XPath grammar technically also allows for FilterExpr[Predicate],
 * and our `tree-sitter-xpath` grammar/parser also allow for this. But
 * `@getodk/xpath` types do not currently acknowledge this possibility.
 */
const isInstancePath = (syntaxNode: FilterPathExprNode): boolean => {
  const [filterExprNode] = syntaxNode.children;
  const [anyExprNode] = filterExprNode.children;

  return anyExprNode.type === 'function_call' && isInstanceFunctionCall(anyExprNode);
};

/**
 * Determines whether a given [sub-]expression:
 *
 * - Begins with FilterExpr syntax
 * - Has any syntactic indication that the expression will produce a node-set
 *
 * This is a last/best effort means to identify aspects of XPath syntax which
 * should be treated as a node-set expression, but isn't currently handled by
 * more explicit checks like {@link isCurrentPath} and {@link isInstancePath}.
 */
const isArbitraryFilterPath = (syntaxNode: FilterPathExprNode): boolean => {
  const [filterExprNode, ...steps] = syntaxNode.children;
  const [anyExprNode, ...predicates] = filterExprNode.children;

  /**
   * @todo This is an oversight in the **types** for {@link FilterExprNode}! The
   * `@getodk/tree-sitter-xpath` parser (correctly) parses predicates following
   * a FilterExpr. This case was missed when defining the static types in
   * `@getodk/xpath`.
   *
   * Addressing this oversight would also imply addressing the oversight in the
   * `xpath` runtime.
   *
   * To reviewer: I caught this issue in previous iterations on this set of
   * changes. I have tests and a fix stashed, and I'd be happy to bring it into
   * scope if preferred.
   *
   * When fixed, this `satisfies` check will fail. In either case, the below
   * check will work for our semantic analysis and path resolution purproses.
   */
  predicates satisfies readonly [];

  return anyExprNode.type === 'function_call' && (steps.length > 0 || predicates.length > 0);
};

declare const FILTER_PATH_NODE: unique symbol;

/**
 * Used to narrow types where a SyntaxNode with type 'filter_path_expr' is not
 * **known to produce** a node-set result.
 *
 * This addresses some awkwardness in the XPath grammar (and our implementation
 * parsing it) where FilterExpr _may be_ a FunctionCall, and one of the
 * following _may also be true_:
 *
 * - The function call is known by name to produce a node-set result, **OR**
 *
 * - The function call is followed by one or more Steps (or the Step-like '//'
 *   shorthand), which must produce a node-set **OR**
 *
 * - The function call is followed by one or more Predicates, which must produce
 *   a node-set
 *
 * Any other FilterExpr (and thus our containing synthetic 'filter_path_expr'
 * SyntaxNode) is treated as a non-path [sub-]expression, excluding it from
 * analysis as such (and any downstream logic such as nodeset resolution).
 */
export interface FilterPathNode extends FilterPathExprNode {
  readonly [FILTER_PATH_NODE]: true;
}

/**
 * Determines whether a given expression beginning with a FilterExpr is known to
 * produce a node-set result. Used in downstream dependency analysis, as well as
 * path resolution.
 */
export const isNodeSetFilterPathExpression = (
  syntaxNode: FilterPathExprNode
): syntaxNode is FilterPathNode => {
  return (
    isCurrentPath(syntaxNode) || isInstancePath(syntaxNode) || isArbitraryFilterPath(syntaxNode)
  );
};

export type PathExpressionNode =
  | AbsoluteLocationPathNode
  | FilterPathNode
  | RelativeLocationPathNode;

const isPathExpression = (syntaxNode: AnySyntaxNode | null): syntaxNode is PathExpressionNode => {
  if (syntaxNode == null) {
    return false;
  }

  const { type } = syntaxNode;

  return (
    type === 'absolute_location_path' ||
    type === 'relative_location_path' ||
    (type === 'filter_path_expr' && isNodeSetFilterPathExpression(syntaxNode))
  );
};

type PathExpressionType = PathExpressionNode['type'];

const pathExpressionTypes = [
  'absolute_location_path',
  'filter_path_expr',
  'relative_location_path',
] satisfies [PathExpressionType, PathExpressionType, PathExpressionType];

/**
 * Locates sub-expression {@link PathExpressionNode}s within a parsed XPath
 * expression (or any arbitrary sub-expression thereof).
 */
export const findLocationPathSubExpressionNodes = (
  syntaxNode: AnySyntaxNode
): readonly PathExpressionNode[] => {
  const baseResults = collectTypedNodes(pathExpressionTypes, syntaxNode);

  return baseResults.flatMap((node) => {
    // Note: `collectTypedNodes`, as called, is shallowly recursive. Our intent
    // is to operate on complete path expressions, relying on downstream logic
    // to determine if and how deeper recursion is appropriate.
    //
    // In this case, we treat paths beginning with a FilterExpr -> FunctionCall
    // as a special case, where we also manually walk the FunctionCall's
    // Arguments. The shallow search performed by `collectTypedNodes` is
    // important here, ensuring we can target further recursion into this syntax
    // case without applying the same logic to other parts of an identified path
    // sub-expression (i.e. allowing specialized contextualization and analysis
    // of Predicates downstream).
    if (node.type === 'filter_path_expr' && isNodeSetFilterPathExpression(node)) {
      const [filterExprNode] = node.children;
      const [functionCallNode] = filterExprNode.children;

      // This only satisfies the type checker. We could complicate
      // `FilterPathNode` to eliminate it, but seems reasonable for now.
      if (functionCallNode.type !== 'function_call') {
        return node;
      }

      const [, ...argumentNodes] = functionCallNode.children;

      argumentNodes satisfies readonly ArgumentNode[];

      const argumentResults = argumentNodes.flatMap((argumentNode) => {
        return findLocationPathSubExpressionNodes(argumentNode);
      });

      return [node, ...argumentResults];
    }

    if (isPathExpression(node)) {
      return node;
    }

    return node.children.flatMap(findLocationPathSubExpressionNodes);
  });
};

/**
 * Gets the parsed representation of an XPath path expression, iff the complete
 * expression is any {@link PathExpressionNode} syntax type.
 */
export const getPathExpressionNode = (expression: string): PathExpressionNode | null => {
  const { rootNode } = expressionParser.parse(expression);
  const result = findTypedPrincipalExpressionNode(pathExpressionTypes, rootNode);

  if (isPathExpression(result)) {
    return result;
  }

  return null;
};

const constantFunctionCallNames = ['false', 'true'] as const;

type ConstantFunctionCallName = CollectionValues<typeof constantFunctionCallNames>;

type CosntantFunctionCallNode = LocalNamedFunctionCallNode<ConstantFunctionCallName>;

const isConstantFunctionCall = (
  syntaxNode: FunctionCallNode
): syntaxNode is CosntantFunctionCallNode => {
  return (
    constantFunctionCallNames.some((functionName) => {
      return isCallToLocalNamedFunction(syntaxNode, functionName);
    }) && hasCallSignature(syntaxNode, [])
  );
};

// prettier-ignore
type ConstantExpressionSyntaxNode =
	| CosntantFunctionCallNode
	| NumberNode
	| StringLiteralNode;

const findConstantExpressionNode = (expression: string): ConstantExpressionSyntaxNode | null => {
  const { rootNode } = expressionParser.parse(expression);
  const syntaxNode = findTypedPrincipalExpressionNode(
    ['function_call', 'number', 'string_literal'],
    rootNode
  );

  if (syntaxNode == null) {
    return null;
  }

  switch (syntaxNode.type) {
    case 'function_call':
      if (isConstantFunctionCall(syntaxNode)) {
        return syntaxNode;
      }

      return null;

    case 'number':
    case 'string_literal':
      return syntaxNode;

    default:
      throw new UnreachableError(syntaxNode);
  }
};

// prettier-ignore
type BrandedExpression<Expression extends string, Brand extends symbol> =
	& Expression
	& Readonly<Record<Brand, true>>;

const CONSTANT_EXPRESSION = Symbol('CONSTANT_EXPRESSION');
type CONSTANT_EXPRESSION = typeof CONSTANT_EXPRESSION;

/**
 * Represents an expression which produces a constant result:
 *
 * - Makes no reference to explicit dependencies
 * - Does not depend on any known, implicit state
 * - Evaluation does not depend in any way on context
 * - Evaluation can be treated as referentially transparent
 */
// prettier-ignore
export type ConstantExpression = BrandedExpression<
	string,
	CONSTANT_EXPRESSION
>;

/**
 * @see {@link ConstantExpression}
 */
export const isConstantExpression = (expression: string): expression is ConstantExpression => {
  return findConstantExpressionNode(expression) != null;
};

const CONSTANT_TRUTHY_EXPRESSION = Symbol('CONSTANT_TRUTHY_EXPRESSION');
type CONSTANT_TRUTHY_EXPRESSION = typeof CONSTANT_TRUTHY_EXPRESSION;

/**
 * Represents an expression which is {@link ConstantExpression | constant},
 * and which will always produce `true` when evaluated as a boolean.
 */
// prettier-ignore
export type ConstantTruthyExpression = BrandedExpression<
	ConstantExpression,
	CONSTANT_TRUTHY_EXPRESSION
>;

/**
 * @see {@link ConstantTruthyExpression}
 */
export const isConstantTruthyExpression = (
  expression: string
): expression is ConstantTruthyExpression => {
  const syntaxNode = findConstantExpressionNode(expression);

  if (syntaxNode == null) {
    return false;
  }

  switch (syntaxNode.type) {
    // Expression is a number, number value is truthy
    case 'number':
      return Boolean(Number(syntaxNode.text));

    // Expression is a string literal, string value is non-empty
    case 'string_literal':
      return syntaxNode.text.length > 2;

    // Expression is a `true()` call
    case 'function_call':
      return isCallToLocalNamedFunction(syntaxNode, 'true');

    default:
      throw new UnreachableError(syntaxNode);
  }
};

interface QualifiedNameExpression {
  readonly prefix: string;
  readonly localPart: string;
}

export const parseQualifiedNameExpression = (
  expression: string
): QualifiedNameExpression | null => {
  const { rootNode } = expressionParser.parse(expression);
  const syntaxNode = findTypedPrincipalExpressionNode(['prefixed_name'], rootNode);

  if (syntaxNode == null) {
    return null;
  }

  const [prefixNode, localPartNode, ...rest] = syntaxNode.children;

  prefixNode satisfies PrefixNode;
  localPartNode satisfies LocalPartNode;
  rest satisfies readonly [];

  return {
    prefix: prefixNode.text,
    localPart: localPartNode.text,
  };
};

export const getUnprefixedNameExpression = (expression: string): string | null => {
  const { rootNode } = expressionParser.parse(expression);
  const syntaxNode = findTypedPrincipalExpressionNode(['unprefixed_name'], rootNode);
  return syntaxNode?.text ?? null;
};

export interface InstancePathReference {
  readonly instanceId: string;
  readonly stepNames: readonly string[];
}

type InstancePathStepNode = FilterPathExprNode['children'][number];

const getStepName = (stepNode: InstancePathStepNode): string => {
  const [stepTestNode] = stepNode.children;
  return stepTestNode?.text ?? stepNode.text;
};

/**
 * For `instance('cities')/root/item[...]`, gets the id `cities` and the steps `root` and `item`.
 * Null when the expression is more than that single path.
 */
export const getInstancePathReference = (expression: string): InstancePathReference | null => {
  const { rootNode } = expressionParser.parse(expression);
  const pathNode = findTypedPrincipalExpressionNode(['filter_path_expr'], rootNode);

  if (pathNode == null || !isInstancePath(pathNode)) {
    return null;
  }

  const [filterExprNode, ...stepNodes] = pathNode.children;
  const [instanceIdNode] = collectTypedNodes(['string_literal'], filterExprNode);
  if (instanceIdNode == null) {
    return null;
  }

  return {
    instanceId: instanceIdNode.text.slice(1, -1),
    stepNames: stepNodes.map((stepNode) => getStepName(stepNode)),
  };
};
