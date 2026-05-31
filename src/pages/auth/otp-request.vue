<script setup lang="ts">
import AuthTitle from './components/auth-title.vue'

const phone = ref('')
</script>

<template>
  <div class="flex items-center justify-center min-h-screen p-4 min-w-screen">
    <main class="flex flex-col gap-4">
      <AuthTitle />
      <UiCard class="w-full max-w-sm">
        <UiCardHeader>
          <UiCardTitle class="text-2xl">
            Request OTP
          </UiCardTitle>
          <UiCardDescription>
            Enter your phone number to receive a one-time passcode.
          </UiCardDescription>
        </UiCardHeader>
        <UiCardContent class="grid gap-4">
          <div class="grid gap-2">
            <UiLabel for="phone">
              Phone Number
            </UiLabel>
            <UiInput id="phone" v-model="phone" type="tel" placeholder="+225 XX XX XX XX" required />
          </div>
        </UiCardContent>
        <UiCardFooter class="flex flex-col gap-2">
          <UiButton class="w-full" :disabled="!phone">
            Send OTP
          </UiButton>
        </UiCardFooter>
      </UiCard>
    </main>
  </div>
</template>
