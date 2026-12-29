<!--
Copyright 2021 ODK Central Developers
See the NOTICE file at the top-level directory of this distribution and at
https://github.com/getodk/central-frontend/blob/master/NOTICE.

This file is part of ODK Central. It is subject to the license terms in
the LICENSE file found in the top-level directory of this distribution and at
https://www.apache.org/licenses/LICENSE-2.0. No part of ODK Central,
including this file, may be copied, modified, propagated, or distributed
except according to the terms contained in the LICENSE file.
-->
<template>
  <tr class="submission-metadata-row" :class="{ 'submission-row-selected': submission.__system.selected }">
    <td class="row-number">
      <router-link v-if="!draft && !deleted" :to="submissionDetailsPath" target="_blank" @click.stop>
        {{ $n(rowNumber, 'noGrouping') }}
      </router-link>
      <template v-else>
        {{ $n(rowNumber, 'noGrouping') }}
      </template>
    </td>
    <td v-if="!draft && !deleted && verbs.has('submission.delete')" class="col-select-row">
      <label :aria-label="$t('action.selectRow')" @click.stop>
        <input type="checkbox" :checked="submission.__system.selected" @change="$emit('selectionChanged', $event.target.checked)">
      </label>
    </td>
    <td class="col-actions">
      <submission-actions v-if="!draft && !deleted" :submission="submission"
        :awaiting-response="awaitingResponse"/>
      <div v-else-if="deleted && verbs.has('submission.restore')" class="btn-group">
        <button type="button"
          class="restore-button btn btn-default"
          :aria-disabled="awaitingResponse">
          <span class="icon-recycle"></span>{{ $t('action.restore') }}<spinner :state="awaitingResponse"/>
        </button>
      </div>
    </td>
    <td v-if="!draft" class="submitter-name">
      <span v-tooltip.text>{{ submission.__system.submitterName }}</span>
    </td>
    <td><date-time :iso="submission.__system.submissionDate"/></td>
    <td v-if="!draft && !deleted">
      <div class="col-content">
        <span class="state">
          <span v-if="missingAttachment" class="tag tag-danger">
            <span class="icon-circle-o"></span>
            <span>{{ $t('submission.missingAttachment') }}</span>
          </span>
          <submission-review-state v-else
            :value="submission.__system.reviewState" align/>
        </span>
      </div>
    </td>
    <td v-if="!draft && deleted">
      <date-time :iso="submission.__system.deletedAt"/>
    </td>
  </tr>
</template>

<script>
import DateTime from '../date-time.vue';
import Spinner from '../spinner.vue';
import SubmissionActions from './actions.vue';
import SubmissionReviewState from './review-state.vue';
import { useRequestData } from '../../request-data';
import useRoutes from '../../composables/routes';

export default {
  name: 'SubmissionMetadataRow',
  components: { DateTime, Spinner, SubmissionActions, SubmissionReviewState },
  props: {
    projectId: {
      type: String,
      required: true
    },
    xmlFormId: {
      type: String,
      required: true
    },
    draft: Boolean,
    submission: {
      type: Object,
      required: true
    },
    rowNumber: {
      type: Number,
      required: true
    },
    deleted: {
      type: Boolean,
      default: false
    },
    verbs: {
      type: Set,
      required: true
    },
    awaitingResponse: Boolean
  },
  emits: ['selectionChanged'],
  setup() {
    const { form } = useRequestData();
    const { submissionPath } = useRoutes();
    return { form, submissionPath };
  },
  computed: {
    missingAttachment() {
      const { __system } = this.submission;
      return __system.reviewState == null &&
        __system.attachmentsPresent !== __system.attachmentsExpected;
    },
    submissionDetailsPath() {
      return this.submissionPath(this.form.projectId, this.form.xmlFormId, this.submission.__id);
    }
  }
};
</script>

<style lang="scss">
@import '../../assets/scss/mixins';

.submission-metadata-row {
  .submitter-name {
    @include text-overflow-ellipsis;
    max-width: 250px;
  }
  .col-content {
    align-items: flex-start;
    display: flex;
  }
  .state {
    margin-right: 15px;

    .icon-circle-o {
      margin-left: 1px;
      margin-right: #{$margin-right-icon + 1px};
    }

    .icon-pencil { color: $color-text-placeholder; }
  }
  .col-deleted-at { color: $color-danger; }

  .submission-row-selected {
    background-color: $color-selected-row;
  }
}
</style>
