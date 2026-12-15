import React, { useState } from 'react';
import {
  Cohort,
  CurrencyCode,
  EngagementType,
  FacultyProfile,
  Program,
  Term,
  User,
} from '../../types/engageos';
import { CreateEngagementInput, ValidationErrors, validateNewEngagement } from '../../services/dataService';
import { SidePanel } from '../ui/Dialog';
import { FormField, inputControlClass } from '../ui/FormField';

export interface QuickCreateEngagementPanelProps {
  open: boolean;
  onClose: () => void;
  faculty: FacultyProfile[];
  programs: Program[];
  cohorts: Cohort[];
  terms: Term[];
  users: User[];
  onCreate: (input: CreateEngagementInput) => void;
}

const CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'AED', 'SGD', 'INR'];

export const QuickCreateEngagementPanel: React.FC<QuickCreateEngagementPanelProps> = ({
  open,
  onClose,
  faculty,
  programs,
  cohorts,
  terms,
  users,
  onCreate,
}) => {
  const [title, setTitle] = useState('');
  const [facultyId, setFacultyId] = useState('');
  const [cohortId, setCohortId] = useState('');
  const [termId, setTermId] = useState('');
  const [engagementType, setEngagementType] = useState<EngagementType>('Commercial');
  const [ownerUserId, setOwnerUserId] = useState('usr-mgr-01');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [agreedHonorarium, setAgreedHonorarium] = useState<string>('3000');
  const [reimbursableCap, setReimbursableCap] = useState<string>('0');
  const [sessionTopic, setSessionTopic] = useState('');
  const [sessionDate, setSessionDate] = useState('2026-12-28');
  const [deliveryMode, setDeliveryMode] = useState<'In-Person' | 'Live Virtual' | 'Hybrid'>('In-Person');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<ValidationErrors>({});

  const selectedCohort = cohorts.find((c) => c.id === cohortId);
  const availableTerms = terms.filter((t) => !cohortId || t.cohortId === cohortId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cohort = cohorts.find((c) => c.id === cohortId);
    const program = programs.find((p) => p.id === cohort?.programId);

    const payload: CreateEngagementInput = {
      title,
      facultyId,
      entityName: cohort?.entityName ?? 'Global Campus Network',
      programId: program?.id ?? cohort?.programId ?? 'prog-gmba',
      cohortId,
      termId: termId || availableTerms[0]?.id || '',
      country: cohort?.country ?? 'United Kingdom',
      engagementType,
      ownerUserId,
      currency,
      agreedHonorarium: engagementType === 'Pro bono' ? 0 : Number(agreedHonorarium),
      reimbursableCap: Number(reimbursableCap || 0),
      sessionTopic,
      sessionDate,
      deliveryMode,
      notes,
    };

    const nextErrors = validateNewEngagement(payload);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    onCreate(payload);
    setTitle('');
    setFacultyId('');
    setCohortId('');
    setTermId('');
    setSessionTopic('');
    setNotes('');
    setErrors({});
    onClose();
  };

  return (
    <SidePanel
      open={open}
      onClose={onClose}
      title="New Engagement"
      subtitle="Add a demonstration engagement record to the Phase 1 workspace"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormField id="qe-title" label="Engagement Title" required error={errors.title}>
          <input
            id="qe-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Global Supply Chain Strategy Seminar"
            className={inputControlClass}
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <FormField id="qe-faculty" label="Faculty / CXO" required error={errors.facultyId}>
            <select
              id="qe-faculty"
              value={facultyId}
              onChange={(e) => {
                const nextFacId = e.target.value;
                setFacultyId(nextFacId);
                const fac = faculty.find((f) => f.id === nextFacId);
                if (fac) {
                  setCurrency(fac.preferredCurrency);
                  if (engagementType === 'Commercial' && fac.standardHonorariumRate > 0) {
                    setAgreedHonorarium(String(fac.standardHonorariumRate));
                  }
                }
              }}
              className={inputControlClass}
            >
              <option value="">Select faculty...</option>
              {faculty.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.fullName} ({f.category})
                </option>
              ))}
            </select>
          </FormField>

          <FormField id="qe-owner" label="Assigned Owner" required error={errors.ownerUserId}>
            <select
              id="qe-owner"
              value={ownerUserId}
              onChange={(e) => setOwnerUserId(e.target.value)}
              className={inputControlClass}
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <FormField id="qe-cohort" label="Cohort" required error={errors.cohortId}>
            <select
              id="qe-cohort"
              value={cohortId}
              onChange={(e) => {
                setCohortId(e.target.value);
                const firstTerm = terms.find((t) => t.cohortId === e.target.value);
                setTermId(firstTerm?.id ?? '');
              }}
              className={inputControlClass}
            >
              <option value="">Select cohort...</option>
              {cohorts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </FormField>

          <FormField
            id="qe-term"
            label="Term"
            hint={selectedCohort ? `Entity: ${selectedCohort.entityName}` : undefined}
          >
            <select
              id="qe-term"
              value={termId}
              onChange={(e) => setTermId(e.target.value)}
              className={inputControlClass}
            >
              <option value="">Select term...</option>
              {availableTerms.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <FormField id="qe-type" label="Engagement Type" required>
            <select
              id="qe-type"
              value={engagementType}
              onChange={(e) => {
                const nextType = e.target.value as EngagementType;
                setEngagementType(nextType);
                if (nextType === 'Pro bono') {
                  setAgreedHonorarium('0');
                }
              }}
              className={inputControlClass}
            >
              <option value="Commercial">Commercial</option>
              <option value="Pro bono">Pro bono</option>
            </select>
          </FormField>

          <FormField id="qe-currency" label="Currency" required>
            <select
              id="qe-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className={inputControlClass}
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </FormField>

          <FormField
            id="qe-honorarium"
            label="Honorarium"
            error={errors.agreedHonorarium}
            hint={engagementType === 'Pro bono' ? 'Zero for pro bono' : undefined}
          >
            <input
              id="qe-honorarium"
              type="number"
              min="0"
              disabled={engagementType === 'Pro bono'}
              value={engagementType === 'Pro bono' ? '0' : agreedHonorarium}
              onChange={(e) => setAgreedHonorarium(e.target.value)}
              className={`${inputControlClass} font-mono tabular-nums`}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <FormField
            id="qe-reimb"
            label="Reimbursable Expense Cap"
            error={errors.reimbursableCap}
            hint="Allowed for both Commercial and Pro bono"
          >
            <input
              id="qe-reimb"
              type="number"
              min="0"
              value={reimbursableCap}
              onChange={(e) => setReimbursableCap(e.target.value)}
              className={`${inputControlClass} font-mono tabular-nums`}
            />
          </FormField>

          <FormField id="qe-mode" label="Delivery Mode">
            <select
              id="qe-mode"
              value={deliveryMode}
              onChange={(e) =>
                setDeliveryMode(e.target.value as 'In-Person' | 'Live Virtual' | 'Hybrid')
              }
              className={inputControlClass}
            >
              <option value="In-Person">In-Person</option>
              <option value="Live Virtual">Live Virtual</option>
              <option value="Hybrid">Hybrid</option>
            </select>
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <FormField id="qe-topic" label="Initial Session Topic" required error={errors.sessionTopic}>
            <input
              id="qe-topic"
              type="text"
              value={sessionTopic}
              onChange={(e) => setSessionTopic(e.target.value)}
              placeholder="e.g., Case Study Briefing"
              className={inputControlClass}
            />
          </FormField>

          <FormField id="qe-date" label="Target Session Date" required error={errors.sessionDate}>
            <input
              id="qe-date"
              type="date"
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              className={`${inputControlClass} font-mono`}
            />
          </FormField>
        </div>

        <FormField id="qe-notes" label="Operational Notes">
          <textarea
            id="qe-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Scope, travel arrangements, or contract requirements..."
            className="w-full p-3 text-xs text-slate-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </FormField>

        <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md"
          >
            Create Engagement
          </button>
        </div>
      </form>
    </SidePanel>
  );
};
