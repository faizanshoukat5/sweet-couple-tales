import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useHome } from './HomeContext';
import { HOME_PATH } from './FeatureHeader';

/** Old dashboard anchors (#albums, #goals...) now map to a page of their own. */
const HASH_ROUTES: Record<string, string> = {
  '#albums': `${HOME_PATH}/albums`,
  '#calendar': `${HOME_PATH}/calendar`,
  '#goals': `${HOME_PATH}/goals`,
  '#dates': `${HOME_PATH}/dates`,
  '#memories': `${HOME_PATH}/memories`,
  '#mood': `${HOME_PATH}/mood`,
  '#love-language-quiz': `${HOME_PATH}/quiz`,
  '#partner-quiz-results': `${HOME_PATH}/quiz`,
};

/**
 * Keeps every existing link into /dashboard working with the new layout, so nothing else in the app had to change:
 *  - /dashboard#albums (also #calendar #goals #dates #memories #mood #love-language-quiz) opens that page,
 *  - /dashboard#chat opens the chat sheet,
 *  - navigate('/dashboard', { state: { openCreate: true } }) and /dashboard?action=create open the Add memory dialog.
 * The link is then replaced by plain /dashboard, so Back and refresh do not repeat it.
 */
export function LegacyLinks() {
  const { pathname, hash, search, state } = useLocation();
  const navigate = useNavigate();
  const { setAddMemoryOpen, setChatOpen } = useHome();

  useEffect(() => {
    if (pathname.replace(/\/$/, '') !== HOME_PATH) return;
    const wantsCreate = (state as { openCreate?: boolean } | null)?.openCreate === true || new URLSearchParams(search).get('action') === 'create';
    if (wantsCreate) setAddMemoryOpen(true);

    const target = HASH_ROUTES[hash];
    if (target) navigate(target, { replace: true });
    else if (hash || wantsCreate) navigate(HOME_PATH, { replace: true, state: null });
    // open the chat after the address is cleaned: the chat adds its own Back step, and that step must sit on top of
    // plain /dashboard (not /dashboard#chat, which would open the chat again every time you pressed Back)
    if (hash === '#chat') setChatOpen(true);
  }, [pathname, hash, search, state, navigate, setAddMemoryOpen, setChatOpen]);

  return null;
}
