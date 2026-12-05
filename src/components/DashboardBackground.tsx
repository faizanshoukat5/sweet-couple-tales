import heroPhoto from '@/assets/hero-romantic.jpg';

/**
 * Page background for the Dashboard. It is fixed to the window, so the cards scroll over it. The old falling-hearts
 * decorations (RomanticDecor / SideGutterRain) were removed from the Dashboard, so this layer is the whole background.
 *
 *  - scheme (default): built only from the theme's own colours (blush, peach, coral glow, rose), so it always matches
 *    the colour scheme: change the palette in index.css and this background follows
 *  - photo: the home page's sunset photo, softly washed with cream
 *  - glow: peach sky with a golden glow top right and coral washes (fixed colours)
 *  - paper: calm cream with a faint dot texture
 *  - dusk: richer peach to rose
 */
export type DashboardBackgroundVariant = 'scheme' | 'photo' | 'glow' | 'paper' | 'dusk';

const PRESETS: Record<DashboardBackgroundVariant, string> = {
  scheme: [
    // coral glow top right (primary-glow), peach cloud top left (secondary), a faint rose wash at the bottom (primary)
    'radial-gradient(60% 45% at 92% 0%, hsl(var(--primary-glow) / 0.38), hsl(var(--primary-glow) / 0) 70%)',
    'radial-gradient(55% 50% at 0% 12%, hsl(var(--secondary) / 0.55), hsl(var(--secondary) / 0) 70%)',
    'radial-gradient(70% 45% at 50% 108%, hsl(var(--primary) / 0.12), hsl(var(--primary) / 0) 70%)',
    // blush (accent) at the top easing into the page colour (background)
    'linear-gradient(180deg, hsl(var(--accent)) 0%, hsl(var(--background)) 55%, hsl(var(--background)) 100%)',
  ].join(', '),
  photo: `linear-gradient(180deg, rgba(255, 243, 236, 0.42) 0%, rgba(255, 245, 240, 0.82) 38%, #FFF5F0 78%), url("${heroPhoto}") center top / cover no-repeat`,
  glow: [
    'radial-gradient(60% 42% at 88% 0%, rgba(255, 214, 150, 0.60), rgba(255, 214, 150, 0) 70%)',
    'radial-gradient(55% 45% at 0% 18%, rgba(255, 150, 140, 0.30), rgba(255, 150, 140, 0) 70%)',
    'radial-gradient(60% 40% at 50% 105%, rgba(255, 176, 168, 0.28), rgba(255, 176, 168, 0) 70%)',
    'linear-gradient(180deg, #FFE3D3 0%, #FFECE2 30%, #FFF4EE 62%, #FFF7F3 100%)',
  ].join(', '),
  paper:
    'radial-gradient(rgba(183, 49, 88, 0.09) 1.3px, transparent 1.5px) 0 0 / 24px 24px, radial-gradient(60% 34% at 82% 0%, rgba(255, 214, 150, 0.35), transparent 70%), #FFF5F0',
  dusk: 'radial-gradient(55% 40% at 85% 0%, rgba(255, 226, 170, 0.55), transparent 70%), linear-gradient(180deg, #FFD9C9 0%, #FFC9C0 46%, #F7B8BC 100%)',
};

const DashboardBackground = ({ variant = 'scheme' }: { variant?: DashboardBackgroundVariant }) => (
  <div
    aria-hidden
    data-dashboard-bg
    className="pointer-events-none fixed inset-0 z-0"
    style={{ background: PRESETS[variant] }}
  />
);

export default DashboardBackground;
