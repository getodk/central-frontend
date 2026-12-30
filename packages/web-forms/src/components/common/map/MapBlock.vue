<script setup lang="ts">
/**
 * IMPORTANT: Lazy-loaded for OpenLayers isolation.
 * Keep OpenLayers imports/code here only to bundle separately and
 * load on demand. Avoids main bundle bloat.
 */
import ErrorBanner from '@getodk/web-forms/components/common/ErrorBanner.vue';
import IconSVG from '@getodk/web-forms/components/common/IconSVG.vue';
import { type Mode, type SingleFeatureType } from '@getodk/web-forms/components/common/map/getModeConfig.ts';
import MapAdvancedPanel from '@getodk/web-forms/components/common/map/MapAdvancedPanel.vue';
import MapConfirmDialog from '@getodk/web-forms/components/common/map/MapConfirmDialog.vue';
import MapControls from '@getodk/web-forms/components/common/map/MapControls.vue';
import MapPlaceSearch from '@getodk/web-forms/components/common/map/MapPlaceSearch.vue';
import MapPrivacyDialog from '@getodk/web-forms/components/common/map/MapPrivacyDialog.vue';
import MapProperties from '@getodk/web-forms/components/common/map/MapProperties.vue';
import MapStatusBar from '@getodk/web-forms/components/common/map/MapStatusBar.vue';
import MapUpdateCoordsDialog from '@getodk/web-forms/components/common/map/MapUpdateCoordsDialog.vue';
import { STATES, useMapBlock } from '@getodk/web-forms/components/common/map/useMapBlock.ts';
import type { ClientOptions } from '@getodk/web-forms/lib/client-options.ts';
import { CLIENT_OPTIONS, TRANSLATE, QUESTION_HAS_ERROR } from '@getodk/web-forms/lib/constants/injection-keys.ts';
import type { Translate } from '@getodk/web-forms/lib/locale/useLocale.ts';
import type { Feature, FeatureCollection } from 'geojson';
import type { Coordinate } from 'ol/coordinate';
import { toLonLat } from 'ol/proj';
import Button from 'primevue/button';
import Message from 'primevue/message';
import {
	computed,
	type ComputedRef,
	inject,
	nextTick,
	onMounted,
	onUnmounted,
	ref,
	watch,
} from 'vue';

interface MapBlockProps {
	featureCollection: FeatureCollection;
	disabled: boolean;
	singleFeatureType?: SingleFeatureType;
	mode: Mode;
	orderedExtraProps: Map<string, Array<[string, string]>>;
	savedFeatureValue: Feature | undefined;
	referenceFeatures?: FeatureCollection;
}

const props = defineProps<MapBlockProps>();
const emit = defineEmits(['save']);
const mapElement = ref<HTMLElement | undefined>();
const isFullScreen = ref(false);
const isAdvancedPanelOpen = ref(false);
const isAdvancedPanelClosing = ref(false);
const isAdvancedPanelActive = computed(() => isAdvancedPanelOpen.value || isAdvancedPanelClosing.value);
const confirmDeleteAction = ref(false);
const isUpdateCoordsDialogOpen = ref(false);
const pointPlaced = ref(false);
const selectedVertex = ref<Coordinate | undefined>();
const showErrorFullScreen = ref(false);
const isValidationMessageDismissed = ref(false);
const showErrorStyle = inject<ComputedRef<boolean>>(
	QUESTION_HAS_ERROR,
	computed(() => false)
);
const t: Translate = inject(TRANSLATE)!;
const clientOptions: ClientOptions = inject(CLIENT_OPTIONS)!;
const mapProvider = clientOptions.mapProvider;
const isGoogleProvider = mapProvider.name === 'google';

const mapHandler = useMapBlock(
	{
		mode: props.mode,
		singleFeatureType: props.singleFeatureType,
		provider: mapProvider,
		hasReferenceFeatures: props.referenceFeatures != null,
	},
	{
		onFeaturePlacement: () => onFeaturePlacement(),
		onVertexSelect: (vertex) => (selectedVertex.value = vertex),
	}
);

