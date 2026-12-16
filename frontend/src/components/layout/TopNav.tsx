import { useState } from 'react';
import {
  Droplet,
  Globe,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Siren,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { setAppLanguage } from '@/i18n';
import { cn } from '@/lib/utils';
import { useTheme } from '@/providers/ThemeProvider';
import { useLogoutMutation } from '@/store/api';
import { clearSession } from '@/store/authSlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';

/** Shared responsive navigation bar with EN/BN toggle, theme menu, and auth controls. */
export function TopNav() {
  const { t, i18n } = useTranslation();
  const { theme, setTheme } = useTheme();
  const user = useAppSelector((s) => s.auth.user);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [logout] = useLogoutMutation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const currentLang = i18n.language === 'bn' ? 'bn' : 'en';
  const defaultDashboard =
    user?.role === 'super_admin'
      ? '/dashboard/admin'
      : user?.role === 'moderator'
        ? '/dashboard/moderator'
        : '/dashboard/donor';

  async function handleLogout() {
    try {
      await logout().unwrap();
    } catch {
      // Clear local session even if the refresh cookie already expired.
    } finally {
      dispatch(clearSession());
      navigate('/');
    }
  }

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
      isActive ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:text-foreground',
    );

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight text-foreground">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Droplet className="h-4 w-4" />
            </span>
            <span>{t('brand')}</span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
            <NavLink to="/donors" className={navLinkClass}>
              {t('nav.findDonors')}
            </NavLink>
            <NavLink to="/requests" className={navLinkClass}>
              {t('nav.emergencyFeed')}
            </NavLink>
            {user ? (
              <NavLink to={defaultDashboard} className={navLinkClass}>
                Dashboard
              </NavLink>
            ) : null}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <Button asChild size="sm" className="hidden sm:inline-flex">
            <Link to="/sos">
              <Siren className="h-3.5 w-3.5" />
              {t('nav.sosRequest')}
            </Link>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setAppLanguage(currentLang === 'en' ? 'bn' : 'en')}
            aria-label="Toggle language"
            className="px-2 text-xs font-medium"
          >
            <Globe className="h-3.5 w-3.5" />
            {currentLang === 'en' ? 'বাংলা' : 'EN'}
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="icon" aria-label="Switch theme">
                {theme === 'dark' ? (
                  <Moon className="h-4 w-4" />
                ) : theme === 'light' ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Monitor className="h-4 w-4" />
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setTheme('light')}>
                <Sun className="h-4 w-4" /> Light
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setTheme('dark')}>
                <Moon className="h-4 w-4" /> Dark
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setTheme('system')}>
                <Monitor className="h-4 w-4" /> System
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" size="sm" className="hidden sm:inline-flex">
                  <UserIcon className="h-3.5 w-3.5" />
                  <span className="max-w-[120px] truncate">{user.fullName}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => navigate(defaultDashboard)}>
                  Dashboard
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate('/donor/profile')}>
                  {t('nav.profile')}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate('/donor/history')}>
                  {t('nav.history')}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate('/donor/card')}>
                  {t('nav.donorCard')}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleLogout} className="text-destructive">
                  <LogOut className="h-4 w-4" /> {t('nav.logout')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="hidden items-center gap-1.5 sm:flex">
              <Button asChild variant="ghost" size="sm">
                <Link to="/login">{t('nav.login')}</Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link to="/register">{t('nav.register')}</Link>
              </Button>
            </div>
          )}

          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button type="button" variant="ghost" size="icon" className="md:hidden" aria-label="Menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left">
              <SheetHeader>
                <SheetTitle>{t('brand')}</SheetTitle>
              </SheetHeader>
              <div className="flex flex-col gap-1.5">
                <Link
                  to="/sos"
                  onClick={() => setMobileOpen(false)}
                  className="mb-2 inline-flex items-center justify-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"
                >
                  <Siren className="h-4 w-4" />
                  {t('nav.sosRequest')}
                </Link>
                <Link to="/donors" onClick={() => setMobileOpen(false)} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
                  {t('nav.findDonors')}
                </Link>
                <Link to="/requests" onClick={() => setMobileOpen(false)} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
                  {t('nav.emergencyFeed')}
                </Link>
                {user ? (
                  <>
                    <Link to="/donor/profile" onClick={() => setMobileOpen(false)} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
                      {t('nav.profile')}
                    </Link>
                    <Link to="/donor/history" onClick={() => setMobileOpen(false)} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
                      {t('nav.history')}
                    </Link>
                    <Link to="/donor/card" onClick={() => setMobileOpen(false)} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
                      {t('nav.donorCard')}
                    </Link>
                    <Button
                      type="button"
                      variant="outline"
                      className="mt-3 justify-start text-destructive"
                      onClick={() => {
                        setMobileOpen(false);
                        void handleLogout();
                      }}
                    >
                      <LogOut className="h-4 w-4" /> {t('nav.logout')}
                    </Button>
                  </>
                ) : (
                  <div className="mt-3 flex flex-col gap-2">
                    <Button asChild variant="outline" onClick={() => setMobileOpen(false)}>
                      <Link to="/login">{t('nav.login')}</Link>
                    </Button>
                    <Button asChild onClick={() => setMobileOpen(false)}>
                      <Link to="/register">{t('nav.register')}</Link>
                    </Button>
                  </div>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
