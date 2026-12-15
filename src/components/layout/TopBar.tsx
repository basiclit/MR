import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  ChevronRight,
  Menu,
  Plus,
  Search,
  User as UserIcon,
} from 'lucide-react';
import { AppRouteId, Engagement, FacultyProfile, Task, User, WorkspaceMode } from '../../types/engageos';
import { ROUTE_META } from './Sidebar';
import { DropdownMenu, DropdownItem } from '../ui/DropdownMenu';

export interface TopBarProps {
  mode: WorkspaceMode;
  organizationName?: string;
  activeRoute: AppRouteId;
  onNavigate: (route: AppRouteId) => void;
  onOpenMobileNav: () => void;
  onOpenQuickCreate: () => void;
  engagements: Engagement[];
  faculty: FacultyProfile[];
  tasks: Task[];
  currentUser: User;
  photoUrl?: string;
  onSignOut?: () => void;
  onExitDemoMode?: () => void;
  onSelectEngagement: (engagementId: string) => void;
  onSelectFaculty: (facultyId: string) => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  mode,
  organizationName,
  activeRoute,
  onNavigate,
  onOpenMobileNav,
  onOpenQuickCreate,
  engagements,
  faculty,
  tasks,
  currentUser,
  photoUrl,
  onSignOut,
  onExitDemoMode,
  onSelectEngagement,
  onSelectFaculty,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchFocused(false);
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { engagements: [], faculty: [] };

