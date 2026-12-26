<script setup lang="ts">
import { toast } from 'vue-sonner'

import type { AdminYearRecap } from '@/services/api/recap.api'

import ReasonDialog from '@/components/reason-dialog.vue'
import { ApiError } from '@/services/api-client'
import { monthName, useResendRecap, useUserRecapRead } from '@/services/api/recap.api'
import { count, formatAmount } from '@/utils/format'

const props = defineProps<{ userId: string }>()
const auth = useAuthStore()

// The year a recap looks back on: the current one, the past one in January (as the app).
const now = new Date()
const defaultYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear()
const years = Array.from({ length: defaultYear - 2025 + 1 }, (_, i) => defaultYear - i)
const year = ref(defaultYear)

const { mutateAsync: read, isPending: reading } = useUserRecapRead(() => props.userId)
const { mutateAsync: resend, isPending: resending } = useResendRecap(() => props.userId)

// Amounts of a member: in memory only, behind a reason, never in the query cache.
const readOpen = ref(false)
const resendOpen = ref(false)
const reasonUsed = ref<string | null>(null)
const recap = ref<AdminYearRecap | null>(null)

async function load(reason: string) {
  const asked = year.value
  try {
    const result = await read({ reason, year: asked })
    // An answer for a year no longer selected is dropped.
    if (year.value !== asked) {
      return
    }
    recap.value = result
    reasonUsed.value = reason
  }
  catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Affichage impossible.')
  }
}

async function tellAgain(reason: string) {
  try {
    const { year: told } = await resend({ reason, year: year.value })
    toast.success(`Notification « Ton année ${told} » envoyée.`)
  }
  catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Envoi impossible.')
  }
}

watch(year, () => {
  // Never last year's figures under this year's label, even on an error.
  recap.value = null
  if (reasonUsed.value) {
    void load(reasonUsed.value)
  }
})
watch(() => props.userId, () => {
  recap.value = null
  reasonUsed.value = null
})

const onTimePercent = computed(() => {
  const r = recap.value
  return r && r.contributions > 0 ? Math.floor((r.on_time * 100) / r.contributions) : null
})
</script>

