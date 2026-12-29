<script setup lang="ts">
/**
 * IMPORTANT: OpenLayers and MapBlock are not statically imported here to enable bundling them into a separate chunk.
 * This prevents unnecessary bloat in the main application bundle, reducing initial load times and improving performance.
 * Use dynamic imports instead (e.g., `await import(importPath)`) for lazy-loading these dependencies only when required.
 */
import { createFeatureCollectionAndProps } from '@getodk/web-forms/components/common/map/geojson-parsers.ts';
import type { Mode, SingleFeatureType } from '@getodk/web-forms/components/common/map/getModeConfig.ts';
import { loadMapBlock, type MapBlockComponent } from '@getodk/web-forms/components/common/map/loadMapBlock.ts';
import AsyncLoader from '@getodk/web-forms/components/common/AsyncLoader.vue';
import { TRANSLATE } from '@getodk/web-forms/lib/constants/injection-keys.ts';
import type { Translate } from '@getodk/web-forms/lib/locale/useLocale.ts';
import type { ReferenceGeometryItem, SelectItem } from '@getodk/xforms-engine';
import { computed, inject, shallowRef } from 'vue';

interface AsyncMapProps {
	features?: readonly SelectItem[];
	disabled: boolean;
	singleFeatureType?: SingleFeatureType;
	mode: Mode;
	savedFeatureValue: SelectItem | string | undefined;
	referenceGeometry?: readonly ReferenceGeometryItem[] | null;
}

const props = defineProps<AsyncMapProps>();
const emit = defineEmits(['save']);

const t: Translate = inject(TRANSLATE)!;

const mapComponent = shallowRef<MapBlockComponent | null>(null);
const featureCollectionAndProps = computed(() => createFeatureCollectionAndProps(props.features));
const savedFeatureValue = computed(() => {
	if (!props.savedFeatureValue) {
		return;
	}
	const { featureCollection } = createFeatureCollectionAndProps([props.savedFeatureValue]);
	return featureCollection.features?.[0];
});

const referenceFeatures = computed(() => {
	if (props.referenceGeometry == null) {
		return;
	}
	return createFeatureCollectionAndProps(props.referenceGeometry).featureCollection;
});

const loadMap = async () => {
	mapComponent.value = await loadMapBlock();
};

const save = (value: string | undefined) => emit('save', value);
</script>

<template>
	<AsyncLoader :load="loadMap" :error-message="t('map_async.load_error.message')">
		<component
			:is="mapComponent"
			:single-feature-type="singleFeatureType"
			:feature-collection="featureCollectionAndProps.featureCollection"
			:mode="mode"
			:ordered-extra-props="featureCollectionAndProps.orderedExtraPropsMap"
			:saved-feature-value="savedFeatureValue"
			:reference-features="referenceFeatures"
			:disabled="disabled"
			@save="save"
		>
			<template #full-screen-message>
				<slot name="full-screen-message" />
			</template>
		</component>
	</AsyncLoader>
</template>
