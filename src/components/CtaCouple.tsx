import boy from '@/assets/cta/boy.webp';
import girl from '@/assets/cta/girl.webp';
import hand from '@/assets/cta/hand.webp';
import heart from '@/assets/cta/heart.webp';
import planBoy from '@/assets/cta/plan-boy.webp';
import planGirl from '@/assets/cta/plan-girl.webp';
import cocoaBoy from '@/assets/cta/cocoa-boy.webp';
import cocoaGirl from '@/assets/cta/cocoa-girl.webp';
import './ctaCouple.css';

// The first couple peeks out from behind the card. Each picture has a straight edge on the side
// that is meant to be hidden (behind the card, or off the side of the screen). The numbers below
// are where the small pieces sit inside her picture, so keep them with the artwork.

export const CtaBoy = ({ className = '' }: { className?: string }) => (
  <img src={boy} alt="" width={240} height={349} loading="lazy" draggable={false} className={`h-auto select-none ${className}`} />
);

export const CtaGirl = ({ className = '' }: { className?: string }) => (
  <div className={`select-none ${className}`}>
    <div className="relative">
      <img src={girl} alt="" width={244} height={315} loading="lazy" draggable={false} className="h-auto w-full" />
      <img src={heart} alt="" loading="lazy" draggable={false} className="cta-heart absolute left-[26.23%] top-[1.27%] w-[15.57%]" />
    </div>
  </div>
);

/** Only her hand, on a picture the same size as hers, so it can lie on top of the card. */
export const CtaGirlHand = ({ className = '' }: { className?: string }) => (
  <img src={hand} alt="" width={244} height={315} loading="lazy" draggable={false} className={`pointer-events-none h-auto select-none ${className}`} />
);

// The other couples are drawn in front of the card. All numbers are pixels of the original
// picture: `inset` is how far the figure starts left of the card's left edge (him) or right edge
// (her), and `below` is how far it reaches under the card's bottom edge.
type Figure = { src: string; width: number; height: number; inset: number; below: number };
export type PictureScene = 'plan' | 'cocoa';

const PICTURES: Record<PictureScene, { him: Figure; her: Figure }> = {
  plan: {
    him: { src: planBoy, width: 438, height: 609, inset: 250, below: 129 },
    her: { src: planGirl, width: 353, height: 526, inset: 104, below: 129 },
  },
  cocoa: {
    him: { src: cocoaBoy, width: 360, height: 537, inset: 243, below: 61 },
    her: { src: cocoaGirl, width: 345, height: 506, inset: 89, below: 61 },
  },
};

const picture = ({ src, width, height }: Figure) => ({ src, width, height, alt: '', loading: 'lazy' as const, draggable: false });

/** Wide screens: put this next to the card, in a box exactly as wide as the card. `--u` is one picture pixel. */
export const CtaPictureCouple = ({ scene }: { scene: PictureScene }) => {
  const { him, her } = PICTURES[scene];
  const place = (f: Figure, left: string) => ({ width: `calc(var(--u) * ${f.width})`, bottom: `calc(var(--u) * ${-f.below})`, left });
  const shared = 'pointer-events-none absolute z-20 hidden h-auto max-w-none select-none lg:block';
  return (
    <>
      <img {...picture(him)} className={shared} style={place(him, `calc(var(--u) * ${-him.inset})`)} />
      <img {...picture(her)} className={shared} style={place(her, `calc(100% - var(--u) * ${her.inset})`)} />
    </>
  );
};

/** Small screens: the two stand under the card. `--s` is one picture pixel. */
export const CtaPictureRow = ({ scene }: { scene: PictureScene }) => {
  const { him, her } = PICTURES[scene];
  const size = (f: Figure) => ({ width: `calc(var(--s) * ${f.width})` });
  const shared = 'h-auto max-w-none shrink-0 select-none';
  // planning: his body is cut where the card was, so that edge goes off the side of the screen
  return scene === 'plan' ? (
    <>
      <img {...picture(her)} className={shared} style={size(her)} />
      <img {...picture(him)} className={shared} style={{ ...size(him), marginRight: 'calc(var(--s) * -187)' }} />
    </>
  ) : (
    <>
      <img {...picture(him)} className={shared} style={size(him)} />
      <img {...picture(her)} className={shared} style={size(her)} />
    </>
  );
};
