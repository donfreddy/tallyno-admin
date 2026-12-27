import { afterEach, describe, expect, it, vi } from 'vitest'

import type { SharedSession, TabChannel, TabSession } from '../tab-session'

import { createTabSession } from '../tab-session'

const NAME = 'tab-session-test'
const opened: TabSession[] = []

/** A tab: its own BroadcastChannel, as two browser tabs of the same site would have. */
function tab(session: SharedSession | null, onLogout = vi.fn(), timeoutMs = 100) {
  let current = session
  const link = createTabSession({
    channel: new BroadcastChannel(NAME) as unknown as TabChannel,
    current: () => current,
    onLogout,
    timeoutMs,
  })
  opened.push(link)
  const signOut = () => {
    current = null
  }
  return { link, onLogout, signOut }
}

const SESSION = { token: 'tok-1', phone: '+237671842701' }

afterEach(() => {
  opened.splice(0).forEach(t => t.close())
})

describe('createTabSession', () => {
  it('gives nothing when no other tab is open, so sign-in is asked', async () => {
    const lonely = tab(null)
    expect(await lonely.link.ask()).toBeNull()
  })

  it('lends the session of an open tab to a new tab', async () => {
    tab(SESSION)
    const fresh = tab(null)
    expect(await fresh.link.ask()).toEqual(SESSION)
  })

  it('a tab without a session does not answer', async () => {
    tab(null)
    const fresh = tab(null)
    expect(await fresh.link.ask()).toBeNull()
  })

  it('asks only once: a tab signed out since never takes back what it was lent', async () => {
    const open = tab(SESSION)
    const fresh = tab(null)
    expect(await fresh.link.ask()).toEqual(SESSION)
    expect(await fresh.link.ask()).toBeNull()
    open.signOut()
  })

  it('two asks at once share the same answer', async () => {
    tab(SESSION)
    const fresh = tab(null)
    const [a, b] = await Promise.all([fresh.link.ask(), fresh.link.ask()])
    expect(a).toEqual(SESSION)
    expect(b).toEqual(SESSION)
  })

  it('signing out in one tab signs out all the others, not itself again', async () => {
    const first = tab(SESSION)
    const second = tab(SESSION)
    const leaving = tab(SESSION)
    leaving.link.announceLogout()
    await vi.waitFor(() => {
      expect(first.onLogout).toHaveBeenCalledTimes(1)
      expect(second.onLogout).toHaveBeenCalledTimes(1)
    })
    expect(leaving.onLogout).not.toHaveBeenCalled()
  })

  it('a sign-out sent before the ask leaves nothing to lend, even while the leaving tab still holds its token', async () => {
    const open = tab(SESSION, vi.fn(() => open.signOut()))
    const leaving = tab(SESSION)
    leaving.link.announceLogout()
    const fresh = tab(null)
    expect(await fresh.link.ask()).toBeNull()
  })

  it('lends again once signed back in with a new token', async () => {
    const tabWithNewToken = { token: 'tok-2', phone: SESSION.phone }
    let current: SharedSession | null = SESSION
    const link = createTabSession({ channel: new BroadcastChannel(NAME) as unknown as TabChannel, current: () => current, onLogout: vi.fn() })
    opened.push(link)
    link.announceLogout()
    current = tabWithNewToken
    const fresh = tab(null)
    expect(await fresh.link.ask()).toEqual(tabWithNewToken)
  })

  it('ignores a malformed answer', async () => {
    const rogue = new BroadcastChannel(NAME)
    rogue.onmessage = (event) => {
      if (event.data?.type === 'ask') {
        rogue.postMessage({ type: 'give', session: { token: 42 } })
      }
    }
    const fresh = tab(null)
    expect(await fresh.link.ask()).toBeNull()
    rogue.close()
  })

  it('without BroadcastChannel the tab behaves as before', async () => {
    const link = createTabSession({ channel: null, current: () => SESSION, onLogout: vi.fn() })
    expect(await link.ask()).toBeNull()
    expect(() => link.announceLogout()).not.toThrow()
  })
})
