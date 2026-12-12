<script setup lang="ts">
import type { StringInputNode, TemporaryStringValueInputNode } from '@getodk/xforms-engine';
import { computed, inject } from 'vue';
import Button from 'primevue/button';
import { url } from '@getodk/web-forms/lib/format/purify';
import { TRANSLATE } from '@getodk/web-forms/lib/constants/injection-keys.ts';
import type { Translate } from '@getodk/web-forms/lib/locale/useLocale.ts';
import IconSVG from '@getodk/web-forms/components/common/IconSVG.vue';

const t: Translate = inject(TRANSLATE)!;

// prettier-ignore
type TextInputNode =
	| StringInputNode
	| TemporaryStringValueInputNode;

interface InputTextUrlProps {
	readonly node: TextInputNode;
}

const props = defineProps<InputTextUrlProps>();

const val = computed(() => url(props.node.currentState.value));
const disabled = computed(() => !val.value || val.value.length === 0);

</script>
<template>
	<Button
		as="a"
		severity="primary"
		target="_blank"
		rel="noopener noreferrer"
		:href="val"
		:disabled="disabled"
		:aria-disabled="disabled"
		@click="disabled && $event.preventDefault()"
	>
		{{ t('input_control.url.open.label') }}
		<IconSVG name="mdiOpenInNew" size="sm" variant="inverted" />
	</Button>
	<p>{{ val }}</p>
</template>

<style scoped>
a {
	text-decoration: none;
	&[disabled=true] {
		pointer-events: none;
		filter: grayscale(1);
		opacity: 60%;
	}
}
p {
	margin-bottom: 0;
	margin-top: var(--odk-spacing-m);
}
</style>
