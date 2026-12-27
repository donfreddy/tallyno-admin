import { z } from 'zod'

/**
 * zod for the whole admin: import `z` from here, never from 'zod'. Compiled validators are off,
 * because zod probes `new Function('')` for them and the content security policy refuses it
 * (no 'unsafe-eval'). zod reads this setting when a schema is built, so it must run before any
 * schema exists: importing from this module guarantees it.
 */
z.config({ jitless: true })

export { z }
