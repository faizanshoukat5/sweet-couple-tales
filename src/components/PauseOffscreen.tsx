import { useEffect, useRef, useState } from 'react';

/**
 * CSS animations keep running, and keep the browser busy, even when nobody can see them. This stops the ones inside it
 * while this part of the page is off screen; they carry on from the same place when it comes back.
 * (The rule that does the pausing is `[data-offscreen]` in index.css.)
 */
const PauseOffscreen = ({ children }: { children: React.ReactNode }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [offscreen, setOffscreen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    // a margin, so things are already moving by the time they scroll into view
    const watch = new IntersectionObserver((entries) => setOffscreen(!entries[entries.length - 1].isIntersecting), { rootMargin: '200px' });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  return (
    <div ref={ref} data-offscreen={offscreen || undefined}>
      {children}
    </div>
  );
};

export default PauseOffscreen;
