import 'vue-router'

export {}

declare module 'vue-router' {
  interface RouteMeta {
    // Routes need an admin session unless this is true (sign-in, error pages).
    public?: boolean
  }
}
