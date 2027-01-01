<script lang="ts" setup generic="T extends number | string">
import IconSVG from '@getodk/web-forms/components/common/IconSVG.vue';
import type { TimerID } from '@getodk/common/types/timers.ts';
import { computed, onBeforeUnmount, useTemplateRef } from 'vue';

const HOLD_DELAY = 500;
const HOLD_INTERVAL = 100;
const MAIN_MOUSE_BUTTON = 0;
const EMPTY_TEXT_MARK = '–';

type StepDirection = -1 | 1;

interface HoldState {
	timerId: TimerID | null;
	lastValue: T | null;
}

const props = defineProps<{
	readonly modelValue: T | null | undefined;
	readonly getValueAfterStep: (direction: StepDirection) => T;
	readonly valueText: string;
	readonly disabled: boolean;
	readonly upTitle: string;
	readonly downTitle: string;
}>();

const emit = defineEmits<{ 'update:modelValue': [value: T] }>();

const hold: HoldState = { timerId: null, lastValue: null };
const columnElement = useTemplateRef<HTMLElement>('column');

const isEmptyMarkShown = computed(() => props.valueText === '');
const shownText = computed(() => (isEmptyMarkShown.value ? EMPTY_TEXT_MARK : props.valueText));

const nextUpValue = computed(() => props.getValueAfterStep(1));
const nextDownValue = computed(() => props.getValueAfterStep(-1));

const getNextValue = (direction: StepDirection) => {
	return direction === 1 ? nextUpValue.value : nextDownValue.value;
};

const canStepTo = (nextValue: T) => !props.disabled && nextValue !== props.modelValue;

const canStepUp = computed(() => canStepTo(nextUpValue.value));
const canStepDown = computed(() => canStepTo(nextDownValue.value));

const getIconVariant = (enabled: boolean) => (enabled ? 'base' : 'light-muted');

const moveByStep = (direction: StepDirection) => {
	const nextValue = getNextValue(direction);
	if (!canStepTo(nextValue)) {
		return;
	}
	emit('update:modelValue', nextValue);
};

const stepUp = () => moveByStep(1);

const stepDown = () => moveByStep(-1);

const stopHold = () => {
	if (hold.timerId != null) {
		clearTimeout(hold.timerId);
	}

	hold.timerId = null;
	hold.lastValue = null;
};

// Stops when the end is reached, and when the parent did not take the last value.
const canRepeatStepTo = (nextValue: T) => {
	return canStepTo(nextValue) && nextValue !== hold.lastValue;
};

const repeatStep = (direction: StepDirection, delay: number) => {
	const nextValue = getNextValue(direction);
	if (!canRepeatStepTo(nextValue)) {
		stopHold();
		return;
	}

	hold.lastValue = nextValue;
	emit('update:modelValue', nextValue);
	hold.timerId = setTimeout(() => repeatStep(direction, HOLD_INTERVAL), delay);
};

const startHold = (event: PointerEvent, direction: StepDirection) => {
	if (props.disabled || event.button !== MAIN_MOUSE_BUTTON) {
		return;
	}

	// Keeps the focus on the column and stops a long press from selecting text.
	event.preventDefault();
	columnElement.value?.focus();
	// Only one hold runs at a time. A new press ends the previous one.
	stopHold();

	const target = event.currentTarget as HTMLElement;
	target.setPointerCapture(event.pointerId);
	repeatStep(direction, HOLD_DELAY);
};

const startHoldUp = (event: PointerEvent) => startHold(event, 1);

const startHoldDown = (event: PointerEvent) => startHold(event, -1);

onBeforeUnmount(() => stopHold());
</script>

<template>
	<div
		ref="column"
		:class="['spinner-column', { 'spinner-column-disabled': disabled }]"
		role="spinbutton"
		:tabindex="disabled ? -1 : 0"
		@keydown.up.prevent="stepUp"
		@keydown.down.prevent="stepDown"
		@blur="stopHold"
	>
		<button
			type="button"
			:title="upTitle"
			tabindex="-1"
			class="spinner-column-step spinner-column-step-up"
			:disabled="!canStepUp"
			@pointerdown="startHoldUp"
			@lostpointercapture="stopHold"
		>
			<IconSVG name="mdiChevronUp" :variant="getIconVariant(canStepUp)" />
		</button>

		<div :class="['spinner-column-value', { 'spinner-column-empty': isEmptyMarkShown }]">
			{{ shownText }}
		</div>

		<button
			type="button"
			:title="downTitle"
			tabindex="-1"
			class="spinner-column-step spinner-column-step-down"
			:disabled="!canStepDown"
			@pointerdown="startHoldDown"
			@lostpointercapture="stopHold"
		>
			<IconSVG name="mdiChevronDown" :variant="getIconVariant(canStepDown)" />
		</button>
	</div>
</template>

<style scoped lang="scss">
.spinner-column {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: var(--odk-spacing-m);
	width: max-content;
	padding: var(--odk-spacing-s);
	border-radius: var(--odk-radius);
	outline: none;

	&:focus-visible {
		outline: 1px solid var(--odk-primary-border-color);
		outline-offset: 2px;
	}

	&.spinner-column-disabled {
		opacity: 0.6;
		pointer-events: none;
	}
}

.spinner-column-step {
	display: flex;
	padding: var(--odk-spacing-s);
	border: none;
	border-radius: 50%;
	background: none;
	cursor: pointer;
	// Stops a touch hold on the chevron from scrolling the page, selecting text or opening the iOS menu.
	touch-action: none;
	-webkit-touch-callout: none;
	-webkit-user-select: none;
	user-select: none;

	&:disabled {
		cursor: default;
	}

	@media (hover: hover) {
		&:hover:not(:disabled) {
			background-color: var(--odk-muted-background-color);
		}
	}
}

.spinner-column-value {
	font-size: var(--odk-question-font-size);
	font-weight: var(--odk-font-weight-semibold);
	text-align: center;

	&.spinner-column-empty {
		font-weight: var(--odk-font-weight-normal);
		color: var(--odk-muted-text-color);
	}
}
</style>
