<script setup lang="ts">
import type { StringInputNode, TemporaryStringValueInputNode } from '@getodk/xforms-engine';
import InputText from 'primevue/inputtext';
import Password from 'primevue/password';
import Textarea from 'primevue/textarea';
import { computed } from 'vue';
import InputTextUrl from './InputTextUrl.vue';

const MULTILINE_APPEARANCE_ROW_SIZE = 4;

// prettier-ignore
type TextInputNode =
	| StringInputNode
	| TemporaryStringValueInputNode;

interface InputTextProps {
	readonly node: TextInputNode;
}

const props = defineProps<InputTextProps>();

const setValue = (value = '') => {
	props.node.setValue(value);
};

const rows = computed(() => {
	const options = props.node.nodeOptions;
	if (options && 'rows' in options && options.rows != null) {
		return options.rows;
	}

	if (props.node.appearances.multiline) {
		return MULTILINE_APPEARANCE_ROW_SIZE;
	}

	return 0;
});
</script>

<template>
	<template v-if="node.appearances.masked">
		<Password
			:input-id="node.nodeId"
			:required="node.currentState.required"
			:disabled="node.currentState.readonly"
			:model-value="node.currentState.value"
			:feedback="false"
			:input-props="{ autocomplete: 'new-password' }"
			fluid
			toggle-mask
			@update:model-value="setValue"
		/>
	</template>
	<template v-else-if="rows > 0">
		<Textarea
			:id="node.nodeId"
			:required="node.currentState.required"
			:disabled="node.currentState.readonly"
			:model-value="node.currentState.value"
			:rows="rows"
			@update:model-value="setValue"
		/>
	</template>
	<template v-else-if="node.appearances.url">
		<InputTextUrl :node="node" />
	</template>
	<template v-else>
		<InputText
			:id="node.nodeId"
			:required="node.currentState.required"
			:disabled="node.currentState.readonly"
			:model-value="node.currentState.value"
			@update:model-value="setValue"
		/>
	</template>
</template>

<style scoped>
.p-inputtext {
	width: 100%;
}

.p-textarea {
	width: 100% !important; /* Overrides forced width when resize is set to vertical */
	resize: vertical;
}

a {
	text-decoration: none;
}
</style>
