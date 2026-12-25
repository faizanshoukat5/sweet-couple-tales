import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { invitePath, pendingInvite } from '@/lib/pendingInvite';

/** Someone who opened an invite link and then signed up may land on the home page or dashboard: take them back to it. */
export const InviteGate = () => {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user || (pathname !== '/' && pathname !== '/dashboard')) return;
    const code = pendingInvite();
    if (code) navigate(invitePath(code), { replace: true });
  }, [user, pathname, navigate]);

  return null;
};
