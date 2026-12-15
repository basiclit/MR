import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  AppRouteId,
  AuditAction,
  AuditLogEntry,
  DashboardFilters,
  Engagement,
  EngagementMasterCategory,
  EngagementStatus,
  FacultyFormInput,
  FacultyProfile,
  FacultyRecord,
  FacultyTaxonomyCategory,
  FacultyTaxonomyOption,
  FinanceConfigCategory,
  FinanceRecord,
  MasterCohortRecord,
  MasterDataDataset,
  MasterEngagementOption,
  MasterEntityRecord,
  MasterFinanceConfigRecord,
  MasterLocationRecord,
  MasterLocationType,
  MasterProgramRecord,
  MasterTermRecord,
  MasterWorkflowStatusRecord,
  PaymentRuleType,
  PaymentTriggerEvent,
  Session,
  User,
  WorkflowColorToken,
  WorkflowStatusGroup,
} from './types/engageos';
import { formatUserFriendlyError } from './lib/firebase';
import {
  buildFacultySearchTokens,
  createDemoTaxonomies,
  demoFacultyToRecords,
  detectPotentialDuplicates,
  generateFacultyId,
  generateFacultyReferenceCode,
  normalizeFacultyName,
  normalizeLinkedinUrl,
  normalizePhoneForComparison,
  sanitizeFacultyFormInput,
} from './services/facultyService';
import {
  archiveLiveFacultyProfile,
  createFacultyTaxonomyOption,
  createLiveFacultyProfile,
  fetchFacultyDirectoryBatch,
  fetchFacultyTaxonomies,
  fetchSingleFaculty,
  findPotentialDuplicatesInFirestore,
  restoreLiveFacultyProfile,
  updateFacultyTaxonomyOption,
  updateLiveFacultyProfile,
} from './services/firebaseFacultyService';
import {
  applyMasterDataStarterPack,
  fetchLiveMasterDataDataset,
  fetchMasterDataAuditLogs,
  saveLiveCohort,
  saveLiveEngagementOption,
  saveLiveEntity,
  saveLiveFinanceConfig,
  saveLiveLocation,
  saveLiveProgram,
  saveLiveTerm,
  saveLiveWorkflowStatus,
  StarterPackGroup,
} from './services/firebaseMasterDataService';
import {
  checkMasterDataDuplicate,
  createEmptyMasterDataDataset,
  formatAuditSummaryDiff,
  generateMasterDocId,
  isProtectedEngagementOption,
  isProtectedWorkflowStatus,
  normalizeAliasList,
  normalizeMasterKey,
} from './services/masterDataService';
import { normalizeEmail, SCHEMA_LIMITS, sanitizeText } from './services/rbacService';
import {
  createDemoMasterDataDataset,
  DEMO_COHORTS,
  DEMO_ENGAGEMENTS,
  DEMO_FACULTY,
  DEMO_FINANCE_RECORDS,
  DEMO_IMPORT_HISTORY,
  DEMO_PROGRAMS,
  DEMO_SESSIONS,
  DEMO_TASKS,
  DEMO_TEAMS,
  DEMO_TERMS,
  DEMO_USERS,
  TRACKER_COLUMN_MAPPINGS,
} from './data/mockDataset';
import { CreateEngagementInput, DEFAULT_FILTERS } from './services/dataService';
import { canAccessRoute } from './services/rbacService';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { ToastProvider, useToast } from './components/ui/ToastProvider';
import { QuickCreateEngagementPanel } from './components/modals/QuickCreateEngagementPanel';
import { EngagementDetailPanel } from './components/modals/EngagementDetailPanel';
import { OverviewPage } from './pages/OverviewPage';
import { EngagementsPage } from './pages/EngagementsPage';
import { FacultyDirectoryPage } from './pages/FacultyDirectoryPage';
import { CalendarPage } from './pages/CalendarPage';
import { TeamManagementPage } from './pages/TeamManagementPage';
import { ImportExportPage } from './pages/ImportExportPage';
import { MasterDataPage } from './pages/MasterDataPage';
import { ModulePlaceholderPage } from './pages/ModulePlaceholderPage';
import { SettingsPage } from './pages/SettingsPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGateView } from './components/auth/AuthGateView';
import { AuthWorkspaceProvider, useAuthWorkspace } from './context/AuthWorkspaceContext';

