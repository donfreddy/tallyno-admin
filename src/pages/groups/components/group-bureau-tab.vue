<script setup lang="ts">
import { toast } from 'vue-sonner'

import type { BureauDashboard, PayBucket } from '@/services/api/groups.api'

import ReasonDialog from '@/components/reason-dialog.vue'
import { ApiError } from '@/services/api-client'
import { useGroupBureauRead } from '@/services/api/groups.api'
import { formatAmount } from '@/utils/format'

import { collectedPercent, confirmationDelay, problemsLine, punctualityLine, roundDay } from '../utils/bureau'

const props = defineProps<{ groupId: string, currency: string }>()
const auth = useAuthStore()
const { mutateAsync, isPending } = useGroupBureauRead(() => props.groupId)

// Rates members by name: in memory only, behind a reason, never in the query cache.
const reasonOpen = ref(false)
const board = ref<BureauDashboard | null>(null)

const toFollowUp = computed(() => board.value?.members.filter(m => m.follow_up) ?? [])
const others = computed(() => board.value?.members.filter(m => !m.follow_up) ?? [])
const isEmpty = computed(() => !board.value?.members.length && !board.value?.rounds.length)

async function load(reason: string) {
  const id = props.groupId
  try {
    const answer = await mutateAsync({ reason })
    // Another group opened meanwhile: this answer is not its board.
    if (id === props.groupId)
      board.value = answer
  }
  catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Affichage impossible.')
  }
}

function payments(b: PayBucket): string {
  if (!b.count)
    return 'Aucun paiement'
  return `${b.count} paiement${b.count > 1 ? 's' : ''} • ${formatAmount(b.amount, props.currency)}`
}

watch(() => props.groupId, () => {
  board.value = null
})
</script>

<template>
  <div class="grid gap-4">
    <UiCard class="border-dashed border-amber-500/60">
      <UiCardHeader>
        <UiCardTitle class="text-base">
          Tableau de bord du bureau
          <span v-if="board?.cycle_number" class="text-muted-foreground font-normal"> • cycle {{ board.cycle_number }}</span>
        </UiCardTitle>
        <UiCardDescription>
          Ce que voient le président et le trésorier sur le cycle en cours : qui relancer, la
          ponctualité de chacun, la collecte par tour. Il nomme et note des membres : l'accès demande
          un motif et est tracé.
        </UiCardDescription>
      </UiCardHeader>
      <UiCardContent class="grid gap-6">
        <p v-if="!auth.can('groups.sensitive')" class="text-sm text-muted-foreground">
          Votre rôle ne donne pas accès au tableau de bord du bureau.
        </p>
        <div v-else-if="!board">
          <UiButton variant="outline" @click="reasonOpen = true">
            Voir le tableau de bord (motif requis)
          </UiButton>
        </div>
        <p v-else-if="isEmpty" class="text-sm text-muted-foreground">
          Rien à suivre pour le moment : pas de cycle en cours, ou aucun tour encore passé.
        </p>
        <template v-else>
          <section v-if="toFollowUp.length" class="grid gap-2">
            <h3 class="text-sm font-medium">
              À relancer
            </h3>
            <ul class="grid divide-y rounded-md border border-red-500/40">
              <li v-for="m in toFollowUp" :key="m.member_id" class="grid gap-0.5 px-4 py-3">
                <span class="font-medium">{{ m.name }}</span>
                <span class="text-xs text-muted-foreground">{{ problemsLine(m) }}</span>
              </li>
            </ul>
          </section>

          <section v-if="others.length" class="grid gap-2">
            <h3 class="text-sm font-medium">
              Ponctualité
            </h3>
            <ul class="grid divide-y rounded-md border">
              <li v-for="m in others" :key="m.member_id" class="grid gap-0.5 px-4 py-3">
                <span class="font-medium">{{ m.name }}</span>
                <span class="text-xs text-muted-foreground">{{ punctualityLine(m) }}</span>
              </li>
            </ul>
          </section>

          <section v-if="board.rounds.length" class="grid gap-2">
            <h3 class="text-sm font-medium">
              Collecte par tour
            </h3>
            <ul class="grid divide-y rounded-md border">
              <li v-for="r in board.rounds" :key="r.round_id" class="flex items-center justify-between gap-4 px-4 py-3">
                <div class="grid gap-0.5">
                  <span class="font-medium">Tour {{ r.meeting }} • pot de {{ r.beneficiary_name }}</span>
                  <span v-if="r.due_date" class="text-xs text-muted-foreground">{{ roundDay(r.due_date) }}</span>
                </div>
                <div class="grid gap-0.5 text-right">
                  <span class="tabular-nums">{{ formatAmount(r.collected, currency) }}</span>
                  <span
                    class="text-xs tabular-nums"
                    :class="collectedPercent(r) >= 100 ? 'text-emerald-600' : 'text-muted-foreground'"
                  >
                    {{ collectedPercent(r) >= 100 ? 'Complet' : `${collectedPercent(r)} % de ${formatAmount(r.expected, currency)}` }}
                  </span>
                </div>
              </li>
            </ul>
          </section>

          <section v-if="board.methods" class="grid gap-2">
            <h3 class="text-sm font-medium">
              Comment on paie
            </h3>
            <dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
              <dt>Mobile Money</dt>
              <dd class="tabular-nums">
                {{ payments(board.methods.mobile_money) }}
              </dd>
              <dt>Espèces</dt>
              <dd class="tabular-nums">
                {{ payments(board.methods.cash) }}
              </dd>
              <template v-if="board.methods.other.count">
                <dt>Autre</dt>
                <dd class="tabular-nums">
                  {{ payments(board.methods.other) }}
                </dd>
              </template>
              <template v-if="board.avg_confirmation_hours != null">
                <dt>Délai moyen de confirmation</dt>
                <dd class="tabular-nums">
                  {{ confirmationDelay(board.avg_confirmation_hours) }} après la déclaration
                </dd>
              </template>
            </dl>
          </section>
        </template>
      </UiCardContent>
    </UiCard>

    <ReasonDialog
      v-model:open="reasonOpen"
      title="Afficher le tableau de bord du bureau ?"
      description="Il nomme des membres et leur ponctualité. Votre motif est enregistré avec votre identité."
      confirm-text="Afficher"
      :loading="isPending"
      @confirm="load($event)"
    />
  </div>
</template>
