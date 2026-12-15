import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  auth,
  ConnectionCheckResult,
  formatUserFriendlyError,
  googleProvider,
  testConnection,
} from '../lib/firebase';
import {
  AuditLogEntry,
  AuthorizedInviteRecord,
  LiveTeamRecord,
  MemberDirectoryEntry,
  OrganizationRecord,
  UserProfileRecord,
  WorkspaceMode,
} from '../types/engageos';
import {
  fetchOrganizationWorkspaceData,
  resolveAuthenticatedSession,
} from '../services/firebaseOrgService';

export type AuthSessionState =
  | 'loading'
  | 'signed_out'
  | 'active'
  | 'unauthorized'
  | 'disabled'
  | 'error';

export interface AuthWorkspaceContextValue {
  mode: WorkspaceMode;
  authState: AuthSessionState;
  authBusy: boolean;
  authError: string | null;
  firebaseUserEmail: string | null;
  connectionStatus: ConnectionCheckResult | null;
  currentUserProfile: UserProfileRecord | null;
  organization: OrganizationRecord | null;
  teams: LiveTeamRecord[];
  members: MemberDirectoryEntry[];
  users: UserProfileRecord[];
  invites: AuthorizedInviteRecord[];
  auditLogs: AuditLogEntry[];
  workspaceLoading: boolean;
  workspaceError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutWorkspace: () => Promise<void>;
  enterDemoMode: () => void;
  exitDemoMode: () => void;
  refreshWorkspace: () => Promise<void>;
  recheckConnection: () => Promise<void>;
}

const AuthWorkspaceContext = createContext<AuthWorkspaceContextValue | null>(null);

export const AuthWorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [mode, setMode] = useState<WorkspaceMode>('live');
  const [authState, setAuthState] = useState<AuthSessionState>('loading');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionCheckResult | null>(null);

  const [currentUserProfile, setCurrentUserProfile] =
    useState<UserProfileRecord | null>(null);
  const [organization, setOrganization] = useState<OrganizationRecord | null>(null);
  const [teams, setTeams] = useState<LiveTeamRecord[]>([]);
  const [members, setMembers] = useState<MemberDirectoryEntry[]>([]);
  const [users, setUsers] = useState<UserProfileRecord[]>([]);
  const [invites, setInvites] = useState<AuthorizedInviteRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const recheckConnection = useCallback(async () => {
    const res = await testConnection();
    setConnectionStatus(res);
  }, []);

  useEffect(() => {
    void recheckConnection();
  }, [recheckConnection]);

  const clearOrgState = useCallback(() => {
    setCurrentUserProfile(null);
    setOrganization(null);
    setTeams([]);
    setMembers([]);
    setUsers([]);
    setInvites([]);
    setAuditLogs([]);
    setWorkspaceError(null);
  }, []);

  const loadWorkspaceForProfile = useCallback(async (profile: UserProfileRecord) => {
    setWorkspaceLoading(true);
    setWorkspaceError(null);
    try {
      const data = await fetchOrganizationWorkspaceData(profile);
      setTeams(data.teams);
      setMembers(data.members);
      setUsers(data.users);
      setInvites(data.invites);
      setAuditLogs(data.auditLogs);
    } catch (error) {
      setWorkspaceError(formatUserFriendlyError(error));
    } finally {
      setWorkspaceLoading(false);
    }
  }, []);

  const processFirebaseUser = useCallback(
    async (fbUser: FirebaseUser | null) => {
      if (!fbUser) {
        clearOrgState();
        setAuthState('signed_out');
        setAuthError(null);
        return;
      }

      setAuthState('loading');
      setAuthError(null);
      try {
        const resolved = await resolveAuthenticatedSession(fbUser);
        if (resolved.status === 'active') {
          setCurrentUserProfile(resolved.profile);
          setOrganization(resolved.organization);
          setAuthState('active');
          await loadWorkspaceForProfile(resolved.profile);
        } else if (resolved.status === 'disabled') {
          clearOrgState();
          setCurrentUserProfile(resolved.profile);
          setAuthState('disabled');
          setAuthError(
            'Your EngageOS account has been disabled by an Administrator.'
          );
        } else {
          clearOrgState();
          setAuthState('unauthorized');
          setAuthError(resolved.reason);
        }
      } catch (error) {
        clearOrgState();
        setAuthState('error');
        setAuthError(formatUserFriendlyError(error));
      }
    },
    [clearOrgState, loadWorkspaceForProfile]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      void processFirebaseUser(fbUser);
    });
    return unsubscribe;
  }, [processFirebaseUser]);

  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setMode('live');
    } catch (error) {
      setAuthError(formatUserFriendlyError(error));
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutWorkspace = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      clearOrgState();
      setMode('live');
      setAuthState('signed_out');
      setAuthError(null);
    } catch (error) {
      setAuthError(formatUserFriendlyError(error));
    } finally {
      setAuthBusy(false);
    }
  }, [clearOrgState]);

  const enterDemoMode = useCallback(() => {
    setMode('demo');
  }, []);

  const exitDemoMode = useCallback(() => {
    setMode('live');
  }, []);

  const refreshWorkspace = useCallback(async () => {
    if (!firebaseUser) return;
    await processFirebaseUser(firebaseUser);
  }, [firebaseUser, processFirebaseUser]);

  return (
    <AuthWorkspaceContext.Provider
      value={{
        mode,
        authState,
        authBusy,
        authError,
        firebaseUserEmail: firebaseUser?.email ?? null,
        connectionStatus,
        currentUserProfile,
        organization,
        teams,
        members,
        users,
        invites,
        auditLogs,
        workspaceLoading,
        workspaceError,
        signInWithGoogle,
        signOutWorkspace,
        enterDemoMode,
        exitDemoMode,
        refreshWorkspace,
        recheckConnection,
      }}
    >
      {children}
    </AuthWorkspaceContext.Provider>
  );
};

export function useAuthWorkspace(): AuthWorkspaceContextValue {
  const ctx = useContext(AuthWorkspaceContext);
  if (!ctx) {
    throw new Error('useAuthWorkspace must be used inside AuthWorkspaceProvider');
  }
  return ctx;
}
