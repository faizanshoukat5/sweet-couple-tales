import { useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/** A new page opens at its top. Going back is left alone, so you land where you were. */
export const TopOnNewPage = () => {
  const { pathname } = useLocation();
  const type = useNavigationType();
  const shown = useRef(pathname);

  useEffect(() => {
    if (pathname !== shown.current && type !== 'POP') window.scrollTo({ top: 0, behavior: 'instant' });
    shown.current = pathname;
  }, [pathname, type]);

  return null;
};
