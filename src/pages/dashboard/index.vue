<script lang="ts" setup>
import { CreditCardIcon, TicketIcon } from '@lucide/vue'

import { BasicPage } from '@/components/global-layout'
</script>

<template>
  <BasicPage
    title="Dashboard"
    description="Les indicateurs arrivent avec la phase suivante. En attendant, les outils de finance sont disponibles."
    sticky
  >
    <div class="grid gap-4 sm:grid-cols-2">
      <RouterLink to="/payments">
        <UiCard class="transition-colors hover:bg-muted/50">
          <UiCardHeader>
            <UiCardTitle class="flex items-center gap-2">
              <CreditCardIcon class="size-4" />Paiements
            </UiCardTitle>
            <UiCardDescription>Confirmer ou refuser les paiements manuels en attente.</UiCardDescription>
          </UiCardHeader>
        </UiCard>
      </RouterLink>
      <RouterLink to="/vouchers">
        <UiCard class="transition-colors hover:bg-muted/50">
          <UiCardHeader>
            <UiCardTitle class="flex items-center gap-2">
              <TicketIcon class="size-4" />Codes promo
            </UiCardTitle>
            <UiCardDescription>Créer, activer et tester les remises.</UiCardDescription>
          </UiCardHeader>
        </UiCard>
      </RouterLink>
    </div>
  </BasicPage>
</template>
