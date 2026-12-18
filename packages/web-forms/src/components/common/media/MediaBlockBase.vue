<script setup lang="ts">
import { FORM_ATTACHMENT_CACHE, TRANSLATE } from '@getodk/web-forms/lib/constants/injection-keys.ts';
import type { Translate } from '@getodk/web-forms/lib/locale/useLocale.ts';
import {
	AttachmentNotFoundError,
	type FormAttachmentCache,
	type ObjectURL,
} from '@getodk/web-forms/lib/services/FormAttachmentCache.ts';
import type { JRResourceURL } from '@getodk/common/jr-resources/JRResourceURL.ts';
import { computed, inject, onWatcherCleanup, ref, watchEffect } from 'vue';

const props = defineProps<{
	readonly resourceUrl?: JRResourceURL;
	readonly blobUrl?: ObjectURL;
	readonly alt: string;
	readonly brokenFileImage: string;
	readonly variant?: 'fit-content' | 'full-width' | 'small-fixed';
	// Shows this error in place of the media.
	readonly error?: string;
}>();

const t: Translate = inject(TRANSLATE)!;
const attachmentCache = inject<FormAttachmentCache>(FORM_ATTACHMENT_CACHE);
const loading = ref<boolean>(true);
const mediaUrl = ref<string>('');
const errorMessage = ref<string>('');
const brokenFileSrc = computed(() => {
	if (!props.brokenFileImage) {
		return '';
	}

	return new URL(`../../../assets/images/${props.brokenFileImage}`, import.meta.url).href;
});

const getErrorMessage = (error: unknown, url: JRResourceURL): string => {
	if (error instanceof AttachmentNotFoundError) {
		return t('media_block.not_found.error', { file: url.href });
	}

	return t('media_block.unknown.error', { file: url.href });
};

const loadMedia = async (url: JRResourceURL, signal: AbortSignal) => {
	if (attachmentCache == null) {
		handleError(t('media_block.fetch.error'));
		return;
	}

	try {
		const blob = await attachmentCache.getBlob(url);
		// The url can change, or the question can be removed, while the file is downloading.
		if (!signal.aborted) {
			setMedia(attachmentCache.getObjectURL(blob));
		}
	} catch (error) {
		if (!signal.aborted) {
			handleError(getErrorMessage(error, url));
		}
	}
};

const setMedia = (value: ObjectURL) => {
	mediaUrl.value = value;
	loading.value = false;
	errorMessage.value = '';
};

const handleError = (error: string) => {
	loading.value = false;
	mediaUrl.value = '';
	errorMessage.value = error;
};

watchEffect(() => {
	loading.value = true;
	errorMessage.value = '';

	if (props.error != null) {
		handleError(props.error);
		return;
	}

	if (props.blobUrl != null) {
		setMedia(props.blobUrl);
		return;
	}

	if (props.resourceUrl != null) {
		const controller = new AbortController();
		onWatcherCleanup(() => {
			controller.abort();
		});

		void loadMedia(props.resourceUrl, controller.signal);
	}
});
</script>

<template>
	<div
		class="media-block"
		:class="{
			'fit-content': !variant || variant === 'fit-content',
			'small-fixed': variant === 'small-fixed',
			'full-width': variant === 'full-width',
			'broken-file': errorMessage?.length,
		}"
	>
		<slot
			v-if="!loading && !errorMessage?.length"
			:media-url="mediaUrl"
			:report-error="handleError"
		/>

		<div v-if="loading" class="skeleton-loading" />

		<template v-if="errorMessage?.length">
			<img :src="brokenFileSrc" :alt="alt">
			<p class="media-error-message">
				{{ errorMessage }}
			</p>
		</template>
	</div>
</template>

<style scoped lang="scss">
.media-block {
	display: flex;
	align-items: center;
	flex-direction: column;
	position: relative;
	overflow: hidden;
	width: 100%;
	border-radius: var(--odk-radius);

	&.full-width {
		width: 100%;
	}

	&.small-fixed {
		max-width: var(--odk-media-container-size);
	}

	&.fit-content {
		width: fit-content;
	}

	&.broken-file {
		max-width: var(--odk-media-container-size);

		img {
			max-width: 90%;
			margin-top: var(--odk-spacing-m);
		}
	}

	.media-error-message {
		margin: var(--odk-spacing-xl);
		font-size: var(--odk-hint-font-size);
		font-weight: var(--odk-font-weight-light);
		word-break: break-word;
		text-align: center;
		color: var(--odk-muted-text-color);
	}

	.skeleton-loading {
		min-width: 300px;
		min-height: 300px;
	}
}
</style>
