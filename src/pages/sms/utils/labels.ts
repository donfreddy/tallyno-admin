import type { DeliveryStatus, NotificationChannel, SmsPurpose, SmsStatus } from '@/services/api/comms.api'

export const SMS_STATUS_LABELS: Record<SmsStatus, string> = {
  PENDING: 'En attente',
  SENT: 'Envoyé',
  FAILED: 'Échec',
}

export const PURPOSE_LABELS: Record<SmsPurpose, string> = {
  INVITE: 'Invitation',
  NOTIFICATION: 'Notification',
}

export const DELIVERY_STATUS_LABELS: Record<DeliveryStatus, string> = {
  PENDING: 'En attente',
  SENT: 'Envoyé',
  DELIVERED: 'Remis',
  FAILED: 'Échec',
}

export const CHANNEL_LABELS: Record<NotificationChannel, string> = {
  IN_APP: 'Dans l\'app',
  PUSH: 'Push',
  SMS: 'SMS',
  WHATSAPP: 'WhatsApp',
  EMAIL: 'E-mail',
}
