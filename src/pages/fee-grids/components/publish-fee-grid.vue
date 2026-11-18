<script setup lang="ts">
import { PlusIcon, Trash2Icon } from '@lucide/vue'
import { toast } from 'vue-sonner'

import type { FeeGridSet, FeeOperator } from '@/services/api/fees.api'
import type { CountryCode } from '@/services/api/stats.api'

import { ApiError } from '@/services/api-client'
import { usePublishFeeGrid } from '@/services/api/fees.api'
import { isValidReason } from '@/utils/admin-reason'

import type { BracketRow } from '../utils/brackets'

import { localToIso, MAX_BRACKETS, toBrackets, validateRows } from '../utils/brackets'

const props = defineProps<{ current?: FeeGridSet | null }>()
const emit = defineEmits<{ (e: 'done'): void }>()

// Only the countries the app displays in CFA francs today: GH and NG fees would be shown as XAF.
const COUNTRIES: CountryCode[] = ['CM', 'CI', 'SN', 'GA']
const OPERATORS: FeeOperator[] = ['ORANGE', 'MTN', 'WAVE', 'EXPRESS_UNION']

function rowsFrom(set?: FeeGridSet | null): BracketRow[] {
  if (!set?.brackets.length) {
    return [{ max: 5000, type: 'FIXED', value: 100 }, { max: null, type: 'PERCENTAGE', value: 100 }]
  }
  return set.brackets.map(b => ({ max: b.max_amount, type: b.fee_type, value: b.fee_value }))
}

const country = ref<CountryCode>(props.current?.country ?? 'CM')
const operator = ref<FeeOperator>(props.current?.operator ?? 'MTN')
const effectiveLocal = ref('')
const rows = ref<BracketRow[]>(rowsFrom(props.current))
const reason = ref('')

const { mutateAsync, isPending } = usePublishFeeGrid()

const errors = computed(() => validateRows(rows.value))
const effectiveIso = computed(() => localToIso(effectiveLocal.value))
const canSubmit = computed(() => errors.value.length === 0 && effectiveIso.value !== null && isValidReason(reason.value))

function minOf(index: number): number {
  return index === 0 ? 0 : (rows.value[index - 1].max ?? 0) + 1
}

function addRow() {
  if (rows.value.length >= MAX_BRACKETS) {
    return
  }
  // The open ended row stays last: the new bracket goes before it.
  const last = rows.value.length - 1
  const previousMax = last > 0 ? (rows.value[last - 1].max ?? 0) : 0
  rows.value.splice(last, 0, { max: previousMax + 10000, type: 'PERCENTAGE', value: 100 })
}

function removeRow(index: number) {
  if (rows.value.length > 1) {
    rows.value.splice(index, 1)
  }
}

function numberOrNull(event: Event): number | null {
  const raw = (event.target as HTMLInputElement).value.trim()
  return raw === '' ? null : Number(raw)
}

async function publish() {
  if (!canSubmit.value || !effectiveIso.value) {
    return
  }
  try {
    await mutateAsync({
      body: { country: country.value, operator: operator.value, effective_at: effectiveIso.value, brackets: toBrackets(rows.value) },
      reason: reason.value,
    })
    toast.success('Nouvelle version publiée.')
    emit('done')
  }
  catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Publication impossible.')
  }
}
</script>

