# EngageOS Security Specification (Phase 2A)

## 1. Core Data Invariants
1. **Deny-by-Default**: Unauthenticated requests or requests not matching an explicit rule are denied by `match /{document=**} { allow read, write: if false; }`.
2. **Explicit Authorization Required**: Possessing a verified Google account does NOT grant access to any organization. A user MUST either be the verified bootstrap administrator (`kaif.manzoor@tetr.org` with `email_verified == true`) OR hold a `Pending` invitation in `authorizedEmails/{inviteId}` matching their verified Google email.
3. **Active Account Gate**: Disabled users (`accountStatus == 'Disabled'`) lose all read and write access across every organization collection immediately.
4. **Role & Privilege Integrity**: Users cannot set or escalate their own `role`, `accountStatus`, `organizationId`, or `teamIds`. Only active Administrators can modify roles, teams, or invitations.
5. **PII Isolation**: `users/{uid}` contains email addresses and is readable strictly by the profile owner (`uid == request.auth.uid`) or an active Administrator of the same organization. Colleague names/roles for UI assignment live in non-PII `memberDirectory/{uid}`.
6. **Tenant & Team Isolation**:
   - Users can never read or write records belonging to a different `organizationId`.
   - Team Managers can only access engagements/sessions/tasks scoped to their assigned `teamIds` or owned by them.
   - Team Members can only access engagements/sessions/tasks assigned to them (`ownerUserId == uid`) or created by them (`originalCreatorId == uid`).
7. **Immutable Audit Logs**: `auditLogs` are append-only (`allow update, delete: if false;`), must record `actorUserId == request.auth.uid`, and must use server timestamp `request.time`.
8. **Temporal & Structural Integrity**: All document `createdAt`/`updatedAt` timestamps must match `request.time`. All document IDs must match `^[a-zA-Z0-9_-]+$` (`<= 128` chars), and every string/array field enforces explicit length bounds.

## 2. The "Dirty Dozen" Attack Payloads (All Must Result in `PERMISSION_DENIED`)
1. **Unauthenticated Read**: Anonymous client attempts `getDoc(doc(db, 'organizations', 'org-main'))`.
2. **Uninvited Google Account Self-Registration**: Authenticated user `stranger@gmail.com` attempts `setDoc(doc(db, 'users', strangerUid), { role: 'Team Member', organizationId: 'org-main', ... })` without a matching `authorizedEmails` record.
3. **Self-Promotion to Administrator**: Active `Team Member` attempts `updateDoc(doc(db, 'users', myUid), { role: 'Administrator', updatedAt: serverTimestamp() })`.
4. **Admin Marker Forgery**: Non-admin user attempts `setDoc(doc(db, 'admins', myUid), { uid: myUid, organizationId: 'org-main', ... })`.
5. **Shadow / Ghost Field Injection**: Active user updates their own profile with `{ fullName: 'Bob', isSuperUser: true, updatedAt: serverTimestamp() }`.
6. **Unverified Email Spoofing**: Token claiming admin email with `email_verified: false` attempts to bootstrap `admins/{uid}` or read `users`.
7. **Disabled User Access Attempt**: User whose `users/{uid}.accountStatus == 'Disabled'` attempts to read `teams` or `engagements`.
8. **Cross-Organization Tenant Escape**: Active `Administrator` of `org-a` attempts to read or write `teams` or `engagements` with `organizationId: 'org-b'`.
9. **Team Member Lateral Snooping**: `Team Member` attempts to list/read `engagements` where `ownerUserId != request.auth.uid`.
10. **Team Manager Cross-Team Escalation**: `Team Manager` assigned to `team-emea` attempts to read or update an engagement in `team-apac`.
11. **Audit Log Tampering / Deletion**: Even an `Administrator` attempts `updateDoc` or `deleteDoc` on `auditLogs/{logId}` to erase history.
12. **Client Timestamp Forgery / ID Poisoning**: User attempts `setDoc(doc(db, 'teams', 'a'.repeat(300)), ...)` or writes `createdAt: new Date('2020-01-01')` instead of `serverTimestamp()`.