    const matchedEng = engagements
      .filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.referenceCode.toLowerCase().includes(q) ||
          e.facultySnapshot.fullNameAtTime.toLowerCase().includes(q)
      )
      .slice(0, 5);

    const matchedFac = faculty
      .filter(
        (f) =>
          f.fullName.toLowerCase().includes(q) ||
          f.organization.toLowerCase().includes(q) ||
          f.country.toLowerCase().includes(q)
      )
      .slice(0, 4);

    return { engagements: matchedEng, faculty: matchedFac };
  }, [searchQuery, engagements, faculty]);

  const urgentTasks = useMemo(
    () => tasks.filter((t) => !t.completed && (t.overdue || t.priority === 'High')).slice(0, 5),
    [tasks]
  );

  const meta = ROUTE_META[activeRoute];

  return (
    <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100 shrink-0"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('overview')}
            className="hidden sm:inline text-slate-500 hover:text-slate-900 whitespace-nowrap shrink-0"
          >
            {meta.group}
          </button>
          <ChevronRight
            className="hidden sm:inline h-3.5 w-3.5 text-slate-400 shrink-0"
            aria-hidden="true"
          />
          <span className="font-semibold text-slate-900 truncate">{meta.label}</span>
        </nav>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        <div ref={searchRef} className="relative hidden md:block w-64 lg:w-80">
          <Search
            className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="global-search" className="sr-only">
            Global search across engagements and faculty
          </label>
          <input
            id="global-search"
            type="search"
            value={searchQuery}
            onFocus={() => setSearchFocused(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchFocused(true);
            }}
            placeholder="Search faculty, engagements, IDs..."
            className="w-full h-9 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          />

          {searchFocused && searchQuery.trim().length > 0 && (
            <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-md shadow-lg py-2 z-50 max-h-80 overflow-y-auto">
              {searchResults.engagements.length === 0 && searchResults.faculty.length === 0 ? (
                <div className="px-3 py-3 text-xs text-slate-500">
                  No matches found for &ldquo;{searchQuery}&rdquo;.
                </div>
              ) : (
                <>
                  {searchResults.engagements.length > 0 && (
                    <div>
                      <div className="px-3 py-1 text-[11px] font-semibold text-slate-400">
                        Engagements
                      </div>
                      {searchResults.engagements.map((eng) => (
                        <button
                          key={eng.id}
                          type="button"
                          onClick={() => {
                            setSearchFocused(false);
                            setSearchQuery('');
                            onSelectEngagement(eng.id);
                          }}
                          className="w-full text-left px-3 py-2 hover:bg-slate-50 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-slate-900 truncate">
                              {eng.title}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {eng.referenceCode} · {eng.facultySnapshot.fullNameAtTime}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                  {searchResults.faculty.length > 0 && (
                    <div className="mt-1 pt-1 border-t border-slate-100">
                      <div className="px-3 py-1 text-[11px] font-semibold text-slate-400">
                        Faculty & CXOs
                      </div>
                      {searchResults.faculty.map((fac) => (
                        <button
                          key={fac.id}
                          type="button"
                          onClick={() => {
                            setSearchFocused(false);
                            setSearchQuery('');
                            onSelectFaculty(fac.id);
                          }}
                          className="w-full text-left px-3 py-2 hover:bg-slate-50"
                        >
                          <div className="text-xs font-medium text-slate-900">{fac.fullName}</div>
                          <div className="text-[11px] text-slate-500">
                            {fac.title} · {fac.organization}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        <div ref={notifRef} className="relative">
          <button
            type="button"
            aria-label={`Notifications (${urgentTasks.length} priority items)`}
            aria-expanded={notifOpen}
            onClick={() => setNotifOpen((prev) => !prev)}
            className="relative h-9 w-9 inline-flex items-center justify-center text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {urgentTasks.length > 0 && (
              <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded bg-red-600 text-white text-[10px] font-mono font-medium flex items-center justify-center tabular-nums">
                {urgentTasks.length}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-1.5 w-80 bg-white border border-slate-200 rounded-md shadow-lg z-50">
              <div className="px-3.5 py-2.5 border-b border-slate-200 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900">Priority Alerts</span>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    onNavigate('overview');
                    setTimeout(() => {
                      document
                        .getElementById('action-centre')
                        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }, 80);
                  }}
                  className="text-[11px] font-medium text-blue-700 hover:underline"
                >
                  View Action Centre
                </button>
              </div>
              <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                {urgentTasks.length === 0 ? (
                  <div className="px-3.5 py-6 text-xs text-slate-500 text-center">
                    No urgent items pending.
                  </div>
                ) : (
                  urgentTasks.map((task) => (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        onSelectEngagement(task.engagementId);
                      }}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50"
                    >
                      <div className="text-xs font-medium text-slate-900 leading-snug">
                        {task.title}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500">
                        {task.category} · Due {task.dueDate}
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {mode === 'demo' && onExitDemoMode && (
          <button
            type="button"
            onClick={onExitDemoMode}
            className="hidden sm:inline-flex items-center h-9 px-3 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            Live Sign-In
          </button>
        )}

        <button
          type="button"
          onClick={onOpenQuickCreate}
          className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>New Engagement</span>
        </button>

        <DropdownMenu
          triggerLabel="User profile menu"
          trigger={
            <span className="h-9 px-2.5 inline-flex items-center gap-2 border border-slate-200 rounded-md hover:bg-slate-50 text-xs text-slate-700 whitespace-nowrap">
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt={currentUser.name}
                  referrerPolicy="no-referrer"
                  className="h-5 w-5 rounded-full object-cover"
                />
              ) : (
                <UserIcon className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              )}
              <span className="hidden sm:inline font-medium">{currentUser.name}</span>
            </span>
          }
          items={((): DropdownItem[] => {
            const baseItems: DropdownItem[] = [
              {
                id: 'role-info',
                label: `${currentUser.role}`,
                description:
                  mode === 'demo'
                    ? `${currentUser.title} (Demo Mode)`
                    : `${currentUser.email}${organizationName ? ` · ${organizationName}` : ''}`,
                onSelect: () => onNavigate('team-management'),
              },
              {
                id: 'nav-team',
                label: 'Team & Access Control',
                onSelect: () => onNavigate('team-management'),
              },
            ];

            if (mode === 'demo' || currentUser.role === 'Administrator') {
              baseItems.push({
                id: 'nav-settings',
                label: 'Workspace Settings',
                onSelect: () => onNavigate('settings'),
              });
            }

            if (mode === 'demo' && onExitDemoMode) {
              baseItems.push({
                id: 'exit-demo',
                label: 'Switch to Live Google Sign-In',
                onSelect: onExitDemoMode,
              });
            }

            if (mode === 'live' && onSignOut) {
              baseItems.push({
                id: 'sign-out',
                label: 'Sign Out',
                danger: true,
                onSelect: onSignOut,
              });
            }

            return baseItems;
          })()}
        />
      </div>
    </header>
  );
};
