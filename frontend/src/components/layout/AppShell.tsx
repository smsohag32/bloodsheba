import { useTranslation } from 'react-i18next';
import { Outlet } from 'react-router-dom';
import { TopNav } from './TopNav';

/** Primary page shell wrapping public and authenticated routes with consistent max-width container. */
export function AppShell() {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <TopNav />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        <Outlet />
      </main>
      <footer className="border-t border-border bg-muted/30">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="font-medium text-foreground">
            {t('brand')} — {t('tagline')}
          </p>
          <p className="max-w-2xl">{t('disclaimer')}</p>
        </div>
      </footer>
    </div>
  );
}
