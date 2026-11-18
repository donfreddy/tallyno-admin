import 'vue-router'

export {}

declare module 'vue-router' {
  interface RouteMeta {
    // Routes need an admin session unless this is true (sign-in, error pages).
    public?: boolean
    // Permission key an admin needs to open the page (see src/constants/permissions.ts).
    requires?: import('@/constants/permissions').AdminPermission
  }
}
