import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import DashboardBackground from '@/components/DashboardBackground';
import DemoShowcase from '@/components/DemoShowcase';
import SiteFooter from '@/components/SiteFooter';

const Demo = () => {
  const navigate = useNavigate();
  // 'default' is the first page of the visit (a link from outside, a bookmark): there is nothing of ours to go back to
  const cameFromSite = useLocation().key !== 'default';
  const goBack = () => (cameFromSite ? navigate(-1) : navigate('/'));

  // the same sunset look as the other pages; on <body> too, so the top bar follows
  useEffect(() => {
    document.title = 'Try the demo | CoupleConnect';
    document.body.classList.add('theme-sunset');
    window.scrollTo(0, 0);
    return () => document.body.classList.remove('theme-sunset');
  }, []);

  return (
    <div className="theme-sunset relative min-h-screen bg-background text-foreground">
      <DashboardBackground />
      <main className="relative z-10">
        {/* stays under the top bar while you scroll: the page can open part way down, on the feature that was asked for */}
        <div className="pointer-events-none sticky top-[3.75rem] z-30 -mb-11 mx-auto max-w-5xl px-4 sm:top-[4.75rem]">
          <button
            type="button"
            onClick={goBack}
            aria-label="Go back"
            className="pointer-events-auto inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-white bg-white/90 text-sm font-semibold text-[#66283A] shadow-soft backdrop-blur-sm transition hover:-translate-x-0.5 hover:bg-white hover:text-[#B73158] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B73158] sm:px-4"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden />
            <span className="hidden sm:inline">Back</span>
          </button>
        </div>
        <DemoShowcase />
      </main>
      <SiteFooter />
    </div>
  );
};

export default Demo;
