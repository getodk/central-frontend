<script lang="ts" setup>
import SpinnerColumn from '@getodk/web-forms/components/common/spinner-column/SpinnerColumn.vue';
import {
	getRangeStart,
	getRangeValueAfterSteps,
} from '@getodk/web-forms/components/form-elements/range/range-scale.ts';
import { useRangeNode } from '@getodk/web-forms/components/form-elements/range/useRangeNode.ts';
import type { AnyRangeNode } from '@getodk/xforms-engine';
import { computed, inject } from 'vue';
import { labelId } from '@getodk/web-forms/lib/format/ids';
import { TRANSLATE } from '@getodk/web-forms/lib/constants/injection-keys.ts';
import type { Translate } from '@getodk/web-forms/lib/locale/useLocale.ts';

type StepDirection = -1 | 1;

const props = defineProps<{ readonly node: AnyRangeNode }>();

const t: Translate = inject(TRANSLATE)!;

const { scale, numberValue, disabled, setValue } = useRangeNode(props.node);

const valueText = computed(() => numberValue.value?.toString() ?? '');

// Up direction means a larger number, also on a reversed range. From empty, both chevrons give `start`.
const getValueAfterStep = (direction: StepDirection) => {
	const current = numberValue.value;
	if (current == null) {
		return getRangeStart(scale);
	}

	return getRangeValueAfterSteps(scale, current, direction * scale.direction);
};
</script>

<template>
	<SpinnerColumn
		:id="node.nodeId"
		class="range-picker"
		:aria-labelledby="labelId(node.nodeId)"
		:aria-valuenow="numberValue"
		:model-value="numberValue"
		:get-value-after-step="getValueAfterStep"
		:value-text="valueText"
		:disabled="disabled"
		:up-title="t('range_picker.increment.button')"
		:down-title="t('range_picker.decrement.button')"
		@update:model-value="setValue"
	/>
</template>

<style scoped lang="scss">
.range-picker {
	margin: 0 auto;
}
</style>
