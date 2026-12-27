<script setup lang="ts">
import { AlertCircleIcon } from '@lucide/vue'
import { useIntervalFn } from '@vueuse/core'

import { resetRecaptcha } from '@/lib/firebase'
import { toE164 } from '@/utils/phone'

import AuthTitle from './components/auth-title.vue'
import { resendDelay, resendLabel } from './utils/resend'

const SEND_BUTTON_ID = 'send-code-button'

const { requestCode, verifyCode, relayed, needsNewCode } = useAuth()

const route = useRoute()
const REASONS: Record<string, string> = {
  expired: 'Votre session a expiré. Reconnectez-vous.',
  forbidden: 'Ce numéro n\'a plus accès à l\'administration.',
  signed_out: 'Session fermée dans un autre onglet. Reconnectez-vous.',
}
const reasonMessage = computed(() => REASONS[String(route.query.reason)] ?? null)

const step = ref<'phone' | 'code'>('phone')
const phoneInput = ref('')
const code = ref<string[]>([])
const loading = ref(false)
const error = ref<string | null>(null)
const resendIn = ref(0)

const phone = computed(() => toE164(phoneInput.value))

const { pause, resume } = useIntervalFn(() => {
  resendIn.value -= 1
  if (resendIn.value <= 0) {
    pause()
  }
}, 1000, { immediate: false })

onBeforeUnmount(resetRecaptcha)

async function sendCode() {
  if (!phone.value || loading.value) {
    return
  }
  loading.value = true
  error.value = null
  try {
    const channel = await requestCode(phone.value, SEND_BUTTON_ID)
    step.value = 'code'
    code.value = []
    resendIn.value = resendDelay(channel)
    resume()
  }
  catch (e) {
    error.value = signInErrorMessage(e)
  }
  finally {
    loading.value = false
  }
}

async function verify() {
  if (!phone.value || code.value.length < 6 || loading.value) {
    return
  }
  loading.value = true
  error.value = null
  try {
    await verifyCode(phone.value, code.value.join(''))
  }
  catch (e) {
    error.value = signInErrorMessage(e)
    code.value = []
    if (needsNewCode.value) {
      // The relayed code can never work now: no need to wait for a new one.
      resendIn.value = 0
      pause()
    }
  }
  finally {
    loading.value = false
  }
}

function changeNumber() {
  step.value = 'phone'
  error.value = null
  code.value = []
  pause()
}
</script>

<template>
  <div class="flex items-center justify-center min-h-screen p-4 min-w-screen">
    <main class="flex w-full max-w-sm flex-col gap-4">
      <AuthTitle />
      <UiCard class="w-full">
        <UiCardHeader>
          <UiCardTitle class="text-2xl">
            Connexion
          </UiCardTitle>
          <UiCardDescription v-if="step === 'phone'">
            Entrez votre numéro de téléphone administrateur pour recevoir un code par SMS.
          </UiCardDescription>
          <UiCardDescription v-else-if="relayed">
            Le code pour le {{ phone }} arrive par SMS ou WhatsApp, envoyé par l'équipe Tallyno.
            Cela peut prendre quelques minutes. Il reste valable 2 heures.
          </UiCardDescription>
          <UiCardDescription v-else>
            Code envoyé au {{ phone }}.
          </UiCardDescription>
        </UiCardHeader>

        <form v-if="step === 'phone'" class="flex flex-col gap-6" @submit.prevent="sendCode">
          <UiCardContent class="grid gap-4">
            <div class="grid gap-2">
              <UiLabel for="phone">
                Numéro de téléphone
              </UiLabel>
              <UiInput
                id="phone"
                v-model="phoneInput"
                type="tel"
                inputmode="tel"
                autocomplete="tel"
                placeholder="+237 6XX XX XX XX"
                required
              />
              <p v-if="phoneInput && !phone" class="text-xs text-muted-foreground">
                Utilisez le format international, avec l'indicatif du pays.
              </p>
            </div>
            <UiAlert v-if="error || reasonMessage" :variant="error ? 'destructive' : 'default'">
              <AlertCircleIcon />
              <UiAlertDescription>{{ error ?? reasonMessage }}</UiAlertDescription>
            </UiAlert>
          </UiCardContent>
          <UiCardFooter>
            <UiButton :id="SEND_BUTTON_ID" type="submit" class="w-full" :disabled="!phone || loading">
              {{ loading ? 'Envoi en cours...' : 'Recevoir le code' }}
            </UiButton>
          </UiCardFooter>
        </form>

        <form v-else class="flex flex-col gap-6" @submit.prevent="verify">
          <UiCardContent class="grid gap-4">
            <div class="flex justify-center">
              <UiPinInput id="otp" v-model="code" placeholder="○" @complete="verify">
                <UiPinInputGroup>
                  <UiPinInputSlot v-for="(_, index) in 6" :key="index" :index="index" />
                </UiPinInputGroup>
              </UiPinInput>
            </div>
            <UiAlert v-if="error" variant="destructive">
              <AlertCircleIcon />
              <UiAlertDescription>{{ error }}</UiAlertDescription>
            </UiAlert>
          </UiCardContent>
          <UiCardFooter class="flex flex-col gap-2">
            <UiButton type="submit" class="w-full" :disabled="code.length < 6 || loading">
              {{ loading ? 'Vérification...' : 'Se connecter' }}
            </UiButton>
            <div class="flex items-center justify-between w-full text-sm text-muted-foreground">
              <UiButton type="button" variant="link" class="px-0" @click="changeNumber">
                Changer de numéro
              </UiButton>
              <UiButton
                :id="SEND_BUTTON_ID"
                type="button"
                variant="link"
                class="px-0"
                :disabled="resendIn > 0 || loading"
                @click="sendCode"
              >
                {{ resendLabel(resendIn) }}
              </UiButton>
            </div>
          </UiCardFooter>
        </form>
      </UiCard>
    </main>
  </div>
</template>

<route lang="yaml">
meta:
  layout: false
  public: true
</route>
