<script setup lang="ts">
import { useForm, useStore } from '@tanstack/vue-form'
import { toast } from 'vue-sonner'

import type { DiscountType, VoucherTarget } from '@/services/api/vouchers.api'

import { ApiError } from '@/services/api-client'
import { useCreateVoucher } from '@/services/api/vouchers.api'

import {
  COUNTRIES,
  DISCOUNT_TYPES,
  parseNullableInt,
  TARGETS,
  toCreatePayload,
  voucherDefaults,
  voucherFormSchema,
} from '../validators/voucher.validator'

const emit = defineEmits<{ (e: 'done'): void }>()

const { mutateAsync, isPending } = useCreateVoucher()

const form = useForm({
  defaultValues: { ...voucherDefaults },
  validators: { onSubmit: voucherFormSchema },
  onSubmit: async ({ value }) => {
    try {
      await mutateAsync(toCreatePayload(value))
      toast.success(`Code ${value.code.trim().toUpperCase()} créé.`)
      emit('done')
    }
    catch (error) {
      toast.error(error instanceof ApiError ? error.message : 'Création impossible.')
    }
  },
})

const discountType = useStore(form.store, state => state.values.discount_type)
const recurring = useStore(form.store, state => state.values.recurring)
const countries = useStore(form.store, state => state.values.countries)

function toggleCountry(code: (typeof COUNTRIES)[number], on: boolean) {
  const next = on ? [...countries.value, code] : countries.value.filter(c => c !== code)
  form.setFieldValue('countries', next)
}
</script>