function EngageOSAppShell() {
  const { pushToast } = useToast();
  const workspace = useAuthWorkspace();

  const [activeRoute, setActiveRoute] = useState<AppRouteId>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [filters, setFilters] = useState<DashboardFilters>(DEFAULT_FILTERS);
  const [engagementsStatusFilter, setEngagementsStatusFilter] = useState<
    EngagementStatus | 'All'
  >('All');

  // Demonstration mode local state (strictly isolated from live Cloud Firestore)
  const [demoEngagements, setDemoEngagements] = useState<Engagement[]>(DEMO_ENGAGEMENTS);
  const [demoSessions, setDemoSessions] = useState<Session[]>(DEMO_SESSIONS);
  const [demoFinanceRecords, setDemoFinanceRecords] =
    useState<FinanceRecord[]>(DEMO_FINANCE_RECORDS);
  const [demoTaxonomies, setDemoTaxonomies] = useState<FacultyTaxonomyOption[]>(() =>
    createDemoTaxonomies('demo-org')
  );
  const [demoFacultyRecords, setDemoFacultyRecords] = useState<FacultyRecord[]>(() =>
    demoFacultyToRecords(DEMO_FACULTY, DEMO_ENGAGEMENTS, createDemoTaxonomies('demo-org'))
  );
  const [demoFacultyAuditLogs, setDemoFacultyAuditLogs] = useState<AuditLogEntry[]>([]);
  const [demoMasterData, setDemoMasterData] = useState<MasterDataDataset>(() =>
    createDemoMasterDataDataset()
  );
  const [demoMasterAuditLogs, setDemoMasterAuditLogs] = useState<AuditLogEntry[]>([]);

  // Live mode Faculty Directory & Taxonomy state (Cloud Firestore)
  const [liveFaculty, setLiveFaculty] = useState<FacultyRecord[]>([]);
  const [liveTaxonomies, setLiveTaxonomies] = useState<FacultyTaxonomyOption[]>([]);
  const [liveFacultyLoading, setLiveFacultyLoading] = useState(false);
  const [liveFacultyError, setLiveFacultyError] = useState<string | null>(null);
  const [liveFacultyCursor, setLiveFacultyCursor] =
    useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [liveFacultyHasMore, setLiveFacultyHasMore] = useState(false);
  const [liveFacultyLoadingMore, setLiveFacultyLoadingMore] = useState(false);
  const loadingAllLiveFacultyRef = useRef(false);

  // Live mode Centralized Master Data state (Cloud Firestore)
  const [liveMasterData, setLiveMasterData] = useState<MasterDataDataset>(() =>
    createEmptyMasterDataDataset()
  );
  const [liveMasterDataLoading, setLiveMasterDataLoading] = useState(false);
  const [liveMasterDataError, setLiveMasterDataError] = useState<string | null>(null);
  const [liveMasterAuditLogs, setLiveMasterAuditLogs] = useState<AuditLogEntry[]>([]);
  const [liveMasterAuditLoading, setLiveMasterAuditLoading] = useState(false);

  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [selectedEngagementId, setSelectedEngagementId] = useState<string | null>(null);
  const [selectedFacultyId, setSelectedFacultyId] = useState<string | null>(null);

  const isLive = workspace.mode === 'live';

  const loadLiveFacultyDirectory = useCallback(async (orgId: string) => {
    setLiveFacultyLoading(true);
    setLiveFacultyError(null);
    try {
      const [pageRes, taxRes] = await Promise.all([
        fetchFacultyDirectoryBatch({ organizationId: orgId, pageSize: 100 }),
        fetchFacultyTaxonomies(orgId),
      ]);
      setLiveFaculty(pageRes.records);
      setLiveFacultyCursor(pageRes.lastCursor);
      setLiveFacultyHasMore(pageRes.hasMore);
      setLiveTaxonomies(taxRes);
    } catch (err) {
      setLiveFacultyError(formatUserFriendlyError(err));
    } finally {
      setLiveFacultyLoading(false);
    }
  }, []);

  const loadLiveMasterData = useCallback(async (orgId: string) => {
    setLiveMasterDataLoading(true);
    setLiveMasterDataError(null);
    try {
      const dataset = await fetchLiveMasterDataDataset(orgId);
      setLiveMasterData(dataset);
    } catch (err) {
      setLiveMasterDataError(formatUserFriendlyError(err));
    } finally {
      setLiveMasterDataLoading(false);
    }
  }, []);

  const handleLoadMasterAuditLogs = useCallback(async () => {
    if (!isLive || !workspace.currentUserProfile) return;
    setLiveMasterAuditLoading(true);
    try {
      const logs = await fetchMasterDataAuditLogs(workspace.currentUserProfile.organizationId);
      setLiveMasterAuditLogs(logs);
    } catch (err) {
      pushToast('Could not load audit history', formatUserFriendlyError(err), 'error');
    } finally {
      setLiveMasterAuditLoading(false);
    }
  }, [isLive, workspace.currentUserProfile, pushToast]);

  useEffect(() => {
    if (isLive && workspace.authState === 'active' && workspace.currentUserProfile) {
      const orgId = workspace.currentUserProfile.organizationId;
      void loadLiveFacultyDirectory(orgId);
      void loadLiveMasterData(orgId);
    } else if (!isLive || workspace.authState !== 'active') {
      setLiveFaculty([]);
      setLiveTaxonomies([]);
      setLiveFacultyCursor(null);
      setLiveFacultyHasMore(false);
      setLiveFacultyError(null);
      setLiveMasterData(createEmptyMasterDataDataset());
      setLiveMasterDataError(null);
      setLiveMasterAuditLogs([]);
      loadingAllLiveFacultyRef.current = false;
      if (isLive) {
        setSelectedFacultyId(null);
        setSelectedEngagementId(null);
        setQuickCreateOpen(false);
        setEngagementsStatusFilter('All');
        setFilters(DEFAULT_FILTERS);
        setActiveRoute('overview');
      }
    }
  }, [
    isLive,
    workspace.authState,
    workspace.currentUserProfile?.organizationId,
    loadLiveFacultyDirectory,
    loadLiveMasterData,
  ]);

  const handleLoadMoreLiveFaculty = useCallback(async () => {
    if (!isLive || !workspace.currentUserProfile || !liveFacultyCursor || liveFacultyLoadingMore) {
      return;
    }
    setLiveFacultyLoadingMore(true);
    try {
      const pageRes = await fetchFacultyDirectoryBatch({
        organizationId: workspace.currentUserProfile.organizationId,
        pageSize: 100,
        cursor: liveFacultyCursor,
      });
      setLiveFaculty((prev) => {
        const seen = new Set(prev.map((r) => r.id));
        const merged = [...prev];
        for (const r of pageRes.records) {
          if (!seen.has(r.id)) merged.push(r);
        }
        return merged;
      });
      setLiveFacultyCursor(pageRes.lastCursor);
      setLiveFacultyHasMore(pageRes.hasMore);
    } catch (err) {
      pushToast('Could not load more faculty', formatUserFriendlyError(err), 'error');
    } finally {
      setLiveFacultyLoadingMore(false);
    }
  }, [isLive, workspace.currentUserProfile, liveFacultyCursor, liveFacultyLoadingMore, pushToast]);

  const handleEnsureAllLiveFacultyLoaded = useCallback(async () => {
    if (
      !isLive ||
      !workspace.currentUserProfile ||
      !liveFacultyHasMore ||
      !liveFacultyCursor ||
      loadingAllLiveFacultyRef.current
    ) {
      return;
    }
    loadingAllLiveFacultyRef.current = true;
    setLiveFacultyLoadingMore(true);
    try {
      let cursor: QueryDocumentSnapshot<DocumentData> | null = liveFacultyCursor;
      let hasMore = true;
      let safetyBatches = 0;
      const orgId = workspace.currentUserProfile.organizationId;

      while (hasMore && cursor && safetyBatches < 20) {
        safetyBatches += 1;
        const pageRes = await fetchFacultyDirectoryBatch({
          organizationId: orgId,
          pageSize: 100,
          cursor,
        });
        setLiveFaculty((prev) => {
          const seen = new Set(prev.map((r) => r.id));
          const merged = [...prev];
          for (const r of pageRes.records) {
            if (!seen.has(r.id)) merged.push(r);
          }
          return merged;
        });
        cursor = pageRes.lastCursor;
        hasMore = pageRes.hasMore;
      }

      setLiveFacultyCursor(cursor);
      setLiveFacultyHasMore(hasMore);
    } catch (err) {
      pushToast('Could not complete full directory search load', formatUserFriendlyError(err), 'error');
    } finally {
      loadingAllLiveFacultyRef.current = false;
      setLiveFacultyLoadingMore(false);
    }
  }, [isLive, workspace.currentUserProfile, liveFacultyHasMore, liveFacultyCursor, pushToast]);

  // Strict Demo vs Live separation: Live Mode uses zero fictional DEMO_* records
  const activeEngagements = isLive ? [] : demoEngagements;

  const selectedEngagement = useMemo(
    () => activeEngagements.find((e) => e.id === selectedEngagementId) ?? null,
    [activeEngagements, selectedEngagementId]
  );

  const userNameMap = useMemo(() => {
    const map = new Map<string, string>();
    if (isLive) {
      for (const m of workspace.members) map.set(m.uid, m.fullName);
      for (const u of workspace.users) map.set(u.uid, u.fullName);
      if (workspace.currentUserProfile) {
        map.set(workspace.currentUserProfile.uid, workspace.currentUserProfile.fullName);
      }
    } else {
      for (const u of DEMO_USERS) map.set(u.id, u.name);
    }
    return map;
  }, [isLive, workspace.members, workspace.users, workspace.currentUserProfile]);

  const topBarFacultySearchItems = useMemo<FacultyProfile[]>(() => {
    if (!isLive) {
      return demoFacultyRecords.map((r) => ({
        id: r.id,
        fullName: r.salutation ? `${r.salutation} ${r.fullName}` : r.fullName,
        title: r.currentDesignation ?? '',
        organization: r.currentCompany ?? r.websiteCompany ?? '',
        category: 'Academic Faculty',
        email: r.email ?? '',
        country: r.country ?? '',
        city: r.city ?? '',
        expertiseAreas: [],
        preferredCurrency: 'USD',
        standardHonorariumRate: 0,
        proBonoEligible: true,
        bioSummary: r.biography ?? '',
        active: r.status === 'Active',
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
        createdBy: r.createdBy,
        updatedBy: r.updatedBy,
      }));
    }
    return liveFaculty.map((r) => ({
      id: r.id,
      fullName: r.salutation ? `${r.salutation} ${r.fullName}` : r.fullName,
      title: r.currentDesignation ?? '',
      organization: r.currentCompany ?? r.websiteCompany ?? '',
      category: 'Academic Faculty',
      email: r.email ?? '',
      country: r.country ?? '',
      city: r.city ?? '',
      expertiseAreas: [],
      preferredCurrency: 'USD',
      standardHonorariumRate: 0,
      proBonoEligible: true,
      bioSummary: r.biography ?? '',
      active: r.status === 'Active',
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      createdBy: r.createdBy,
      updatedBy: r.updatedBy,
    }));
  }, [isLive, demoFacultyRecords, liveFaculty]);

  // Strict route gate for Live Mode: unauthenticated, unauthorized, or disabled accounts never enter workspace
  if (isLive && workspace.authState !== 'active') {
    return (
      <AuthGateView
        variant={workspace.authState}
        email={workspace.firebaseUserEmail ?? undefined}
        reason={workspace.authError}
        authBusy={workspace.authBusy}
        connectionStatus={workspace.connectionStatus}
        onRetryConnection={() => void workspace.recheckConnection()}
        onSignInWithGoogle={() => void workspace.signInWithGoogle()}
        onSignOut={() => void workspace.signOutWorkspace()}
        onEnterDemoMode={() => {
          setActiveRoute('overview');
          workspace.enterDemoMode();
        }}
      />
    );
  }

  const liveProfile = workspace.currentUserProfile;
  const currentUser: User =
    isLive && liveProfile
      ? {
          id: liveProfile.uid,
          name: liveProfile.fullName,
          email: liveProfile.email,
          role: liveProfile.role,
          teamId: liveProfile.primaryTeamId ?? liveProfile.teamIds[0] ?? '',
          title: liveProfile.role,
          region: 'Global',
          active: liveProfile.accountStatus === 'Active',
          createdAt: liveProfile.createdAt,
          updatedAt: liveProfile.updatedAt,
          createdBy: liveProfile.uid,
          updatedBy: liveProfile.uid,
        }
      : DEMO_USERS[0];

  const activeSessions = isLive ? [] : demoSessions;
  const activeFinance = isLive ? [] : demoFinanceRecords;
  const activePrograms = isLive ? [] : DEMO_PROGRAMS;
  const activeCohorts = isLive ? [] : DEMO_COHORTS;
  const activeTerms = isLive ? [] : DEMO_TERMS;
  const activeFacultyRecords = isLive ? liveFaculty : demoFacultyRecords;
  const activeTaxonomies = isLive ? liveTaxonomies : demoTaxonomies;
  const activeTasks = isLive ? [] : DEMO_TASKS;
  const activeImportHistory = isLive ? [] : DEMO_IMPORT_HISTORY;
  const activeUsers: User[] = isLive
    ? workspace.members.map((m) => ({
        id: m.uid,
        name: m.fullName,
        email: '',
        role: m.role,
        teamId: m.primaryTeamId ?? m.teamIds[0] ?? '',
        title: m.role,
        region: 'Global',
        active: m.accountStatus === 'Active',
        createdAt: m.updatedAt,
        updatedAt: m.updatedAt,
        createdBy: m.uid,
        updatedBy: m.uid,
      }))
    : DEMO_USERS;

  const effectiveRoute: AppRouteId = canAccessRoute(
    activeRoute,
    currentUser.role,
    currentUser.active ? 'Active' : 'Disabled',
    workspace.mode
  )
    ? activeRoute
    : 'overview';

  const handleNavigate = (route: AppRouteId) => {
    if (route !== 'engagements') {
      setEngagementsStatusFilter('All');
    }
    setActiveRoute(route);
  };

  const handleNavigateToEngagements = (statusFilter?: EngagementStatus) => {
    setEngagementsStatusFilter(statusFilter ?? 'All');
    setActiveRoute('engagements');
  };

  const handleOpenQuickCreate = () => {
    if (isLive) {
      pushToast(
        'Engagement workflows arrive in Phase 3',
        'Phase 2B delivers the persistent Faculty & CXO Directory. Engagement Management will connect in Phase 3, or switch to Demo Mode to preview sample engagements.',
        'info'
      );
      return;
    }
    setQuickCreateOpen(true);
  };

  const handleSelectFacultyProfile = async (facultyId: string | null) => {
    setSelectedFacultyId(facultyId);
    if (facultyId && isLive && !liveFaculty.some((f) => f.id === facultyId)) {
      try {
        const fetched = await fetchSingleFaculty(facultyId);
        if (fetched) {
          setLiveFaculty((prev) => (prev.some((f) => f.id === fetched.id) ? prev : [fetched, ...prev]));
        }
      } catch {
        // Handled cleanly if inaccessible
      }
    }
  };

  const handleCheckFacultyDuplicates = async (
    input: FacultyFormInput,
    excludeFacultyId?: string
  ) => {
    if (isLive && liveProfile) {
      return findPotentialDuplicatesInFirestore({
        organizationId: liveProfile.organizationId,
        input,
        loadedRecords: liveFaculty,
        excludeFacultyId,
      });
    }
    return detectPotentialDuplicates(input, demoFacultyRecords, excludeFacultyId);
  };

  const handleCreateFaculty = async (
    input: FacultyFormInput,
    duplicateOverrideReason?: string
  ): Promise<FacultyRecord> => {
    if (isLive && liveProfile) {
      const created = await createLiveFacultyProfile({
        actor: liveProfile,
        input,
        taxonomies: liveTaxonomies,
        duplicateOverrideReason,
      });
      setLiveFaculty((prev) => [created, ...prev]);
      return created;
    }

    const clean = sanitizeFacultyFormInput(input);
    const nowIso = new Date().toISOString();
    const id = generateFacultyId();
    const referenceCode = generateFacultyReferenceCode();
    const taxMap = new Map(demoTaxonomies.map((t) => [t.id, t.label]));
    const created: FacultyRecord = {
      id,
      organizationId: 'demo-org',
      referenceCode,
      salutation: clean.salutation || undefined,
      fullName: clean.fullName,
      photoUrl: clean.photoUrl || undefined,
      biography: clean.biography || undefined,
      currentDesignation: clean.currentDesignation || undefined,
      currentCompany: clean.currentCompany || undefined,
      websiteDesignation: clean.websiteDesignation || undefined,
      websiteCompany: clean.websiteCompany || undefined,
      linkedinUrl: clean.linkedinUrl || undefined,
      industryId: clean.industryId || undefined,
      email: clean.email || undefined,
      secondaryEmail: clean.secondaryEmail || undefined,
      phoneCountryCode: clean.phoneCountryCode || undefined,
      phoneNumber: clean.phoneNumber || undefined,
      alternatePhoneCountryCode: clean.alternatePhoneCountryCode || undefined,
      alternatePhoneNumber: clean.alternatePhoneNumber || undefined,
      individualLocation: clean.individualLocation || undefined,
      city: clean.city || undefined,
      state: clean.state || undefined,
      country: clean.country || undefined,
      tierId: clean.tierId || undefined,
      facultyTypeId: clean.facultyTypeId || undefined,
      focusAreaIds: clean.focusAreaIds,
      specialityIds: clean.specialityIds,
      leadSourceId: clean.leadSourceId || undefined,
      notes: clean.notes || undefined,
      status: 'Active',
      engagementCount: 0,
      duplicateOverrideReason: duplicateOverrideReason || undefined,
      normalizedFullName: normalizeFacultyName(clean.fullName),
      normalizedEmail: clean.email ? normalizeEmail(clean.email) : undefined,
      normalizedSecondaryEmail: clean.secondaryEmail ? normalizeEmail(clean.secondaryEmail) : undefined,
      normalizedLinkedinUrl: clean.linkedinUrl
        ? normalizeLinkedinUrl(clean.linkedinUrl)
        : undefined,
      normalizedPhone:
        normalizePhoneForComparison(clean.phoneCountryCode, clean.phoneNumber) || undefined,
      normalizedAlternatePhone:
        normalizePhoneForComparison(clean.alternatePhoneCountryCode, clean.alternatePhoneNumber) ||
        undefined,
      searchTokens: buildFacultySearchTokens(
        {
          referenceCode,
          fullName: clean.fullName,
          currentCompany: clean.currentCompany,
          websiteCompany: clean.websiteCompany,
          currentDesignation: clean.currentDesignation,
          email: clean.email,
          secondaryEmail: clean.secondaryEmail,
          country: clean.country,
          city: clean.city,
          state: clean.state,
          focusAreaIds: clean.focusAreaIds,
          specialityIds: clean.specialityIds,
        },
        taxMap
      ),
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: currentUser.id,
      updatedBy: currentUser.id,
    };
    setDemoFacultyRecords((prev) => [created, ...prev]);
    setDemoFacultyAuditLogs((prev) => [
      {
        id: `log-demo-${Date.now()}`,
        organizationId: 'demo-org',
        entityType: 'Faculty',
        entityId: id,
        action: duplicateOverrideReason ? 'DUPLICATE_OVERRIDE' : 'CREATE',
        actorUserId: currentUser.id,
        timestamp: nowIso,
        summary: duplicateOverrideReason
          ? `Created ${referenceCode} (${clean.fullName}) with duplicate override: ${duplicateOverrideReason}`
          : `Created faculty profile ${referenceCode} (${clean.fullName}).`,
      },
      ...prev,
    ]);
    return created;
  };

  const handleUpdateFaculty = async (
    existing: FacultyRecord,
    input: FacultyFormInput,
    duplicateOverrideReason?: string
  ): Promise<FacultyRecord> => {
    if (isLive && liveProfile) {
      const updated = await updateLiveFacultyProfile({
        actor: liveProfile,
        existing,
        input,
        taxonomies: liveTaxonomies,
        duplicateOverrideReason,
      });
      setLiveFaculty((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      return updated;
    }

    const clean = sanitizeFacultyFormInput(input);
    const nowIso = new Date().toISOString();
    const taxMap = new Map(demoTaxonomies.map((t) => [t.id, t.label]));
    const updated: FacultyRecord = {
      ...existing,
      salutation: clean.salutation || undefined,
      fullName: clean.fullName,
      photoUrl: clean.photoUrl || undefined,
      biography: clean.biography || undefined,
      currentDesignation: clean.currentDesignation || undefined,
      currentCompany: clean.currentCompany || undefined,
      websiteDesignation: clean.websiteDesignation || undefined,
      websiteCompany: clean.websiteCompany || undefined,
      linkedinUrl: clean.linkedinUrl || undefined,
      industryId: clean.industryId || undefined,
      email: clean.email || undefined,
      secondaryEmail: clean.secondaryEmail || undefined,
      phoneCountryCode: clean.phoneCountryCode || undefined,
      phoneNumber: clean.phoneNumber || undefined,
      alternatePhoneCountryCode: clean.alternatePhoneCountryCode || undefined,
      alternatePhoneNumber: clean.alternatePhoneNumber || undefined,
      individualLocation: clean.individualLocation || undefined,
      city: clean.city || undefined,
      state: clean.state || undefined,
      country: clean.country || undefined,
      tierId: clean.tierId || undefined,
      facultyTypeId: clean.facultyTypeId || undefined,
      focusAreaIds: clean.focusAreaIds,
      specialityIds: clean.specialityIds,
      leadSourceId: clean.leadSourceId || undefined,
      notes: clean.notes || undefined,
      duplicateOverrideReason: duplicateOverrideReason || existing.duplicateOverrideReason,
      normalizedFullName: normalizeFacultyName(clean.fullName),
      normalizedEmail: clean.email ? normalizeEmail(clean.email) : undefined,
      normalizedSecondaryEmail: clean.secondaryEmail ? normalizeEmail(clean.secondaryEmail) : undefined,
      normalizedLinkedinUrl: clean.linkedinUrl
        ? normalizeLinkedinUrl(clean.linkedinUrl)
        : undefined,
      normalizedPhone:
        normalizePhoneForComparison(clean.phoneCountryCode, clean.phoneNumber) || undefined,
      normalizedAlternatePhone:
        normalizePhoneForComparison(clean.alternatePhoneCountryCode, clean.alternatePhoneNumber) ||
        undefined,
      searchTokens: buildFacultySearchTokens(
        {
          referenceCode: existing.referenceCode,
          fullName: clean.fullName,
          currentCompany: clean.currentCompany,
          websiteCompany: clean.websiteCompany,
          currentDesignation: clean.currentDesignation,
          email: clean.email,
          secondaryEmail: clean.secondaryEmail,
          country: clean.country,
          city: clean.city,
          state: clean.state,
          focusAreaIds: clean.focusAreaIds,
          specialityIds: clean.specialityIds,
        },
        taxMap
      ),
      updatedAt: nowIso,
      updatedBy: currentUser.id,
    };
    setDemoFacultyRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    setDemoFacultyAuditLogs((prev) => [
      {
        id: `log-demo-${Date.now()}`,
        organizationId: 'demo-org',
        entityType: 'Faculty',
        entityId: updated.id,
        action: duplicateOverrideReason ? 'DUPLICATE_OVERRIDE' : 'UPDATE',
        actorUserId: currentUser.id,
        timestamp: nowIso,
        summary: duplicateOverrideReason
          ? `Saved updates to ${updated.referenceCode} (${updated.fullName}) despite duplicate match: ${duplicateOverrideReason}`
          : `Updated faculty profile ${updated.referenceCode} (${updated.fullName}).`,
      },
      ...prev,
    ]);
    return updated;
  };

  const handleArchiveFaculty = async (faculty: FacultyRecord): Promise<FacultyRecord> => {
    if (isLive && liveProfile) {
      const updated = await archiveLiveFacultyProfile({ actor: liveProfile, faculty });
      setLiveFaculty((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      return updated;
    }
    const nowIso = new Date().toISOString();
    const updated: FacultyRecord = {
      ...faculty,
      status: 'Archived',
      archivedAt: nowIso,
      archivedBy: currentUser.id,
      updatedAt: nowIso,
      updatedBy: currentUser.id,
    };
    setDemoFacultyRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    setDemoFacultyAuditLogs((prev) => [
      {
        id: `log-demo-${Date.now()}`,
        organizationId: 'demo-org',
        entityType: 'Faculty',
        entityId: updated.id,
        action: 'ARCHIVE',
        actorUserId: currentUser.id,
        timestamp: nowIso,
        summary: `Archived faculty profile ${updated.referenceCode} (${updated.fullName}).`,
      },
      ...prev,
    ]);
    return updated;
  };

  const handleRestoreFaculty = async (faculty: FacultyRecord): Promise<FacultyRecord> => {
    if (isLive && liveProfile) {
      const updated = await restoreLiveFacultyProfile({ actor: liveProfile, faculty });
      setLiveFaculty((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      return updated;
    }
    const nowIso = new Date().toISOString();
    const updated: FacultyRecord = {
      ...faculty,
      status: 'Active',
      archivedAt: undefined,
      archivedBy: undefined,
      updatedAt: nowIso,
      updatedBy: currentUser.id,
    };
    setDemoFacultyRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    setDemoFacultyAuditLogs((prev) => [
      {
        id: `log-demo-${Date.now()}`,
        organizationId: 'demo-org',
        entityType: 'Faculty',
        entityId: updated.id,
        action: 'RESTORE',
        actorUserId: currentUser.id,
        timestamp: nowIso,
        summary: `Restored faculty profile ${updated.referenceCode} (${updated.fullName}) to Active.`,
      },
      ...prev,
    ]);
    return updated;
  };

  const upsertArrayItem = <T extends { id: string }>(items: T[], next: T): T[] => {
    const exists = items.some((item) => item.id === next.id);
    return exists
      ? items.map((item) => (item.id === next.id ? next : item))
      : [...items, next];
  };

  const appendDemoMasterAudit = (params: {
    entityType: string;
    entityId: string;
    action: AuditAction;
    summary: string;
    previousSummary?: string;
    updatedSummary?: string;
  }) => {
    setDemoMasterAuditLogs((prev) => [
      {
        id: generateMasterDocId('log'),
        organizationId: 'demo-org',
        entityType: params.entityType,
        entityId: params.entityId,
        action: params.action,
        actorUserId: currentUser.id,
        timestamp: new Date().toISOString(),
        summary: params.summary,
        previousSummary: params.previousSummary,
        updatedSummary: params.updatedSummary,
      },
      ...prev,
    ]);
  };

  const handleSaveMasterEntity = async (
    input: {
      name: string;
      code?: string;
      description?: string;
      country?: string;
      defaultCurrency?: string;
      sortOrder?: number;
      aliases?: string[];
      active: boolean;
    },
    existing?: MasterEntityRecord
  ) => {
    if (isLive && liveProfile) {
      const saved = await saveLiveEntity({ actor: liveProfile, existing, input });
      setLiveMasterData((prev) => ({ ...prev, entities: upsertArrayItem(prev.entities, saved) }));
      return;
    }

    const dup = checkMasterDataDuplicate(
      input.name,
      demoMasterData.entities,
      (e) => e.name,
      existing?.id,
      input.code
    );
    if (dup.isDuplicate) throw new Error(dup.reason);

    const nowIso = new Date().toISOString();
    const isCreate = !existing;
    const cleanName = sanitizeText(input.name, SCHEMA_LIMITS.MAX_MASTER_NAME);
    const cleanAliases = normalizeAliasList(input.aliases ?? []);
    const saved: MasterEntityRecord = {
      id: existing?.id ?? generateMasterDocId('ent'),
      organizationId: 'demo-org',
      name: cleanName,
      code: input.code?.trim() || undefined,
      description: input.description?.trim() || undefined,
      country: input.country?.trim() || undefined,
      defaultCurrency: input.defaultCurrency?.trim().toUpperCase() || undefined,
      sortOrder: input.sortOrder ?? existing?.sortOrder ?? 100,
      aliases: cleanAliases.length ? cleanAliases : undefined,
      normalizedName: normalizeMasterKey(cleanName),
      active: isCreate ? true : input.active,
      archivedAt: !isCreate && !input.active ? (existing?.archivedAt ?? nowIso) : undefined,
      archivedBy: !isCreate && !input.active ? (existing?.archivedBy ?? currentUser.id) : undefined,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      createdBy: existing?.createdBy ?? currentUser.id,
      updatedBy: currentUser.id,
    };
    setDemoMasterData((prev) => ({ ...prev, entities: upsertArrayItem(prev.entities, saved) }));
    const action: AuditAction = isCreate
      ? 'CREATE'
      : saved.active !== existing.active
        ? saved.active
          ? 'RESTORE'
          : 'ARCHIVE'
        : 'UPDATE';
    const diff = existing
      ? formatAuditSummaryDiff(
          { name: existing.name, code: existing.code ?? '', active: existing.active },
          { name: saved.name, code: saved.code ?? '', active: saved.active }
        )
      : { previousSummary: undefined, updatedSummary: `name: ${saved.name}` };
    appendDemoMasterAudit({
      entityType: 'MasterEntity',
      entityId: saved.id,
      action,
      summary: `${action === 'CREATE' ? 'Created' : action === 'ARCHIVE' ? 'Archived' : action === 'RESTORE' ? 'Restored' : 'Updated'} Entity "${saved.name}".`,
      ...diff,
    });
  };

  const handleSaveMasterProgram = async (
    input: {
      name: string;
      code?: string;
      entityIds: string[];
      primaryEntityId?: string;
      description?: string;
      startDate?: string;
      endDate?: string;
      sortOrder?: number;
      aliases?: string[];
      active: boolean;
    },
    existing?: MasterProgramRecord
  ) => {
    if (isLive && liveProfile) {
      const saved = await saveLiveProgram({ actor: liveProfile, existing, input });
      setLiveMasterData((prev) => ({ ...prev, programs: upsertArrayItem(prev.programs, saved) }));
      return;
    }

    const dup = checkMasterDataDuplicate(
      input.name,
      demoMasterData.programs,
      (p) => p.name,
      existing?.id,
      input.code
    );
    if (dup.isDuplicate) throw new Error(dup.reason);

    const nowIso = new Date().toISOString();
    const isCreate = !existing;
    const cleanName = sanitizeText(input.name, SCHEMA_LIMITS.MAX_MASTER_NAME);
    const cleanEntityIds = Array.from(new Set(input.entityIds.filter(Boolean)));
    const cleanAliases = normalizeAliasList(input.aliases ?? []);
    const saved: MasterProgramRecord = {
      id: existing?.id ?? generateMasterDocId('prg'),
      organizationId: 'demo-org',
      name: cleanName,
      code: input.code?.trim() || undefined,
      entityIds: cleanEntityIds,
      primaryEntityId:
        input.primaryEntityId && cleanEntityIds.includes(input.primaryEntityId)
          ? input.primaryEntityId
          : cleanEntityIds[0],
      description: input.description?.trim() || undefined,
      startDate: input.startDate || undefined,
      endDate: input.endDate || undefined,
      sortOrder: input.sortOrder ?? existing?.sortOrder ?? 100,
      aliases: cleanAliases.length ? cleanAliases : undefined,
      normalizedName: normalizeMasterKey(cleanName),
      active: isCreate ? true : input.active,
      archivedAt: !isCreate && !input.active ? (existing?.archivedAt ?? nowIso) : undefined,
      archivedBy: !isCreate && !input.active ? (existing?.archivedBy ?? currentUser.id) : undefined,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      createdBy: existing?.createdBy ?? currentUser.id,
      updatedBy: currentUser.id,
    };
    setDemoMasterData((prev) => ({ ...prev, programs: upsertArrayItem(prev.programs, saved) }));
    const relChanged = existing && existing.entityIds.join(',') !== cleanEntityIds.join(',');
    const action: AuditAction = isCreate
      ? 'CREATE'
      : saved.active !== existing.active
        ? saved.active
          ? 'RESTORE'
          : 'ARCHIVE'
        : relChanged
          ? 'RELATIONSHIP_CHANGE'
          : 'UPDATE';
    const diff = existing
      ? formatAuditSummaryDiff(
          { name: existing.name, entities: existing.entityIds.length, active: existing.active },
          { name: saved.name, entities: saved.entityIds.length, active: saved.active }
        )
      : { previousSummary: undefined, updatedSummary: `name: ${saved.name} · entities: ${cleanEntityIds.length}` };
    appendDemoMasterAudit({
      entityType: 'MasterProgram',
      entityId: saved.id,
      action,
      summary: `${action === 'CREATE' ? 'Created' : action === 'ARCHIVE' ? 'Archived' : action === 'RESTORE' ? 'Restored' : 'Updated'} Program "${saved.name}".`,
      ...diff,
    });
  };

  const handleSaveMasterCohort = async (
    input: {
      name: string;
      code?: string;
      programId?: string;
      entityId?: string;
      locationId?: string;
      locationLabel?: string;
      startDate?: string;
      endDate?: string;
      description?: string;
      sortOrder?: number;
      aliases?: string[];
      active: boolean;
    },
    existing?: MasterCohortRecord
  ) => {
    if (isLive && liveProfile) {
      const saved = await saveLiveCohort({ actor: liveProfile, existing, input });
      setLiveMasterData((prev) => ({ ...prev, cohorts: upsertArrayItem(prev.cohorts, saved) }));
      return;
    }

    const dup = checkMasterDataDuplicate(
      input.name,
      demoMasterData.cohorts,
      (c) => c.name,
      existing?.id,
      input.code
    );
    if (dup.isDuplicate) throw new Error(dup.reason);

    const nowIso = new Date().toISOString();
    const isCreate = !existing;
    const cleanName = sanitizeText(input.name, SCHEMA_LIMITS.MAX_MASTER_NAME);
    const cleanAliases = normalizeAliasList(input.aliases ?? []);
    const saved: MasterCohortRecord = {
      id: existing?.id ?? generateMasterDocId('coh'),
      organizationId: 'demo-org',
      name: cleanName,
      code: input.code?.trim() || undefined,
      programId: input.programId || undefined,
      entityId: input.entityId || undefined,
      locationId: input.locationId || undefined,
      locationLabel: input.locationLabel?.trim() || undefined,
      startDate: input.startDate || undefined,
      endDate: input.endDate || undefined,
      description: input.description?.trim() || undefined,
      sortOrder: input.sortOrder ?? existing?.sortOrder ?? 100,
      aliases: cleanAliases.length ? cleanAliases : undefined,
      normalizedName: normalizeMasterKey(cleanName),
      active: isCreate ? true : input.active,
      archivedAt: !isCreate && !input.active ? (existing?.archivedAt ?? nowIso) : undefined,
      archivedBy: !isCreate && !input.active ? (existing?.archivedBy ?? currentUser.id) : undefined,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      createdBy: existing?.createdBy ?? currentUser.id,
      updatedBy: currentUser.id,
    };
    setDemoMasterData((prev) => ({ ...prev, cohorts: upsertArrayItem(prev.cohorts, saved) }));
    const action: AuditAction = isCreate
      ? 'CREATE'
      : saved.active !== existing.active
        ? saved.active
          ? 'RESTORE'
          : 'ARCHIVE'
        : existing.programId !== saved.programId
          ? 'RELATIONSHIP_CHANGE'
          : 'UPDATE';
    const diff = existing
      ? formatAuditSummaryDiff(
          { name: existing.name, programId: existing.programId ?? '', active: existing.active },
          { name: saved.name, programId: saved.programId ?? '', active: saved.active }
        )
      : { previousSummary: undefined, updatedSummary: `name: ${saved.name}` };
    appendDemoMasterAudit({
      entityType: 'MasterCohort',
      entityId: saved.id,
      action,
      summary: `${action === 'CREATE' ? 'Created' : action === 'ARCHIVE' ? 'Archived' : action === 'RESTORE' ? 'Restored' : 'Updated'} Cohort "${saved.name}".`,
      ...diff,
    });
  };

  const handleSaveMasterTerm = async (
    input: {
      name: string;
      code?: string;
      cohortIds: string[];
      primaryCohortId?: string;
      locationId?: string;
      locationLabel?: string;
      startDate?: string;
      endDate?: string;
      description?: string;
      sortOrder?: number;
      aliases?: string[];
      active: boolean;
    },
    existing?: MasterTermRecord
  ) => {
    if (isLive && liveProfile) {
      const saved = await saveLiveTerm({ actor: liveProfile, existing, input });
      setLiveMasterData((prev) => ({ ...prev, terms: upsertArrayItem(prev.terms, saved) }));
      return;
    }

    const dup = checkMasterDataDuplicate(
      input.name,
      demoMasterData.terms,
      (t) => t.name,
      existing?.id,
      input.code
    );
    if (dup.isDuplicate) throw new Error(dup.reason);

    const nowIso = new Date().toISOString();
    const isCreate = !existing;
    const cleanName = sanitizeText(input.name, SCHEMA_LIMITS.MAX_MASTER_NAME);
    const cleanCohortIds = Array.from(new Set(input.cohortIds.filter(Boolean)));
    const cleanAliases = normalizeAliasList(input.aliases ?? []);
    const saved: MasterTermRecord = {
      id: existing?.id ?? generateMasterDocId('trm'),
      organizationId: 'demo-org',
      name: cleanName,
      code: input.code?.trim() || undefined,
      cohortIds: cleanCohortIds,
      primaryCohortId:
        input.primaryCohortId && cleanCohortIds.includes(input.primaryCohortId)
          ? input.primaryCohortId
          : cleanCohortIds[0],
      locationId: input.locationId || undefined,
      locationLabel: input.locationLabel?.trim() || undefined,
      startDate: input.startDate || undefined,
      endDate: input.endDate || undefined,
      description: input.description?.trim() || undefined,
      sortOrder: input.sortOrder ?? existing?.sortOrder ?? 100,
      aliases: cleanAliases.length ? cleanAliases : undefined,
      normalizedName: normalizeMasterKey(cleanName),
      active: isCreate ? true : input.active,
      archivedAt: !isCreate && !input.active ? (existing?.archivedAt ?? nowIso) : undefined,
      archivedBy: !isCreate && !input.active ? (existing?.archivedBy ?? currentUser.id) : undefined,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      createdBy: existing?.createdBy ?? currentUser.id,
      updatedBy: currentUser.id,
    };
    setDemoMasterData((prev) => ({ ...prev, terms: upsertArrayItem(prev.terms, saved) }));
    const action: AuditAction = isCreate
      ? 'CREATE'
      : saved.active !== existing.active
        ? saved.active
          ? 'RESTORE'
          : 'ARCHIVE'
        : 'UPDATE';
    const diff = existing
      ? formatAuditSummaryDiff(
          { name: existing.name, cohorts: existing.cohortIds.length, active: existing.active },
          { name: saved.name, cohorts: saved.cohortIds.length, active: saved.active }
        )
      : { previousSummary: undefined, updatedSummary: `name: ${saved.name} · cohorts: ${cleanCohortIds.length}` };
    appendDemoMasterAudit({
      entityType: 'MasterTerm',
      entityId: saved.id,
      action,
      summary: `${action === 'CREATE' ? 'Created' : action === 'ARCHIVE' ? 'Archived' : action === 'RESTORE' ? 'Restored' : 'Updated'} Term "${saved.name}".`,
      ...diff,
    });
  };

  const handleCreateMasterTaxonomy = async (input: {
    category: FacultyTaxonomyCategory;
    label: string;
    code?: string;
    description?: string;
    aliases?: string[];
    parentOptionIds?: string[];
    sortOrder?: number;
  }) => {
    if (isLive && liveProfile) {
      const created = await createFacultyTaxonomyOption({
        actor: liveProfile,
        ...input,
      });
      setLiveTaxonomies((prev) => upsertArrayItem(prev, created));
      return;
    }

    const dup = checkMasterDataDuplicate(
      input.label,
      demoTaxonomies.filter((t) => t.category === input.category),
      (t) => t.label,
      undefined,
      input.code
    );
    if (dup.isDuplicate) throw new Error(dup.reason);

    const nowIso = new Date().toISOString();
    const cleanLabel = sanitizeText(input.label, SCHEMA_LIMITS.MAX_FACULTY_TAXONOMY_LABEL);
    const cleanAliases = normalizeAliasList(input.aliases ?? []);
    const created: FacultyTaxonomyOption = {
      id: generateMasterDocId('tax'),
      organizationId: 'demo-org',
      category: input.category,
      label: cleanLabel,
      code: input.code?.trim() || undefined,
      description: input.description?.trim() || undefined,
      aliases: cleanAliases.length ? cleanAliases : undefined,
      parentOptionIds: input.parentOptionIds?.length
        ? Array.from(new Set(input.parentOptionIds))
        : undefined,
      normalizedLabel: normalizeMasterKey(cleanLabel),
      sortOrder: input.sortOrder ?? 100,
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: currentUser.id,
      updatedBy: currentUser.id,
    };
    setDemoTaxonomies((prev) => [...prev, created]);
    appendDemoMasterAudit({
      entityType: 'FacultyTaxonomy',
      entityId: created.id,
      action: 'CREATE',
      summary: `Created ${created.category} option "${created.label}".`,
      updatedSummary: `label: ${created.label}${created.code ? ` · code: ${created.code}` : ''}`,
    });
  };

  const handleUpdateMasterTaxonomy = async (
    existing: FacultyTaxonomyOption,
    input: {
      label: string;
      code?: string;
      description?: string;
      aliases?: string[];
      parentOptionIds?: string[];
      active: boolean;
      sortOrder?: number;
    }
  ) => {
    if (isLive && liveProfile) {
      const updated = await updateFacultyTaxonomyOption({
        actor: liveProfile,
        existing,
        ...input,
      });
      setLiveTaxonomies((prev) => upsertArrayItem(prev, updated));
      return;
    }

    const dup = checkMasterDataDuplicate(
      input.label,
      demoTaxonomies.filter((t) => t.category === existing.category),
      (t) => t.label,
      existing.id,
      input.code
    );
    if (dup.isDuplicate) throw new Error(dup.reason);

    const nowIso = new Date().toISOString();
    const cleanLabel = sanitizeText(input.label, SCHEMA_LIMITS.MAX_FACULTY_TAXONOMY_LABEL);
    const cleanAliases = normalizeAliasList(input.aliases ?? existing.aliases ?? []);
    const updated: FacultyTaxonomyOption = {
      ...existing,
      label: cleanLabel,
      code: input.code?.trim() || undefined,
      description: input.description?.trim() || undefined,
      aliases: cleanAliases.length ? cleanAliases : undefined,
      parentOptionIds: input.parentOptionIds?.length
        ? Array.from(new Set(input.parentOptionIds))
        : undefined,
      normalizedLabel: normalizeMasterKey(cleanLabel),
      sortOrder: input.sortOrder ?? existing.sortOrder,
      active: input.active,
      archivedAt: !input.active ? (existing.archivedAt ?? nowIso) : undefined,
      archivedBy: !input.active ? (existing.archivedBy ?? currentUser.id) : undefined,
      updatedAt: nowIso,
      updatedBy: currentUser.id,
    };
    setDemoTaxonomies((prev) => prev.map((t) => (t.id === existing.id ? updated : t)));
    const action: AuditAction =
      updated.active !== existing.active ? (updated.active ? 'RESTORE' : 'ARCHIVE') : 'UPDATE';
    const diff = formatAuditSummaryDiff(
      { label: existing.label, active: existing.active },
      { label: updated.label, active: updated.active }
    );
    appendDemoMasterAudit({
      entityType: 'FacultyTaxonomy',
      entityId: updated.id,
      action,
      summary: `${action === 'ARCHIVE' ? 'Archived' : action === 'RESTORE' ? 'Restored' : 'Updated'} ${existing.category} option "${updated.label}".`,
      ...diff,
    });
  };

  const handleSaveMasterEngagementOption = async (
    input: {
      category: EngagementMasterCategory;
      label: string;
      code?: string;
      description?: string;
      country?: string;
      sortOrder?: number;
      aliases?: string[];
      active: boolean;
    },
    existing?: MasterEngagementOption
  ) => {
    if (isLive && liveProfile) {
      const saved = await saveLiveEngagementOption({ actor: liveProfile, existing, input });
      setLiveMasterData((prev) => ({
        ...prev,
        engagementOptions: upsertArrayItem(prev.engagementOptions, saved),
      }));
      return;
    }

    const dup = checkMasterDataDuplicate(
      input.label,
      demoMasterData.engagementOptions.filter((o) => o.category === input.category),
      (o) => o.label,
      existing?.id,
      input.code
    );
    if (dup.isDuplicate) throw new Error(dup.reason);

    const nowIso = new Date().toISOString();
    const isCreate = !existing;
    const isProtected = existing ? isProtectedEngagementOption(existing) : false;
    const effectiveActive = isCreate ? true : isProtected ? true : input.active;
    const cleanLabel = sanitizeText(input.label, SCHEMA_LIMITS.MAX_MASTER_OPTION_LABEL);
    const cleanAliases = normalizeAliasList(input.aliases ?? []);
    const saved: MasterEngagementOption = {
      id: existing?.id ?? generateMasterDocId('engopt'),
      organizationId: 'demo-org',
      category: existing?.category ?? input.category,
      label: cleanLabel,
      code: input.code?.trim() || undefined,
      description: input.description?.trim() || undefined,
      country: input.country?.trim() || undefined,
      systemCode: existing?.systemCode,
      isSystem: existing?.isSystem ?? false,
      sortOrder: input.sortOrder ?? existing?.sortOrder ?? 100,
      aliases: cleanAliases.length ? cleanAliases : undefined,
      normalizedLabel: normalizeMasterKey(cleanLabel),
      active: effectiveActive,
      archivedAt: !isCreate && !effectiveActive ? (existing?.archivedAt ?? nowIso) : undefined,
      archivedBy: !isCreate && !effectiveActive ? (existing?.archivedBy ?? currentUser.id) : undefined,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      createdBy: existing?.createdBy ?? currentUser.id,
      updatedBy: currentUser.id,
    };
    setDemoMasterData((prev) => ({
      ...prev,
      engagementOptions: upsertArrayItem(prev.engagementOptions, saved),
    }));
    const action: AuditAction = isCreate
      ? 'CREATE'
      : saved.active !== existing.active
        ? saved.active
          ? 'RESTORE'
          : 'ARCHIVE'
        : 'UPDATE';
    const diff = existing
      ? formatAuditSummaryDiff(
          { label: existing.label, active: existing.active },
          { label: saved.label, active: saved.active }
        )
      : { previousSummary: undefined, updatedSummary: `label: ${saved.label}` };
    appendDemoMasterAudit({
      entityType: 'MasterEngagementOption',
      entityId: saved.id,
      action,
      summary: `${action === 'CREATE' ? 'Created' : action === 'ARCHIVE' ? 'Archived' : action === 'RESTORE' ? 'Restored' : 'Updated'} ${saved.category} option "${saved.label}".`,
      ...diff,
    });
  };

  const handleSaveMasterLocation = async (
    input: {
      name: string;
      code?: string;
      country: string;
      countryCode: string;
      state?: string;
      city?: string;
      address?: string;
      timeZone: string;
      locationType?: MasterLocationType;
      description?: string;
      sortOrder?: number;
      aliases?: string[];
      active: boolean;
    },
    existing?: MasterLocationRecord
  ) => {
    if (isLive && liveProfile) {
      const saved = await saveLiveLocation({ actor: liveProfile, existing, input });
      setLiveMasterData((prev) => ({
        ...prev,
        locations: upsertArrayItem(prev.locations, saved),
      }));
      return;
    }

    const dup = checkMasterDataDuplicate(
      input.name,
      demoMasterData.locations,
      (l) => l.name,
      existing?.id,
      input.code
    );
    if (dup.isDuplicate) throw new Error(dup.reason);

    const nowIso = new Date().toISOString();
    const isCreate = !existing;
    const cleanName = sanitizeText(input.name, 160);
    const cleanAliases = normalizeAliasList(input.aliases ?? []);
    const saved: MasterLocationRecord = {
      id: existing?.id ?? generateMasterDocId('loc'),
      organizationId: 'demo-org',
      name: cleanName,
      code: input.code?.trim() || undefined,
      country: input.country.trim(),
      countryCode: input.countryCode.trim().toUpperCase(),
      state: input.state?.trim() || undefined,
      city: input.city?.trim() || undefined,
      address: input.address?.trim() || undefined,
      timeZone: input.timeZone.trim(),
      locationType: input.locationType,
      description: input.description?.trim() || undefined,
      sortOrder: input.sortOrder ?? existing?.sortOrder ?? 100,
      aliases: cleanAliases.length ? cleanAliases : undefined,
      normalizedName: normalizeMasterKey(cleanName),
      active: isCreate ? true : input.active,
      archivedAt: !isCreate && !input.active ? (existing?.archivedAt ?? nowIso) : undefined,
      archivedBy: !isCreate && !input.active ? (existing?.archivedBy ?? currentUser.id) : undefined,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      createdBy: existing?.createdBy ?? currentUser.id,
      updatedBy: currentUser.id,
    };
    setDemoMasterData((prev) => ({
      ...prev,
      locations: upsertArrayItem(prev.locations, saved),
    }));
    const action: AuditAction = isCreate
      ? 'CREATE'
      : saved.active !== existing.active
        ? saved.active
          ? 'RESTORE'
          : 'ARCHIVE'
        : 'UPDATE';
    const diff = existing
      ? formatAuditSummaryDiff(
          { name: existing.name, timeZone: existing.timeZone, active: existing.active },
          { name: saved.name, timeZone: saved.timeZone, active: saved.active }
        )
      : { previousSummary: undefined, updatedSummary: `name: ${saved.name} · tz: ${saved.timeZone}` };
    appendDemoMasterAudit({
      entityType: 'MasterLocation',
      entityId: saved.id,
      action,
      summary: `${action === 'CREATE' ? 'Created' : action === 'ARCHIVE' ? 'Archived' : action === 'RESTORE' ? 'Restored' : 'Updated'} Location "${saved.name}".`,
      ...diff,
    });
  };

  const handleSaveMasterFinanceConfig = async (
    input: {
      category: FinanceConfigCategory;
      label: string;
      code?: string;
      description?: string;
      symbol?: string;
      decimalPlaces?: number;
      operatingRegion?: string;
      isDefault?: boolean;
      systemRuleType?: PaymentRuleType;
      daysOffset?: number;
      triggerEvent?: PaymentTriggerEvent;
      entityId?: string;
      defaultCurrencyCode?: string;
      defaultPaymentTermId?: string;
      sortOrder?: number;
      aliases?: string[];
      active: boolean;
    },
    existing?: MasterFinanceConfigRecord
  ) => {
    if (isLive && liveProfile) {
      const saved = await saveLiveFinanceConfig({ actor: liveProfile, existing, input });
      setLiveMasterData((prev) => ({
        ...prev,
        financeConfigs: upsertArrayItem(prev.financeConfigs, saved),
      }));
      return;
    }

    const lockSource =
      input.category === 'currency' && input.code
        ? input.code
        : input.category === 'entityFinanceDefault' && input.entityId
          ? input.entityId
          : input.label;
    const dup = checkMasterDataDuplicate(
      lockSource,
      demoMasterData.financeConfigs.filter((f) => f.category === input.category),
      (f) =>
        f.category === 'currency' && f.code
          ? f.code
          : f.category === 'entityFinanceDefault' && f.entityId
            ? f.entityId
            : f.label,
      existing?.id,
      input.code
    );
    if (dup.isDuplicate) throw new Error(dup.reason);

    const nowIso = new Date().toISOString();
    const isCreate = !existing;
    const cleanLabel = sanitizeText(input.label, SCHEMA_LIMITS.MAX_MASTER_OPTION_LABEL);
    const cleanAliases = normalizeAliasList(input.aliases ?? []);
    const saved: MasterFinanceConfigRecord = {
      id: existing?.id ?? generateMasterDocId('fin'),
      organizationId: 'demo-org',
      category: existing?.category ?? input.category,
      label: cleanLabel,
      code:
        input.category === 'currency'
          ? input.code?.trim().toUpperCase() || undefined
          : input.code?.trim() || undefined,
      description: input.description?.trim() || undefined,
      symbol: input.symbol?.trim() || undefined,
      decimalPlaces: input.decimalPlaces,
      operatingRegion: input.operatingRegion?.trim() || undefined,
      isDefault: input.isDefault,
      systemRuleType: input.systemRuleType,
      daysOffset: input.daysOffset,
      triggerEvent: input.triggerEvent,
      entityId: input.entityId || undefined,
      defaultCurrencyCode: input.defaultCurrencyCode?.trim().toUpperCase() || undefined,
      defaultPaymentTermId: input.defaultPaymentTermId || undefined,
      sortOrder: input.sortOrder ?? existing?.sortOrder ?? 100,
      aliases: cleanAliases.length ? cleanAliases : undefined,
      normalizedKey: normalizeMasterKey(lockSource),
      active: isCreate ? true : input.active,
      archivedAt: !isCreate && !input.active ? (existing?.archivedAt ?? nowIso) : undefined,
      archivedBy: !isCreate && !input.active ? (existing?.archivedBy ?? currentUser.id) : undefined,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      createdBy: existing?.createdBy ?? currentUser.id,
      updatedBy: currentUser.id,
    };
    setDemoMasterData((prev) => ({
      ...prev,
      financeConfigs: upsertArrayItem(prev.financeConfigs, saved),
    }));
    const action: AuditAction = isCreate
      ? 'CREATE'
      : saved.active !== existing.active
        ? saved.active
          ? 'RESTORE'
          : 'ARCHIVE'
        : 'UPDATE';
    const diff = existing
      ? formatAuditSummaryDiff(
          { label: existing.label, code: existing.code ?? '', active: existing.active },
          { label: saved.label, code: saved.code ?? '', active: saved.active }
        )
      : { previousSummary: undefined, updatedSummary: `label: ${saved.label}` };
    appendDemoMasterAudit({
      entityType: 'MasterFinanceConfig',
      entityId: saved.id,
      action,
      summary: `${action === 'CREATE' ? 'Created' : action === 'ARCHIVE' ? 'Archived' : action === 'RESTORE' ? 'Restored' : 'Updated'} Finance ${saved.category} "${saved.label}".`,
      ...diff,
    });
  };

  const handleSaveMasterWorkflowStatus = async (
    input: {
      group: WorkflowStatusGroup;
      systemCode: string;
      label: string;
      description?: string;
      sortOrder?: number;
      colorToken: WorkflowColorToken;
      isSystem?: boolean;
      isTerminal: boolean;
      aliases?: string[];
      active: boolean;
    },
    existing?: MasterWorkflowStatusRecord
  ) => {
    if (isLive && liveProfile) {
      const saved = await saveLiveWorkflowStatus({ actor: liveProfile, existing, input });
      setLiveMasterData((prev) => ({
        ...prev,
        workflowStatuses: upsertArrayItem(prev.workflowStatuses, saved),
      }));
      return;
    }

    const dup = checkMasterDataDuplicate(
      input.label,
      demoMasterData.workflowStatuses.filter((w) => w.group === input.group),
      (w) => w.label,
      existing?.id
    );
    if (dup.isDuplicate) throw new Error(dup.reason);

    const nowIso = new Date().toISOString();
    const isCreate = !existing;
    const isSystem = existing ? isProtectedWorkflowStatus(existing) : Boolean(input.isSystem);
    const effectiveActive = isCreate ? true : isSystem ? true : input.active;
    const cleanLabel = sanitizeText(input.label, SCHEMA_LIMITS.MAX_WORKFLOW_LABEL);
    const cleanAliases = normalizeAliasList(input.aliases ?? []);
    const saved: MasterWorkflowStatusRecord = {
      id: existing?.id ?? generateMasterDocId('wf'),
      organizationId: 'demo-org',
      group: existing?.group ?? input.group,
      systemCode: existing ? existing.systemCode : input.systemCode.trim().toUpperCase(),
      label: cleanLabel,
      description: input.description?.trim() || undefined,
      sortOrder: input.sortOrder ?? existing?.sortOrder ?? 100,
      colorToken: input.colorToken,
      isSystem,
      isTerminal: input.isTerminal,
      aliases: cleanAliases.length ? cleanAliases : undefined,
      normalizedLabel: normalizeMasterKey(cleanLabel),
      active: effectiveActive,
      archivedAt: !isCreate && !effectiveActive ? (existing?.archivedAt ?? nowIso) : undefined,
      archivedBy: !isCreate && !effectiveActive ? (existing?.archivedBy ?? currentUser.id) : undefined,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      createdBy: existing?.createdBy ?? currentUser.id,
      updatedBy: currentUser.id,
    };
    setDemoMasterData((prev) => ({
      ...prev,
      workflowStatuses: upsertArrayItem(prev.workflowStatuses, saved),
    }));
    const action: AuditAction = isCreate
      ? 'CREATE'
      : saved.active !== existing.active
        ? saved.active
          ? 'RESTORE'
          : 'ARCHIVE'
        : 'STATUS_CHANGE';
    const diff = existing
      ? formatAuditSummaryDiff(
          { label: existing.label, color: existing.colorToken, active: existing.active },
          { label: saved.label, color: saved.colorToken, active: saved.active }
        )
      : { previousSummary: undefined, updatedSummary: `${saved.systemCode}: ${saved.label}` };
    appendDemoMasterAudit({
      entityType: 'MasterWorkflowStatus',
      entityId: saved.id,
      action,
      summary: `${action === 'CREATE' ? 'Created' : action === 'ARCHIVE' ? 'Archived' : action === 'RESTORE' ? 'Restored' : 'Updated'} ${saved.group} status "${saved.label}".`,
      ...diff,
    });
  };

  const handleApplyMasterStarterPack = async (groups: StarterPackGroup[]) => {
    if (!isLive || !liveProfile) return;
    const res = await applyMasterDataStarterPack({
      actor: liveProfile,
      groups,
      existingTaxonomies: liveTaxonomies,
      existingDataset: liveMasterData,
    });
    if (res.addedTaxonomies.length > 0) {
      setLiveTaxonomies((prev) => [...prev, ...res.addedTaxonomies]);
    }
    setLiveMasterData((prev) => ({
      ...prev,
      engagementOptions: [...prev.engagementOptions, ...res.addedEngagementOptions],
      financeConfigs: [...prev.financeConfigs, ...res.addedFinanceConfigs],
      workflowStatuses: [...prev.workflowStatuses, ...res.addedWorkflowStatuses],
    }));
    pushToast(
      'Starter Configuration Applied',
      `Added ${res.addedTaxonomies.length} classifications, ${res.addedEngagementOptions.length} engagement options, ${res.addedFinanceConfigs.length} finance items, and ${res.addedWorkflowStatuses.length} workflow statuses.`,
      'success'
    );
  };

  const handleCreateDemoEngagement = (input: CreateEngagementInput) => {
    if (isLive) return;
    const faculty = DEMO_FACULTY.find((f) => f.id === input.facultyId);
    const owner = DEMO_USERS.find((u) => u.id === input.ownerUserId);
    if (!faculty) return;

    const nowIso = new Date().toISOString();
    const nextNum = 113 + (demoEngagements.length - DEMO_ENGAGEMENTS.length);
    const newEngId = `eng-${nextNum}`;
    const refCode = `ENG-2026-${nextNum}`;

    const newEngagement: Engagement = {
      id: newEngId,
      referenceCode: refCode,
      title: input.title.trim(),
      facultyId: faculty.id,
      facultySnapshot: {
        facultyId: faculty.id,
        fullNameAtTime: faculty.fullName,
        titleAtTime: faculty.title,
        organizationAtTime: faculty.organization,
        countryAtTime: faculty.country,
      },
      entityName: input.entityName,
      programId: input.programId,
      cohortId: input.cohortId,
      termId: input.termId || 'term-w26-t2',
      country: input.country,
      engagementType: input.engagementType,
      ownerUserId: input.ownerUserId,
      teamId: owner?.teamId ?? 'team-emea',
      workflowStage: 'Session confirmation',
      leadStage: 'Converted',
      engagementStatus: 'Open',
      contractStatus: input.engagementType === 'Pro bono' ? 'Not Started' : 'Drafting',
      financeStatus: input.engagementType === 'Pro bono' ? 'Not Applicable' : 'Pending Invoice',
      feedbackStatus: 'Not Due',
      currency: input.currency,
      agreedHonorarium: input.engagementType === 'Pro bono' ? 0 : input.agreedHonorarium,
      reimbursableCap: input.reimbursableCap,
      notes: input.notes.trim(),
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: currentUser.id,
      updatedBy: currentUser.id,
    };

    const newSession: Session = {
      id: `ses-${Date.now()}`,
      engagementId: newEngId,
      sessionNumber: 1,
      topic: input.sessionTopic.trim(),
      scheduledDate: input.sessionDate,
      startTime: '10:00',
      durationMinutes: 120,
      deliveryMode: input.deliveryMode,
      locationOrLink:
        input.deliveryMode === 'Live Virtual' ? 'Virtual Studio Link TBD' : `${input.country} Campus`,
      status: 'Confirmation Pending',
      ownerUserId: input.ownerUserId,
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: currentUser.id,
      updatedBy: currentUser.id,
    };

    setDemoEngagements((prev) => [newEngagement, ...prev]);
    setDemoSessions((prev) => [newSession, ...prev]);

    if (input.engagementType === 'Commercial' || input.reimbursableCap > 0) {
      const totalPayable =
        (input.engagementType === 'Pro bono' ? 0 : input.agreedHonorarium) +
        input.reimbursableCap;
      const newFinance: FinanceRecord = {
        id: `fin-${Date.now()}`,
        engagementId: newEngId,
        cohortId: input.cohortId,
        currency: input.currency,
        honorariumAmount: input.engagementType === 'Pro bono' ? 0 : input.agreedHonorarium,
        reimbursementAmount: input.reimbursableCap,
        totalPayable,
        paidAmount: 0,
        outstandingAmount: totalPayable,
        status: 'Pending Invoice',
        createdAt: nowIso,
        updatedAt: nowIso,
        createdBy: currentUser.id,
        updatedBy: currentUser.id,
      };
      setDemoFinanceRecords((prev) => [newFinance, ...prev]);
    }

    pushToast(
      'Engagement created (Demo)',
      `${refCode} — ${newEngagement.title} added to the Demonstration workspace.`,
      'success'
    );
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeRoute={effectiveRoute}
        onNavigate={handleNavigate}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        mode={workspace.mode}
        userRole={currentUser.role}
        accountStatus={currentUser.active ? 'Active' : 'Disabled'}
        organizationName={workspace.organization?.name}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          mode={workspace.mode}
          organizationName={workspace.organization?.name}
          activeRoute={effectiveRoute}
          onNavigate={handleNavigate}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onOpenQuickCreate={handleOpenQuickCreate}
          engagements={activeEngagements}
          faculty={topBarFacultySearchItems}
          tasks={activeTasks}
          currentUser={currentUser}
          photoUrl={isLive ? liveProfile?.photoUrl : undefined}
          onSignOut={() => void workspace.signOutWorkspace()}
          onExitDemoMode={() => {
            setSelectedFacultyId(null);
            setActiveRoute('overview');
            workspace.exitDemoMode();
          }}
          onSelectEngagement={(id) => setSelectedEngagementId(id)}
          onSelectFaculty={(id) => {
            setActiveRoute('faculty-directory');
            void handleSelectFacultyProfile(id);
          }}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {effectiveRoute === 'overview' && (
            <OverviewPage
              mode={workspace.mode}
              organizationName={workspace.organization?.name}
              filters={filters}
              onFiltersChange={setFilters}
              onResetFilters={() => setFilters(DEFAULT_FILTERS)}
              engagements={activeEngagements}
              sessions={activeSessions}
              financeRecords={activeFinance}
              programs={activePrograms}
              cohorts={activeCohorts}
              terms={activeTerms}
              users={activeUsers}
              teams={isLive ? [] : DEMO_TEAMS}
              tasks={activeTasks}
              onSelectEngagement={(id) => setSelectedEngagementId(id)}
              onNavigateToEngagements={handleNavigateToEngagements}
            />
          )}

          {effectiveRoute === 'engagements' && (
            <EngagementsPage
              key={`${workspace.mode}-${engagementsStatusFilter}`}
              engagements={activeEngagements}
              programs={activePrograms}
              cohorts={activeCohorts}
              users={activeUsers}
              initialStatusFilter={engagementsStatusFilter}
              onSelectEngagement={(id) => setSelectedEngagementId(id)}
              onOpenQuickCreate={handleOpenQuickCreate}
            />
          )}

          {effectiveRoute === 'faculty-directory' && (
            <FacultyDirectoryPage
              mode={workspace.mode}
              currentUserProfile={liveProfile}
              currentDemoUser={currentUser}
              records={activeFacultyRecords}
              taxonomies={activeTaxonomies}
              engagements={activeEngagements}
              userNameMap={userNameMap}
              demoSessionLogs={demoFacultyAuditLogs}
              loading={isLive ? liveFacultyLoading : false}
              error={isLive ? liveFacultyError : null}
              hasMore={isLive ? liveFacultyHasMore : false}
              loadingMore={isLive ? liveFacultyLoadingMore : false}
              onLoadMore={handleLoadMoreLiveFaculty}
              onEnsureAllLoaded={handleEnsureAllLiveFacultyLoaded}
              onRetry={() => {
                if (isLive && liveProfile) {
                  void loadLiveFacultyDirectory(liveProfile.organizationId);
                }
              }}
              selectedFacultyId={selectedFacultyId}
              onSelectFaculty={(id) => void handleSelectFacultyProfile(id)}
              onSelectEngagement={(id) => setSelectedEngagementId(id)}
              onCreateFaculty={handleCreateFaculty}
              onUpdateFaculty={handleUpdateFaculty}
              onArchiveFaculty={handleArchiveFaculty}
              onRestoreFaculty={handleRestoreFaculty}
              onCheckDuplicates={handleCheckFacultyDuplicates}
              onTaxonomiesChanged={(next) => {
                if (isLive) setLiveTaxonomies(next);
                else setDemoTaxonomies(next);
              }}
              onOpenMasterDataConsole={() => handleNavigate('master-data')}
            />
          )}

          {effectiveRoute === 'calendar' && (
            <CalendarPage
              sessions={activeSessions}
              engagements={activeEngagements}
              cohorts={activeCohorts}
              users={activeUsers}
              onSelectEngagement={(id) => setSelectedEngagementId(id)}
            />
          )}

          {effectiveRoute === 'team-management' && (
            <TeamManagementPage
              mode={workspace.mode}
              users={DEMO_USERS}
              teams={DEMO_TEAMS}
              engagements={activeEngagements}
              sessions={activeSessions}
              tasks={activeTasks}
              currentUserProfile={liveProfile}
              liveTeams={workspace.teams}
              liveMembers={workspace.members}
              liveUsers={workspace.users}
              liveInvites={workspace.invites}
              liveAuditLogs={workspace.auditLogs}
              workspaceLoading={workspace.workspaceLoading}
              workspaceError={workspace.workspaceError}
              onRefreshWorkspace={workspace.refreshWorkspace}
            />
          )}

          {effectiveRoute === 'import-export' && (
            <ImportExportPage
              importHistory={activeImportHistory}
              columnMappings={TRACKER_COLUMN_MAPPINGS}
            />
          )}

          {effectiveRoute === 'master-data' && (
            <MasterDataPage
              mode={workspace.mode}
              organizationName={workspace.organization?.name}
              currentUserRole={currentUser.role}
              accountStatus={currentUser.active ? 'Active' : 'Disabled'}
              dataset={isLive ? liveMasterData : demoMasterData}
              taxonomies={activeTaxonomies}
              facultyRecords={activeFacultyRecords}
              users={activeUsers}
              loading={isLive ? liveMasterDataLoading : false}
              error={isLive ? liveMasterDataError : null}
              onRetry={() => {
                if (isLive && liveProfile) {
                  void loadLiveMasterData(liveProfile.organizationId);
                }
              }}
              auditLogs={isLive ? liveMasterAuditLogs : demoMasterAuditLogs}
              auditLoading={isLive ? liveMasterAuditLoading : false}
              onLoadAuditLogs={() => void handleLoadMasterAuditLogs()}
              onSaveEntity={handleSaveMasterEntity}
              onSaveProgram={handleSaveMasterProgram}
              onSaveCohort={handleSaveMasterCohort}
              onSaveTerm={handleSaveMasterTerm}
              onCreateFacultyTaxonomy={handleCreateMasterTaxonomy}
              onUpdateFacultyTaxonomy={handleUpdateMasterTaxonomy}
              onSaveEngagementOption={handleSaveMasterEngagementOption}
              onSaveLocation={handleSaveMasterLocation}
              onSaveFinanceConfig={handleSaveMasterFinanceConfig}
              onSaveWorkflowStatus={handleSaveMasterWorkflowStatus}
              onApplyStarterPack={handleApplyMasterStarterPack}
            />
          )}

          {effectiveRoute === 'settings' &&
            (isLive && liveProfile && workspace.organization ? (
              <SettingsPage
                currentUserProfile={liveProfile}
                organization={workspace.organization}
                connectionStatus={workspace.connectionStatus}
                auditLogs={workspace.auditLogs}
                onRecheckConnection={workspace.recheckConnection}
                onRefreshWorkspace={workspace.refreshWorkspace}
                onNavigateToTeamManagement={() => handleNavigate('team-management')}
              />
            ) : (
              <ModulePlaceholderPage
                routeId="settings"
                onReturnToOverview={() => handleNavigate('overview')}
              />
            ))}

          {(effectiveRoute === 'finance' ||
            effectiveRoute === 'contracts-documents' ||
            effectiveRoute === 'communications' ||
            effectiveRoute === 'feedback' ||
            effectiveRoute === 'reports-analytics') && (
            <ModulePlaceholderPage
              routeId={effectiveRoute}
              onReturnToOverview={() => handleNavigate('overview')}
            />
          )}
        </main>
      </div>

      {!isLive && (
        <QuickCreateEngagementPanel
          open={quickCreateOpen}
          onClose={() => setQuickCreateOpen(false)}
          faculty={DEMO_FACULTY}
          programs={DEMO_PROGRAMS}
          cohorts={DEMO_COHORTS}
          terms={DEMO_TERMS}
          users={DEMO_USERS}
          onCreate={handleCreateDemoEngagement}
        />
      )}

      <EngagementDetailPanel
        engagement={selectedEngagement}
        onClose={() => setSelectedEngagementId(null)}
        sessions={activeSessions}
        financeRecords={activeFinance}
        programs={activePrograms}
        cohorts={activeCohorts}
        users={activeUsers}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthWorkspaceProvider>
          <EngageOSAppShell />
        </AuthWorkspaceProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
