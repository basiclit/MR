import React, { useMemo, useState } from 'react';
import {
  History,
  Plus,
  ShieldCheck,
  UserPlus,
  Users as UsersIcon,
} from 'lucide-react';
import {
  AccountStatus,
  AuditLogEntry,
  AuthorizedInviteRecord,
  Engagement,
  LiveTeamRecord,
  MemberDirectoryEntry,
  Session,
  Task,
  Team,
  User,
  UserProfileRecord,
  UserRole,
  WorkspaceMode,
} from '../types/engageos';
import { deriveTeamWorkload } from '../services/dataService';
import {
  canInviteOrManageUsers,
  canManageTeams,
  validateInviteInput,
  validateTeamInput,
} from '../services/rbacService';
import {
  createLiveTeam,
  createOrUpdateInvite,
  revokePendingInvite,
  syncTeamMembershipsForUser,
  syncUsersForTeamMembership,
  updateLiveTeam,
  updateUserAccess,
} from '../services/firebaseOrgService';
import { formatUserFriendlyError } from '../lib/firebase';
import { DataTable, DataTableColumn } from '../components/ui/DataTable';
import { DemoDataNotice, ErrorState, LoadingState } from '../components/ui/States';
import { Dialog } from '../components/ui/Dialog';
import { FormField, inputControlClass } from '../components/ui/FormField';
import { StatusIndicator } from '../components/ui/StatusIndicator';
import { useToast } from '../components/ui/ToastProvider';

export interface TeamManagementPageProps {
  mode: WorkspaceMode;
  users: User[];
  teams: Team[];
  engagements: Engagement[];
  sessions: Session[];
  tasks: Task[];
  // Live Phase 2A props
  currentUserProfile?: UserProfileRecord | null;
  liveTeams?: LiveTeamRecord[];
  liveMembers?: MemberDirectoryEntry[];
  liveUsers?: UserProfileRecord[];
  liveInvites?: AuthorizedInviteRecord[];
  liveAuditLogs?: AuditLogEntry[];
  workspaceLoading?: boolean;
  workspaceError?: string | null;
  onRefreshWorkspace?: () => Promise<void>;
}

interface RoleSpec {
  role: UserRole;
  scope: string;
  capabilities: string[];
}

const ROLE_SPECS: RoleSpec[] = [
  {
    role: 'Administrator',
    scope: 'Full organizational access across all entities, teams, and master data.',
    capabilities: [
      'User provisioning, role assignment, and team structure',
      'Master data governance (Entities, Programs, Cohorts, Terms, Currencies)',
      'Full cross-team exports, audit logs, and system settings',
    ],
  },
  {
    role: 'Team Manager',
    scope: 'Team-scoped management and workload oversight.',
    capabilities: [
      'View and manage all engagements assigned to their team',
      'Reassign engagement ownership and balance workloads',
      'Access team-level performance reports and controlled exports',
    ],
  },
  {
    role: 'Team Member',
    scope: 'Individual engagement execution and reporting.',
    capabilities: [
      'Manage directly assigned engagements, sessions, and follow-up tasks',
      'Track contract, feedback, and invoice milestones on own records',
      'View personal activity history and individual performance reports',
    ],
  },
];

type LiveTab = 'teams' | 'users' | 'audit';