const advancedPanelCoords = computed<Coordinate | null>(() => {
	if (!mapHandler.canOpenAdvancedPanel()) {
		return null;
	}
	return selectedVertex.value?.length ? toLonLat(selectedVertex.value) : null;
});

const showSecondaryControls = computed(() => {
	return !props.disabled && (mapHandler.canUndoChange() || mapHandler.canDeleteFeatureOrVertex());
});

const instructionMessage = computed(() => {
	if (props.disabled) {
		return null;
	}

	if (mapHandler.canDragFeatureAndVertex()) {
		return {
			placed: t('map_block.drag_vertex_instruction.placed'),
			default: t('map_block.drag_vertex_instruction.default'),
		};
	}

	if (mapHandler.canDragFeature()) {
		return {
			placed: t('map_block.drag_instruction.placed'),
			default: t('map_block.drag_instruction.default'),
		};
	}

	return null;
});

onMounted(() => {
	if (!mapElement.value || !mapHandler) {
		return;
	}

	mapHandler.initMap(mapElement.value, props.featureCollection, props.savedFeatureValue);
	mapHandler.updateReferenceFeatures(props.referenceFeatures);
	mapHandler.setupMapInteractions(props.disabled);
	document.addEventListener('keydown', handleEscapeKey);
});

onUnmounted(() => {
	document.removeEventListener('keydown', handleEscapeKey);
	mapHandler.teardownMap();
});

watch(
	() => props.featureCollection,
	(newData) => {
		mapHandler.updateFeatureCollection(newData, props.savedFeatureValue);
		emitSavedFeature();
	},
	{ deep: true }
);

watch(
	() => props.referenceFeatures,
	(newData) => mapHandler.updateReferenceFeatures(newData)
);

watch(
	() => props.savedFeatureValue,
	(newValue) => {
		mapHandler.applySavedFeatureValue(newValue);
		pointPlaced.value = !!mapHandler.getSavedFeatureValue()?.length;
	}
);

watch(
	() => props.disabled,
	(newValue) => mapHandler.setupMapInteractions(newValue)
);

watch(isFullScreen, async (newValue) => {
	if (!newValue) {
		await nextTick();
		isAdvancedPanelOpen.value = false;
		if (mapHandler.canViewProperties()) {
			mapHandler.unselectFeature();
		}
		mapHandler.updateMapSize();
		mapHandler.fitToAllFeatures();
		mapHandler.stopWatchingCurrentLocation();
	}
});

const onFeaturePlacement = () => emitSavedFeature();

watch(
	() => mapHandler.errorMessage.value,
	() => (showErrorFullScreen.value = !!mapHandler.errorMessage.value)
);

watch([showErrorStyle, isFullScreen], () => (isValidationMessageDismissed.value = false));

const showLocationError = computed(() => {
	return !!mapHandler.errorMessage.value && (!isFullScreen.value || showErrorFullScreen.value);
});

const showValidationMessage = computed(() => {
	return isFullScreen.value && showErrorStyle.value && !isValidationMessageDismissed.value;
});

const dismissFullScreenMessages = () => {
	showErrorFullScreen.value = false;
	isValidationMessageDismissed.value = true;
};

const handleEscapeKey = (event: KeyboardEvent) => {
	if (event.key === 'Escape' && isFullScreen.value) {
		isFullScreen.value = false;
	}
};

const emitSavedFeature = () => {
	const value = mapHandler.getSavedFeatureValue() ?? '';
	pointPlaced.value = !!value.length;
	emit('save', value);
};

const saveSelection = () => {
	mapHandler.saveSelectedFeature();
	emitSavedFeature();
};

const discardSavedFeature = () => {
	mapHandler.discardSavedFeature();
	emitSavedFeature();
};

