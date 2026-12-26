import { useEffect, useState } from 'react';
import peekBoy from '@/assets/auth/peek-boy.webp';
import peekGirl from '@/assets/auth/peek-girl.webp';
import together from '@/assets/auth/together.webp';
import cornerBoy from '@/assets/auth/corner-boy.webp';
import cornerGirl from '@/assets/auth/corner-girl.webp';

// The couple on the sign-in page, in one of three poses picked afresh on each visit.
// The numbers that place them were measured on the pictures, so keep them with the artwork:
// percentages are of the width of the card a figure leans on.

export type AuthScene = 'peek' | 'corners' | 'together';
const SCENES: AuthScene[] = ['peek', 'corners', 'together'];
const LAST = 'cc_auth_scene';

/** A random pose, never the same as the one before. */
export const useAuthScene = () => {
  const [scene] = useState<AuthScene>(() => {
    let last: string | null = null;
    try { last = localStorage.getItem(LAST); } catch { /* storage may be blocked */ }
    const choices = SCENES.filter((s) => s !== last);
    return choices[Math.floor(Math.random() * choices.length)];
  });
  useEffect(() => {
    try { localStorage.setItem(LAST, scene); } catch { /* storage may be blocked */ }
  }, [scene]);
  return scene;
};

// lazy, so that the poses a screen never shows are never downloaded
const shared = { alt: '', loading: 'lazy' as const, decoding: 'async' as const, draggable: false };
const look = 'pointer-events-none absolute z-20 h-auto max-w-none select-none animate-in fade-in duration-700 motion-reduce:animate-none';

/** Put this inside a `relative` box that is exactly the size of the left-hand card. */
export const AuthInfoCardCouple = ({ scene }: { scene: AuthScene }) => (
  <>
    {scene === 'peek' && (
      <img {...shared} data-auth-figure="peek-boy" src={peekBoy} width={666} height={846}
        className={`${look} bottom-full left-[-23.9%] mb-[-19.54%] hidden w-[57.07%] min-[1200px]:block`} />
    )}
    {/* also stands in for the other two poses where the sides are too narrow for them */}
    <img {...shared} data-auth-figure="together" src={together} width={1068} height={551}
      className={`${look} bottom-full left-[5.4%] mb-[-1px] w-[91.5%] ${scene === 'together' ? 'block' : 'block min-[1200px]:hidden'}`} />
  </>
);

/** Put this inside a `relative` box that is exactly the size of the form card. */
export const AuthFormCardCouple = ({ scene }: { scene: AuthScene }) =>
  scene === 'peek' ? (
    <img {...shared} data-auth-figure="peek-girl" src={peekGirl} width={552} height={708}
      className={`${look} left-[88.4%] top-0 mt-[-20.65%] hidden w-[40%] min-[1200px]:block`} />
  ) : null;

/** The two who stand in the bottom corners of a wide window. */
export const AuthCornerCouple = ({ scene }: { scene: AuthScene }) => {
  if (scene !== 'corners') return null;
  // as wide as the margin beside the cards allows, and never taller than about half the window
  const width = { width: 'min(340px, 42vh, calc((100vw - 896px) / 2 + 30px))' };
  const corner = `${look} !fixed bottom-0 hidden min-[1200px]:block`;
  return (
    <>
      <img {...shared} data-auth-figure="corner-boy" src={cornerBoy} width={616} height={816} className={`${corner} left-0`} style={width} />
      <img {...shared} data-auth-figure="corner-girl" src={cornerGirl} width={560} height={770} className={`${corner} right-0`} style={width} />
    </>
  );
};

/** Phones: a small pair looking over the top of the form card. */
export const AuthPhoneCouple = ({ scene }: { scene: AuthScene }) => (
  <div aria-hidden data-auth-phone-couple className="pointer-events-none relative z-20 mb-[-1px] flex items-end justify-center md:hidden">
    {scene === 'corners' ? (
      // they stand taller than the space there is, so only head and shoulders show
      <>
        <div className="aspect-[308/282] w-[34%] max-w-[140px] overflow-hidden">
          <img {...shared} src={cornerBoy} width={616} height={816} className="h-auto w-full select-none" />
        </div>
        <div className="ml-4 aspect-[280/262] w-[31%] max-w-[127px] overflow-hidden">
          <img {...shared} src={cornerGirl} width={560} height={770} className="h-auto w-full select-none" />
        </div>
      </>
    ) : (
      <img {...shared} src={together} width={1068} height={551} className="h-auto w-[72%] max-w-[290px] select-none" />
    )}
  </div>
);
