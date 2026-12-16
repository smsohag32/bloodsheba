import type { ComponentType } from 'react';
import {
  Activity,
  BarChart3,
  Building2,
  Droplet,
  HeartPulse,
  History,
  IdCard,
  ShieldAlert,
  Siren,
  Users,
} from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useAppSelector } from '@/store/hooks';

interface SidebarItem {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  roles?: Array<'user' | 'moderator' | 'super_admin'>;
}

const SIDEBAR_GROUPS: Array<{ title: string; items: SidebarItem[] }> = [
  {
    title: 'Donor',
    items: [
      { to: '/dashboard/donor', label: 'Donor Overview', icon: HeartPulse },
      { to: '/donor/profile', label: 'Donor Profile', icon: Droplet },
      { to: '/donor/history', label: 'Donation History', icon: History },
      { to: '/donor/card', label: 'Donor ID Card', icon: IdCard },
    ],
  },
  {
    title: 'Emergency',
    items: [
      { to: '/dashboard/requester', label: 'Requester Console', icon: Activity },
      { to: '/sos', label: 'New SOS Request', icon: Siren },
    ],
  },
  {
    title: 'Operations',
    items: [
      { to: '/dashboard/hospital', label: 'Hospital Inventory', icon: Building2 },
      { to: '/dashboard/organization', label: 'Club & Camps', icon: Users },
    ],
  },
  {
    title: 'Governance',
    items: [
      {
        to: '/dashboard/moderator',
        label: 'Moderation Queue',
        icon: ShieldAlert,
        roles: ['moderator', 'super_admin'],
      },
      {
        to: '/dashboard/admin',
        label: 'System Analytics',
        icon: BarChart3,
        roles: ['super_admin'],
      },
    ],
  },
];

/**
 * Role-aware workspace layout pairing a compact desktop sidebar with a
 * horizontal quick-switcher strip on mobile viewports.
 */
export function DashboardShell() {
  const user = useAppSelector((s) => s.auth.user);
  const role = user?.role ?? 'user';

  const visibleGroups = SIDEBAR_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.roles || item.roles.includes(role)),
  })).filter((group) => group.items.length > 0);

  return (
    <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
      <aside className="hidden lg:block">
        <nav className="sticky top-20 space-y-5" aria-label="Dashboard navigation">
          {visibleGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {group.title}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-accent text-accent-foreground'
                          : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>

      <div className="min-w-0 space-y-5">
        <nav
          className="flex gap-1.5 overflow-x-auto pb-1 lg:hidden"
          aria-label="Dashboard mobile navigation"
        >
          {visibleGroups.flatMap((g) => g.items).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'shrink-0 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors',
                  isActive
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-muted-foreground',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <Outlet />
      </div>
    </div>
  );
}
