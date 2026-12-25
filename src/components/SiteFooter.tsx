import { Link } from 'react-router-dom';
import { ArrowRight, Heart, Mail } from 'lucide-react';
import { LogoMark } from '@/components/Logo';
import { useAuth } from '@/hooks/useAuth';
import { CONTACT } from '@/lib/siteContact';
import sitBoy from '@/assets/couple/sit-boy.webp';
import sitGirl from '@/assets/couple/sit-girl.webp';
import heart from '@/assets/cta/heart.webp';
import './siteFooter.css';

// The foot of the public pages (home, FAQ, demo, privacy, terms). The dashboard has its own navigation and none of this.

type Item = { label: string; to: string; state?: { tab: 'signup' } };

// a link to the page you are already on takes you back to its top (other pages open at the top by themselves)
const toTop = (to: string) => () => { if (window.location.pathname === to) window.scrollTo(0, 0); };

const SiteFooter = () => {
  const { user } = useAuth();
  const signUp: Item = { label: 'Create account', to: '/auth', state: { tab: 'signup' } };
  const start: Item = user ? { label: 'Open my dashboard', to: '/dashboard' } : { ...signUp, label: 'Start your story' };
  const columns: { title: string; items: Item[] }[] = [
    { title: 'Explore', items: [{ label: 'Home', to: '/' }, { label: 'Demo', to: '/demo' }, { label: 'FAQ', to: '/faq' }] },
    {
      title: 'Account',
      items: user ? [{ label: 'Dashboard', to: '/dashboard' }, { label: 'Settings', to: '/settings' }] : [{ label: 'Sign in', to: '/auth' }, signUp],
    },
    { title: 'Legal', items: [{ label: 'Privacy', to: '/privacy' }, { label: 'Terms', to: '/terms' }] },
  ];

  return (
    <footer data-site-footer className="relative z-10 text-[#FFF1EA]">
      {/* the two of them sit on the little hill */}
      <div aria-hidden className="pointer-events-none relative z-10 -mb-2 flex items-end justify-center gap-1 sm:-mb-3">
        <img src={sitBoy} alt="" draggable={false} className="footer-sit h-24 w-auto select-none sm:h-32" />
        <img src={heart} alt="" draggable={false} className="footer-heart mb-12 h-5 w-auto select-none sm:mb-16 sm:h-7" />
        <img src={sitGirl} alt="" draggable={false} className="footer-sit footer-sit-2 h-24 w-auto select-none sm:h-32" />
      </div>
      <svg aria-hidden viewBox="0 0 1440 64" preserveAspectRatio="none" className="block h-10 w-full fill-[#4A1A2F] sm:h-16">
        <path d="M0 64V38C220 38 420 3 720 3s500 35 720 35v26Z" />
      </svg>

      {/* -mt-px closes the hairline some screens leave between the hill and the block */}
      <div className="relative -mt-px overflow-hidden bg-gradient-to-b from-[#4A1A2F] to-[#2E0F1D]">
        <div aria-hidden className="pointer-events-none absolute inset-0 text-[#FF8FA8]">
          <Heart className="absolute left-[6%] top-6 h-5 w-5 -rotate-12 fill-current opacity-20" />
          <Heart className="absolute right-[9%] top-3 h-4 w-4 rotate-12 fill-current opacity-25" />
          <Heart className="absolute right-[4%] top-1/2 h-7 w-7 rotate-6 opacity-15" />
          <Heart className="absolute bottom-16 left-[44%] h-3.5 w-3.5 -rotate-6 fill-current opacity-15" />
        </div>

        <div className="relative mx-auto grid max-w-5xl gap-10 px-6 pb-10 pt-4 md:grid-cols-[1.2fr_1fr] md:gap-16">
          <div className="text-center md:text-left">
            <Link to="/" onClick={toTop('/')} className="inline-flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#FFF1EA]"><LogoMark title="" className="h-7 w-auto" /></span>
              <span className="font-serif text-2xl font-bold text-[#FFF1EA]">Couple<span className="text-[#FF8FA8]">Connect</span></span>
            </Link>
            <p className="mt-5 text-balance font-serif text-2xl font-bold leading-tight sm:text-3xl">A little world, made for two.</p>
            <p className="mt-2 text-[#E9C3CB]">Chat, memories and plans in one private place.</p>
            <Link
              to={start.to}
              state={start.state}
              onClick={toTop(start.to)}
              className="group mt-6 inline-flex items-center gap-2 rounded-full bg-[#FFF1EA] px-7 py-3 text-sm font-semibold text-[#7A1F42] transition duration-200 hover:-translate-y-0.5 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF8FA8]"
            >
              {start.label}
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden />
            </Link>
          </div>

          <nav aria-label="Site" className="grid grid-cols-3 gap-3 text-center md:pt-2 md:text-left">
            {columns.map(({ title, items }) => (
              <div key={title}>
                <h2 className="font-sans text-xs font-bold uppercase tracking-[0.18em] text-[#FF8FA8]">{title}</h2>
                <ul className="mt-3 space-y-1">
                  {items.map((item) => (
                    <li key={item.label}>
                      <Link to={item.to} state={item.state} onClick={toTop(item.to)} className="inline-block py-1 text-sm text-[#F3D9DD] underline-offset-4 hover:text-white hover:underline">
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="relative mx-auto max-w-5xl px-6">
          <div className="flex flex-col items-center gap-3 border-t border-white/15 py-5 text-xs text-[#D4A3AF] sm:flex-row sm:justify-between">
            <a href={`mailto:${CONTACT.email}`} className="inline-flex items-center gap-2 rounded-full border border-white/20 px-4 py-2 text-sm text-[#FFF1EA] transition-colors hover:bg-white/10">
              <Mail className="h-4 w-4 text-[#FF8FA8]" aria-hidden />
              {CONTACT.email}
            </a>
            <p className="inline-flex items-center gap-1.5">
              © {new Date().getFullYear()} CoupleConnect · Made with <Heart className="h-3.5 w-3.5 fill-[#FF8FA8] text-[#FF8FA8]" aria-label="love" /> for two
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default SiteFooter;
