<script setup lang="ts">
import { toast } from 'vue-sonner'

import type { BureauDashboard, PayBucket } from '@/services/api/groups.api'

import ReasonDialog from '@/components/reason-dialog.vue'
import { ApiError } from '@/services/api-client'
import { useGroupBureauRead } from '@/services/api/groups.api'
import { count, formatAmount } from '@/utils/format'

import { collectedPercent, comparedLine, confirmationDelay, handoverLabel, owedSince, paidAheadLine, pendingWait, problemsLine, punctualityLine, remindersLine, roundDay, summaryLine } from '../utils/bureau'

const props = defineProps<{ groupId: string, currency: string }>()
const auth = useAuthStore()
const { mutateAsync, isPending } = useGroupBureauRead(() => props.groupId)

// Rates members by name: in memory only, behind a reason, never in the query cache.
const reasonOpen = ref(false)
const board = ref<BureauDashboard | null>(null)

const toFollowUp = computed(() => board.value?.members.filter(m => m.follow_up) ?? [])
const others = computed(() => board.value?.members.filter(m => !m.follow_up) ?? [])
const isEmpty = computed(() => !board.value?.members.length && !board.value?.rounds.length)

// The reason given once covers the other cycles of the same visit: each read is still audited.
const reason = ref('')
const otherCycles = computed(() =>
  (board.value?.cycles ?? []).filter(c => c.cycle_number !== board.value?.cycle_number),
)

