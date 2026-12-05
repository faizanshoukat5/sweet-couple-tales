/**
 * The chat logo: two speech bubbles with a heart in each (deep wine and rose pink) and two little sparks.
 * Flat colours, no gradients or blur. Used for the Chat button, the Chat tab in the phone's bottom bar and the chat
 * panel's header. The same artwork lives, standalone, in public/chat-logo.svg.
 *
 * It is about 1.2 : 1 (a little wider than tall): size it by height, e.g. "h-7 w-auto".
 */
export const CHAT_LOGO_VIEWBOX = '100 85 410 345';

const WINE = '#6E1630';
const PINK = '#E8688A';
const CREAM = '#FDF3EF';
/** lucide's heart outline, drawn in a 24 x 24 box */
const HEART = 'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z';

export function ChatLogo({ className, title = 'Chat' }: { className?: string; title?: string }) {
  const decorative = title === '';
  return (
    <svg
      viewBox={CHAT_LOGO_VIEWBOX}
      className={className}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : title}
      aria-hidden={decorative ? true : undefined}
      focusable="false"
    >
      {/* sparks */}
      <path d="M397 152 L406 103 M430 168 L466 131" fill="none" stroke={WINE} strokeWidth="12" strokeLinecap="round" />
      {/* wine bubble, tail bottom-left */}
      <ellipse cx="242" cy="243" rx="122" ry="105" fill={WINE} />
      <path d="M138 383 C165 378 196 362 224 334 L166 308 C166 340 156 366 138 383 Z" fill={WINE} />
      <path d={HEART} fill={CREAM} transform="translate(179.6 175.6) scale(4.7)" />
      {/* pink bubble in front, edged in the page colour so it reads as a separate bubble, tail bottom-right */}
      <ellipse cx="388" cy="300" rx="103" ry="94" fill={PINK} stroke={CREAM} strokeWidth="9" />
      <path d="M425 375 C450 392 478 402 498 421 C487 397 480 372 478 340 Z" fill={PINK} />
      <path d={HEART} fill={CREAM} transform="translate(348.8 256.8) scale(4.1)" />
    </svg>
  );
}

export default ChatLogo;
