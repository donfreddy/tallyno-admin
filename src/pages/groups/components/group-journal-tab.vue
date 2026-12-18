<script setup lang="ts">
import { toast } from 'vue-sonner'

import type { JournalEntry } from '@/services/api/groups.api'

import ReasonDialog from '@/components/reason-dialog.vue'
import { ApiError } from '@/services/api-client'
import { useGroupJournalRead } from '@/services/api/groups.api'
import { formatDateTime } from '@/utils/format'

import { journalSentence } from '../utils/journal'

const props = defineProps<{ groupId: string, currency: string, split?: boolean }>()
const auth = useAuthStore()
const { mutateAsync, isPending } = useGroupJournalRead(() => props.groupId)

// Names members and fines: in memory only, behind a reason, never in the query cache.
const reasonOpen = ref(false)
const reasonUsed = ref<string | null>(null)
const entries = ref<JournalEntry[] | null>(null)
const next = ref<string | null>(null)

async function load(reason: string, before: string | null = null) {
  const id = props.groupId
  try {
    const page = await mutateAsync({ reason, before })
    // Another group opened meanwhile: this page is not its journal.
    if (id !== props.groupId)
      return
    entries.value = before ? [...(entries.value ?? []), ...page.entries] : page.entries
    next.value = page.next_before
    reasonUsed.value = reason
  }
  catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Affichage impossible.')
  }
}

watch(() => props.groupId, () => {
  entries.value = null
  next.value = null
  reasonUsed.value = null
})
</script>

<template>
  <div class="grid gap-4">
    <UiCard class="border-dashed border-amber-500/60">
      <UiCardHeader>
        <UiCardTitle class="text-base">
          Journal du groupe
        </UiCardTitle>
        <UiCardDescription>
          {{ split
            ? 'Arrivées, départs, rôles et dépenses supprimées, mot pour mot ce que lisent les membres.'
            : 'Les décisions du bureau et du système, mot pour mot ce que lisent les membres.' }}
          Il nomme des membres : l'accès demande un motif et est tracé.
        </UiCardDescription>
      </UiCardHeader>
      <UiCardContent class="grid gap-3">
        <p v-if="!auth.can('groups.sensitive')" class="text-sm text-muted-foreground">
          Votre rôle ne donne pas accès au journal du groupe.
        </p>
        <div v-else-if="!entries">
          <UiButton variant="outline" @click="reasonOpen = true">
            Voir le journal (motif requis)
          </UiButton>
        </div>
        <template v-else>
          <p v-if="!entries.length" class="text-sm text-muted-foreground">
            Aucune décision pour le moment.
          </p>
          <ol v-else class="grid divide-y rounded-md border">
            <li v-for="e in entries" :key="e.id" class="grid gap-0.5 px-4 py-3">
              <span>{{ journalSentence(e, currency, split) }}</span>
              <span class="text-xs text-muted-foreground tabular-nums">{{ formatDateTime(e.at) }}</span>
            </li>
          </ol>
          <div v-if="next">
            <UiButton variant="ghost" :disabled="isPending" @click="load(reasonUsed!, next)">
              Voir plus
            </UiButton>
          </div>
        </template>
      </UiCardContent>
    </UiCard>

    <ReasonDialog
      v-model:open="reasonOpen"
      title="Afficher le journal du groupe ?"
      description="Le journal nomme des membres et des montants. Votre motif est enregistré avec votre identité."
      confirm-text="Afficher"
      :loading="isPending"
      @confirm="load($event)"
    />
  </div>
</template>
