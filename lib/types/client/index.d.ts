/** Browser plugin that mounts the Remote and contributes the Share header action. */
import type { Context as ClientContext } from '@deepseek-ai/cordis';
import { type DshShareLocaleKey } from './locales.ts';
declare module '@deepseek-ai/dsh-client-ui-slots/client' {
    interface LocaleNamespaceMap {
        'dsh-local-share': DshShareLocaleKey;
    }
}
/** Required browser services. */
export declare const inject: string[];
/** Compose dictionaries, Remote binding, styles, and Session Header entry. */
export declare function apply(ctx: ClientContext): void;
export type { DshShareInjected, DshShareOverlayInjected, DshShareOverlayState, DshShareProps } from './Dialog.tsx';