<template>
  <form class="grid gap-5 px-4 pb-4 overflow-y-auto" @submit.prevent="publish">
    <div class="grid grid-cols-2 gap-4">
      <div class="grid gap-2">
        <UiLabel for="fg-country">
          Pays
        </UiLabel>
        <UiNativeSelect id="fg-country" :model-value="country" @change="country = ($event.target as HTMLSelectElement).value as CountryCode">
          <UiNativeSelectOption v-for="c in COUNTRIES" :key="c" :value="c">
            {{ c }}
          </UiNativeSelectOption>
        </UiNativeSelect>
      </div>
      <div class="grid gap-2">
        <UiLabel for="fg-operator">
          Opérateur
        </UiLabel>
        <UiNativeSelect id="fg-operator" :model-value="operator" @change="operator = ($event.target as HTMLSelectElement).value as FeeOperator">
          <UiNativeSelectOption v-for="o in OPERATORS" :key="o" :value="o">
            {{ o }}
          </UiNativeSelectOption>
        </UiNativeSelect>
      </div>
    </div>

    <div class="grid gap-2">
      <UiLabel for="fg-effective">
        Applicable à partir du
      </UiLabel>
      <UiInput id="fg-effective" v-model="effectiveLocal" type="datetime-local" />
      <p class="text-xs text-muted-foreground">
        Les anciennes tranches s'arrêtent à cet instant. Les frais calculés avant restent ceux de l'ancienne version.
      </p>
    </div>

    <fieldset class="grid gap-3">
      <legend class="mb-1 text-sm font-medium">
        Tranches (montants en plus petite unité de la devise)
      </legend>
      <div v-for="(row, index) in rows" :key="index" class="grid grid-cols-[1fr_1fr_8rem_1fr_auto] items-end gap-2">
        <div class="grid gap-1">
          <UiLabel :for="`fg-min-${index}`" class="text-xs text-muted-foreground">
            De
          </UiLabel>
          <UiInput :id="`fg-min-${index}`" :model-value="minOf(index)" disabled />
        </div>
        <div class="grid gap-1">
          <UiLabel :for="`fg-max-${index}`" class="text-xs text-muted-foreground">
            À (inclus)
          </UiLabel>
          <UiInput
            :id="`fg-max-${index}`"
            type="number"
            min="0"
            :model-value="index === rows.length - 1 ? '' : (row.max ?? '')"
            :placeholder="index === rows.length - 1 ? 'Sans limite' : ''"
            :disabled="index === rows.length - 1"
            @input="row.max = numberOrNull($event)"
          />
        </div>
        <div class="grid gap-1">
          <UiLabel :for="`fg-type-${index}`" class="text-xs text-muted-foreground">
            Type
          </UiLabel>
          <UiNativeSelect :id="`fg-type-${index}`" :model-value="row.type" @change="row.type = ($event.target as HTMLSelectElement).value as BracketRow['type']">
            <UiNativeSelectOption value="FIXED">
              Fixe
            </UiNativeSelectOption>
            <UiNativeSelectOption value="PERCENTAGE">
              %
            </UiNativeSelectOption>
          </UiNativeSelect>
        </div>
        <div class="grid gap-1">
          <UiLabel :for="`fg-value-${index}`" class="text-xs text-muted-foreground">
            {{ row.type === 'FIXED' ? 'Frais' : 'Points de base' }}
          </UiLabel>
          <UiInput :id="`fg-value-${index}`" type="number" min="0" :model-value="row.value" @input="row.value = numberOrNull($event) ?? 0" />
        </div>
        <UiButton type="button" variant="ghost" size="icon" :disabled="rows.length <= 1" :aria-label="`Retirer la tranche ${index + 1}`" @click="removeRow(index)">
          <Trash2Icon />
        </UiButton>
      </div>
      <div>
        <UiButton type="button" variant="outline" size="sm" :disabled="rows.length >= MAX_BRACKETS" @click="addRow">
          <PlusIcon />Ajouter une tranche
        </UiButton>
      </div>
      <p class="text-xs text-muted-foreground">
        100 points de base = 1 %, 10 % au maximum. Les frais ne peuvent pas baisser d'une tranche à l'autre. La dernière tranche n'a pas de limite haute.
      </p>
    </fieldset>

    <ul v-if="errors.length" class="grid gap-1 text-sm text-destructive" role="alert">
      <li v-for="e in errors" :key="e">
        {{ e }}
      </li>
    </ul>

    <div class="grid gap-2">
      <UiLabel for="fg-reason">
        Motif (obligatoire, enregistré dans le journal)
      </UiLabel>
      <UiInput id="fg-reason" v-model="reason" placeholder="Ex. nouvelle grille Orange au 1er décembre" />
    </div>

    <UiButton type="submit" :disabled="!canSubmit || isPending">
      {{ isPending ? 'Publication...' : 'Publier la nouvelle version' }}
    </UiButton>
  </form>
</template>
