import { useState } from 'react';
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
    { path: '/faq', label: 'FAQ', icon: HelpCircle },
  ];

  return (
    <nav
      className={cn(
        "sticky top-0 z-50 bg-card/95 backdrop-blur-sm border-b border-border",
        // Home page uses the sunset palette; other pages keep the current theme until redesigned.
        location.pathname === '/' && 'theme-sunset'
      )}
    >
      <div className="container mx-auto px-3 sm:px-4">
        <div className="flex items-center justify-between h-14 sm:h-16">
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
              if (link.requireAuth && !user) return null;
              const Icon = link.icon;
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  className={cn(
                    "flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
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

          {/* Right side actions */}
          <div className="flex items-center gap-1 sm:gap-2">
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
                <Button variant="ghost" size="sm" asChild className="hidden min-[420px]:inline-flex text-sm">
                  <Link to="/auth">Sign In</Link>
                </Button>
                <Button variant="romantic" size="sm" asChild className="text-sm">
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
          <div className="md:hidden border-t border-border bg-card">
            <div className="px-3 pt-2 pb-3 space-y-1">
              {navLinks.map((link) => {
                if (link.requireAuth && !user) return null;
                const Icon = link.icon;
                return (
                  <Link
                    key={link.path}
                    to={link.path}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors",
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
  );
};

export default Navigation;