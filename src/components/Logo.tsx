import { ChatLogo } from '@/components/ChatLogo';

/**
 * CoupleConnect mark: two speech bubbles with a heart in each (deep wine and rose pink) and two little sparks, two
 * people talking. Flat colours only (no gradient, glass or blur). The artwork itself lives in ChatLogo.tsx, which
 * the chat button also uses; this is the same drawing under the brand's name.
 *
 * The mark is a little wider than tall (about 1.2 : 1): size it by height, e.g. "h-9 w-auto".
 *
 * The brand files in public/ (favicon.*, apple-touch-icon.png, og-image.png, coupleconnect-logo*.svg,
 * safari-pinned-tab.svg) are rebuilt from the same drawing by logo-ideas/bubbles-source/bubbles-build.mjs
 * (it points at scratch paths: edit the constants at the top to rerun).
 * The previous mark ("Bold CC", two joined C's) is saved in logo-ideas/backup-bold-cc-v2/.
 */

type LogoMarkProps = {
  className?: string;
  /** Accessible name. Pass "" when the mark sits next to the visible wordmark. */
  title?: string;
};

export function LogoMark({ className, title = 'CoupleConnect' }: LogoMarkProps) {
  return <ChatLogo className={className} title={title} />;
}

export default LogoMark;
