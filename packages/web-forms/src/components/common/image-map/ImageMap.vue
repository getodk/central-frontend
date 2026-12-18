<script setup lang="ts">
import { useImageMap } from '@getodk/web-forms/components/common/image-map/useImageMap.ts';
import MediaBlockBase from '@getodk/web-forms/components/common/media/MediaBlockBase.vue';
import { FORMAT_LIST, TRANSLATE } from '@getodk/web-forms/lib/constants/injection-keys.ts';
import type { FormatList, Translate } from '@getodk/web-forms/lib/locale/useLocale.ts';
import type { SelectNode } from '@getodk/xforms-engine';
import ProgressSpinner from 'primevue/progressspinner';
import { inject, useTemplateRef } from 'vue';

const props = defineProps<{ readonly question: SelectNode }>();
const emit = defineEmits<{ change: [value: string] }>();

const t: Translate = inject(TRANSLATE)!;
const formatList: FormatList = inject(FORMAT_LIST)!;
const host = useTemplateRef<HTMLElement>('host');
const imageMap = useImageMap(props.question, host);

const selectRegion = (event: Event) => {
	const value = imageMap.getRegionValue(event);
	if (value != null && !props.question.currentState.readonly) {
		emit('change', value);
	}
};

const selectRegionWithKeyboard = (event: KeyboardEvent) => {
	if (!event.repeat) {
		selectRegion(event);
	}
};
</script>

<template>
	<div class="image-map">
		<template v-if="imageMap.isUnavailable">
			<MediaBlockBase
				class="image-map-error"
				:alt="question.currentState.label?.asString ?? ''"
				broken-file-image="broken-image.svg"
				:error="t('image_map.unavailable.error')"
			/>

			<slot />
		</template>

		<ProgressSpinner v-else-if="imageMap.svg == null" class="image-map-loading" />

		<div
			ref="host"
			class="image-map-svg"
			:class="{ disabled: question.currentState.readonly }"
			@click="selectRegion"
			@keydown.enter.space.prevent="selectRegionWithKeyboard"
		/>

		<template v-if="imageMap.svg != null">
			<p v-if="imageMap.labelsWithoutRegion.length" class="image-map-missing-regions">
				{{ t('image_map.missing_regions.error', { labels: formatList(imageMap.labelsWithoutRegion) }) }}
			</p>

			<p v-if="imageMap.selectedLabels.length" class="image-map-selected">
				{{ t('image_map.selected.label', { labels: formatList(imageMap.selectedLabels) }) }}
			</p>
		</template>
	</div>
</template>

<style scoped lang="scss">
.image-map-error {
	margin: 0 0 var(--odk-spacing-m);
}

.image-map-loading {
	display: block;
}

.image-map-svg {
	// Stops the SVG's own styles from drawing it over the rest of the form.
	contain: content;
}

.image-map-missing-regions {
	margin: var(--odk-spacing-m) 0 0;
	color: var(--odk-error-text-color);
}

.image-map-selected {
	margin: var(--odk-spacing-m) 0 0;
}
</style>