## 3. Phase 2B Faculty Directory & Taxonomy Security Extensions
1. **Shared Org Readability**: Active organization members (`Administrator`, `Team Manager`, `Team Member`) can view and search `/faculty/{facultyId}` and `/facultyTaxonomies/{optionId}` scoped strictly to their own `organizationId`.
2. **Tiered Faculty Write Authorization**:
   - Any active member in the organization can create a new faculty profile (`createdBy == request.auth.uid`, `status == 'Active'`).
   - `Administrator` can edit any faculty profile in the organization, including archiving (`status: 'Archived'`, `archivedAt == request.time`, `archivedBy == request.auth.uid`) and restoring (`status: 'Active'`).
   - `Team Manager` can edit non-archival fields on any `Active` faculty profile in the organization.
   - `Team Member` can edit non-archival fields only on `Active` faculty profiles they created (`existing().createdBy == request.auth.uid`).
   - Permanent deletion (`allow delete: if false;`) is unconditionally denied.
3. **Configurable Master Data Protection**: Only active `Administrator`s may create or update `/facultyTaxonomies/{optionId}` options; permanent deletion is denied (options are deactivated via `active: false`).
4. **Faculty Audit Trail Visibility**: Authorized organization members can read non-PII `auditLogs` where `entityType == 'Faculty'` within their `organizationId` for the Profile Activity History tab.
5. **Phase 2B Attack Cases (Must Fail with `PERMISSION_DENIED`)**:
   - `Team Member` or `Team Manager` attempts to archive or restore a faculty profile (`status: 'Archived'`).
   - `Team Member` attempts to edit a faculty profile created by another user.
   - `Team Manager` or `Team Member` attempts to create or deactivate a `/facultyTaxonomies/{optionId}` master option.
   - Any user attempts `deleteDoc(doc(db, 'faculty', facultyId))` or modifies immutable `referenceCode`, `createdAt`, `createdBy`, or `organizationId`.

## 4. Phase 2C Centralized Master Data Management Security Extensions
1. **Shared Organizational Readability**: Active organization members (`Administrator`, `Team Manager`, `Team Member`) can read `/entities`, `/programs`, `/cohorts`, `/terms`, `/facultyTaxonomies`, `/masterEngagementOptions`, `/masterLocations`, `/masterFinanceConfigs`, and `/masterWorkflowStatuses` strictly scoped to their own `organizationId`.
2. **Administrator-Only Master Data Configuration**: Only active `Administrator`s may create, edit, archive (`active: false`), or restore (`active: true`) Master Data records or write `/masterDataLocks` uniqueness guards. `Team Manager` and `Team Member` write attempts are unconditionally denied.
3. **No Permanent Deletion**: `allow delete: if false;` across every Master Data collection, preserving historical engagement, faculty, and financial references.
4. **System-Critical Classification Protection**:
   - In `/masterEngagementOptions`, records with `isSystem == true` (such as `COMMERCIAL` and `PRO_BONO` engagement types) cannot have `systemCode` or `isSystem` mutated, and protected engagement types (`COMMERCIAL`, `PRO_BONO`) cannot be archived.
   - In `/masterWorkflowStatuses`, records with `isSystem == true` cannot have `group`, `systemCode`, or `isSystem` mutated and cannot be archived (`active: true` enforced).
5. **Phase 2C Attack Cases (Must Fail with `PERMISSION_DENIED`)**:
   - `Team Manager` or `Team Member` attempts to create, edit, or archive a Program, Cohort, Term, Location, Currency, Payment Term, or Workflow Status.
   - Any user attempts `deleteDoc` on `/programs/{id}`, `/facultyTaxonomies/{id}`, `/masterEngagementOptions/{id}`, `/masterLocations/{id}`, `/masterFinanceConfigs/{id}`, or `/masterWorkflowStatuses/{id}`.
   - `Administrator` attempts to mutate `systemCode` from `COMMERCIAL` to `PRO_BONO` or deactivate a protected system workflow status.
   - Cross-organization `Administrator` attempts to read or modify Master Data or `/masterDataLocks` belonging to another `organizationId`.
   - Active user attempts to read Master Data without `organizationId == userDoc().organizationId` or with `accountStatus == 'Disabled'`.
