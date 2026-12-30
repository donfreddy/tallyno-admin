<script setup lang="ts">
import type { DeliveryStatus, NotificationChannel, SmsPurpose, SmsStatus } from '@/services/api/comms.api'
import type { PeriodDays } from '@/services/api/stats.api'

import { BasicPage } from '@/components/global-layout'
import ReasonDialog from '@/components/reason-dialog.vue'
import SimplePagination from '@/components/simple-pagination.vue'
import { useDeliveriesQuery, useSmsQuery, useTopRequestersQuery } from '@/services/api/comms.api'
import { formatDateTime } from '@/utils/format'
import { loadErrorText } from '@/utils/load-error'
import { maskPhone, toE164 } from '@/utils/phone'

import { CHANNEL_LABELS, DELIVERY_STATUS_LABELS, notificationTypeLabel, PURPOSE_LABELS, SMS_STATUS_LABELS, smsObjectLabel } from './utils/labels'

const TABS = ['sms', 'notifications', 'requesters'] as const
const tab = useUrlState<(typeof TABS)[number]>('tab', 'sms', TABS)

const status = useUrlState<'' | SmsStatus | DeliveryStatus>('status', '', ['', 'PENDING', 'SENT', 'DELIVERED', 'FAILED'])
const purpose = useUrlState<'' | SmsPurpose>('purpose', '', ['', 'INVITE', 'NOTIFICATION'])
const channel = useUrlState<'' | NotificationChannel>('channel', '', ['', 'IN_APP', 'PUSH', 'SMS', 'WHATSAPP', 'EMAIL'])
const period = useUrlState<'7' | '30' | '90'>('period', '30', ['7', '30', '90'])
const from = useUrlState('from', '')
const to = useUrlState('to', '')

// A search by number: one whole number, audited with a reason by the API (never the digits). The
// number stays in memory, never in the URL, so it does not end up in the browser history.
const recipientInput = ref('')
const recipientHint = ref('')
const recipient = ref<{ phone: string, reason: string } | null>(null)
const pendingPhone = ref('')
const reasonOpen = ref(false)

function askRecipient() {
  const text = recipientInput.value.trim()
  if (!text) {
    clearRecipient()
    return
  }
  const phone = toE164(text)
  if (!phone) {
    recipientHint.value = 'Saisissez le numéro entier, avec l\'indicatif (+237...).'
    return
  }
  recipientHint.value = ''
  pendingPhone.value = phone
  reasonOpen.value = true
}
function confirmRecipient(reason: string) {
  recipient.value = { phone: pendingPhone.value, reason }
  reasonOpen.value = false
}
function clearRecipient() {
  recipient.value = null
  recipientInput.value = ''
  recipientHint.value = ''
}

const page = ref(1)
watch([tab, status, purpose, channel, from, to, recipient], () => {
  page.value = 1
})

const smsStatus = computed(() => (status.value === 'DELIVERED' ? undefined : (status.value || undefined) as SmsStatus | undefined))
const sms = useSmsQuery(() => ({
  status: smsStatus.value,
  purpose: purpose.value || undefined,
  phone: recipient.value?.phone,
  from: from.value || undefined,
  to: to.value || undefined,
  page: page.value,
  page_size: 20,
}), () => recipient.value?.reason)
const deliveries = useDeliveriesQuery(() => ({
  status: (status.value || undefined) as DeliveryStatus | undefined,
  channel: channel.value || undefined,
  from: from.value || undefined,
  to: to.value || undefined,
  page: page.value,
  page_size: 20,
}))
const requesters = useTopRequestersQuery(() => Number(period.value) as PeriodDays)

function select(event: Event) {
  return (event.target as HTMLSelectElement).value
}
function messageOf(e: unknown) {
  return loadErrorText(e)
}
</script>

