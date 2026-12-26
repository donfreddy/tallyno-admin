<script setup lang="ts">
import { ArrowLeftIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'

import type { MemberDetail } from '@/services/api/groups.api'

import { BasicPage } from '@/components/global-layout'
import ReasonDialog from '@/components/reason-dialog.vue'
import { tontineStatusLabel } from '@/pages/users/utils/labels'
import { ApiError } from '@/services/api-client'
import { useCycleQuery, useGroupQuery, useMembersDetailRead } from '@/services/api/groups.api'
import { count, formatAmount, formatDate } from '@/utils/format'

import { COLLECTION_LABELS, contractLabel, CYCLE_STATUS_LABELS, describeContribution, describeCycleRules, describeSchedule, paidShare, potKnown, ROUND_STATUS_LABELS, STRATEGY_LABELS, SWAP_KIND_LABELS, SWAP_STATUS_LABELS, swapParties, swapRounds, swapStatus } from '../../utils/labels'

const route = useRoute('/groups/[id]/cycles/[cycleId]')
const groupId = computed(() => route.params.id)
const cycleId = computed(() => route.params.cycleId)

const auth = useAuthStore()
const { data: cycle, isLoading, error } = useCycleQuery(groupId, cycleId)
// Amounts are in the group's currency (not always XAF).
const { data: group } = useGroupQuery(groupId)
const currency = computed(() => group.value?.base_currency ?? 'XAF')
const { mutateAsync, isPending } = useMembersDetailRead(groupId, cycleId)

// Per-member data is personal: memory only, behind a reason, gone when the page is left.
const reasonOpen = ref(false)
const members = ref<MemberDetail[] | null>(null)
const membersTruncated = ref(false)
watch([groupId, cycleId], () => {
  members.value = null
})

async function reveal(reason: string) {
  try {
    const result = await mutateAsync({ reason })
    members.value = result.items
    membersTruncated.value = result.truncated
  }
  catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Affichage impossible.')
  }
}

const errorText = computed(() => {
  const e = error.value
  if (!e) {
    return null
  }
  return e instanceof ApiError && e.status === 404 ? 'Cycle introuvable.' : e instanceof ApiError ? e.message : 'Chargement impossible.'
})
</script>