const triggerDelete = () => {
	if (mapHandler.confirmDeleteFeature()) {
		confirmDeleteAction.value = true;
		return;
	}
	mapHandler.deleteVertex();
	emitSavedFeature();
};

const deleteFeature = () => {
	mapHandler.deleteFeature();
	confirmDeleteAction.value = false;
	emitSavedFeature();
};

const undoLastChange = () => {
	mapHandler.undoLastChange();
	emitSavedFeature();
};

const updateFeatureCoords = (newCoords: Coordinate[] | Coordinate[][]) => {
	mapHandler.updateFeatureCoordinates(newCoords);
	emitSavedFeature();
};

const saveAdvancedPanelCoords = (newCoords: Coordinate) => {
	mapHandler.updateVertexCoords(newCoords);
	emitSavedFeature();
};

const enterFullScreen = () => {
	isFullScreen.value = true;
	if (mapHandler.shouldShowMapOverlay()) {
		mapHandler.watchCurrentLocation();
	}
};

const toggleFullScreen = () => {
	isFullScreen.value = !isFullScreen.value;
};
</script>

<template>
	<div class="map-block-component" :class="{ 'google-provider': isGoogleProvider }">
		<div :class="{ 'map-container': true, 'map-full-screen': isFullScreen }">
			<div ref="mapElement" class="map-block">
				<div
					v-if="!isFullScreen"
					class="map-overlay full-screen-overlay"
					@click="enterFullScreen"
				/>
				<div v-if="mapHandler.shouldShowMapOverlay()" class="map-overlay get-location-overlay">
					<Button
						severity="secondary"
						outlined
						class="close-full-screen"
						@click="isFullScreen = false"
					>
						<IconSVG name="mdiClose" size="sm" />
					</Button>
					<Button outlined severity="contrast" @click="mapHandler.watchCurrentLocation">
						<IconSVG name="mdiCrosshairsGps" />
						<span>{{ t('map_block.get_location.label') }}</span>
					</Button>
				</div>

				<!-- Inline check instead of isGoogleProvider since TypeScript only narrows mapProvider for apiKey this way. -->
				<MapPlaceSearch
					v-if="mapProvider.name === 'google' && !disabled"
					:api-key="mapProvider.apiKey"
					@select-place="mapHandler.showPlace"
				/>

				<MapControls
					:is-full-screen="isFullScreen"
					:disable-fit-all-features="mapHandler.isMapEmpty()"
					:disable-undo="!mapHandler.canUndoChange()"
					:disable-delete="!mapHandler.isFeatureSelected()"
					:show-secondary-controls="showSecondaryControls"
					:show-base-layer-picker="isGoogleProvider"
					:active-base-layer-id="mapHandler.getActiveBaseLayerId()"
					@toggle-full-screen="toggleFullScreen"
					@fit-all-features="mapHandler.fitToAllFeatures"
					@watch-current-location="mapHandler.watchCurrentLocation"
					@trigger-delete="triggerDelete"
					@undo-last-change="undoLastChange"
					@select-base-layer="mapHandler.selectBaseLayer"
				/>

				<MapPrivacyDialog v-if="isGoogleProvider" />

				<Message
					v-if="instructionMessage"
					severity="contrast"
					closable
					size="small"
					:class="{ 'map-message': true, 'above-secondary-controls': isFullScreen && showSecondaryControls }"
				>
					<span v-if="pointPlaced">{{ instructionMessage.placed }}</span>
					<span v-else>{{ instructionMessage.default }}</span>
				</Message>
			</div>

			<div class="map-bottom-section" :class="{ 'is-advanced-panel-active': isAdvancedPanelActive } ">
				<MapStatusBar
					:can-open-advanced-panel="!disabled && mapHandler.canOpenAdvancedPanel()"
					:can-remove="!disabled && mapHandler.canRemoveCurrentLocation()"
					:can-view-details="mapHandler.canViewProperties()"
					:single-feature-type="singleFeatureType"
					:is-capturing="mapHandler.currentState.value === STATES.CAPTURING"
					:is-full-screen="isFullScreen"
					:saved-feature-value="savedFeatureValue"
					:selected-vertex="selectedVertex"
					class="map-status-bar-component"
					@discard="discardSavedFeature"
					@view-details="mapHandler.selectSavedFeature"
					@toggle-advanced-panel="isAdvancedPanelOpen = !isAdvancedPanelOpen"
				/>

				<MapAdvancedPanel
					v-if="!disabled && mapHandler.canOpenAdvancedPanel()"
					:is-open="isAdvancedPanelOpen"
					:coordinates="advancedPanelCoords"
					@closing-panel="isAdvancedPanelClosing = $event"
					@open-paste-dialog="isUpdateCoordsDialogOpen = true"
					@save="saveAdvancedPanelCoords"
				/>
			</div>
			<div class="map-bottom-section-placeholder" :class="{ 'is-advanced-panel-active': isAdvancedPanelActive }" />

			<MapProperties
				v-if="mapHandler.canViewProperties()"
				:can-remove="!disabled"
				:can-save="!disabled"
				:is-saved-feature-selected="mapHandler.isSavedFeatureSelected()"
				:ordered-extra-props="orderedExtraProps"
				:reserved-props="mapHandler.getSelectedFeatureProperties()"
				@close="mapHandler.unselectFeature"
				@discard="discardSavedFeature"
				@save="saveSelection"
			/>
		</div>

		<ErrorBanner
			v-if="showLocationError || showValidationMessage"
			class="map-block-error"
			:class="{ 'stack-errors': showErrorStyle && !isFullScreen, 'top-position': isFullScreen }"
			:closable="isFullScreen"
			@close="dismissFullScreenMessages"
		>
			<template v-if="showLocationError" #title>
				{{ mapHandler.errorMessage.value?.title }}
			</template>
			<template v-if="showLocationError" #description>
				{{ mapHandler.errorMessage.value?.message }}
			</template>
			<div v-if="showValidationMessage" class="full-screen-validation-message">
				<slot name="full-screen-message" />
			</div>
		</ErrorBanner>
	</div>

	<MapConfirmDialog
		v-model:visible="confirmDeleteAction"
		:single-feature-type="singleFeatureType"
		@delete-feature="deleteFeature"
	/>

	<MapUpdateCoordsDialog
		v-model:visible="isUpdateCoordsDialogOpen"
		:single-feature-type="singleFeatureType"
		@save="updateFeatureCoords"
	/>
