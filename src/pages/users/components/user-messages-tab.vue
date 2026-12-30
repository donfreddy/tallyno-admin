<script setup lang="ts">
import SimplePagination from '@/components/simple-pagination.vue'
import { CHANNEL_LABELS, DELIVERY_STATUS_LABELS, notificationTypeLabel, SMS_STATUS_LABELS, smsObjectLabel } from '@/pages/sms/utils/labels'
import { useDeliveriesQuery, useSmsQuery } from '@/services/api/comms.api'
import { formatDateTime } from '@/utils/format'
import { loadErrorText } from '@/utils/load-error'

import type { MessagePeriod } from '../utils/messages'

import { MESSAGE_PERIODS, periodStart } from '../utils/messages'

// Everything Tallyno sent to this person: the SMS to their numbers (each only while it was
// theirs) and the notifications of their account. Reading them is a sensitive read: the API
// journals it once per admin, account and Douala day.
const props = defineProps<{ userId: string }>()

const period = useUrlState<MessagePeriod>('period', '30', MESSAGE_PERIODS)
const from = computed(() => periodStart(Number(period.value)))
const smsPage = ref(1)
const deliveryPage = ref(1)
watch(period, () => {
  smsPage.value = 1
  deliveryPage.value = 1
})

const sms = useSmsQuery(() => ({ user_id: props.userId, from: from.value, page: smsPage.value, page_size: 10 }))
const deliveries = useDeliveriesQuery(() => ({ user_id: props.userId, from: from.value, page: deliveryPage.value, page_size: 10 }))

const loading = computed(() => sms.isLoading.value || deliveries.isLoading.value)
const nothing = computed(() =>
  !loading.value
  && !sms.error.value
  && !deliveries.error.value
  && !sms.data.value?.items.length
  && !deliveries.data.value?.items.length,
)

function select(event: Event) {
  return (event.target as HTMLSelectElement).value as MessagePeriod
}
</script>

<template>
  <div class="grid gap-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <p class="text-sm text-muted-foreground">
        SMS et notifications envoyés par Tallyno.
      </p>
      <UiNativeSelect aria-label="Période" :model-value="period" @change="period = select($event)">
        <UiNativeSelectOption v-for="p in MESSAGE_PERIODS" :key="p" :value="p">
          {{ p }} derniers jours
        </UiNativeSelectOption>
      </UiNativeSelect>
    </div>

    <p v-if="loading" class="text-muted-foreground">
      Chargement...
    </p>
    <UiCard v-else-if="nothing">
      <UiCardContent class="text-center text-muted-foreground">
        Tallyno ne lui a rien envoyé sur la période.
      </UiCardContent>
    </UiCard>

    <template v-else>
      <UiCard>
        <UiCardHeader>
          <UiCardTitle class="text-base">
            SMS
          </UiCardTitle>
        </UiCardHeader>
        <UiCardContent class="grid gap-4">
          <div class="overflow-x-auto">
            <UiTable>
              <UiTableHeader>
                <UiTableRow>
                  <UiTableHead>Date</UiTableHead>
                  <UiTableHead>Numéro</UiTableHead>
                  <UiTableHead>Objet</UiTableHead>
                  <UiTableHead>Statut</UiTableHead>
                  <UiTableHead>Erreur du fournisseur</UiTableHead>
                </UiTableRow>
              </UiTableHeader>
              <UiTableBody>
                <UiTableRow v-if="sms.error.value">
                  <UiTableCell colspan="5" class="text-center text-destructive">
                    {{ loadErrorText(sms.error.value) }}
                  </UiTableCell>
                </UiTableRow>
                <UiTableRow v-else-if="!sms.data.value?.items.length">
                  <UiTableCell colspan="5" class="text-center text-muted-foreground">
                    Aucun SMS sur la période.
                  </UiTableCell>
                </UiTableRow>
                <UiTableRow v-for="m in sms.data.value?.items" :key="m.id">
                  <UiTableCell class="whitespace-nowrap text-muted-foreground">
                    {{ formatDateTime(m.created_at) }}
                  </UiTableCell>
                  <UiTableCell class="font-mono text-xs whitespace-nowrap">
                    {{ m.to_masked }}
                  </UiTableCell>
                  <UiTableCell>{{ smsObjectLabel(m) }}</UiTableCell>
                  <UiTableCell>
                    <UiBadge :variant="m.status === 'FAILED' ? 'destructive' : m.status === 'SENT' ? 'default' : 'secondary'">
                      {{ SMS_STATUS_LABELS[m.status] }}
                    </UiBadge>
                  </UiTableCell>
                  <UiTableCell class="max-w-64 break-words text-muted-foreground">
                    {{ m.error_message ?? '' }}
                  </UiTableCell>
                </UiTableRow>
              </UiTableBody>
            </UiTable>
          </div>
          <SimplePagination v-model:page="smsPage" :pagination="sms.data.value?.pagination" :busy="sms.isFetching.value" noun="SMS" noun-plural="SMS" />
        </UiCardContent>
      </UiCard>

      <UiCard>
        <UiCardHeader>
          <UiCardTitle class="text-base">
            Notifications
          </UiCardTitle>
        </UiCardHeader>
        <UiCardContent class="grid gap-4">
          <div class="overflow-x-auto">
            <UiTable>
              <UiTableHeader>
                <UiTableRow>
                  <UiTableHead>Date</UiTableHead>
                  <UiTableHead>Notification</UiTableHead>
                  <UiTableHead>Canal</UiTableHead>
                  <UiTableHead>Statut</UiTableHead>
                  <UiTableHead>Repli depuis</UiTableHead>
                  <UiTableHead>Erreur</UiTableHead>
                </UiTableRow>
              </UiTableHeader>
              <UiTableBody>
                <UiTableRow v-if="deliveries.error.value">
                  <UiTableCell colspan="6" class="text-center text-destructive">
                    {{ loadErrorText(deliveries.error.value) }}
                  </UiTableCell>
                </UiTableRow>
                <UiTableRow v-else-if="!deliveries.data.value?.items.length">
                  <UiTableCell colspan="6" class="text-center text-muted-foreground">
                    Aucune notification sur la période.
                  </UiTableCell>
                </UiTableRow>
                <UiTableRow v-for="d in deliveries.data.value?.items" :key="d.id">
                  <UiTableCell class="whitespace-nowrap text-muted-foreground">
                    {{ formatDateTime(d.attempted_at) }}
                  </UiTableCell>
                  <UiTableCell :title="d.notification_type">
                    {{ notificationTypeLabel(d.notification_type) }}
                  </UiTableCell>
                  <UiTableCell>{{ CHANNEL_LABELS[d.channel] }}</UiTableCell>
                  <UiTableCell>
                    <UiBadge :variant="d.status === 'FAILED' ? 'destructive' : d.status === 'PENDING' ? 'secondary' : 'default'">
                      {{ DELIVERY_STATUS_LABELS[d.status] }}
                    </UiBadge>
                  </UiTableCell>
                  <UiTableCell>{{ d.fallback_from ? CHANNEL_LABELS[d.fallback_from] : '' }}</UiTableCell>
                  <UiTableCell class="max-w-64 break-words text-muted-foreground">
                    {{ d.error_message ?? '' }}
                  </UiTableCell>
                </UiTableRow>
              </UiTableBody>
            </UiTable>
          </div>
          <SimplePagination v-model:page="deliveryPage" :pagination="deliveries.data.value?.pagination" :busy="deliveries.isFetching.value" noun="envoi" />
        </UiCardContent>
      </UiCard>
    </template>
  </div>
</template>
