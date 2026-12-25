import { useEffect, useState } from 'react';
import { MotionConfig, motion } from 'framer-motion';
import { ChatCouple } from '@/components/home/ChatCouple';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { PersonAvatar } from '@/components/home/bits';
import { useMyProfile } from '@/hooks/useMyProfile';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { 
  Home, 
  Heart, 
  User, 
  Settings, 
  LogOut, 
  Menu, 
  X,
  BookHeart,
  Bell,
  BellOff,
  LayoutDashboard,
  HelpCircle,
  Sparkles,
  Users
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { LogoMark } from '@/components/Logo';
import { useNotifications } from '@/hooks/useNotifications';

const Navigation = () => {
  const { user, signOut, ownTab, switchAccount } = useAuth();
  const { permission, requestPermission, sendInstantNotification } = useNotifications();
  const location = useLocation();
  const navigate = useNavigate();
  // the same name and picture as everywhere else in the app (not letters made from the email address)
  const profile = useMyProfile(location.pathname);
  const myName = profile?.display_name?.trim() || user?.email?.split('@')[0] || 'You';
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const isHome = location.pathname === '/';
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [location.pathname]);
  const solid = scrolled || isMobileMenuOpen;
  const slide = { type: 'spring', stiffness: 420, damping: 34 } as const;

  // a section stays highlighted on its sub-pages too (e.g. Dashboard on /dashboard/cycle)
  const isActive = (path: string) =>
    location.pathname === path || (path !== '/' && location.pathname.startsWith(`${path}/`));

  const handleNotificationToggle = async () => {
    if (permission === 'default') {
      const granted = await requestPermission();
      if (granted) {
        sendInstantNotification(
          'Notifications Enabled',
          'You\'ll now receive memory reminders and anniversary notifications!'
        );
      }
    }
  };

  const navLinks = [
    { path: '/', label: 'Home', icon: Home },
    { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, requireAuth: true },
    { path: '/demo', label: 'Demo', icon: Sparkles, visitorsOnly: true },
    { path: '/faq', label: 'FAQ', icon: HelpCircle },
  ];

  return (
    <MotionConfig reducedMotion="user">
    {/* A rounded bar floating over the page. The <nav> itself is see-through and lets clicks pass; only the bar catches them. */}
    <nav
      className={cn(
        "pointer-events-none sticky top-0 z-50 h-14 sm:h-16",
        // Home page uses the sunset palette, and its picture runs up behind the bar
        isHome && 'theme-sunset -mb-14 sm:-mb-16'
      )}
    >
      {/* sm:pt-4 leaves room above the bar for the two faces */}
      <div className="mx-auto max-w-5xl px-2 pt-2 sm:px-4 sm:pt-4">
        <div
          className={cn(
            'pointer-events-auto relative flex h-12 items-center justify-between rounded-full border pl-3 pr-2 shadow-soft backdrop-blur-xl transition-colors duration-300',
            isHome ? 'border-white/70' : 'border-border',
            solid ? 'bg-card/90' : 'bg-card/60'
          )}
        >
          {/* Logo */}
          <Link to="/" className="flex items-center gap-1.5 min-[360px]:gap-2 hover:opacity-80 transition-opacity flex-shrink min-w-0">
            <LogoMark title="" className="h-8 min-[360px]:h-9 w-auto sm:h-10 shrink-0" />
            <span className="font-serif text-[15px] min-[360px]:text-lg sm:text-xl font-bold text-foreground whitespace-nowrap">
              Couple<span className="text-primary">Connect</span>
            </span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-1">
            {navLinks.map((link) => {
              if ((link.requireAuth && !user) || (link.visitorsOnly && user)) return null;
              const Icon = link.icon;
              const active = isActive(link.path);
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    "relative flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
                    active ? "text-primary-foreground" : "text-foreground/75 hover:bg-foreground/5 hover:text-foreground"
                  )}
                >
                  {/* the highlight and the couple on it glide to whichever page you are on */}
                  {active && (
                    <>
                      <motion.span layoutId="nav-highlight" transition={slide} className="absolute inset-0 rounded-full bg-primary" />
                      <motion.span layoutId="nav-couple" transition={slide} className="pointer-events-none absolute -top-[22px] left-1/2 -ml-[28px]">
                        <ChatCouple headsOnly className="h-7 w-14" />
                      </motion.span>
                    </>
                  )}
                  <Icon className="relative w-4 h-4" />
                  <span className="relative">{link.label}</span>
                </Link>
              );
            })}
          </div>

          {/* Right side actions */}
          <div className="flex items-center gap-1 sm:gap-2">
            {/* phones have no page buttons in the bar, so the two sit next to the account picture */}
            {user && <ChatCouple headsOnly className="mr-1 hidden h-6 w-12 min-[360px]:block md:hidden" />}
            {user ? (
              <>
                {/* Notifications - Desktop */}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleNotificationToggle}
                  className={cn(
                    "hidden md:flex items-center gap-2",
                    permission === 'granted' ? 'text-primary' : 'text-muted-foreground'
                  )}
                  title={permission === 'granted' ? 'Notifications enabled' : 'Enable notifications'}
                >
                  {permission === 'granted' ? (
                    <Bell className="w-4 h-4" />
                  ) : (
                    <BellOff className="w-4 h-4" />
                  )}
                </Button>

                {/* User Menu */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" data-account-button aria-label={`Your account: ${myName}`} title={myName} className="relative h-8 w-8 sm:h-9 sm:w-9 rounded-full p-0">
                      {profile ? (
                        <PersonAvatar url={profile.avatar_url} emoji={profile.avatar_emoji} name={myName} className="h-8 w-8 text-base sm:h-9 sm:w-9 sm:text-lg" />
                      ) : (
                        <span aria-hidden className="h-8 w-8 animate-pulse rounded-full bg-muted sm:h-9 sm:w-9" />
                      )}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-56 bg-card border-border shadow-lg" align="end">
                    <div className="flex items-center justify-start gap-2 p-2">
                      <div className="flex flex-col space-y-1 leading-none">
                        <p className="font-medium text-sm text-foreground">
                          {myName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {user.email}
                        </p>
                        {ownTab && (
                          <p data-own-tab-note className="text-[11px] font-medium text-primary">Signed in on this tab only</p>
                        )}
                      </div>
                    </div>
                    <DropdownMenuSeparator />
                    
                    <DropdownMenuItem
                      onClick={() => navigate('/dashboard/memories')}
                      className="cursor-pointer"
                    >
                      <Heart className="mr-2 h-4 w-4" />
                      My Memories
                    </DropdownMenuItem>

                    <DropdownMenuItem
                      onClick={() => navigate('/dashboard/memories?book=1')}
                      className="cursor-pointer"
                      data-menu-book
                    >
                      <BookHeart className="mr-2 h-4 w-4" />
                      Memory book
                    </DropdownMenuItem>
                    
                    <DropdownMenuItem 
                      onClick={() => navigate('/settings')}
                      className="cursor-pointer"
                    >
                      <User className="mr-2 h-4 w-4" />
                      Profile Settings
                    </DropdownMenuItem>

                    {/* for trying both partners side by side while building: a second account in this tab only. Not on the live site. */}
                    {import.meta.env.DEV && (
                      <DropdownMenuItem
                        onClick={() => { void switchAccount(); }}
                        className="cursor-pointer"
                        data-switch-account
                      >
                        <Users className="mr-2 h-4 w-4" />
                        <span className="flex flex-col leading-tight">
                          Use another account
                          <span className="text-[11px] font-normal text-muted-foreground">This tab only</span>
                        </span>
                      </DropdownMenuItem>
                    )}

                    {/* Mobile-only actions */}
                    <div className="md:hidden">
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={handleNotificationToggle}
                        className="cursor-pointer"
                      >
                        {permission === 'granted' ? (
                          <>
                            <Bell className="mr-2 h-4 w-4 text-primary" />
                            Notifications On
                          </>
                        ) : (
                          <>
                            <BellOff className="mr-2 h-4 w-4" />
                            Enable Notifications
                          </>
                        )}
                      </DropdownMenuItem>
                    </div>

                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={signOut}
                      className="cursor-pointer text-destructive focus:text-destructive"
                    >
                      <LogOut className="mr-2 h-4 w-4" />
                      Sign Out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <div className="flex items-center gap-1 sm:gap-2">
                {/* (hidden below 420px, where it would sit on top of the wordmark: "Get Started" goes to the same place) */}
                <Button variant="ghost" size="sm" asChild className="hidden min-[420px]:inline-flex rounded-full text-sm">
                  <Link to="/auth">Sign In</Link>
                </Button>
                <Button variant="romantic" size="sm" asChild className="rounded-full text-sm">
                  <Link to="/auth">Get Started</Link>
                </Button>
              </div>
            )}

            {/* Mobile menu button */}
            <Button
              variant="ghost"
              size="sm"
              className="md:hidden h-8 w-8 p-0"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </Button>
          </div>
        </div>

        {/* Mobile Navigation Menu */}
        {isMobileMenuOpen && (
          <div className="pointer-events-auto absolute inset-x-2 top-full mt-1 rounded-3xl border border-border bg-card shadow-soft md:hidden">
            <div className="space-y-1 p-2">
              {navLinks.map((link) => {
                if ((link.requireAuth && !user) || (link.visitorsOnly && user)) return null;
                const Icon = link.icon;
                return (
                  <Link
                    key={link.path}
                    to={link.path}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium transition-colors",
                      isActive(link.path)
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                    )}
                  >
                    <Icon className="w-4 h-4" />
                    {link.label}
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </nav>
    </MotionConfig>
  );
};

export default Navigation;