<template>
  <BasicPage
    :title="cycle ? `Cycle ${cycle.cycle_number}` : 'Cycle'"
    :description="cycle ? `${formatAmount(cycle.cycle_amount, currency)} par membre et par tour, ${describeSchedule(cycle).toLowerCase()}` : ''"
    sticky
  >
    <template #actions>
      <UiButton variant="outline" as-child>
        <RouterLink :to="`/groups/${groupId}?tab=cycles`">
          <ArrowLeftIcon />Groupe
        </RouterLink>
      </UiButton>
    </template>

    <p v-if="isLoading" class="text-muted-foreground">
      Chargement...
    </p>
    <p v-else-if="errorText" class="text-destructive" role="alert">
      {{ errorText }}
    </p>

    <div v-else-if="cycle" class="grid gap-4">
      <div class="flex flex-wrap items-center gap-2 text-sm">
        <UiBadge :variant="CYCLE_STATUS_LABELS[cycle.status].variant">
          {{ CYCLE_STATUS_LABELS[cycle.status].label }}
        </UiBadge>
        <UiBadge variant="outline">
          {{ COLLECTION_LABELS[cycle.collection_type] }}
        </UiBadge>
        <span v-if="cycle.treasurer" class="text-muted-foreground">Trésorier : {{ cycle.treasurer.name ?? 'Sans nom' }}</span>
        <span class="text-muted-foreground">Début le {{ formatDate(cycle.start_date) }}<template v-if="cycle.ended_at">, fin le {{ formatDate(cycle.ended_at) }}</template></span>
        <span v-if="cycle.closed_with_strategy" class="text-muted-foreground">Clôture : {{ STRATEGY_LABELS[cycle.closed_with_strategy] ?? cycle.closed_with_strategy }}</span>
        <UiBadge v-if="cycle.resumed_at_meeting" variant="secondary">
          Repris du cahier au tour {{ cycle.resumed_at_meeting }}
        </UiBadge>
      </div>

      <UiCard>
        <UiCardHeader>
          <UiCardTitle class="text-base">
            Règles du cycle
          </UiCardTitle>
        </UiCardHeader>
        <UiCardContent>
          <ul class="grid gap-1 text-sm">
            <li v-if="describeContribution(cycle, (n) => formatAmount(n, currency))">
              {{ describeContribution(cycle, (n) => formatAmount(n, currency)) }}
            </li>
            <li v-for="rule in describeCycleRules(cycle, (n) => formatAmount(n, currency))" :key="rule">
              {{ rule }}
            </li>
          </ul>
        </UiCardContent>
      </UiCard>

      <UiCard>
        <UiCardHeader>
          <UiCardTitle class="text-base">
            Tours
          </UiCardTitle>
          <UiCardDescription>Comptes et statuts. Les montants par membre demandent un motif.</UiCardDescription>
        </UiCardHeader>
        <UiCardContent class="px-0 overflow-x-auto">
          <UiTable>
            <UiTableHeader>
              <UiTableRow>
                <UiTableHead>#</UiTableHead>
                <UiTableHead>Bénéficiaire</UiTableHead>
                <UiTableHead>Échéance</UiTableHead>
                <UiTableHead class="text-right">
                  Cagnotte
                </UiTableHead>
                <UiTableHead class="min-w-40">
                  Paiements
                </UiTableHead>
                <UiTableHead>Statut</UiTableHead>
              </UiTableRow>
            </UiTableHeader>
            <UiTableBody>
              <UiTableRow v-for="r in cycle.rounds" :key="r.id">
                <UiTableCell class="tabular-nums">
                  {{ r.round_number }}
                </UiTableCell>
                <UiTableCell class="font-medium">
                  {{ r.beneficiary_label ?? 'Compte supprimé' }}
                </UiTableCell>
                <UiTableCell class="whitespace-nowrap">
                  {{ formatDate(r.due_date) }}
                </UiTableCell>
                <UiTableCell class="text-right tabular-nums whitespace-nowrap">
                  <template v-if="potKnown(cycle.contribution_mode, r.status)">
                    {{ formatAmount(r.pot_amount, currency) }}
                  </template>
                  <span v-else class="text-muted-foreground" title="Ce que les servis du cahier se sont versé n'est pas noté">Non noté</span>
                  <span v-if="r.transfer_fees" class="block text-xs text-muted-foreground">
                    + {{ formatAmount(r.transfer_fees, currency) }} de frais
                  </span>
                </UiTableCell>
                <UiTableCell>
                  <div class="flex items-center gap-2">
                    <UiProgress :model-value="paidShare(r.paid_count, r.expected_count) ?? 0" class="h-2 flex-1" :aria-label="`${r.paid_count} paiements sur ${r.expected_count}`" />
                    <span class="text-xs tabular-nums text-muted-foreground">{{ r.paid_count }}/{{ r.expected_count }}</span>
                  </div>
                </UiTableCell>
                <UiTableCell>
                  <UiBadge :variant="ROUND_STATUS_LABELS[r.status].variant">
                    {{ ROUND_STATUS_LABELS[r.status].label }}
                  </UiBadge>
                </UiTableCell>
              </UiTableRow>
            </UiTableBody>
          </UiTable>
          <p v-if="cycle.rounds_truncated" class="px-6 pt-2 text-sm text-muted-foreground">
            Liste coupée à 500 tours.
          </p>
        </UiCardContent>
      </UiCard>

      <UiCard v-if="cycle.book_gifts?.length">
        <UiCardHeader>
          <UiCardTitle class="text-base">
            Montants du cahier
          </UiCardTitle>
          <UiCardDescription>Saisis à la reprise ou corrigés par le bureau. Tout autre membre a versé la base. Chacun récupère son montant à son tour.</UiCardDescription>
        </UiCardHeader>
        <UiCardContent class="px-0 overflow-x-auto">
          <UiTable>
            <UiTableHeader>
              <UiTableRow>
                <UiTableHead>Tour</UiTableHead>
                <UiTableHead>A versé</UiTableHead>
                <UiTableHead>À</UiTableHead>
                <UiTableHead class="text-right">
                  Montant
                </UiTableHead>
              </UiTableRow>
            </UiTableHeader>
            <UiTableBody>
              <UiTableRow v-for="(g, i) in cycle.book_gifts" :key="i">
                <UiTableCell class="tabular-nums">
                  {{ g.meeting_number }}
                </UiTableCell>
                <UiTableCell class="font-medium">
                  {{ g.giver_label ?? 'Compte supprimé' }}
                </UiTableCell>
                <UiTableCell>{{ g.receiver_label ?? 'Compte supprimé' }}</UiTableCell>
                <UiTableCell class="text-right tabular-nums whitespace-nowrap">
                  {{ formatAmount(g.amount, currency) }}
                </UiTableCell>
              </UiTableRow>
            </UiTableBody>
          </UiTable>
          <p v-if="cycle.book_gifts_truncated" class="px-6 pt-2 text-sm text-muted-foreground">
            Liste coupée à 500 montants.
          </p>
        </UiCardContent>
      </UiCard>

      <UiCard v-if="cycle.swaps?.length">
        <UiCardHeader>
          <UiCardTitle class="text-base">
            Échanges de tour
          </UiCardTitle>
          <UiCardDescription>Entre membres, sans le bureau. Les plus récents d'abord.</UiCardDescription>
        </UiCardHeader>
        <UiCardContent class="px-0 overflow-x-auto">
          <UiTable>
            <UiTableHeader>
              <UiTableRow>
                <UiTableHead>Demandé le</UiTableHead>
                <UiTableHead>Type</UiTableHead>
                <UiTableHead>Membres</UiTableHead>
                <UiTableHead>Tours</UiTableHead>
                <UiTableHead>Statut</UiTableHead>
              </UiTableRow>
            </UiTableHeader>
            <UiTableBody>
              <UiTableRow v-for="s in cycle.swaps" :key="s.id">
                <UiTableCell class="whitespace-nowrap">
                  {{ formatDate(s.created_at) }}
                </UiTableCell>
                <UiTableCell>{{ SWAP_KIND_LABELS[s.kind] }}</UiTableCell>
                <UiTableCell class="font-medium">
                  {{ swapParties(s) }}
                </UiTableCell>
                <UiTableCell class="whitespace-nowrap">
                  {{ swapRounds(s, formatDate) }}
                </UiTableCell>
                <UiTableCell>
                  <UiBadge :variant="SWAP_STATUS_LABELS[swapStatus(s)].variant">
                    {{ SWAP_STATUS_LABELS[swapStatus(s)].label }}
                  </UiBadge>
                  <span v-if="s.decided_at" class="block text-xs text-muted-foreground">le {{ formatDate(s.decided_at) }}</span>
                </UiTableCell>
              </UiTableRow>
            </UiTableBody>
          </UiTable>
        </UiCardContent>
      </UiCard>

      <div class="grid gap-4 md:grid-cols-3">
        <UiCard>
          <UiCardHeader>
            <UiCardTitle class="text-base">
              Dettes actives
            </UiCardTitle>
          </UiCardHeader>
          <UiCardContent>
            <div class="text-3xl font-semibold tabular-nums">
              {{ cycle.debts.active_count }}
            </div>
            <div class="text-sm text-muted-foreground">
              {{ formatAmount(cycle.debts.active_amount, currency) }} suivis
            </div>
            <div v-if="cycle.debts.carried_in_count" class="text-sm text-muted-foreground">
              dont {{ count(cycle.debts.carried_in_count, 'reportée') }} d'un cycle précédent ({{ formatAmount(cycle.debts.carried_in_amount, currency) }})
            </div>
            <div v-if="cycle.debts.carried_out_count" class="text-sm text-muted-foreground">
              {{ count(cycle.debts.carried_out_count, 'reportée') }} vers le cycle suivant
            </div>
          </UiCardContent>
        </UiCard>
        <UiCard>
          <UiCardHeader>
            <UiCardTitle class="text-base">
              Amendes dues
            </UiCardTitle>
          </UiCardHeader>
          <UiCardContent>
            <div class="text-3xl font-semibold tabular-nums">
              {{ cycle.fines.due_count }}
            </div>
          </UiCardContent>
        </UiCard>
        <UiCard>
          <UiCardHeader>
            <UiCardTitle class="text-base">
              Contrat d'honneur
            </UiCardTitle>
          </UiCardHeader>
          <UiCardContent>
            <div class="text-3xl font-semibold tabular-nums">
              {{ cycle.contract.signed_count }} / {{ cycle.contract.members_count }}
            </div>
            <div class="text-sm text-muted-foreground">
              acceptations par code SMS
            </div>
          </UiCardContent>
        </UiCard>
      </div>

      <div class="grid gap-4 md:grid-cols-2">
        <UiCard>
          <UiCardHeader>
            <UiCardTitle class="text-base">
              Tirage
            </UiCardTitle>
          </UiCardHeader>
          <UiCardContent class="grid gap-2 text-sm">
            <template v-if="cycle.draw.secured_order">
              <div>Tirage sécurisé, empreinte SHA-256 publiée :</div>
              <div class="font-mono text-xs break-all">
                {{ cycle.draw.seed_hash ?? 'Non disponible' }}
              </div>
              <div class="text-muted-foreground">
                {{ cycle.draw.is_seed_revealed ? 'Graine révélée.' : 'Graine non révélée. Elle n\'est jamais affichée ici.' }}
              </div>
            </template>
            <div v-else class="text-muted-foreground">
              Ordre non sécurisé par un tirage.
            </div>
          </UiCardContent>
        </UiCard>

        <UiCard class="border-dashed border-amber-500/60">
          <UiCardHeader>
            <UiCardTitle class="text-base">
              Zone sensible
            </UiCardTitle>
            <UiCardDescription>Paiements, dettes et amendes par membre.</UiCardDescription>
          </UiCardHeader>
          <UiCardContent class="grid gap-3">
            <p v-if="!auth.can('groups.sensitive')" class="text-sm text-muted-foreground">
              Votre rôle ne donne pas accès au détail par membre.
            </p>
            <div v-else-if="!members">
              <UiButton variant="outline" @click="reasonOpen = true">
                Voir le détail par membre (motif requis)
              </UiButton>
            </div>
            <div v-else class="overflow-x-auto">
              <UiTable>
                <UiTableHeader>
                  <UiTableRow>
                    <UiTableHead>Membre</UiTableHead>
                    <UiTableHead>Statut</UiTableHead>
                    <UiTableHead class="text-right">
                      Tours payés
                    </UiTableHead>
                    <UiTableHead class="text-right">
                      Dette
                    </UiTableHead>
                    <UiTableHead class="text-right">
                      Amendes
                    </UiTableHead>
                    <UiTableHead>Contrat</UiTableHead>
                  </UiTableRow>
                </UiTableHeader>
                <UiTableBody>
                  <UiTableRow v-for="(m, i) in members" :key="m.user_id ?? i">
                    <UiTableCell class="font-medium">
                      {{ m.member_label ?? 'Sans nom' }}
                    </UiTableCell>
                    <UiTableCell>{{ tontineStatusLabel(m.tontine_member_status) }}</UiTableCell>
                    <UiTableCell class="text-right tabular-nums">
                      {{ m.rounds_paid }} / {{ m.rounds_total }}
                    </UiTableCell>
                    <UiTableCell class="text-right tabular-nums whitespace-nowrap">
                      {{ formatAmount(m.debts_active_amount, currency) }}
                    </UiTableCell>
                    <UiTableCell class="text-right tabular-nums">
                      {{ m.fines_due_count }}
                    </UiTableCell>
                    <UiTableCell>{{ contractLabel(m) }}</UiTableCell>
                  </UiTableRow>
                </UiTableBody>
              </UiTable>
              <p v-if="membersTruncated" class="mt-2 text-sm text-muted-foreground">
                Liste coupée à 500 membres.
              </p>
            </div>
          </UiCardContent>
        </UiCard>
      </div>

      <ReasonDialog
        v-model:open="reasonOpen"
        title="Afficher le détail par membre ?"
        description="Ces données nomment des personnes et leurs dettes. Votre motif est enregistré avec votre identité."
        confirm-text="Afficher"
        :loading="isPending"
        @confirm="reveal"
      />
    </div>
  </BasicPage>
</template>

<route lang="yaml">
meta:
  requires: groups.read
</route>