async function load(why: string, cycle?: number) {
  const id = props.groupId
  try {
    const answer = await mutateAsync({ reason: why, cycle })
    reason.value = why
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

function fines(b: PayBucket): string {
  return `${count(b.count, 'amende')} • ${formatAmount(b.amount, props.currency)}`
}

watch(() => props.groupId, () => {
  board.value = null
  reason.value = ''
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
          Ce que voient le président et le trésorier sur un cycle : le cycle en chiffres, qui doit
          combien, la collecte par tour, les amendes et la caisse. Il nomme et note des membres :
          l'accès demande un motif et est tracé.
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
          <div v-if="otherCycles.length" class="flex flex-wrap items-center gap-2 text-sm">
            <span class="text-muted-foreground">Autre cycle :</span>
            <UiButton
              v-for="c in otherCycles"
              :key="c.cycle_number"
              variant="outline"
              size="sm"
              :disabled="isPending"
              @click="load(reason, c.cycle_number)"
            >
              Cycle {{ c.cycle_number }}
            </UiButton>
          </div>

          <section v-if="board.summary" class="grid gap-1">
            <h3 class="text-sm font-medium">
              Le cycle en chiffres
            </h3>
            <p class="text-2xl font-semibold tabular-nums">
              {{ formatAmount(board.summary.collected, currency) }}
              <span class="text-sm font-normal text-muted-foreground">sur {{ formatAmount(board.summary.expected, currency) }} attendus</span>
            </p>
            <p class="text-sm text-muted-foreground">
              {{ summaryLine(board.summary) }}
            </p>
            <p v-if="comparedLine(board)" class="text-sm text-muted-foreground">
              {{ comparedLine(board) }}
            </p>
          </section>

          <section v-if="board.next_round || board.pending?.count" class="grid gap-2">
            <h3 class="text-sm font-medium">
              À venir et à confirmer
            </h3>
            <dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
              <template v-if="board.next_round">
                <dt>Prochain tour</dt>
                <dd>
                  Tour {{ board.next_round.meeting }} • pot de {{ board.next_round.beneficiary_name }}<template v-if="board.next_round.due_date">
                    • {{ roundDay(board.next_round.due_date) }}
                  </template>
                </dd>
                <template v-if="board.next_round.expected != null">
                  <dt>Cagnotte attendue</dt>
                  <dd class="tabular-nums">
                    {{ formatAmount(board.next_round.expected, props.currency) }}
                  </dd>
                </template>
                <template v-if="paidAheadLine(board.next_round.paid, props.currency)">
                  <dt>Payé d'avance</dt>
                  <dd>{{ paidAheadLine(board.next_round.paid, props.currency) }}</dd>
                </template>
              </template>
              <template v-if="board.pending?.count">
                <dt>Paiements à confirmer</dt>
                <dd class="tabular-nums">
                  {{ board.pending.count }}<template v-if="pendingWait(board.pending.oldest_at)">
                    • le plus ancien attend depuis {{ pendingWait(board.pending.oldest_at) }}
                  </template>
                </dd>
              </template>
            </dl>
          </section>

          <section v-if="toFollowUp.length" class="grid gap-2">
            <h3 class="text-sm font-medium">
              À relancer
            </h3>
            <ul class="grid divide-y rounded-md border border-red-500/40">
              <li v-for="m in toFollowUp" :key="m.member_id" class="flex items-center justify-between gap-4 px-4 py-3">
                <div class="grid gap-0.5">
                  <span class="font-medium">{{ m.name }}</span>
                  <span class="text-xs text-muted-foreground">{{ problemsLine(m) }}</span>
                </div>
                <div v-if="m.owed" class="grid gap-0.5 text-right">
                  <span class="tabular-nums">{{ formatAmount(m.owed, currency) }}</span>
                  <span v-if="owedSince(m)" class="text-xs text-red-600">{{ owedSince(m) }}</span>
                </div>
              </li>
            </ul>
          </section>

          <section v-if="others.length" class="grid gap-2">
            <h3 class="text-sm font-medium">
              Ponctualité
            </h3>
            <ul class="grid divide-y rounded-md border">
              <li v-for="m in others" :key="m.member_id" class="flex items-center justify-between gap-4 px-4 py-3">
                <div class="grid gap-0.5">
                  <span class="font-medium">{{ m.name }}</span>
                  <span class="text-xs text-muted-foreground">{{ punctualityLine(m) }}</span>
                </div>
                <div v-if="m.owed" class="grid gap-0.5 text-right">
                  <span class="tabular-nums">{{ formatAmount(m.owed, currency) }}</span>
                  <span v-if="owedSince(m)" class="text-xs text-muted-foreground">{{ owedSince(m) }}</span>
                </div>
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
                  <span v-if="r.due_date || handoverLabel(r)" class="text-xs text-muted-foreground">
                    {{ [r.due_date ? roundDay(r.due_date) : null, handoverLabel(r)].filter(Boolean).join(' • ') }}
                  </span>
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

          <section v-if="board.fines" class="grid gap-2">
            <h3 class="text-sm font-medium">
              Amendes et caisse
            </h3>
            <dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
              <dt>Amendes du cycle</dt>
              <dd class="tabular-nums">
                {{ fines(board.fines.issued) }}
              </dd>
              <dt>Payées</dt>
              <dd class="tabular-nums">
                {{ fines(board.fines.paid) }}
              </dd>
              <dt>En attente</dt>
              <dd class="tabular-nums">
                {{ fines(board.fines.due) }}
              </dd>
              <dt>Pardonnées</dt>
              <dd class="tabular-nums">
                {{ fines(board.fines.waived) }}
              </dd>
              <dt>Caisse du groupe</dt>
              <dd class="tabular-nums">
                {{ formatAmount(board.fines.fund, currency) }} • amendes payées, tous cycles confondus
              </dd>
            </dl>
          </section>

          <section v-if="board.reminders?.sent || board.contract" class="grid gap-2">
            <h3 class="text-sm font-medium">
              Rappels et contrat
            </h3>
            <dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
              <template v-if="board.reminders?.sent">
                <dt>Rappels envoyés</dt>
                <dd class="tabular-nums">
                  {{ remindersLine(board.reminders.sent, board.reminders.followed) }}
                </dd>
              </template>
              <template v-if="board.contract">
                <dt>Contrat d'honneur</dt>
                <dd>
                  {{ board.contract.accepted }} sur {{ board.contract.total }} ont accepté<template v-if="board.contract.missing.length">
                    • reste : {{ board.contract.missing.join(', ') }}
                  </template>
                </dd>
              </template>
            </dl>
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
