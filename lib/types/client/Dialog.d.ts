import type { ReactNode } from 'react';
import type { SessionId } from '@deepseek-ai/dsh-session/types';
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client';
import type { ShareRequest, ShareResult } from '../contract.ts';
import { NS } from './locales.ts';
/** Browser operation injected into the Session-scoped slot contribution. */
export interface DshShareInjected {
    render: (request: ShareRequest, signal?: AbortSignal) => Promise<ShareResult>;
    onOpen?: (sessionId: SessionId) => void;
}
/** Shared target state for the root-level Share modal overlay. */
export interface DshShareOverlayState {
    sessionId: SessionId;
    seq: number;
}
/** Browser operations injected into the root-level Share overlay contribution. */
export interface DshShareOverlayInjected {
    render: (request: ShareRequest, signal?: AbortSignal) => Promise<ShareResult>;
    subscribe: (listener: () => void) => () => void;
    getSnapshot: () => DshShareOverlayState | null;
    onClose: () => void;
}
/** Complete props synthesized by the Session Header slot renderer. */
export type DshShareProps = PropsRuntime<'conversation.session.header.utilities'> & PropsLocale<typeof NS> & InjectFace<DshShareInjected>;
/** Complete props synthesized by the root overlay slot renderer. */
export type DshShareOverlayProps = PropsLocale<typeof NS> & InjectFace<DshShareOverlayInjected>;
interface DshShareModalProps {
    open: boolean;
    sessionId: SessionId;
    onClose: () => void;
    render: (request: ShareRequest, signal?: AbortSignal) => Promise<ShareResult>;
    t: DshShareProps['t'];
}
/** Render the Share preview and export modal for a specific Session. */
export declare function DshShareModal({ open, sessionId, onClose, render, t }: DshShareModalProps): ReactNode;
/** Render one Session's Share header button, opening the shared overlay when provided. */
export declare function DshShareHeaderAction({ sessionId, render, onOpen, t }: DshShareProps): ReactNode;
/** Root-level Share overlay mounted in `shell.overlay` for header and sidebar menu actions. */
export declare function DshShareOverlay({ render, subscribe, getSnapshot, onClose, t }: DshShareOverlayProps): ReactNode;
/** Narrow SessionId import retained for declaration consumers. */
export type { SessionId };
