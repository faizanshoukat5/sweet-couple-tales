/**
 * Our own little couple, sitting on top of the Chat button with their legs dangling over it. Drawn by hand as SVG;
 * the swinging legs and the beating heart are animated in chatFab.css.
 */
export function ChatCouple({ className, headsOnly = false }: { className?: string; headsOnly?: boolean }) {
  // headsOnly: just the two faces and the heart, peeking over something (the top bar uses this)
  return (
    <svg
      viewBox={headsOnly ? '17 -1 63 37' : '0 0 96 66'}
      className={className}
      data-chat-couple={headsOnly ? undefined : true}
      aria-hidden
      focusable="false"
    >
      {!headsOnly && (
        <>
        <g className="couple-legs">
          <g stroke="#3D4466" strokeWidth="6" strokeLinecap="round" fill="none"><path d="M29 49 L26.5 60"/><path d="M39 49 L38.5 61"/></g>
          <g fill="#2B3047" stroke="#fff" strokeWidth="0.8"><ellipse cx="25.2" cy="62" rx="5" ry="3.1"/><ellipse cx="39.2" cy="63" rx="5" ry="3.1"/></g>
        </g>
        <g className="couple-legs couple-legs-2">
          <g stroke="#F4C29D" strokeWidth="5" strokeLinecap="round" fill="none"><path d="M58 49 L58 60"/><path d="M67 49 L69.5 59"/></g>
          <g fill="#B73158"><ellipse cx="58.5" cy="62" rx="4.4" ry="2.9"/><ellipse cx="70.5" cy="61" rx="4.4" ry="2.9"/></g>
        </g>
        <path d="M50 24 C48 4 77 4 76 24 C75.5 33 80 37 74 41 C68 44 56 44 51 41 C46 37 50 31 50 24 Z" fill="#33202A"/>
        <path d="M18 52 L19 43 C20 36.5 25 34 34 34 C43 34 48 36.5 49 43 L50 52 Z" fill="#3F7299" stroke="#4A2330" strokeWidth="1.4" strokeLinejoin="round"/>
        <path d="M29 35 Q34 40 39 35" fill="none" stroke="#2C5273" strokeWidth="1.8" strokeLinecap="round"/>
        <path d="M50 52 C51 40 55 34 63 34 C71 34 75 40 76 52 Z" fill="#FF8D86" stroke="#4A2330" strokeWidth="1.4" strokeLinejoin="round"/>
        <path d="M42 41 C52 36 66 36 73 43" fill="none" stroke="#4A2330" strokeWidth="6.8" strokeLinecap="round"/>
        <path d="M42 41 C52 36 66 36 73 43" fill="none" stroke="#3F7299" strokeWidth="4.6" strokeLinecap="round"/>
        <circle cx="73.5" cy="43.5" r="2.8" fill="#F4C29D" stroke="#4A2330" strokeWidth="1"/>
        </>
      )}
        <g transform="rotate(5 34 34)">
          <g fill="#EDB78F" stroke="#4A2330" strokeWidth="1.3"><circle cx="21.5" cy="25" r="2.8"/><circle cx="46.5" cy="25" r="2.8"/></g>
          <path d="M22 19 C22 9 46 9 46 19 L46 26.5 C46 32.5 40.5 36 34 36 C27.5 36 22 32.5 22 26.5 Z" fill="#EDB78F" stroke="#4A2330" strokeWidth="1.4" strokeLinejoin="round"/>
          <path d="M21.5 22 C19.5 13 23 8.5 29 9 C31 4.5 41 3.5 43.5 8.5 C48 10 48.5 16 46.5 22 C45.5 19 45 17 43.5 15.5 C39 16.5 35 16 31 14 C29 15.5 26.5 16 24.5 15.8 C23 17.5 22.5 19.5 21.5 22 Z" fill="#3B2418" stroke="#4A2330" strokeWidth="1.2" strokeLinejoin="round"/>
          <g fill="none" stroke="#3B2418" strokeWidth="1.9" strokeLinecap="round"><path d="M26.2 20.6 L31.2 20"/><path d="M36.8 20 L41.8 20.6"/></g>
          <g fill="#4A2330"><circle cx="29" cy="24.6" r="1.8"/><circle cx="39" cy="24.6" r="1.8"/></g>
          <path d="M30.5 29.6 Q34.5 32.8 38.5 29" fill="none" stroke="#4A2330" strokeWidth="1.6" strokeLinecap="round"/>
        </g>
        <g transform="rotate(-8 62 34)">
          <circle cx="62" cy="23" r="12.4" fill="#F4C29D" stroke="#4A2330" strokeWidth="1.4"/>
          <path d="M49.6 23 C48.5 11 57 8 64 9.5 C71 10.5 76 16 74.8 23 C68 22 63 19 60.5 14.5 C58.5 19 54.5 22 49.6 23 Z" fill="#33202A"/>
          <g fill="#B73158" stroke="#4A2330" strokeWidth="0.9" strokeLinejoin="round"><path d="M71 12 L77.5 7.5 L78 15 Z"/><path d="M71 12 L66 6.5 L73.5 5.5 Z"/><circle cx="71.5" cy="11.5" r="2.3"/></g>
          <g fill="none" stroke="#4A2330" strokeWidth="1.6" strokeLinecap="round"><path d="M55 24.5 q2.2 -2.6 4.4 0"/><path d="M65 24.5 q2.2 -2.6 4.4 0"/><path d="M59.6 29 q2.6 2.8 5.2 0"/></g>
          <g fill="#F2777F" opacity="0.65"><ellipse cx="54" cy="29" rx="2.6" ry="1.7"/><ellipse cx="70" cy="29" rx="2.6" ry="1.7"/></g>
        </g>
        <path className="couple-heart" d="M47 9 C40 4.5 41 -0.2 44.5 0.4 C46 0.6 46.7 1.6 47 2.4 C47.3 1.6 48 0.6 49.5 0.4 C53 -0.2 54 4.5 47 9 Z" fill="#E8406A" stroke="#fff" strokeWidth="1.2" strokeLinejoin="round"/>
    </svg>
  );
}
