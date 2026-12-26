<script setup lang="ts">
import { toast } from 'vue-sonner'

import { BasicPage } from '@/components/global-layout'
import { ADMIN_PERMISSIONS, ADMIN_ROLE_HINTS, ADMIN_ROLE_LABELS, PERMISSION_LABELS } from '@/constants/permissions'
import { ApiError } from '@/services/api-client'
import { useMyProfileQuery, useUpdateMyName } from '@/services/api/profile.api'
import { count, formatDate, formatDateTime } from '@/utils/format'

import { NAME_MAX, normaliseName, validateName } from './utils/name'

const auth = useAuthStore()
const { data: me, isLoading, error } = useMyProfileQuery()
const { mutateAsync, isPending } = useUpdateMyName()

const draft = ref('')
const touched = ref(false)
// The field starts from the saved name, once it is loaded.
watch(me, (value) => {
  if (value && !touched.value) {
    draft.value = value.name ?? ''
  }
}, { immediate: true })

const problems = computed(() => (touched.value ? validateName(draft.value) : []))
const unchanged = computed(() => normaliseName(draft.value) === (me.value?.name ?? ''))
const canSave = computed(() => !isPending.value && !unchanged.value && validateName(draft.value).length === 0)

const myPermissions = computed(() => ADMIN_PERMISSIONS.filter(p => auth.can(p)))

async function save() {
  touched.value = true
  if (!canSave.value) {
    return
  }
  try {
    const saved = await mutateAsync(normaliseName(draft.value))
    draft.value = saved.name ?? ''
    touched.value = false
    toast.success('Nom enregistré.')
  }
  catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Enregistrement impossible.')
  }
}
</script>

<template>
  <BasicPage
    title="Mon profil"
    description="Votre identité dans l'administration. Elle apparaît dans le journal d'audit à côté de ce que vous faites."
    sticky
  >
    <p v-if="isLoading" class="text-muted-foreground">
      Chargement...
    </p>
    <p v-else-if="error" class="text-destructive" role="alert">
      {{ error instanceof ApiError ? error.message : 'Chargement impossible.' }}
    </p>

    <div v-else-if="me" class="grid gap-4 lg:grid-cols-2">
      <UiCard>
        <UiCardHeader>
          <UiCardTitle class="text-base">
            Nom affiché
          </UiCardTitle>
          <UiCardDescription>
            C'est le nom de votre compte Tallyno : il change aussi dans l'application mobile et dans vos groupes.
          </UiCardDescription>
        </UiCardHeader>
        <UiCardContent>
          <form class="grid gap-4" @submit.prevent="save">
            <div class="grid gap-2">
              <UiLabel for="profile-name">
                Nom
              </UiLabel>
              <UiInput
                id="profile-name"
                v-model="draft"
                autocomplete="name"
                :maxlength="NAME_MAX + 20"
                :aria-invalid="problems.length > 0"
                @blur="touched = true"
              />
              <ul v-if="problems.length" class="grid gap-1 text-sm text-destructive" role="alert">
                <li v-for="p in problems" :key="p">
                  {{ p }}
                </li>
              </ul>
            </div>
            <div>
              <UiButton type="submit" :disabled="!canSave">
                {{ isPending ? 'Enregistrement...' : 'Enregistrer' }}
              </UiButton>
            </div>
          </form>
        </UiCardContent>
      </UiCard>

      <UiCard>
        <UiCardHeader>
          <UiCardTitle class="text-base">
            Compte
          </UiCardTitle>
        </UiCardHeader>
        <UiCardContent>
          <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt class="text-muted-foreground">
              Téléphone
            </dt>
            <dd class="font-mono">
              {{ me.primary_phone }}
            </dd>
            <dt class="text-muted-foreground">
              Compte créé le
            </dt>
            <dd>{{ formatDate(me.created_at) }}</dd>
            <dt class="text-muted-foreground">
              Rôle
            </dt>
            <dd>
              <UiBadge v-if="auth.role" :variant="auth.role === 'SUPER_ADMIN' ? 'default' : 'secondary'">
                {{ ADMIN_ROLE_LABELS[auth.role] }}
              </UiBadge>
              <span class="ml-2 text-muted-foreground">{{ auth.source === 'env' ? 'défini par la configuration' : 'accordé dans l\'administration' }}</span>
            </dd>
            <dt class="text-muted-foreground">
              Session
            </dt>
            <dd>{{ auth.expiresAt ? `expire le ${formatDateTime(auth.expiresAt)}` : 'sans expiration' }}</dd>
            <template v-if="me.support_code">
              <dt class="text-muted-foreground">
                Code support
              </dt>
              <dd class="font-mono">
                {{ me.support_code }}
              </dd>
            </template>
          </dl>
          <p v-if="auth.role" class="mt-3 text-sm text-muted-foreground">
            {{ ADMIN_ROLE_HINTS[auth.role] }}
          </p>
        </UiCardContent>
      </UiCard>

      <UiCard class="lg:col-span-2">
        <UiCardHeader>
          <UiCardTitle class="text-base">
            Ce que vous pouvez faire
          </UiCardTitle>
          <UiCardDescription>{{ count(myPermissions.length, 'permission') }}, {{ myPermissions.length >= 2 ? 'décidées' : 'décidée' }} par l'API.</UiCardDescription>
        </UiCardHeader>
        <UiCardContent>
          <ul class="grid gap-1 text-sm sm:grid-cols-2">
            <li v-for="p in myPermissions" :key="p">
              {{ PERMISSION_LABELS[p] }}
            </li>
          </ul>
        </UiCardContent>
      </UiCard>
    </div>
  </BasicPage>
</template>
