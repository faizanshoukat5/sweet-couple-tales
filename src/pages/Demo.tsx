import { useEffect } from 'react';
import DashboardBackground from '@/components/DashboardBackground';
import DemoShowcase from '@/components/DemoShowcase';
import SiteFooter from '@/components/SiteFooter';

const Demo = () => {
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
        <DemoShowcase />
      </main>
      <SiteFooter />
    </div>
  );
};

export default Demo;