<template>
  <BasicPage
    title="SMS et notifications"
    description="Ce que Tallyno a envoyé, ce qui a échoué, et qui déclenche le plus de SMS."
    sticky
  >
    <UiTabs v-model="tab">
      <UiTabsList class="mb-4">
        <UiTabsTrigger value="sms">
          SMS
        </UiTabsTrigger>
        <UiTabsTrigger value="notifications">
          Notifications
        </UiTabsTrigger>
        <UiTabsTrigger value="requesters">
          Plus gros demandeurs
        </UiTabsTrigger>
      </UiTabsList>

      <UiTabsContent value="sms">
        <UiCard>
          <UiCardContent class="grid gap-4">
            <div class="flex flex-wrap gap-3">
              <UiNativeSelect aria-label="Statut" :model-value="smsStatus ?? ''" @change="status = select($event) as SmsStatus | ''">
                <UiNativeSelectOption value="">
                  Tous statuts
                </UiNativeSelectOption>
                <UiNativeSelectOption v-for="(label, key) in SMS_STATUS_LABELS" :key="key" :value="key">
                  {{ label }}
                </UiNativeSelectOption>
              </UiNativeSelect>
              <UiNativeSelect aria-label="Objet" :model-value="purpose" @change="purpose = select($event) as '' | SmsPurpose">
                <UiNativeSelectOption value="">
                  Tous objets
                </UiNativeSelectOption>
                <UiNativeSelectOption v-for="(label, key) in PURPOSE_LABELS" :key="key" :value="key">
                  {{ label }}
                </UiNativeSelectOption>
              </UiNativeSelect>
              <label class="flex items-center gap-2 text-sm text-muted-foreground">
                Du
                <UiInput v-model="from" type="date" :max="to || undefined" class="w-auto" />
              </label>
              <label class="flex items-center gap-2 text-sm text-muted-foreground">
                Au
                <UiInput v-model="to" type="date" :min="from || undefined" class="w-auto" />
              </label>
            </div>
            <form class="grid gap-1" @submit.prevent="askRecipient">
              <UiLabel for="sms-recipient">
                Destinataire
              </UiLabel>
              <div class="flex flex-wrap gap-2">
                <UiInput
                  id="sms-recipient"
                  v-model="recipientInput"
                  inputmode="tel"
                  autocomplete="off"
                  placeholder="Numéro complet, avec l'indicatif"
                  class="w-64 max-w-full"
                />
                <UiButton type="submit" variant="outline">
                  Chercher
                </UiButton>
                <UiButton v-if="recipient" type="button" variant="ghost" @click="clearRecipient">
                  Effacer
                </UiButton>
              </div>
              <p v-if="recipientHint" class="text-xs text-destructive" role="alert">
                {{ recipientHint }}
              </p>
              <p v-else-if="recipient" class="text-xs text-muted-foreground">
                SMS envoyés au {{ maskPhone(recipient.phone) }}. Recherche enregistrée dans le journal d'audit, sans le numéro.
              </p>
            </form>
            <div class="overflow-x-auto">
              <UiTable>
                <UiTableHeader>
                  <UiTableRow>
                    <UiTableHead>Date</UiTableHead>
                    <UiTableHead>Destinataire</UiTableHead>
                    <UiTableHead>Objet</UiTableHead>
                    <UiTableHead>Statut</UiTableHead>
                    <UiTableHead class="text-right">
                      Segments
                    </UiTableHead>
                    <UiTableHead>Demandé par</UiTableHead>
                    <UiTableHead>Erreur</UiTableHead>
                  </UiTableRow>
                </UiTableHeader>
                <UiTableBody>
                  <UiTableRow v-if="sms.isLoading.value">
                    <UiTableCell colspan="7" class="text-center text-muted-foreground">
                      Chargement...
                    </UiTableCell>
                  </UiTableRow>
                  <UiTableRow v-else-if="sms.error.value">
                    <UiTableCell colspan="7" class="text-center text-destructive">
                      {{ messageOf(sms.error.value) }}
                    </UiTableCell>
                  </UiTableRow>
                  <UiTableRow v-else-if="!sms.data.value?.items.length">
                    <UiTableCell colspan="7" class="text-center text-muted-foreground">
                      {{ recipient ? 'Aucun SMS envoyé à ce numéro avec ces filtres.' : 'Aucun SMS.' }}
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
                    <UiTableCell class="text-right tabular-nums">
                      {{ m.segments }}
                    </UiTableCell>
                    <UiTableCell class="whitespace-nowrap">
                      <RouterLink v-if="m.requested_by" :to="`/users/${m.requested_by.id}`" class="hover:underline">
                        {{ m.requested_by.name ?? 'Sans nom' }}
                      </RouterLink>
                    </UiTableCell>
                    <UiTableCell class="max-w-64 truncate text-muted-foreground" :title="m.error_message ?? ''">
                      {{ m.error_message ?? '' }}
                    </UiTableCell>
                  </UiTableRow>
                </UiTableBody>
              </UiTable>
            </div>
            <SimplePagination v-model:page="page" :pagination="sms.data.value?.pagination" :busy="sms.isFetching.value" noun="SMS" noun-plural="SMS" />
          </UiCardContent>
        </UiCard>
      </UiTabsContent>

      <UiTabsContent value="notifications">
        <UiCard>
          <UiCardContent class="grid gap-4">
            <div class="flex flex-wrap gap-3">
              <UiNativeSelect aria-label="Statut" :model-value="status" @change="status = select($event) as DeliveryStatus | ''">
                <UiNativeSelectOption value="">
                  Tous statuts
                </UiNativeSelectOption>
                <UiNativeSelectOption v-for="(label, key) in DELIVERY_STATUS_LABELS" :key="key" :value="key">
                  {{ label }}
                </UiNativeSelectOption>
              </UiNativeSelect>
              <UiNativeSelect aria-label="Canal" :model-value="channel" @change="channel = select($event) as '' | NotificationChannel">
                <UiNativeSelectOption value="">
                  Tous canaux
                </UiNativeSelectOption>
                <UiNativeSelectOption v-for="(label, key) in CHANNEL_LABELS" :key="key" :value="key">
                  {{ label }}
                </UiNativeSelectOption>
              </UiNativeSelect>
              <label class="flex items-center gap-2 text-sm text-muted-foreground">
                Du
                <UiInput v-model="from" type="date" :max="to || undefined" class="w-auto" />
              </label>
              <label class="flex items-center gap-2 text-sm text-muted-foreground">
                Au
                <UiInput v-model="to" type="date" :min="from || undefined" class="w-auto" />
              </label>
            </div>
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
                  <UiTableRow v-if="deliveries.isLoading.value">
                    <UiTableCell colspan="6" class="text-center text-muted-foreground">
                      Chargement...
                    </UiTableCell>
                  </UiTableRow>
                  <UiTableRow v-else-if="deliveries.error.value">
                    <UiTableCell colspan="6" class="text-center text-destructive">
                      {{ messageOf(deliveries.error.value) }}
                    </UiTableCell>
                  </UiTableRow>
                  <UiTableRow v-else-if="!deliveries.data.value?.items.length">
                    <UiTableCell colspan="6" class="text-center text-muted-foreground">
                      Aucun envoi.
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
                    <UiTableCell class="max-w-64 truncate text-muted-foreground" :title="d.error_message ?? ''">
                      {{ d.error_message ?? '' }}
                    </UiTableCell>
                  </UiTableRow>
                </UiTableBody>
              </UiTable>
            </div>
            <SimplePagination v-model:page="page" :pagination="deliveries.data.value?.pagination" :busy="deliveries.isFetching.value" noun="envoi" />
          </UiCardContent>
        </UiCard>
      </UiTabsContent>

      <UiTabsContent value="requesters">
        <UiCard>
          <UiCardHeader>
            <UiCardTitle class="text-base">
              Qui déclenche le plus de SMS
            </UiCardTitle>
            <UiCardDescription>Un volume anormal chez une seule personne peut signaler un abus (SMS pumping).</UiCardDescription>
            <div class="col-start-2 row-span-2 row-start-1 self-start justify-self-end">
              <UiNativeSelect aria-label="Période" :model-value="period" @change="period = select($event) as '7' | '30' | '90'">
                <UiNativeSelectOption v-for="p in ['7', '30', '90']" :key="p" :value="p">
                  {{ p }} jours
                </UiNativeSelectOption>
              </UiNativeSelect>
            </div>
          </UiCardHeader>
          <UiCardContent class="px-0 overflow-x-auto">
            <UiTable>
              <UiTableHeader>
                <UiTableRow>
                  <UiTableHead>Utilisateur</UiTableHead>
                  <UiTableHead class="text-right">
                    SMS
                  </UiTableHead>
                  <UiTableHead class="text-right">
                    Segments
                  </UiTableHead>
                </UiTableRow>
              </UiTableHeader>
              <UiTableBody>
                <UiTableRow v-if="requesters.isLoading.value">
                  <UiTableCell colspan="3" class="text-center text-muted-foreground">
                    Chargement...
                  </UiTableCell>
                </UiTableRow>
                <UiTableRow v-else-if="requesters.error.value">
                  <UiTableCell colspan="3" class="text-center text-destructive">
                    {{ messageOf(requesters.error.value) }}
                  </UiTableCell>
                </UiTableRow>
                <UiTableRow v-else-if="!requesters.data.value?.length">
                  <UiTableCell colspan="3" class="text-center text-muted-foreground">
                    Aucun SMS demandé sur la période.
                  </UiTableCell>
                </UiTableRow>
                <UiTableRow v-for="r in requesters.data.value" :key="r.user_id">
                  <UiTableCell class="font-medium">
                    <RouterLink :to="`/users/${r.user_id}`" class="hover:underline">
                      {{ r.name ?? 'Sans nom' }}
                    </RouterLink>
                  </UiTableCell>
                  <UiTableCell class="text-right tabular-nums">
                    {{ r.count }}
                  </UiTableCell>
                  <UiTableCell class="text-right tabular-nums">
                    {{ r.segments }}
                  </UiTableCell>
                </UiTableRow>
              </UiTableBody>
            </UiTable>
          </UiCardContent>
        </UiCard>
      </UiTabsContent>
    </UiTabs>

    <ReasonDialog
      v-model:open="reasonOpen"
      title="Chercher les SMS d'un numéro"
      description="La recherche est enregistrée dans le journal d'audit avec ce motif, sans le numéro."
      confirm-text="Chercher"
      @confirm="confirmRecipient"
    />
  </BasicPage>
</template>

<route lang="yaml">
meta:
  requires: comms.read
</route>