</template>

<style scoped lang="scss">
@use 'primeflex/core/_variables.scss' as pf;
@use '../../../assets/styles/panel-controls' as pc;
@use '../../../assets/styles/buttons' as btn;
@use '../../../assets/styles/style' as odk;

.map-block-component {
	position: relative;
	width: 100%;
	height: fit-content;
	background: var(--odk-base-background-color);
	border-radius: var(--odk-radius);
}

.map-container {
	position: relative;
	border: 1px solid var(--odk-border-color);
	border-radius: var(--odk-radius);
	overflow: hidden;
	// iPhone - fixes select issues on map
	-webkit-user-select: none;
	user-select: none;
	-webkit-touch-callout: none;

	.map-block {
		container: panel-control-container / size;
		position: relative;
		background: var(--odk-base-background-color);
		width: 100%;
		height: 445px;
	}

	.map-overlay {
		position: absolute;
		display: flex;
		justify-content: center;
		align-items: center;
		width: 100%;
		height: 100%;
	}

	.map-overlay.get-location-overlay {
		background-color: rgba(from var(--odk-muted-background-color) r g b / 0.9);
		z-index: var(--odk-z-index-form-floating);

		.close-full-screen {
			@include btn.clear-button;
			display: none;
			top: var(--odk-spacing-m);
			left: var(--odk-spacing-m);
		}

		.p-button.p-button-contrast.p-button-outlined {
			background: var(--odk-base-background-color);

			&:hover {
				background: var(--odk-muted-background-color);
			}
		}
	}

	.map-overlay.full-screen-overlay {
		display: none;
		z-index: var(--odk-z-index-top-overlay);
	}
}

