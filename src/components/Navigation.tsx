import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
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
  Download,
  Bell,
  BellOff,
  LayoutDashboard,
  HelpCircle,
  Users
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { LogoMark } from '@/components/Logo';
import { useMemories } from '@/hooks/useMemories';
import { useNotifications } from '@/hooks/useNotifications';

const Navigation = () => {
  const { user, signOut, ownTab, switchAccount } = useAuth();
  const { exportMemories, memories } = useMemories();
  const { permission, requestPermission, sendInstantNotification } = useNotifications();
  const location = useLocation();
  const navigate = useNavigate();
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

  const getInitials = (email: string) => {
    return email.split('@')[0].slice(0, 2).toUpperCase();
  };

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

                {/* Export - Desktop */}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={exportMemories}
                  disabled={memories.length === 0}
                  className="hidden md:flex items-center gap-2"
                  title="Export memories"
                >
                  <Download className="w-4 h-4" />
                </Button>

                {/* User Menu */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="relative h-8 w-8 sm:h-9 sm:w-9 rounded-full">
                      <Avatar className="h-8 w-8 sm:h-9 sm:w-9">
                        <AvatarImage src="" alt={user.email || 'User'} />
                        <AvatarFallback className="bg-primary text-primary-foreground text-xs sm:text-sm">
                          {getInitials(user.email || 'U')}
                        </AvatarFallback>
                      </Avatar>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-56 bg-card border-border shadow-lg" align="end">
                    <div className="flex items-center justify-start gap-2 p-2">
                      <div className="flex flex-col space-y-1 leading-none">
                        <p className="font-medium text-sm text-foreground">
                          {user.email?.split('@')[0]}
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
                      onClick={() => navigate('/settings')}
                      className="cursor-pointer"
                    >
                      <User className="mr-2 h-4 w-4" />
                      Profile Settings
                    </DropdownMenuItem>

                    {/* a different account in this tab, without signing the other tabs out or changing their account */}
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
                      
                      <DropdownMenuItem
                        onClick={exportMemories}
                        disabled={memories.length === 0}
                        className="cursor-pointer"
                      >
                        <Download className="mr-2 h-4 w-4" />
                        Export Memories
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