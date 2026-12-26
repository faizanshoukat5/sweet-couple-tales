import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { endPasswordReset, openedEmailLink, resetLinkExpired, resettingPassword, startPasswordReset } from '@/lib/recovery';

/** Takes whoever opened a "reset your password" email to the screen where the new password is typed, wherever the link landed. */
export function RecoveryGate() {
  const { loading } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const sent = useRef(false);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(event => {
      // the password was saved (in this tab or another), or they signed out: there is nothing left to reset
      if (event === 'USER_UPDATED' || event === 'SIGNED_OUT') endPasswordReset();
      if (event !== 'PASSWORD_RECOVERY' || !openedEmailLink) return;
      startPasswordReset();
      navigate('/reset-password', { replace: true });
    });
    return () => subscription.unsubscribe();
  }, [navigate]);

  // only once the client has finished reading the address (moving earlier would throw the link's sign-in away)
  useEffect(() => {
    if (loading || sent.current) return;
    sent.current = true;
    if ((resettingPassword() || resetLinkExpired) && pathname !== '/reset-password') navigate('/reset-password', { replace: true });
  }, [loading, pathname, navigate]);

  return null;
}
