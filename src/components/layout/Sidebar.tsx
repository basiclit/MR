import React from 'react';
import {
  BarChart3,
  Briefcase,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Database,
  FileSignature,
  FileSpreadsheet,
  LayoutDashboard,
  Mail,
  MessageSquareText,
  Settings,
  Users,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import {
  AccountStatus,
  AppRouteId,
  UserRole,
  WorkspaceMode,
} from '../../types/engageos';
import { canAccessRoute } from '../../services/rbacService';

export interface NavItemConfig {
  id: AppRouteId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  implementedInPhase1?: boolean;
}

export interface NavGroupConfig {
  groupLabel: string;
  items: NavItemConfig[];
}

export const SIDEBAR_GROUPS: NavGroupConfig[] = [
  {
    groupLabel: 'Workspace',
    items: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard, implementedInPhase1: true },
      { id: 'engagements', label: 'Engagements', icon: Briefcase, implementedInPhase1: true },
      { id: 'faculty-directory', label: 'Faculty Directory', icon: UserCheck, implementedInPhase1: true },
      { id: 'calendar', label: 'Calendar', icon: CalendarDays, implementedInPhase1: true },
    ],
  },
  {
    groupLabel: 'Operations',
    items: [
      { id: 'finance', label: 'Finance', icon: Wallet },
      { id: 'contracts-documents', label: 'Contracts & Documents', icon: FileSignature },
      { id: 'communications', label: 'Communications', icon: Mail },
      { id: 'feedback', label: 'Feedback', icon: MessageSquareText },
    ],
  },
  {
    groupLabel: 'Management',
    items: [
      { id: 'team-management', label: 'Team Management', icon: Users, implementedInPhase1: true },
      { id: 'reports-analytics', label: 'Reports & Analytics', icon: BarChart3 },
      { id: 'import-export', label: 'Import & Export', icon: FileSpreadsheet, implementedInPhase1: true },
    ],
  },
  {
    groupLabel: 'Administration',
    items: [
      { id: 'master-data', label: 'Master Data', icon: Database, implementedInPhase1: true },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

export const ROUTE_META: Record<AppRouteId, { group: string; label: string }> = {
  overview: { group: 'Workspace', label: 'Overview' },
  engagements: { group: 'Workspace', label: 'Engagements' },
  'faculty-directory': { group: 'Workspace', label: 'Faculty Directory' },
  calendar: { group: 'Workspace', label: 'Calendar' },
  finance: { group: 'Operations', label: 'Finance' },
  'contracts-documents': { group: 'Operations', label: 'Contracts & Documents' },
  communications: { group: 'Operations', label: 'Communications' },
  feedback: { group: 'Operations', label: 'Feedback' },
  'team-management': { group: 'Management', label: 'Team Management' },
  'reports-analytics': { group: 'Management', label: 'Reports & Analytics' },
  'import-export': { group: 'Management', label: 'Import & Export' },
  'master-data': { group: 'Administration', label: 'Master Data' },
  settings: { group: 'Administration', label: 'Settings' },
};

export interface SidebarProps {
  activeRoute: AppRouteId;
  onNavigate: (route: AppRouteId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  mode: WorkspaceMode;
  userRole: UserRole;
  accountStatus: AccountStatus;
  organizationName?: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeRoute,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  mode,
  userRole,
  accountStatus,
  organizationName,
}) => {
  const renderNavContent = (isMobileDrawer: boolean) => {
    const isCollapsed = isMobileDrawer ? false : collapsed;
    return (
      <div className="flex flex-col h-full bg-white border-r border-slate-200 select-none">
        <div
          className={`h-14 flex items-center border-b border-slate-200 shrink-0 ${
            isCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          {!isCollapsed && (
            <button
              type="button"
              onClick={() => {
                onNavigate('overview');
                onCloseMobile();
              }}
              className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
            >
              EngageOS
            </button>
          )}
          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 transition-colors"
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto py-4 px-2.5 space-y-5">
          {SIDEBAR_GROUPS.map((group) => {
            const visibleItems = group.items.filter((item) =>
              canAccessRoute(item.id, userRole, accountStatus, mode)
            );
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.groupLabel}>
                {!isCollapsed && (
                  <div className="px-2.5 mb-1.5 text-[11px] font-semibold tracking-wide text-slate-400">
                    {group.groupLabel}
                  </div>
                )}
                <ul className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const active = activeRoute === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate(item.id);
                            onCloseMobile();
                          }}
                          title={isCollapsed ? item.label : undefined}
                          aria-current={active ? 'page' : undefined}
                          className={`w-full flex items-center gap-2.5 px-2.5 h-9 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                          } ${isCollapsed ? 'justify-center px-0' : ''}`}
                        >
                          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                          {!isCollapsed && <span className="truncate">{item.label}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>

        {!isCollapsed && (
          <div className="p-3 border-t border-slate-200 text-[11px] text-slate-500 truncate">
            {mode === 'live'
              ? organizationName || 'Live Organization Workspace'
              : 'Demonstration Mode (Sample Data)'}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-150 ${
          collapsed ? 'w-16' : 'w-60'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderNavContent(false)}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-64 max-w-[85vw] h-full z-10">{renderNavContent(true)}</div>
        </div>
      )}
    </>
  );
};