.map-container.map-full-screen {
	position: fixed;
	inset: 0;
	display: flex;
	flex-direction: column;
	width: 100vw;
	height: 100dvh;
	z-index: var(--odk-z-index-topmost);
	background: var(--odk-base-background-color);
	border-radius: 0;

	// Prevent background scroll-chaining
	overscroll-behavior: none;
	// Hand touch gestures (zoom/pan) exclusively to the map engine
	touch-action: none;

	.map-block {
		flex: 1 1 0;
		width: 100%;
		min-height: 0;
		height: auto;
	}

	:deep(.map-status-bar),
	:deep(.advanced-panel) {
		flex-shrink: 0;
	}

	.map-overlay.get-location-overlay .close-full-screen {
		display: block;
	}
}

.map-block-component :deep(.ol-zoom) {
	@include pc.panel-control-bar-vertical;
	bottom: 35px;
	height: fit-content;

	button,
	button:hover,
	button:focus,
	button:active {
		@include pc.panel-control-button;
	}
}

.map-block-component :deep(.ol-attribution) {
	position: absolute;
	right: 0;
	bottom: 0;
	background: rgba(245, 245, 245, 0.8);

	button {
		display: none;
	}

	ul {
		margin: 0;
		padding: var(--odk-spacing-s);
	}

	li {
		list-style: none;
	}

	li,
	a {
		font-size: var(--odk-spacing-m);
		line-height: 14px;
		color: var(--odk-muted-text-color);
	}
}

.map-block-component.google-provider {
	--odk-map-privacy-badge-size: 24px;

	:deep(.ol-attribution) {
		right: var(--odk-map-privacy-badge-size);
		min-height: var(--odk-map-privacy-badge-size);
	}
}

.map-block-error {
	margin-top: var(--odk-spacing-xl);

	&.stack-errors {
		padding: var(--odk-spacing-xl) 0 var(--odk-spacing-s) 0;
		margin-top: 0;
		border-radius: 0;
	}

	&.top-position {
		position: fixed;
		top: var(--odk-spacing-m);
		left: var(--odk-spacing-m);
		right: var(--odk-spacing-m);
		z-index: var(--odk-z-index-topmost);
		margin-top: 0;
	}
}

.full-screen-validation-message {
	max-height: 40dvh;
	overflow-y: auto;

	.error-banner-message + & {
		margin-top: var(--odk-spacing-m);
	}

	:deep(.validation-message) {
		margin-top: 0;
	}
}

.map-message {
	width: max-content;
	max-width: calc(100% - (var(--odk-spacing-m) * 2));
	position: absolute;
	z-index: var(--odk-z-index-form-floating);
	bottom: -11px;
	left: 50%;
	transform: translate(-50%, -50%);
}

@media screen and (max-width: #{pf.$sm}) {
	.map-block-component {
		height: fit-content;
	}

	.map-container {
		:deep(.ol-zoom) {
			display: none;
		}

		&:not(.map-full-screen) :deep(.map-place-search) {
			display: none;
		}

		&.map-full-screen :deep(.ol-zoom) {
			display: flex;
			height: fit-content;
		}

		.map-overlay.full-screen-overlay {
			display: flex;
		}
	}

	.map-message.above-secondary-controls {
		bottom: 61px;
	}
}

@include odk.sm-constrained {
	// Displays on top of map elements when it's mobile and fullscreen
	.map-container.map-full-screen {
		.map-bottom-section {
			position: relative;
			width: 100vw;
			background: var(--odk-base-background-color);

			&.is-advanced-panel-active {
				position: absolute;
				bottom: 0;
				left: 0;
				z-index: var(--odk-z-index-form-floating);
			}
		}

		.map-bottom-section-placeholder.is-advanced-panel-active {
			width: 100vw;
			height: 60px;
		}
	}
}
</style>
