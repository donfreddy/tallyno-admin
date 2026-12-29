<script setup lang="ts">
import { PlusIcon, Trash2Icon } from '@lucide/vue'
import { toast } from 'vue-sonner'

import type { Voucher } from '@/services/api/vouchers.api'

import ConfirmDialog from '@/components/confirm-dialog.vue'
import { BasicPage } from '@/components/global-layout'
import { ApiError } from '@/services/api-client'
import { useDeleteVoucher, useUpdateVoucher, useVouchersQuery } from '@/services/api/vouchers.api'
import { count, formatDate } from '@/utils/format'

import VoucherForm from './components/voucher-form.vue'
import VoucherPreview from './components/voucher-preview.vue'
import { describeDiscount, isExpired, targetLabel } from './utils/describe'

const auth = useAuthStore()
const { data: vouchers, isLoading, error, refetch } = useVouchersQuery()
const { mutateAsync: update } = useUpdateVoucher()
const { mutateAsync: remove, isPending: isDeleting } = useDeleteVoucher()

const creating = ref(false)
const toDelete = ref<Voucher | null>(null)
const confirmOpen = computed({
  get: () => toDelete.value !== null,
  set: (open) => {
    if (!open) {
      toDelete.value = null
    }
  },
})

function messageOf(e: unknown, fallback: string) {
  return e instanceof ApiError ? e.message : fallback
}

async function toggleActive(voucher: Voucher, isActive: boolean) {
  try {
    await update({ id: voucher.id, body: { is_active: isActive } })
    toast.success(isActive ? `${voucher.code} activé.` : `${voucher.code} désactivé.`)
  }
  catch (e) {
    toast.error(messageOf(e, 'Mise à jour impossible.'))
  }
}

async function confirmDelete() {
  const voucher = toDelete.value
  if (!voucher) {
    return
  }
  try {
    await remove(voucher.id)
    toast.success(`${voucher.code} supprimé.`)
  }
  catch (e) {
    toast.error(messageOf(e, 'Suppression impossible. Un code déjà utilisé se désactive, il ne se supprime pas.'))
  }
}
</script>

<template>
  <BasicPage
    title="Codes promo"
    description="Remises sur les abonnements et les Pass du cycle."
    sticky
  >
    <template #actions>
      <UiButton v-if="auth.can('vouchers.write')" @click="creating = true">
        <PlusIcon />Nouveau code
      </UiButton>
    </template>

    <div class="grid gap-6">
      <UiCard>
        <UiCardContent class="px-0 overflow-x-auto">
          <UiTable>
            <UiTableHeader>
              <UiTableRow>
                <UiTableHead>Code</UiTableHead>
                <UiTableHead>Remise</UiTableHead>
                <UiTableHead>Cible</UiTableHead>
                <UiTableHead>Limites</UiTableHead>
                <UiTableHead>Expire</UiTableHead>
                <UiTableHead>Actif</UiTableHead>
                <UiTableHead />
              </UiTableRow>
            </UiTableHeader>
            <UiTableBody>
              <UiTableRow v-if="isLoading">
                <UiTableCell colspan="7" class="text-center text-muted-foreground">
                  Chargement...
                </UiTableCell>
              </UiTableRow>
              <UiTableRow v-else-if="error">
                <UiTableCell colspan="7" class="text-center">
                  <span class="text-destructive">{{ messageOf(error, 'Chargement impossible.') }}</span>
                  <UiButton variant="link" @click="refetch()">
                    Réessayer
                  </UiButton>
                </UiTableCell>
              </UiTableRow>
              <UiTableRow v-else-if="!vouchers?.length">
                <UiTableCell colspan="7" class="text-center text-muted-foreground">
                  Aucun code promo. Créez le premier avec « Nouveau code ».
                </UiTableCell>
              </UiTableRow>
              <UiTableRow v-for="v in vouchers" :key="v.id">
                <UiTableCell class="font-mono font-medium">
                  {{ v.code }}
                </UiTableCell>
                <UiTableCell>{{ describeDiscount(v) }}</UiTableCell>
                <UiTableCell>{{ targetLabel(v.target) }}</UiTableCell>
                <UiTableCell class="text-muted-foreground">
                  {{ v.used_count !== undefined ? `${count(v.used_count, 'utilisé')} sur ` : '' }}{{ v.max_uses ? `${v.max_uses}` : 'illimité' }}, {{ v.max_per_user }} par personne
                </UiTableCell>
                <UiTableCell>
                  <UiBadge v-if="isExpired(v.expires_at)" variant="destructive">
                    Expiré
                  </UiBadge>
                  <span v-else-if="v.expires_at">{{ formatDate(v.expires_at) }}</span>
                  <span v-else class="text-muted-foreground">Jamais</span>
                </UiTableCell>
                <UiTableCell>
                  <UiSwitch
                    :aria-label="`Activer ${v.code}`"
                    :disabled="!auth.can('vouchers.write')"
                    :model-value="v.is_active"
                    @update:model-value="toggleActive(v, $event)"
                  />
                </UiTableCell>
                <UiTableCell class="text-right">
                  <UiButton v-if="auth.can('vouchers.write')" variant="ghost" size="icon" :aria-label="`Supprimer ${v.code}`" @click="toDelete = v">
                    <Trash2Icon />
                  </UiButton>
                </UiTableCell>
              </UiTableRow>
            </UiTableBody>
          </UiTable>
        </UiCardContent>
      </UiCard>

      <VoucherPreview v-if="auth.can('vouchers.write')" />
    </div>

    <UiSheet v-model:open="creating">
      <UiSheetContent class="sm:max-w-md">
        <UiSheetHeader>
          <UiSheetTitle>Nouveau code promo</UiSheetTitle>
          <UiSheetDescription>
            Le code est enregistré en majuscules. Seuls l'état, les limites et la date d'expiration restent modifiables ensuite.
          </UiSheetDescription>
        </UiSheetHeader>
        <VoucherForm @done="creating = false" />
      </UiSheetContent>
    </UiSheet>

    <ConfirmDialog
      v-model:open="confirmOpen"
      destructive
      :is-loading="isDeleting"
      cancel-button-text="Annuler"
      confirm-button-text="Supprimer"
      @confirm="confirmDelete"
    >
      <template #title>
        Supprimer {{ toDelete?.code }} ?
      </template>
      <template #description>
        <p>Suppression définitive. Si ce code a déjà été utilisé, désactivez-le plutôt.</p>
      </template>
    </ConfirmDialog>
  </BasicPage>
</template>

<route lang="yaml">
meta:
  requires: vouchers.read
</route>