<template>
  <div class="grid gap-4">
    <UiCard class="border-dashed border-amber-500/60">
      <UiCardHeader class="flex flex-row items-start justify-between gap-4">
        <div class="grid gap-1.5">
          <UiCardTitle class="text-base">
            Bilan de l'année
          </UiCardTitle>
          <UiCardDescription>
            Les chiffres que cette personne voit dans « Ton année ». Ils contiennent ses montants :
            l'accès demande un motif et est tracé.
          </UiCardDescription>
        </div>
        <UiNativeSelect
          aria-label="Année"
          class="w-28"
          :model-value="String(year)"
          @change="year = Number(($event.target as HTMLSelectElement).value)"
        >
          <UiNativeSelectOption v-for="y in years" :key="y" :value="String(y)">
            {{ y }}
          </UiNativeSelectOption>
        </UiNativeSelect>
      </UiCardHeader>
      <UiCardContent class="grid gap-4">
        <p v-if="!auth.can('groups.sensitive')" class="text-sm text-muted-foreground">
          Votre rôle ne donne pas accès au bilan d'un membre.
        </p>
        <div v-else-if="!recap">
          <UiButton variant="outline" @click="readOpen = true">
            Voir le bilan (motif requis)
          </UiButton>
        </div>
        <template v-else>
          <p v-if="!recap.has_activity" class="text-sm text-muted-foreground">
            Rien à revoir en {{ recap.year }} : le bilan n'est pas proposé à cette personne.
          </p>
          <dl v-else class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
            <dt>Tontines</dt>
            <dd class="tabular-nums font-medium">
              {{ recap.tontines }}
            </dd>
            <dt>Cotisations</dt>
            <dd class="tabular-nums font-medium">
              {{ recap.contributions }}
            </dd>
            <dt>À l'heure</dt>
            <dd class="tabular-nums font-medium">
              {{ recap.on_time }} sur {{ recap.contributions }}<span v-if="onTimePercent !== null" class="text-muted-foreground"> • {{ onTimePercent }} %</span>
            </dd>
            <dt>Cagnottes reçues</dt>
            <dd class="tabular-nums font-medium">
              {{ recap.pots }}
            </dd>
            <dt>Dépenses partagées</dt>
            <dd class="tabular-nums font-medium">
              {{ recap.expenses }}
            </dd>
            <dt>Groupes de partage</dt>
            <dd class="tabular-nums font-medium">
              {{ recap.groups ?? 0 }}
            </dd>
            <dt>Remboursements</dt>
            <dd class="tabular-nums font-medium">
              {{ recap.repayments }}
            </dd>
            <template v-if="recap.top_tontine">
              <dt>Tontine la plus suivie</dt>
              <dd>
                <RouterLink :to="`/groups/${recap.top_tontine.group_id}`" class="underline underline-offset-4">
                  {{ recap.top_tontine.name }}
                </RouterLink>
                <span class="text-muted-foreground"> • {{ count(recap.top_tontine.contributions, 'cotisation') }}</span>
              </dd>
            </template>
            <template v-if="recap.busiest_month">
              <dt>Mois le plus chargé</dt>
              <dd>{{ monthName(recap.busiest_month) }}</dd>
            </template>
          </dl>
          <div v-if="recap.money.length" class="overflow-x-auto">
            <UiTable>
              <UiTableHeader>
                <UiTableRow>
                  <UiTableHead>Devise</UiTableHead>
                  <UiTableHead class="text-right">
                    Cotisé
                  </UiTableHead>
                  <UiTableHead class="text-right">
                    Reçu
                  </UiTableHead>
                  <UiTableHead class="text-right">
                    Sa part des dépenses
                  </UiTableHead>
                </UiTableRow>
              </UiTableHeader>
              <UiTableBody>
                <UiTableRow v-for="m in recap.money" :key="m.currency">
                  <UiTableCell>{{ m.currency }}</UiTableCell>
                  <UiTableCell class="text-right tabular-nums">
                    {{ formatAmount(m.contributed, m.currency) }}
                  </UiTableCell>
                  <UiTableCell class="text-right tabular-nums">
                    {{ formatAmount(m.received, m.currency) }}
                  </UiTableCell>
                  <UiTableCell class="text-right tabular-nums">
                    {{ formatAmount(m.shared_expenses, m.currency) }}
                  </UiTableCell>
                </UiTableRow>
              </UiTableBody>
            </UiTable>
          </div>
        </template>
      </UiCardContent>
    </UiCard>

    <UiCard v-if="auth.can('comms.send')">
      <UiCardHeader>
        <UiCardTitle class="text-base">
          Renvoyer la notification
        </UiCardTitle>
        <UiCardDescription>
          Envoie de nouveau « Ton année {{ year }} sur Tallyno est prête » à cette personne, même si elle l'a
          déjà reçue. Refusé si son année est vide. Tracé dans le journal d'audit.
        </UiCardDescription>
      </UiCardHeader>
      <UiCardContent>
        <UiButton variant="outline" :disabled="resending" @click="resendOpen = true">
          Renvoyer la notification
        </UiButton>
      </UiCardContent>
    </UiCard>

    <ReasonDialog
      v-model:open="readOpen"
      title="Afficher le bilan de cette personne ?"
      description="Le bilan contient ses montants. Votre motif est enregistré avec votre identité."
      confirm-text="Afficher"
      :loading="reading"
      @confirm="load($event)"
    />
    <ReasonDialog
      v-model:open="resendOpen"
      :title="`Renvoyer « Ton année ${year} » ?`"
      description="Une notification part sur son téléphone. Votre motif est enregistré avec votre identité."
      confirm-text="Envoyer"
      :loading="resending"
      @confirm="tellAgain($event)"
    />
  </div>
</template>
