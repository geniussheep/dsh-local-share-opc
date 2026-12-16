/** Browser plugin that mounts the Remote and contributes the Share header action. */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
import type {} from '@deepseek-ai/dsh-api-gateway/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-ui-context-menu/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import { IconShareOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { ShareRequest, ShareResult } from '../contract.ts'
import {
  DshShareHeaderAction,
  DshShareOverlay,
  type DshShareInjected,
  type DshShareOverlayInjected,
  type DshShareOverlayState,
} from './Dialog.tsx'
import { en, NS, zh, type DshShareLocaleKey } from './locales.ts'
import { DSH_SHARE_REMOTE } from './remote.ts'
import { adoptStyles } from './styles.ts'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    'dsh-local-share': DshShareLocaleKey
  }
}

/** Required browser services. */
export const inject = ['slots', 'remote', 'locale', 'contextMenus']

interface DshShareNamespaceFace {
  render(request: ShareRequest, signal?: AbortSignal): Promise<
    { ok: true; value: ShareResult }
    | { ok: false; error: { code: string; message: string; details: object } }
  >
}

/** Compose dictionaries, Remote binding, styles, and Session Header entry. */
export function apply(ctx: ClientContext): void {
  ctx.effect(adoptStyles, 'dsh-local-share: browser styles')
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-local-share: browser dictionaries')

  let face: DshShareNamespaceFace | undefined
  let disposed = false
  let resolveReady: (value: DshShareNamespaceFace) => void
  let rejectReady: (reason: unknown) => void
  const ready = new Promise<DshShareNamespaceFace>((resolve, reject) => {
    resolveReady = resolve
    rejectReady = reject
  })
  void ready.catch(() => {})

  ctx.effect(async () => {
    try {
      const dispose = await ctx.remote.$mount(DSH_SHARE_REMOTE)
      face = (ctx.reflect as unknown as { get(name: string): unknown })
        .get('remote.dshLocalShare') as DshShareNamespaceFace | undefined
      if (face === undefined) throw new Error('dsh-local-share: the dshLocalShare Remote namespace did not mount')
      resolveReady(face)
      return () => {
        disposed = true
        face = undefined
        void dispose()
      }
    } catch (error) {
      rejectReady(error)
      throw error
    }
  }, 'dsh-local-share: remote')

  const render = async (request: ShareRequest, signal?: AbortSignal): Promise<ShareResult> => {
    const remote = face ?? await ready
    if (disposed) throw new Error('dsh-local-share: browser plugin is disposed')
    const result = await remote.render(request, signal)
    if (!result.ok) throw new Error(result.error.message)
    return result.value
  }

  let overlayState: DshShareOverlayState | null = null
  let overlaySeq = 0
  const listeners = new Set<() => void>()
  const emitOverlay = (): void => {
    for (const listener of listeners) listener()
  }
  const openOverlay = (sessionId: SessionId): void => {
    overlaySeq += 1
    overlayState = { sessionId, seq: overlaySeq }
    emitOverlay()
  }
  const closeOverlay = (): void => {
    if (overlayState === null) return
    overlayState = null
    emitOverlay()
  }
  const subscribeOverlay = (listener: () => void): (() => void) => {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  }
  const getOverlaySnapshot = (): DshShareOverlayState | null => overlayState

  ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay',
    id: 'dsh-local-share',
    locale: NS,
    inject: (): DshShareOverlayInjected => ({
      render,
      subscribe: subscribeOverlay,
      getSnapshot: getOverlaySnapshot,
      onClose: closeOverlay,
    }),
  }, DshShareOverlay))

  ctx.slots.inject('contextMenu.icon', () => ctx.slots.register({
    name: 'contextMenu.icon',
    key: 'dsh-local-share.share',
  }, IconShareOutlineRegular))

  const t = ctx.locale.bind(NS)
  ctx.effect(() => ctx.contextMenus.register({
    id: 'dsh-local-share',
    target: 'session',
    order: 550,
    observe: () => [ctx.locale],
    resolve: ({ sessionId }) => [{
      id: 'share',
      label: t('action'),
      icon: { key: 'dsh-local-share.share' },
      run: () => { openOverlay(sessionId) },
    }],
  }), 'dsh-local-share: session menu')

  ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
    name: 'conversation.session.header.utilities',
    id: 'dsh-local-share',
    order: 100,
    locale: NS,
    inject: (): DshShareInjected => ({ render, onOpen: openOverlay }),
  }, DshShareHeaderAction))
}

export type { DshShareInjected, DshShareOverlayInjected, DshShareOverlayState, DshShareProps } from './Dialog.tsx'
