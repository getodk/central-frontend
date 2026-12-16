<!--
Copyright 2025 ODK Central Developers
See the NOTICE file at the top-level directory of this distribution and at
https://github.com/getodk/central-frontend/blob/master/NOTICE.

This file is part of ODK Central. It is subject to the license terms in
the LICENSE file found in the top-level directory of this distribution and at
https://www.apache.org/licenses/LICENSE-2.0. No part of ODK Central,
including this file, may be copied, modified, propagated, or distributed
except according to the terms contained in the LICENSE file.
-->
<template>
  <submission-table v-show="odata.dataExists && odata.value.length > 0" ref="table"
    v-model:all-selected="allSelected"
    :project-id="projectId" :xml-form-id="xmlFormId" :draft="draft" :deleted="deleted"
    :fields="fields" :awaiting-deleted-responses="awaitingResponses"
    class="paginated-table" v-on="reemitters"/>
  <odata-loading-message :state="odata.initiallyLoading"
    type="submission"
    :top="pagination.size"
    :filter="!!filter"
    :total-count="pagination.page ? 0 : totalCount"/>
  <!-- @update:page is emitted on size change as well -->
  <teleport-if-exists v-if="pagination.count > 0" to=".pagination-container-left-side">
    <Pagination
      v-model:page="pagination.page" v-model:size="pagination.size"
      :count="pagination.count" :size-options="pageSizeOptions"
      :spinner="odata.awaitingResponse"
      :removed="pagination.removed"
      @update:page="handlePageChange"/>
  </teleport-if-exists>
</template>

<script setup>
import { computed, reactive, useTemplateRef, watch } from 'vue';

import OdataLoadingMessage from '../odata-loading-message.vue';
import Pagination from '../pagination.vue';
import SubmissionTable from './table.vue';
import TeleportIfExists from '../teleport-if-exists.vue';
import usePaginationQueryRef from '../../composables/pagination-query-ref';

import { apiPaths } from '../../util/request';
import { noop, reemit, reexpose } from '../../util/util';
import { useRequestData } from '../../request-data';

defineOptions({
  name: 'SubmissionTableView'
});
const props = defineProps({
  // Props passed from FormSubmissions via SubmissionList
  projectId: {
    type: String,
    required: true
  },
  xmlFormId: {
    type: String,
    required: true
  },
  draft: Boolean,
  deleted: Boolean,

  // Table actions
  filter: String,
  fields: Array,

  totalCount: {
    type: Number,
    default: 0
  },
  awaitingResponses: {
    type: Set,
    required: true
  }
});
const allSelected = defineModel('allSelected');
const emit = defineEmits(['review', 'delete', 'restore', 'clear-selection', 'selection-changed']);

const { odata, deletedSubmissionCount } = useRequestData();

const pageSizeOptions = [250, 500, 1000];
const { pageNumber, pageSize } = usePaginationQueryRef(pageSizeOptions);
const pagination = reactive({
  page: pageNumber,
  size: pageSize,
  count: computed(() => (odata.dataExists ? odata.count : 0)),
  removed: computed(() => (odata.dataExists ? odata.removedSubmissions : 0))
});

const odataSelect = computed(() => {
  if (props.fields == null) return null;
  const paths = props.fields.map(({ path }) => path.replace('/', ''));
  paths.unshift('__id', '__system');
  return paths.join(',');
});

/**
 * @param clear indicates whether this.odata should be cleared before sending the request.
 * @param page indicates which page to load
 */
const fetchChunk = (clear, page = 0) => {
  emit('clear-selection');

  return odata.request({
    url: apiPaths.odataSubmissions(
      props.projectId,
      props.xmlFormId,
      props.draft,
      {
        $top: pagination.size,
        $skip: page * pagination.size,
        $count: true,
        $wkt: true,
        $filter: props.deleted ? '__system/deletedAt ne null' : props.filter,
        $select: odataSelect.value,
        $orderby: '__system/submissionDate desc'
      }
    ),
    clear
  })
    .then(() => {
      if (pagination.page !== page) {
        pagination.page = page;
      }
      const lastPage = Math.max(0, Math.ceil(odata.count / pagination.size) - 1);
      if (pagination.page > lastPage) {
        fetchChunk(true, lastPage);
        return;
      }
      if (props.deleted) {
        deletedSubmissionCount.cancelRequest();
        if (!deletedSubmissionCount.dataExists) {
          deletedSubmissionCount.data = reactive({});
        }
        deletedSubmissionCount.value = odata.count;
      }
    })
    .catch(noop);
};

fetchChunk(true, pagination.page);

watch([() => props.filter, () => props.deleted], () => {
  fetchChunk(true);
});
watch(() => props.fields, (_, oldFields) => {
  // SubmissionList resets column selector when delete button is pressed, in
  // that case we don't want to send request from here.
  if (oldFields != null && !props.deleted) {
    fetchChunk(true);
  }
});
const handlePageChange = () => {
  // This function is called for size change as well. So the total number of submissions are
  // less than the lowest size option, hence we don't need to make a request.
  if (odata.count < pageSizeOptions[0]) return;
  fetchChunk(false, pagination.page);
};
const refresh = () => fetchChunk(false);
const cancelRefresh = () => { odata.cancelRequest(); };

const reemitters = reemit(emit, ['review', 'delete', 'restore', 'selection-changed']);

const table = useTemplateRef('table');
defineExpose({
  refresh, cancelRefresh,
  ...reexpose(table, ['afterReview', 'afterDelete'])
});
</script>