export const TeamManagementPage: React.FC<TeamManagementPageProps> = ({
  mode,
  users,
  teams,
  engagements,
  sessions,
  tasks,
  currentUserProfile,
  liveTeams = [],
  liveMembers = [],
  liveUsers = [],
  liveInvites = [],
  liveAuditLogs = [],
  workspaceLoading = false,
  workspaceError = null,
  onRefreshWorkspace,
}) => {
  const { pushToast } = useToast();
  const [selectedTeamId, setSelectedTeamId] = useState<string>('All');
  const [activeTab, setActiveTab] = useState<LiveTab>('teams');

  // Team create/edit modal state
  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<LiveTeamRecord | null>(null);
  const [teamName, setTeamName] = useState('');
  const [teamRegion, setTeamRegion] = useState('Global');
  const [teamManagerId, setTeamManagerId] = useState('');
  const [teamMemberIds, setTeamMemberIds] = useState<string[]>([]);
  const [teamActive, setTeamActive] = useState(true);
  const [teamFormError, setTeamFormError] = useState<string | null>(null);
  const [teamSaving, setTeamSaving] = useState(false);

  // Invite modal state
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('Team Member');
  const [inviteTeamIds, setInviteTeamIds] = useState<string[]>([]);
  const [inviteFormError, setInviteFormError] = useState<string | null>(null);
  const [inviteSaving, setInviteSaving] = useState(false);

  // Edit user modal state
  const [editingUser, setEditingUser] = useState<UserProfileRecord | null>(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserRole, setEditUserRole] = useState<UserRole>('Team Member');
  const [editUserTeams, setEditUserTeams] = useState<string[]>([]);
  const [editUserStatus, setEditUserStatus] = useState<AccountStatus>('Active');
  const [editUserError, setEditUserError] = useState<string | null>(null);
  const [editUserSaving, setEditUserSaving] = useState(false);

  // Demo mode workload table
  const workloadRows = useMemo(() => {
    const filteredUsers =
      selectedTeamId === 'All' ? users : users.filter((u) => u.teamId === selectedTeamId);
    return deriveTeamWorkload(filteredUsers, teams, engagements, sessions, tasks);
  }, [users, teams, engagements, sessions, tasks, selectedTeamId]);

  const demoColumns: DataTableColumn<(typeof workloadRows)[number]>[] = [
    {
      key: 'name',
      header: 'Team Member',
      sortable: true,
      sortValue: (r) => r.name,
      render: (r) => <span className="font-medium text-slate-900">{r.name}</span>,
    },
    {
      key: 'role',
      header: 'Planned Role',
      sortable: true,
      sortValue: (r) => r.role,
      render: (r) => <span className="text-slate-700">{r.role}</span>,
    },
    {
      key: 'team',
      header: 'Team',
      sortable: true,
      sortValue: (r) => r.teamName,
      render: (r) => <span className="text-slate-600">{r.teamName}</span>,
    },
    {
      key: 'assigned',
      header: 'Assigned Engagements',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.assignedEngagements,
      render: (r) => <span className="font-mono font-medium">{r.assignedEngagements}</span>,
    },
    {
      key: 'completed',
      header: 'Completed Sessions',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.completedSessions,
      render: (r) => <span className="font-mono">{r.completedSessions}</span>,
    },
    {
      key: 'openTasks',
      header: 'Open Tasks',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.openTasks,
      render: (r) => <span className="font-mono">{r.openTasks}</span>,
    },
    {
      key: 'overdue',
      header: 'Overdue',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.overdueTasks,
      render: (r) => (
        <span className={`font-mono ${r.overdueTasks > 0 ? 'text-red-700 font-semibold' : 'text-slate-500'}`}>
          {r.overdueTasks}
        </span>
      ),
    },
  ];

  // Live lookups
  const memberNameMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const member of liveMembers) m.set(member.uid, member.fullName);
    for (const u of liveUsers) m.set(u.uid, u.fullName);
    return m;
  }, [liveMembers, liveUsers]);

  const teamNameMap = useMemo(
    () => new Map(liveTeams.map((t) => [t.id, t.name])),
    [liveTeams]
  );

  if (mode === 'demo') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Team Management &amp; Workload
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Manager-level workload visibility and three-tier access control architecture.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="tm-team-filter" className="text-xs font-medium text-slate-600">
              Team:
            </label>
            <select
              id="tm-team-filter"
              value={selectedTeamId}
              onChange={(e) => setSelectedTeamId(e.target.value)}
              className="h-9 px-3 text-xs text-slate-800 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="All">All Teams</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <DemoDataNotice context="Demonstration Mode — Sample workload view. Sign in with Google on the live database to create teams, authorize users, and inspect persistent audit logs." />

        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Team Workload Distribution</h2>
          <DataTable columns={demoColumns} data={workloadRows} rowKey={(r) => r.userId} />
        </section>

        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-slate-700" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900">
              Role &amp; Server-Side Authorization Architecture
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {ROLE_SPECS.map((spec) => (
              <div key={spec.role} className="bg-white border border-slate-200 rounded-md p-4">
                <div className="text-sm font-semibold text-slate-900">{spec.role}</div>
                <p className="mt-1 text-xs text-slate-500">{spec.scope}</p>
                <ul className="mt-3 space-y-1.5 text-xs text-slate-700 list-disc list-inside">
                  {spec.capabilities.map((cap) => (
                    <li key={cap} className="leading-snug">
                      {cap}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // LIVE MODE
  if (!currentUserProfile) {
    return <LoadingState rows={5} label="Loading team management workspace" />;
  }

  const isAdmin = canManageTeams(currentUserProfile.role, currentUserProfile.accountStatus);
  const canProvisionUsers = canInviteOrManageUsers(
    currentUserProfile.role,
    currentUserProfile.accountStatus
  );

  const openCreateTeamModal = () => {
    setEditingTeam(null);
    setTeamName('');
    setTeamRegion('Global');
    setTeamManagerId('');
    setTeamMemberIds([]);
    setTeamActive(true);
    setTeamFormError(null);
    setTeamModalOpen(true);
  };

  const openEditTeamModal = (team: LiveTeamRecord) => {
    setEditingTeam(team);
    setTeamName(team.name);
    setTeamRegion(team.region);
    setTeamManagerId(team.managerId ?? '');
    setTeamMemberIds(team.memberIds);
    setTeamActive(team.active);
    setTeamFormError(null);
    setTeamModalOpen(true);
  };

  const handleSaveTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateTeamInput({ name: teamName, region: teamRegion });
    if (!validation.valid) {
      setTeamFormError(validation.errors.name || validation.errors.region || 'Check team details.');
      return;
    }

    setTeamSaving(true);
    setTeamFormError(null);
    try {
      let targetTeamId: string;
      const mergedMembers = Array.from(
        new Set([...(teamManagerId ? [teamManagerId] : []), ...teamMemberIds])
      );

      if (editingTeam) {
        targetTeamId = editingTeam.id;
        await updateLiveTeam({
          actor: currentUserProfile,
          existingTeam: editingTeam,
          name: teamName,
          region: teamRegion,
          managerId: teamManagerId || undefined,
          memberIds: mergedMembers,
          active: teamActive,
        });
      } else {
        targetTeamId = await createLiveTeam({
          actor: currentUserProfile,
          name: teamName,
          region: teamRegion,
          managerId: teamManagerId || undefined,
          memberIds: mergedMembers,
        });
      }

      if (liveUsers.length > 0) {
        await syncUsersForTeamMembership({
          actor: currentUserProfile,
          teamId: targetTeamId,
          nextMemberIds: mergedMembers,
          allUsers: liveUsers,
        });
      }

      setTeamModalOpen(false);
      pushToast(
        editingTeam ? 'Team updated' : 'Team created',
        `${teamName.trim()} saved to Cloud Firestore.`,
        'success'
      );
      await onRefreshWorkspace?.();
    } catch (error) {
      setTeamFormError(formatUserFriendlyError(error));
    } finally {
      setTeamSaving(false);
    }
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateInviteInput({
      email: inviteEmail,
      fullName: inviteName,
      teamIds: inviteTeamIds,
    });
    if (!validation.valid) {
      setInviteFormError(
        validation.errors.email ||
          validation.errors.fullName ||
          validation.errors.teamIds ||
          'Check invitation details.'
      );
      return;
    }

    setInviteSaving(true);
    setInviteFormError(null);
    try {
      await createOrUpdateInvite({
        actor: currentUserProfile,
        email: inviteEmail,
        fullName: inviteName,
        role: inviteRole,
        teamIds: inviteTeamIds,
      });
      setInviteModalOpen(false);
      setInviteEmail('');
      setInviteName('');
      setInviteRole('Team Member');
      setInviteTeamIds([]);
      pushToast(
        'User authorized',
        `${inviteName.trim()} (${inviteEmail.trim()}) can now sign in with Google.`,
        'success'
      );
      await onRefreshWorkspace?.();
    } catch (error) {
      setInviteFormError(formatUserFriendlyError(error));
    } finally {
      setInviteSaving(false);
    }
  };

  const handleRevokeInvite = async (invite: AuthorizedInviteRecord) => {
    try {
      await revokePendingInvite({
        actor: currentUserProfile,
        inviteId: invite.id,
        inviteName: invite.fullName,
      });
      pushToast('Invitation revoked', `${invite.email} can no longer claim this invitation.`, 'info');
      await onRefreshWorkspace?.();
    } catch (error) {
      pushToast('Unable to revoke invitation', formatUserFriendlyError(error), 'error');
    }
  };

  const openEditUserModal = (user: UserProfileRecord) => {
    setEditingUser(user);
    setEditUserName(user.fullName);
    setEditUserRole(user.role);
    setEditUserTeams(user.teamIds);
    setEditUserStatus(user.accountStatus);
    setEditUserError(null);
  };

  const handleSaveUserAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    if (!editUserName.trim()) {
      setEditUserError('Full name is required.');
      return;
    }

    setEditUserSaving(true);
    setEditUserError(null);
    try {
      await updateUserAccess({
        actor: currentUserProfile,
        target: editingUser,
        fullName: editUserName,
        role: editUserRole,
        teamIds: editUserTeams,
        accountStatus: editUserStatus,
      });
      if (liveTeams.length > 0) {
        await syncTeamMembershipsForUser({
          actor: currentUserProfile,
          targetUser: editingUser,
          nextTeamIds: editUserTeams,
          allTeams: liveTeams,
        });
      }
      setEditingUser(null);
      pushToast('User permissions updated', `${editUserName.trim()} updated in Firestore.`, 'success');
      await onRefreshWorkspace?.();
    } catch (error) {
      setEditUserError(formatUserFriendlyError(error));
    } finally {
      setEditUserSaving(false);
    }
  };

  const liveTeamColumns: DataTableColumn<LiveTeamRecord>[] = [
    {
      key: 'name',
      header: 'Team Name',
      sortable: true,
      sortValue: (t) => t.name,
      render: (t) => <span className="font-medium text-slate-900">{t.name}</span>,
    },
    {
      key: 'region',
      header: 'Region',
      sortable: true,
      sortValue: (t) => t.region,
      render: (t) => <span className="text-slate-600">{t.region}</span>,
    },
    {
      key: 'manager',
      header: 'Team Manager',
      render: (t) => (
        <span className="text-slate-700">
          {t.managerId ? memberNameMap.get(t.managerId) ?? t.managerId : 'Unassigned'}
        </span>
      ),
    },
    {
      key: 'members',
      header: 'Members',
      align: 'right',
      sortable: true,
      sortValue: (t) => t.memberIds.length,
      render: (t) => <span className="font-mono">{t.memberIds.length}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (t) => (
        <StatusIndicator
          status={t.active ? 'Active' : 'Inactive'}
          tone={t.active ? 'success' : 'neutral'}
        />
      ),
    },
    ...(isAdmin
      ? [
          {
            key: 'actions',
            header: 'Actions',
            align: 'right' as const,
            render: (t: LiveTeamRecord) => (
              <button
                type="button"
                onClick={() => openEditTeamModal(t)}
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                Edit
              </button>
            ),
          },
        ]
      : []),
  ];

  const liveUserColumns: DataTableColumn<UserProfileRecord>[] = [
    {
      key: 'fullName',
      header: 'User',
      sortable: true,
      sortValue: (u) => u.fullName,
      render: (u) => (
        <div>
          <div className="font-medium text-slate-900">
            {u.fullName}
            {u.uid === currentUserProfile.uid && (
              <span className="ml-1.5 text-[11px] font-normal text-slate-500">(You)</span>
            )}
          </div>
          <div className="text-[11px] text-slate-500 font-mono">{u.email}</div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      sortable: true,
      sortValue: (u) => u.role,
      render: (u) => <span className="text-slate-800 font-medium">{u.role}</span>,
    },
    {
      key: 'teams',
      header: 'Assigned Teams',
      render: (u) => (
        <span className="text-slate-600">
          {u.teamIds.length === 0
            ? 'No teams assigned'
            : u.teamIds.map((id) => teamNameMap.get(id) ?? id).join(', ')}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Account Status',
      render: (u) => (
        <StatusIndicator
          status={u.accountStatus}
          tone={u.accountStatus === 'Active' ? 'success' : 'danger'}
        />
      ),
    },
    {
      key: 'lastLogin',
      header: 'Last Sign-In',
      render: (u) => (
        <span className="font-mono text-[11px] text-slate-500 whitespace-nowrap">
          {u.lastLoginAt.slice(0, 16).replace('T', ' ')} UTC
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (u) => (
        <button
          type="button"
          onClick={() => openEditUserModal(u)}
          className="text-xs font-medium text-blue-700 hover:underline"
        >
          Manage
        </button>
      ),
    },
  ];

  const directoryColumns: DataTableColumn<MemberDirectoryEntry>[] = [
    {
      key: 'fullName',
      header: 'Colleague',
      sortable: true,
      sortValue: (m) => m.fullName,
      render: (m) => <span className="font-medium text-slate-900">{m.fullName}</span>,
    },
    {
      key: 'role',
      header: 'Role',
      render: (m) => <span className="text-slate-700">{m.role}</span>,
    },
    {
      key: 'teams',
      header: 'Teams',
      render: (m) => (
        <span className="text-slate-600">
          {m.teamIds.length === 0
            ? 'Unassigned'
            : m.teamIds.map((id) => teamNameMap.get(id) ?? id).join(', ')}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (m) => (
        <StatusIndicator
          status={m.accountStatus}
          tone={m.accountStatus === 'Active' ? 'success' : 'danger'}
        />
      ),
    },
  ];

  const inviteColumns: DataTableColumn<AuthorizedInviteRecord>[] = [
    {
      key: 'invitee',
      header: 'Authorized Invitee',
      render: (i) => (
        <div>
          <div className="font-medium text-slate-900">{i.fullName}</div>
          <div className="text-[11px] text-slate-500 font-mono">{i.email}</div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Assigned Role',
      render: (i) => <span className="text-slate-800">{i.role}</span>,
    },
    {
      key: 'teams',
      header: 'Teams',
      render: (i) => (
        <span className="text-slate-600">
          {i.teamIds.length === 0
            ? 'None'
            : i.teamIds.map((id) => teamNameMap.get(id) ?? id).join(', ')}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (i) => (
        <StatusIndicator
          status={i.status}
          tone={
            i.status === 'Claimed' ? 'success' : i.status === 'Revoked' ? 'danger' : 'warning'
          }
        />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (i) =>
        i.status === 'Pending' ? (
          <button
            type="button"
            onClick={() => void handleRevokeInvite(i)}
            className="text-xs font-medium text-red-700 hover:underline"
          >
            Revoke
          </button>
        ) : (
          <span className="text-[11px] text-slate-400">—</span>
        ),
    },
  ];

  const auditColumns: DataTableColumn<AuditLogEntry>[] = [
    {
      key: 'timestamp',
      header: 'Timestamp (UTC)',
      sortable: true,
      sortValue: (a) => a.timestamp,
      render: (a) => (
        <span className="font-mono text-[11px] text-slate-600 whitespace-nowrap">
          {a.timestamp.slice(0, 19).replace('T', ' ')}
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (a) => <span className="font-mono text-[11px] font-semibold text-slate-800">{a.action}</span>,
    },
    {
      key: 'entity',
      header: 'Entity',
      render: (a) => <span className="text-slate-700">{a.entityType}</span>,
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (a) => (
        <span className="text-slate-700">
          {memberNameMap.get(a.actorUserId) ?? a.actorUserId}
        </span>
      ),
    },
    {
      key: 'summary',
      header: 'Summary',
      render: (a) => <span className="text-slate-700">{a.summary}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Team Management &amp; Access Control
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Persistent Cloud Firestore teams, invite-gated Google authentication, RBAC roles, and immutable audit history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={openCreateTeamModal}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New Team</span>
            </button>
          )}
          {canProvisionUsers && (
            <button
              type="button"
              onClick={() => {
                setInviteFormError(null);
                setInviteModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Authorize User</span>
            </button>
          )}
        </div>
      </div>

      {workspaceError && (
        <ErrorState
          title="Unable to load organization workspace"
          message={workspaceError}
          onRetry={() => void onRefreshWorkspace?.()}
        />
      )}

      <div className="border-b border-slate-200 flex items-center gap-6">
        <button
          type="button"
          onClick={() => setActiveTab('teams')}
          className={`pb-2.5 text-xs font-medium border-b-2 transition-colors inline-flex items-center gap-1.5 ${
            activeTab === 'teams'
              ? 'border-slate-900 text-slate-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <UsersIcon className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Teams ({liveTeams.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`pb-2.5 text-xs font-medium border-b-2 transition-colors inline-flex items-center gap-1.5 ${
            activeTab === 'users'
              ? 'border-slate-900 text-slate-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {canProvisionUsers
              ? `Users & Invites (${liveUsers.length})`
              : `Member Directory (${liveMembers.length})`}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('audit')}
          className={`pb-2.5 text-xs font-medium border-b-2 transition-colors inline-flex items-center gap-1.5 ${
            activeTab === 'audit'
              ? 'border-slate-900 text-slate-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <History className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Audit History ({liveAuditLogs.length})</span>
        </button>
      </div>

      {workspaceLoading ? (
        <LoadingState rows={4} label="Loading persistent workspace records" />
      ) : (
        <>
          {activeTab === 'teams' && (
            <section className="space-y-4">
              <DataTable
                columns={liveTeamColumns}
                data={liveTeams}
                rowKey={(t) => t.id}
                emptyTitle="No teams configured yet"
                emptyDescription={
                  isAdmin
                    ? 'Create your first operational team (for example EMEA Operations or APAC Academic Delivery) to organize users and engagements.'
                    : 'You have not been assigned to a team yet. Contact an Administrator to assign your team membership.'
                }
                emptyActionLabel={isAdmin ? 'Create Team' : undefined}
                onEmptyAction={isAdmin ? openCreateTeamModal : undefined}
              />

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                {ROLE_SPECS.map((spec) => (
                  <div key={spec.role} className="bg-white border border-slate-200 rounded-md p-4">
                    <div className="text-sm font-semibold text-slate-900">{spec.role}</div>
                    <p className="mt-1 text-xs text-slate-500">{spec.scope}</p>
                    <ul className="mt-3 space-y-1.5 text-xs text-slate-700 list-disc list-inside">
                      {spec.capabilities.map((cap) => (
                        <li key={cap} className="leading-snug">
                          {cap}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          )}

          {activeTab === 'users' && (
            <section className="space-y-6">
              {canProvisionUsers ? (
                <>
                  <div className="space-y-2.5">
                    <h2 className="text-sm font-semibold text-slate-900">
                      Provisioned Users
                    </h2>
                    <DataTable
                      columns={liveUserColumns}
                      data={liveUsers}
                      rowKey={(u) => u.uid}
                      emptyTitle="No users found"
                      emptyDescription="Authorize team members via email so they can sign in with Google."
                    />
                  </div>

                  <div className="space-y-2.5">
                    <h2 className="text-sm font-semibold text-slate-900">
                      Authorized Email Invitations
                    </h2>
                    <DataTable
                      columns={inviteColumns}
                      data={liveInvites}
                      rowKey={(i) => i.id}
                      emptyTitle="No invitations created yet"
                      emptyDescription="Only explicitly authorized Google email addresses can access this organization."
                      emptyActionLabel="Authorize User"
                      onEmptyAction={() => setInviteModalOpen(true)}
                    />
                  </div>
                </>
              ) : (
                <div className="space-y-2.5">
                  <div className="text-xs text-slate-600 bg-white border border-slate-200 rounded-md px-3.5 py-2.5">
                    Showing non-PII organization member directory. User invitations, email addresses, and role assignments are restricted to Administrators.
                  </div>
                  <DataTable
                    columns={directoryColumns}
                    data={liveMembers}
                    rowKey={(m) => m.uid}
                    emptyTitle="No directory members"
                    emptyDescription="No colleagues found in your organization."
                  />
                </div>
              )}
            </section>
          )}

          {activeTab === 'audit' && (
            <section className="space-y-2.5">
              <p className="text-xs text-slate-500">
                {isAdmin
                  ? 'Immutable organization-wide audit trail for authentication, team, role, and settings changes.'
                  : 'Immutable audit history for actions performed under your account.'}
              </p>
              <DataTable
                columns={auditColumns}
                data={liveAuditLogs}
                rowKey={(a) => a.id}
                emptyTitle="No audit events recorded"
                emptyDescription="Audit records appear automatically on sign-ins, invitations, role updates, and team mutations."
              />
            </section>
          )}
        </>
      )}

      {/* Create / Edit Team Dialog */}
      <Dialog
        open={teamModalOpen}
        onClose={() => setTeamModalOpen(false)}
        title={editingTeam ? 'Edit Team' : 'Create Operational Team'}
        description="Configure regional scope, team manager, and multi-team member assignments."
      >
        <form onSubmit={(e) => void handleSaveTeam(e)} className="space-y-4">
          {teamFormError && (
            <div className="p-2.5 bg-red-50 border border-red-200 rounded text-xs text-red-700" role="alert">
              {teamFormError}
            </div>
          )}

          <FormField id="team-name" label="Team Name" required>
            <input
              id="team-name"
              type="text"
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="e.g. EMEA Faculty Operations"
              className={inputControlClass}
            />
          </FormField>

          <FormField id="team-region" label="Region" required>
            <input
              id="team-region"
              type="text"
              value={teamRegion}
              onChange={(e) => setTeamRegion(e.target.value)}
              placeholder="e.g. Europe & UK, APAC, MENA, Global"
              className={inputControlClass}
            />
          </FormField>

          <FormField id="team-manager" label="Team Manager">
            <select
              id="team-manager"
              value={teamManagerId}
              onChange={(e) => setTeamManagerId(e.target.value)}
              className={inputControlClass}
            >
              <option value="">Unassigned</option>
              {liveMembers
                .filter((m) => m.accountStatus === 'Active')
                .map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.fullName} ({m.role})
                  </option>
                ))}
            </select>
          </FormField>

          {liveMembers.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-700">Team Members</div>
              <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-md divide-y divide-slate-100">
                {liveMembers.map((m) => {
                  const checked = teamMemberIds.includes(m.uid) || teamManagerId === m.uid;
                  return (
                    <label
                      key={m.uid}
                      className="flex items-center justify-between px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setTeamMemberIds((prev) => Array.from(new Set([...prev, m.uid])));
                            } else {
                              setTeamMemberIds((prev) => prev.filter((id) => id !== m.uid));
                            }
                          }}
                        />
                        <span className="font-medium text-slate-800">{m.fullName}</span>
                      </span>
                      <span className="text-[11px] text-slate-500">{m.role}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {editingTeam && (
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={teamActive}
                onChange={(e) => setTeamActive(e.target.checked)}
              />
              <span>Team is active</span>
            </label>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTeamModalOpen(false)}
              className="h-9 px-4 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={teamSaving}
              className="h-9 px-4 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-md"
            >
              {teamSaving ? 'Saving...' : editingTeam ? 'Save Team' : 'Create Team'}
            </button>
          </div>
        </form>
      </Dialog>

      {/* Authorize / Invite User Dialog */}
      <Dialog
        open={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        title="Authorize Organizational User"
        description="Only explicitly invited Google email addresses can join this workspace."
      >
        <form onSubmit={(e) => void handleCreateInvite(e)} className="space-y-4">
          {inviteFormError && (
            <div className="p-2.5 bg-red-50 border border-red-200 rounded text-xs text-red-700" role="alert">
              {inviteFormError}
            </div>
          )}

          <FormField id="invite-fullname" label="Full Name" required>
            <input
              id="invite-fullname"
              type="text"
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="e.g. Amina Rahman"
              className={inputControlClass}
            />
          </FormField>

          <FormField
            id="invite-email"
            label="Google Email Address"
            required
            hint="Must match the Google account the user signs in with."
          >
            <input
              id="invite-email"
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="colleague@tetr.org"
              className={inputControlClass}
            />
          </FormField>

          <FormField id="invite-role" label="Assigned Role" required>
            <select
              id="invite-role"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as UserRole)}
              className={inputControlClass}
            >
              <option value="Team Member">Team Member</option>
              <option value="Team Manager">Team Manager</option>
              <option value="Administrator">Administrator</option>
            </select>
          </FormField>

          {liveTeams.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-700">Assigned Teams (multi-team supported)</div>
              <div className="max-h-36 overflow-y-auto border border-slate-200 rounded-md divide-y divide-slate-100">
                {liveTeams.map((t) => (
                  <label
                    key={t.id}
                    className="flex items-center justify-between px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={inviteTeamIds.includes(t.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setInviteTeamIds((prev) => [...prev, t.id]);
                          } else {
                            setInviteTeamIds((prev) => prev.filter((id) => id !== t.id));
                          }
                        }}
                      />
                      <span className="font-medium text-slate-800">{t.name}</span>
                    </span>
                    <span className="text-[11px] text-slate-500">{t.region}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setInviteModalOpen(false)}
              className="h-9 px-4 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={inviteSaving}
              className="h-9 px-4 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-md"
            >
              {inviteSaving ? 'Authorizing...' : 'Send Authorization'}
            </button>
          </div>
        </form>
      </Dialog>

      {/* Edit Existing User Access Dialog */}
      <Dialog
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title="Manage User Access"
        description={editingUser ? editingUser.email : undefined}
      >
        {editingUser && (
          <form onSubmit={(e) => void handleSaveUserAccess(e)} className="space-y-4">
            {editUserError && (
              <div className="p-2.5 bg-red-50 border border-red-200 rounded text-xs text-red-700" role="alert">
                {editUserError}
              </div>
            )}

            <FormField id="edit-user-name" label="Full Name" required>
              <input
                id="edit-user-name"
                type="text"
                value={editUserName}
                onChange={(e) => setEditUserName(e.target.value)}
                className={inputControlClass}
              />
            </FormField>

            <FormField
              id="edit-user-role"
              label="Role"
              hint={
                editingUser.uid === currentUserProfile.uid
                  ? 'You cannot demote your own Administrator account.'
                  : undefined
              }
            >
              <select
                id="edit-user-role"
                value={editUserRole}
                disabled={editingUser.uid === currentUserProfile.uid}
                onChange={(e) => setEditUserRole(e.target.value as UserRole)}
                className={inputControlClass}
              >
                <option value="Team Member">Team Member</option>
                <option value="Team Manager">Team Manager</option>
                <option value="Administrator">Administrator</option>
              </select>
            </FormField>

            <FormField
              id="edit-user-status"
              label="Account Status"
              hint={
                editingUser.uid === currentUserProfile.uid
                  ? 'Self-disable is blocked to prevent admin lockout.'
                  : 'Disabling revokes all Cloud Firestore read/write access immediately.'
              }
            >
              <select
                id="edit-user-status"
                value={editUserStatus}
                disabled={editingUser.uid === currentUserProfile.uid}
                onChange={(e) => setEditUserStatus(e.target.value as AccountStatus)}
                className={inputControlClass}
              >
                <option value="Active">Active</option>
                <option value="Disabled">Disabled</option>
              </select>
            </FormField>

            {liveTeams.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-slate-700">Team Memberships</div>
                <div className="max-h-36 overflow-y-auto border border-slate-200 rounded-md divide-y divide-slate-100">
                  {liveTeams.map((t) => (
                    <label
                      key={t.id}
                      className="flex items-center justify-between px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={editUserTeams.includes(t.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setEditUserTeams((prev) => [...prev, t.id]);
                            } else {
                              setEditUserTeams((prev) => prev.filter((id) => id !== t.id));
                            }
                          }}
                        />
                        <span className="font-medium text-slate-800">{t.name}</span>
                      </span>
                      <span className="text-[11px] text-slate-500">{t.region}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="h-9 px-4 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editUserSaving}
                className="h-9 px-4 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-md"
              >
                {editUserSaving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
};
