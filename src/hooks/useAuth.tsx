import { useState, useEffect, createContext, useContext } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { enableTabSession, isTabSession } from '@/lib/tabSession';
import { invitePath, pendingInvite } from '@/lib/pendingInvite';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signUp: (email: string, password: string, displayName?: string) => Promise<{ error: any }>;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signOut: () => Promise<void>;
  /** true when this tab has its own login (its other tabs are not affected by it, and it ends when the tab closes) */
  ownTab: boolean;
  /** sign in as someone else in this tab only, without touching the login the other tabs use */
  switchAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Set up auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        setLoading(false);
      }
    );

    // Check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signUp = async (email: string, password: string, displayName?: string) => {
    // the confirm email brings an invited person straight back to their invite, even in a different browser
    const invite = pendingInvite();
    const redirectUrl = `${window.location.origin}${invite ? invitePath(invite) : '/'}`;
    
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: displayName ? { display_name: displayName } : undefined
      }
    });
    return { error };
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error };
  };

  const ownTab = isTabSession();

  const signOut = async () => {
    // an own-tab login only ends here: "global" would also sign this account out of its other tabs and devices
    await supabase.auth.signOut(ownTab ? { scope: 'local' } : undefined);
    window.location.href = '/';
  };

  const switchAccount = async () => {
    // already on an own-tab login: just end it. Otherwise leave the shared login alone and start a separate one here.
    if (ownTab) await supabase.auth.signOut({ scope: 'local' });
    else enableTabSession();
    // a full reload: the tab's login storage is chosen when the page starts
    window.location.assign('/auth');
  };

  return (
    <AuthContext.Provider value={{
      user,
      session,
      loading,
      signUp,
      signIn,
      signOut,
      ownTab,
      switchAccount
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};