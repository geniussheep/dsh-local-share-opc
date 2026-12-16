// @vitest-environment jsdom
import { act, cleanup, render as renderReact, screen, waitFor } from '@testing-library/react'
import { Context, Service } from '@deepseek-ai/cordis'
import { LocaleRuntime } from '@deepseek-ai/dsh-client-locale/client'
import { SlotRegistry } from '@deepseek-ai/dsh-client-ui-renderer/client'
import type { MenuContribution } from '@deepseek-ai/dsh-client-ui-context-menu/client'
import type { TypertRemoteContribution } from '@deepseek-ai/dsh-typert-protocol'
import { describe, expect, it, vi } from 'vitest'
import { DshShareHeaderAction, DshShareOverlay, type DshShareOverlayInjected } from '../src/client/Dialog.tsx'
import { apply, inject } from '../src/client/index.ts'
import type { DshShareInjected } from '../src/client/Dialog.tsx'
import { fixtureResult } from './fixtures.ts'

class FixtureRemote extends Service {
  readonly mounts: TypertRemoteContribution[] = []
  readonly calls: unknown[] = []

  constructor(private readonly owner: Context) {
    super(owner, 'remote')
  }

  async $mount(contribution: TypertRemoteContribution): Promise<() => Promise<void>> {
    this.mounts.push(contribution)
    const dispose = this.owner.reflect.provide('remote.dshLocalShare', {
      render: async (request: unknown) => {
        this.calls.push(request)
        return { ok: true as const, value: fixtureResult() }
      },
    })
    return async () => { dispose() }
  }
}

async function bench() {
  const ctx = new Context()
  const remote = new FixtureRemote(ctx)
  const menus: MenuContribution<'session'>[] = []
  await ctx.plugin(SlotRegistry)
  const declare = ctx.slots.register({
    name: 'root',
    children: {
      'conversation.session.header.utilities': { kind: 'list', scope: 'session' },
      'shell.overlay': { kind: 'list', scope: 'root' },
      'contextMenu.icon': { kind: 'keyed', scope: 'root' },
    },
  } as never, (() => null) as never)
  const locale = new LocaleRuntime(ctx)
  locale.setLocale('en')
  ctx.provide('locale', locale)
  ctx.provide('contextMenus', {
    register: (contribution: MenuContribution<'session'>) => {
      menus.push(contribution)
      return () => {
        const index = menus.indexOf(contribution)
        if (index >= 0) menus.splice(index, 1)
      }
    },
  } as never)
  const fiber = ctx.plugin({ inject: [...inject], apply })
  await fiber
  return { ctx, remote, menus, fiber, declare }
}

describe('DSH Local Share browser composition', () => {
  it('mounts the Remote and contributes one disposable localized Header action', async () => {
    const b = await bench()
    try {
      expect(inject).toEqual(['slots', 'remote', 'locale', 'contextMenus'])
      expect(b.remote.mounts).toHaveLength(1)
      const entry = b.ctx.slots.entries('conversation.session.header.utilities')[0]
      expect(entry?.component).toBe(DshShareHeaderAction)
      expect(entry?.options).toMatchObject({ id: 'dsh-local-share', order: 100 })
      expect(entry?.locale).toBe('dsh-local-share')
      const overlayEntry = b.ctx.slots.entries('shell.overlay')[0]
      expect(overlayEntry?.component).toBe(DshShareOverlay)
      expect(b.ctx.slots.entries('contextMenu.icon')[0]?.options).toMatchObject({ key: 'dsh-local-share.share' })
      expect(b.menus).toHaveLength(1)
      expect(b.menus[0]).toMatchObject({ id: 'dsh-local-share', target: 'session', order: 550 })
      const styles = document.querySelector('style[data-dsh-local-share="true"]')
      expect(styles).not.toBeNull()
      expect(styles?.textContent).toContain('.dsh-local-share-preview-overlay-visible{transition:none}')

      const injected = (entry?.inject as unknown as () => DshShareInjected)()
      const rendered = await injected.render({
        sessionId: 's1', format: 'markdown', includeTools: false, redact: true, selectedTurnSeqs: null,
      })
      expect(rendered.filename).toBe('dsh-local-share-2026-08-14.md')
      expect(b.remote.calls).toEqual([{
        sessionId: 's1', format: 'markdown', includeTools: false, redact: true, selectedTurnSeqs: null,
      }])

      const overlayInjected = (overlayEntry?.inject as unknown as () => DshShareOverlayInjected)()
      const t = b.ctx.locale.bind('dsh-local-share')
      const { unmount } = renderReact(<DshShareOverlay {...overlayInjected} t={t} />)
      expect(screen.queryByRole('dialog')).toBeNull()
      const actions = await b.menus[0]!.resolve({ sessionId: 's-sidebar' as never, displayTitle: 'Sidebar' }, new AbortController().signal)
      expect(actions).toMatchObject([{ id: 'share', label: 'Share', icon: { key: 'dsh-local-share.share' } }])
      act(() => { void actions[0]!.run?.() })
      await waitFor(() => { expect(screen.getByRole('dialog')).toBeTruthy() })
      expect(b.remote.calls.at(-1)).toMatchObject({ sessionId: 's-sidebar' })
      act(() => { overlayInjected.onClose() })
      expect(screen.queryByRole('dialog')).toBeNull()
      unmount()
      cleanup()
    } finally {
      await b.fiber.dispose()
      b.declare()
    }
    expect(b.ctx.slots.entries('conversation.session.header.utilities')).toHaveLength(0)
    expect(b.ctx.slots.entries('shell.overlay')).toHaveLength(0)
    expect(b.ctx.slots.entries('contextMenu.icon')).toHaveLength(0)
    expect(b.menus).toHaveLength(0)
    expect(document.querySelector('style[data-dsh-local-share="true"]')).toBeNull()
    expect(b.ctx.reflect.get('remote.dshLocalShare')).toBeUndefined()
  })

  it('surfaces a Remote business error without exposing its details object', async () => {
    const b = await bench()
    try {
      const entry = b.ctx.slots.entries('conversation.session.header.utilities')[0]
      const injected = (entry?.inject as unknown as () => DshShareInjected)()
      const face = b.ctx.reflect.get('remote.dshLocalShare') as {
        render: ReturnType<typeof vi.fn>
      }
      face.render = vi.fn(async () => ({
        ok: false,
        error: { code: 'internal', message: 'safe failure', details: { private: '/Users/alice' } },
      }))
      await expect(injected.render({
        sessionId: 's1', format: 'html', includeTools: false, redact: true, selectedTurnSeqs: null,
      })).rejects.toThrow('safe failure')
    } finally {
      await b.fiber.dispose()
      b.declare()
    }
  })
})