<template>
  <form class="grid gap-5 px-4 pb-4 overflow-y-auto" @submit.prevent="form.handleSubmit">
    <form.Field name="code">
      <template #default="{ field, state }">
        <div class="grid gap-2">
          <UiLabel for="v-code">
            Code
          </UiLabel>
          <UiInput
            id="v-code"
            class="uppercase"
            placeholder="FONDATEURS25"
            :model-value="field.state.value"
            @input="field.handleChange(($event.target as HTMLInputElement).value)"
            @blur="field.handleBlur"
          />
          <UiFieldError :errors="state.meta.errors" />
        </div>
      </template>
    </form.Field>

    <div class="grid grid-cols-2 gap-4">
      <form.Field name="discount_type">
        <template #default="{ field }">
          <div class="grid gap-2">
            <UiLabel for="v-type">
              Type de remise
            </UiLabel>
            <UiNativeSelect
              id="v-type"
              :model-value="field.state.value"
              @change="field.handleChange(($event.target as HTMLSelectElement).value as DiscountType)"
            >
              <UiNativeSelectOption v-for="t in DISCOUNT_TYPES" :key="t.value" :value="t.value">
                {{ t.label }}
              </UiNativeSelectOption>
            </UiNativeSelect>
          </div>
        </template>
      </form.Field>

      <form.Field v-if="discountType !== 'first_month_free'" name="discount_value">
        <template #default="{ field, state }">
          <div class="grid gap-2">
            <UiLabel for="v-value">
              {{ discountType === 'percentage' ? 'Pourcentage' : 'Montant (XAF)' }}
            </UiLabel>
            <UiInput
              id="v-value"
              type="number"
              min="0"
              :model-value="field.state.value"
              @input="field.handleChange(parseNullableInt(($event.target as HTMLInputElement).value) ?? 0)"
              @blur="field.handleBlur"
            />
            <UiFieldError :errors="state.meta.errors" />
          </div>
        </template>
      </form.Field>
    </div>

    <form.Field v-if="discountType === 'percentage'" name="max_discount_amount">
      <template #default="{ field }">
        <div class="grid gap-2">
          <UiLabel for="v-cap">
            Plafond de remise (XAF, optionnel)
          </UiLabel>
          <UiInput
            id="v-cap"
            type="number"
            min="0"
            :model-value="field.state.value ?? ''"
            @input="field.handleChange(parseNullableInt(($event.target as HTMLInputElement).value))"
          />
        </div>
      </template>
    </form.Field>

    <form.Field name="target">
      <template #default="{ field }">
        <div class="grid gap-2">
          <UiLabel for="v-target">
            S'applique à
          </UiLabel>
          <UiNativeSelect
            id="v-target"
            :model-value="field.state.value"
            @change="field.handleChange(($event.target as HTMLSelectElement).value as VoucherTarget)"
          >
            <UiNativeSelectOption v-for="t in TARGETS" :key="t.value" :value="t.value">
              {{ t.label }}
            </UiNativeSelectOption>
          </UiNativeSelect>
        </div>
      </template>
    </form.Field>

    <div class="grid grid-cols-2 gap-4">
      <form.Field name="max_uses">
        <template #default="{ field, state }">
          <div class="grid gap-2">
            <UiLabel for="v-max-uses">
              Usages maximum
            </UiLabel>
            <UiInput
              id="v-max-uses"
              type="number"
              min="1"
              placeholder="Illimité"
              :model-value="field.state.value ?? ''"
              @input="field.handleChange(parseNullableInt(($event.target as HTMLInputElement).value))"
            />
            <UiFieldError :errors="state.meta.errors" />
          </div>
        </template>
      </form.Field>
      <form.Field name="max_per_user">
        <template #default="{ field, state }">
          <div class="grid gap-2">
            <UiLabel for="v-per-user">
              Par utilisateur
            </UiLabel>
            <UiInput
              id="v-per-user"
              type="number"
              min="1"
              max="1"
              :model-value="field.state.value"
              @input="field.handleChange(parseNullableInt(($event.target as HTMLInputElement).value) ?? 1)"
            />
            <UiFieldError :errors="state.meta.errors" />
          </div>
        </template>
      </form.Field>
      <form.Field name="min_amount">
        <template #default="{ field }">
          <div class="grid gap-2">
            <UiLabel for="v-min">
              Paiement minimum (XAF)
            </UiLabel>
            <UiInput
              id="v-min"
              type="number"
              min="0"
              placeholder="Aucun"
              :model-value="field.state.value ?? ''"
              @input="field.handleChange(parseNullableInt(($event.target as HTMLInputElement).value))"
            />
          </div>
        </template>
      </form.Field>
      <form.Field name="expires_at">
        <template #default="{ field, state }">
          <div class="grid gap-2">
            <UiLabel for="v-expiry">
              Expire le
            </UiLabel>
            <UiInput
              id="v-expiry"
              type="date"
              :model-value="field.state.value ?? ''"
              @input="field.handleChange(($event.target as HTMLInputElement).value || null)"
            />
            <UiFieldError :errors="state.meta.errors" />
          </div>
        </template>
      </form.Field>
    </div>

    <fieldset class="grid gap-2">
      <legend class="mb-1 text-sm font-medium">
        Pays (aucun coché : tous)
      </legend>
      <div class="flex flex-wrap gap-4">
        <label v-for="c in COUNTRIES" :key="c" class="flex items-center gap-2 text-sm">
          <UiCheckbox :model-value="countries.includes(c)" @update:model-value="toggleCountry(c, $event === true)" />
          {{ c }}
        </label>
      </div>
    </fieldset>

    <form.Field name="new_users_only">
      <template #default="{ field }">
        <label class="flex items-center justify-between gap-4 text-sm">
          Réservé aux utilisateurs sans abonnement actif
          <UiSwitch :model-value="field.state.value" @update:model-value="field.handleChange($event)" />
        </label>
      </template>
    </form.Field>

    <form.Field name="recurring">
      <template #default="{ field }">
        <label class="flex items-center justify-between gap-4 text-sm">
          Remise sur plusieurs renouvellements
          <UiSwitch :model-value="field.state.value" @update:model-value="field.handleChange($event)" />
        </label>
      </template>
    </form.Field>

    <form.Field v-if="recurring" name="recurring_months">
      <template #default="{ field, state }">
        <div class="grid gap-2">
          <UiLabel for="v-months">
            Nombre de renouvellements concernés
          </UiLabel>
          <UiInput
            id="v-months"
            type="number"
            min="1"
            placeholder="Tant que l'abonnement est actif"
            :model-value="field.state.value ?? ''"
            @input="field.handleChange(parseNullableInt(($event.target as HTMLInputElement).value))"
          />
          <UiFieldError :errors="state.meta.errors" />
        </div>
      </template>
    </form.Field>

    <UiButton type="submit" :disabled="isPending">
      {{ isPending ? 'Création...' : 'Créer le code' }}
    </UiButton>
  </form>
</template>
