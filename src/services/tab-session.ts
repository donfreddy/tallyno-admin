/**
 * Lends the admin session to a new tab of the same site, so a Cmd+click lands on the page it
 * points to instead of the sign-in page. Tabs talk over a BroadcastChannel (same origin only):
 * a tab that starts without a session asks once, any open tab that has one answers. Nothing is
 * written anywhere else: the session still dies with the last tab, as before.
 * Signing out in one tab signs out every tab.
 */

export const TAB_SESSION_CHANNEL = 'tallyno-admin-session'

/** Long enough for an idle tab to answer, short enough not to be felt on the way to sign-in. */
export const ASK_TIMEOUT_MS = 300

export interface SharedSession {
  token: string
  phone: string
}

type TabMessage
  = | { type: 'ask' }
    | { type: 'give', session: SharedSession }
    | { type: 'logout' }

/** The part of BroadcastChannel used here, so tests can pass their own. */
export interface TabChannel {
  postMessage: (message: TabMessage) => void
  addEventListener: (type: 'message', listener: (event: MessageEvent<TabMessage>) => void) => void
  removeEventListener: (type: 'message', listener: (event: MessageEvent<TabMessage>) => void) => void
  close: () => void
}

interface Options {
  /** Null where BroadcastChannel does not exist: the tab then behaves as before. */
  channel: TabChannel | null
  /** This tab's session, if it has one. */
  current: () => SharedSession | null
  /** Another tab signed out: end this tab's session without telling the others again. */
  onLogout: () => void
  timeoutMs?: number
}

export function createTabSession({ channel, current, onLogout, timeoutMs = ASK_TIMEOUT_MS }: Options) {
  let asking: Promise<SharedSession | null> | null = null
  let answered = false
  // The token being signed out: still held while the API call runs, never lent.
  let leavingToken: string | null = null

  const onMessage = (event: MessageEvent<TabMessage>) => {
    const message = event.data
    if (message?.type === 'ask') {
      const session = current()
      if (session && session.token !== leavingToken) {
        channel?.postMessage({ type: 'give', session: { token: session.token, phone: session.phone } })
      }
    }
    else if (message?.type === 'logout') {
      onLogout()
    }
  }
  channel?.addEventListener('message', onMessage)

  /**
   * Asks the open tabs for their session; null when none answers in time. Only a new tab asks:
   * once the first answer is in, later calls get null, so a tab signed out since never takes
   * back a session it was lent earlier.
   */
  function ask(): Promise<SharedSession | null> {
    if (answered) {
      return Promise.resolve(null)
    }
    if (asking) {
      return asking
    }
    asking = new Promise((resolve) => {
      if (!channel) {
        answered = true
        resolve(null)
        return
      }
      let timer: ReturnType<typeof setTimeout> | undefined
      function onGive(event: MessageEvent<TabMessage>) {
        const message = event.data
        if (message?.type === 'give' && typeof message.session?.token === 'string' && typeof message.session?.phone === 'string') {
          done({ token: message.session.token, phone: message.session.phone })
        }
      }
      function done(session: SharedSession | null) {
        answered = true
        clearTimeout(timer)
        channel!.removeEventListener('message', onGive)
        resolve(session)
      }
      timer = setTimeout(done, timeoutMs, null)
      channel.addEventListener('message', onGive)
      channel.postMessage({ type: 'ask' })
    })
    return asking
  }

  /** This tab signed out, or its session ended: the other tabs end theirs. */
  function announceLogout() {
    leavingToken = current()?.token ?? null
    channel?.postMessage({ type: 'logout' })
  }

  function close() {
    channel?.removeEventListener('message', onMessage)
    channel?.close()
  }

  return { ask, announceLogout, close }
}

export type TabSession = ReturnType<typeof createTabSession>
