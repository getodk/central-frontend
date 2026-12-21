<script setup lang="ts">
import IconSVG from '@getodk/web-forms/components/common/IconSVG.vue';
import { TRANSLATE } from '@getodk/web-forms/lib/constants/injection-keys.ts';
import type { Translate } from '@getodk/web-forms/lib/locale/useLocale.ts';
import { inject } from 'vue';

defineProps<{ closable?: boolean }>();
const emit = defineEmits<{ close: [] }>();
const t: Translate = inject(TRANSLATE)!;
</script>

<template>
	<div class="error-banner" :class="{ 'error-banner-closable': closable }" role="alert">
		<div class="error-banner-content">
			<div v-if="$slots.title || $slots.description" class="error-banner-message">
				<strong class="error-banner-title"><slot name="title" /></strong>&nbsp;<span class="error-banner-description"><slot name="description" /></span>
			</div>
			<slot />
		</div>
		<button
			v-if="closable"
			type="button"
			class="error-banner-close"
			:aria-label="t('common_actions.dismiss_message.description')"
			@click="emit('close')"
		>
			<IconSVG name="mdiClose" variant="error" size="sm" />
		</button>
	</div>
</template>

<style scoped lang="scss">
.error-banner {
	font-size: var(--odk-base-font-size);
	color: var(--odk-error-text-color);
	background-color: var(--odk-error-background-color);
	border-radius: var(--odk-radius);
	padding: var(--odk-spacing-xl);
}

.error-banner-closable {
	display: flex;
	align-items: center;
	justify-content: space-between;

	.error-banner-content {
		min-width: 0;
		overflow-wrap: anywhere;
	}
}

.error-banner-close {
	display: flex;
	flex-shrink: 0;
	margin: 0;
	padding: 0;
	border: none;
	background: none;
	cursor: pointer;
}
</style>
