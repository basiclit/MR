import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Copy,
  ExternalLink,
  Settings2,
} from 'lucide-react';
import {
  FacultyDuplicateMatch,
  FacultyFormInput,
  FacultyRecord,
  FacultyTaxonomyCategory,
  FacultyTaxonomyOption,
} from '../../types/engageos';
import {
  COUNTRY_CATALOG,
  PHONE_COUNTRY_CODES,
} from '../../data/countryPhoneCatalog';
import {
  EMPTY_FACULTY_FORM,
  FacultyFormErrors,
  facultyRecordToFormInput,
  formatLocationDisplay,
  getTaxonomyOptionsByCategory,
  resolveSalutationChoices,
  validateFacultyForm,
} from '../../services/facultyService';
import { formatUserFriendlyError } from '../../lib/firebase';
import { Dialog, SidePanel } from '../ui/Dialog';
import { FormField, inputControlClass } from '../ui/FormField';
import { StatusIndicator } from '../ui/StatusIndicator';
import {
  SearchableMultiSelect,
  SearchableSelect,
  SelectOptionItem,
} from './SearchableSelect';

export interface FacultyFormPanelProps {
  open: boolean;
  onClose: () => void;
  editingFaculty: FacultyRecord | null;
  taxonomies: FacultyTaxonomyOption[];
  canManageOptions: boolean;
  onOpenManageOptions: () => void;
  onCheckDuplicates: (
    input: FacultyFormInput,
    excludeFacultyId?: string
  ) => Promise<FacultyDuplicateMatch[]>;
  onSave: (
    input: FacultyFormInput,
    duplicateOverrideReason?: string
  ) => Promise<void>;
  onOpenExistingProfile: (facultyId: string) => void;
}

export const FacultyFormPanel: React.FC<FacultyFormPanelProps> = ({
  open,
  onClose,
  editingFaculty,
  taxonomies,
  canManageOptions,
  onOpenManageOptions,
  onCheckDuplicates,
  onSave,
  onOpenExistingProfile,
}) => {
  const [form, setForm] = useState<FacultyFormInput>(EMPTY_FACULTY_FORM);
  const [errors, setErrors] = useState<FacultyFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);

  // Duplicate warning modal state (Create and Edit flows)
  const [duplicateMatches, setDuplicateMatches] = useState<FacultyDuplicateMatch[]>([]);
  const [duplicateModalOpen, setDuplicateModalOpen] = useState(false);
  const [overrideConfirmed, setOverrideConfirmed] = useState(false);
  const [overrideReason, setOverrideReason] = useState('');
  const [overrideError, setOverrideError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setForm(
      editingFaculty ? facultyRecordToFormInput(editingFaculty) : { ...EMPTY_FACULTY_FORM }
    );
    setErrors({});
    setSubmitError(null);
    setCopiedNotice(false);
    setDuplicateMatches([]);
    setDuplicateModalOpen(false);
    setOverrideConfirmed(false);
    setOverrideReason('');
    setOverrideError(null);
  }, [open, editingFaculty]);

  const toSelectItems = (
    category: FacultyTaxonomyCategory,
    currentValues: string[]
  ): SelectOptionItem[] => {
    const active = getTaxonomyOptionsByCategory(taxonomies, category, false);
    const inactiveMap = new Map(
      getTaxonomyOptionsByCategory(taxonomies, category, true).map((o) => [o.id, o])
    );
    const items: SelectOptionItem[] = active.map((opt) => ({
      value: opt.id,
      label: opt.label,
    }));

    for (const val of currentValues) {
      if (!val) continue;
      if (!items.some((i) => i.value === val)) {
        const existingOpt = inactiveMap.get(val);
        items.push({
          value: val,
          label: existingOpt ? `${existingOpt.label} (Inactive)` : `${val} (Historical)`,
        });
      }
    }
    return items;
  };

  const countryOptions = useMemo<SelectOptionItem[]>(() => {
    const base = COUNTRY_CATALOG.map((c) => ({
      value: c.name,
      label: c.name,
      sublabel: c.dialCode,
    }));
    if (form.country && !base.some((b) => b.value.toLowerCase() === form.country.toLowerCase())) {
      base.unshift({ value: form.country, label: form.country, sublabel: 'Custom' });
    }
    return base;
  }, [form.country]);

  const phoneCodeOptions = useMemo<SelectOptionItem[]>(() => {
    const base = PHONE_COUNTRY_CODES.map((c) => ({
      value: c.value,
      label: c.label,
    }));
    const extras = [form.phoneCountryCode, form.alternatePhoneCountryCode].filter(Boolean);
    for (const code of extras) {
      if (!base.some((b) => b.value === code)) {
        base.unshift({ value: code, label: `${code} (Custom)` });
      }
    }
    return base;
  }, [form.phoneCountryCode, form.alternatePhoneCountryCode]);

  const salutationChoices = useMemo(
    () => resolveSalutationChoices(taxonomies, form.salutation),
    [taxonomies, form.salutation]
  );

  const focusAreaLabelMap = useMemo(
    () =>
      new Map(
        taxonomies
          .filter((t) => t.category === 'focusArea')
          .map((t) => [t.id, t.label])
      ),
    [taxonomies]
  );

  const industryOptions = useMemo(
    () => toSelectItems('industry', form.industryId ? [form.industryId] : []),
    [taxonomies, form.industryId]
  );
  const tierOptions = useMemo(
    () => toSelectItems('tier', form.tierId ? [form.tierId] : []),
    [taxonomies, form.tierId]
  );
  const facultyTypeOptions = useMemo(
    () => toSelectItems('facultyType', form.facultyTypeId ? [form.facultyTypeId] : []),
    [taxonomies, form.facultyTypeId]
  );
  const focusAreaOptions = useMemo(
    () => toSelectItems('focusArea', form.focusAreaIds),
    [taxonomies, form.focusAreaIds]
  );
  const specialityOptions = useMemo<SelectOptionItem[]>(() => {
    const base = toSelectItems('speciality', form.specialityIds);
    const parentLookup = new Map(
      taxonomies
        .filter((t) => t.category === 'speciality')
        .map((t) => [t.id, t.parentOptionIds])
    );
    return base.map((item) => {
      const parentIds = parentLookup.get(item.value);
      if (!parentIds || parentIds.length === 0) return item;
      const names = parentIds
        .map((pid) => focusAreaLabelMap.get(pid))
        .filter((n): n is string => Boolean(n));
      return names.length > 0 ? { ...item, sublabel: names.join(', ') } : item;
    });
  }, [taxonomies, form.specialityIds, focusAreaLabelMap]);
  const leadSourceOptions = useMemo(
    () => toSelectItems('leadSource', form.leadSourceId ? [form.leadSourceId] : []),
    [taxonomies, form.leadSourceId]
  );

  const handleCopyCurrentToWebsite = () => {
    setForm((prev) => ({
      ...prev,
      websiteDesignation: prev.currentDesignation,
      websiteCompany: prev.currentCompany,
    }));
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 2500);
  };

  const executeSave = async (duplicateOverride?: string) => {
    setSaving(true);
    setSubmitError(null);
    try {
      await onSave(form, duplicateOverride);
      setDuplicateModalOpen(false);
      onClose();
    } catch (err) {
      setSubmitError(formatUserFriendlyError(err));
      setDuplicateModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const validation = validateFacultyForm(form);
    setErrors(validation.errors);
    if (!validation.valid) {
      setSubmitError('Please review the highlighted fields before saving.');
      return;
    }

    setSubmitError(null);
    setSaving(true);
    try {
      const matches = await onCheckDuplicates(form, editingFaculty?.id);
      if (matches.length > 0) {
        setDuplicateMatches(matches);
        setDuplicateModalOpen(true);
        setOverrideConfirmed(false);
        setOverrideReason('');
        setOverrideError(null);
        setSaving(false);
        return;
      }
    } catch (err) {
      setSubmitError(formatUserFriendlyError(err));
      setSaving(false);
      return;
    }
    setSaving(false);

    await executeSave();
  };

  const handleConfirmDuplicateOverride = async () => {
    if (!overrideConfirmed) {
      setOverrideError('Please confirm that this is a distinct faculty member.');
      return;
    }
    const cleanReason = overrideReason.trim();
    if (cleanReason.length < 3) {
      setOverrideError('Please enter a brief reason (e.g., different department or verified distinct person).');
      return;
    }
    setOverrideError(null);
    await executeSave(cleanReason);
  };

  return (
    <>
      <SidePanel
        open={open}
        onClose={saving ? () => {} : onClose}
        title={editingFaculty ? `Edit Profile — ${editingFaculty.fullName}` : 'Add Faculty / CXO'}
        subtitle={
          editingFaculty
            ? `${editingFaculty.referenceCode} · Master directory profile`
            : 'Only Faculty Name is required. Add additional details now or enrich the profile later.'
        }
        widthClass="max-w-2xl"
      >
        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-6">
          {submitError && (
            <div
              role="alert"
              className="px-3.5 py-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md"
            >
              {submitError}
            </div>
          )}

          {/* Section A: Basic Information */}
          <section className="space-y-3.5 pb-5 border-b border-slate-200">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                A. Basic Information
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
              <div className="sm:col-span-3">
                <FormField id="fac-salutation" label="Title / Salutation" error={errors.salutation}>
                  <select
                    id="fac-salutation"
                    aria-label="Title / Salutation"
                    value={form.salutation}
                    onChange={(e) => setForm((p) => ({ ...p, salutation: e.target.value }))}
                    className={inputControlClass}
                  >
                    <option value="">Select title...</option>
                    {salutationChoices.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>

              <div className="sm:col-span-9">
                <FormField id="fac-fullname" label="Faculty Name" required error={errors.fullName}>
                  <input
                    id="fac-fullname"
                    type="text"
                    value={form.fullName}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, fullName: e.target.value }));
                      if (errors.fullName) setErrors((p) => ({ ...p, fullName: undefined }));
                    }}
                    placeholder="e.g., Clara Henderson"
                    className={inputControlClass}
                  />
                </FormField>
              </div>
            </div>

            <FormField
              id="fac-photo"
              label="Photograph URL (Optional)"
              error={errors.photoUrl}
              hint="Public http(s) portrait image URL; initials avatar is shown if omitted."
            >
              <input
                id="fac-photo"
                type="url"
                value={form.photoUrl}
                onChange={(e) => setForm((p) => ({ ...p, photoUrl: e.target.value }))}
                placeholder="https://..."
                className={inputControlClass}
              />
            </FormField>

            <FormField id="fac-bio" label="Short Biography" error={errors.biography}>
              <textarea
                id="fac-bio"
                rows={3}
                value={form.biography}
                onChange={(e) => setForm((p) => ({ ...p, biography: e.target.value }))}
                placeholder="Academic background, executive leadership highlights, or teaching focus..."
                className="w-full p-3 text-xs text-slate-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </FormField>
          </section>

          {/* Section B: Professional Information */}
          <section className="space-y-3.5 pb-5 border-b border-slate-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                B. Professional Information
              </h3>
              <button
                type="button"
                onClick={handleCopyCurrentToWebsite}
                disabled={!form.currentDesignation && !form.currentCompany}
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-blue-700 hover:text-blue-900 disabled:text-slate-400"
              >
                <Copy className="h-3 w-3" aria-hidden="true" />
                {copiedNotice
                  ? 'Copied to website fields'
                  : 'Copy current role & company to website fields'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <FormField id="fac-curr-desig" label="Current Designation">
                <input
                  id="fac-curr-desig"
                  type="text"
                  value={form.currentDesignation}
                  onChange={(e) => setForm((p) => ({ ...p, currentDesignation: e.target.value }))}
                  placeholder="e.g., Chief Executive Officer"
                  className={inputControlClass}
                />
              </FormField>

              <FormField id="fac-curr-comp" label="Current Company / Institution">
                <input
                  id="fac-curr-comp"
                  type="text"
                  value={form.currentCompany}
                  onChange={(e) => setForm((p) => ({ ...p, currentCompany: e.target.value }))}
                  placeholder="e.g., Crescent Logistics Group"
                  className={inputControlClass}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <FormField
                id="fac-web-desig"
                label="Designation for Website"
                hint="Stored independently from Current Designation."
              >
                <input
                  id="fac-web-desig"
                  type="text"
                  value={form.websiteDesignation}
                  onChange={(e) => setForm((p) => ({ ...p, websiteDesignation: e.target.value }))}
                  placeholder="Public website title"
                  className={inputControlClass}
                />
              </FormField>

              <FormField
                id="fac-web-comp"
                label="Company for Website"
                hint="Stored independently from Current Company."
              >
                <input
                  id="fac-web-comp"
                  type="text"
                  value={form.websiteCompany}
                  onChange={(e) => setForm((p) => ({ ...p, websiteCompany: e.target.value }))}
                  placeholder="Public website organization"
                  className={inputControlClass}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <FormField id="fac-linkedin" label="LinkedIn URL" error={errors.linkedinUrl}>
                <input
                  id="fac-linkedin"
                  type="url"
                  value={form.linkedinUrl}
                  onChange={(e) => setForm((p) => ({ ...p, linkedinUrl: e.target.value }))}
                  placeholder="https://linkedin.com/in/..."
                  className={inputControlClass}
                />
              </FormField>

              <FormField id="fac-industry" label="Industry Type">
                <SearchableSelect
                  id="fac-industry"
                  ariaLabel="Industry Type"
                  value={form.industryId}
                  onChange={(val) => setForm((p) => ({ ...p, industryId: val }))}
                  options={industryOptions}
                  placeholder="Select industry..."
                />
              </FormField>
            </div>
          </section>

          {/* Section C: Contact & Location */}
          <section className="space-y-3.5 pb-5 border-b border-slate-200">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              C. Contact &amp; Location
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <FormField id="fac-email" label="Primary Email" error={errors.email}>
                <input
                  id="fac-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="name@organization.org"
                  className={inputControlClass}
                />
              </FormField>

              <FormField id="fac-email2" label="Secondary Email" error={errors.secondaryEmail}>
                <input
                  id="fac-email2"
                  type="email"
                  value={form.secondaryEmail}
                  onChange={(e) => setForm((p) => ({ ...p, secondaryEmail: e.target.value }))}
                  placeholder="assistant or alternate email"
                  className={inputControlClass}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
              <div className="sm:col-span-5">
                <FormField id="fac-phone-cc" label="Country Code" error={errors.phoneCountryCode}>
                  <SearchableSelect
                    id="fac-phone-cc"
                    ariaLabel="Phone Country Code"
                    value={form.phoneCountryCode}
                    onChange={(val) => setForm((p) => ({ ...p, phoneCountryCode: val }))}
                    options={phoneCodeOptions}
                    placeholder="Select code (+44)..."
                  />
                </FormField>
              </div>
              <div className="sm:col-span-7">
                <FormField
                  id="fac-phone-num"
                  label="Contact No."
                  error={errors.phoneNumber}
                  hint="Stored as text to preserve leading zeros and spacing."
                >
                  <input
                    id="fac-phone-num"
                    type="text"
                    inputMode="tel"
                    value={form.phoneNumber}
                    onChange={(e) => setForm((p) => ({ ...p, phoneNumber: e.target.value }))}
                    placeholder="e.g., 020 7946 0192"
                    className={`${inputControlClass} font-mono`}
                  />
                </FormField>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
              <div className="sm:col-span-5">
                <FormField
                  id="fac-alt-cc"
                  label="Alternate Country Code"
                  error={errors.alternatePhoneCountryCode}
                >
                  <SearchableSelect
                    id="fac-alt-cc"
                    ariaLabel="Alternate Phone Country Code"
                    value={form.alternatePhoneCountryCode}
                    onChange={(val) => setForm((p) => ({ ...p, alternatePhoneCountryCode: val }))}
                    options={phoneCodeOptions}
                    placeholder="Optional..."
                  />
                </FormField>
              </div>
              <div className="sm:col-span-7">
                <FormField
                  id="fac-alt-num"
                  label="Alternate Contact No."
                  error={errors.alternatePhoneNumber}
                >
                  <input
                    id="fac-alt-num"
                    type="text"
                    inputMode="tel"
                    value={form.alternatePhoneNumber}
                    onChange={(e) => setForm((p) => ({ ...p, alternatePhoneNumber: e.target.value }))}
                    placeholder="Optional secondary phone"
                    className={`${inputControlClass} font-mono`}
                  />
                </FormField>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <FormField id="fac-country" label="Country">
                <SearchableSelect
                  id="fac-country"
                  ariaLabel="Country"
                  value={form.country}
                  onChange={(val) => setForm((p) => ({ ...p, country: val }))}
                  options={countryOptions}
                  placeholder="Select country..."
                />
              </FormField>

              <FormField id="fac-state" label="State / Province">
                <input
                  id="fac-state"
                  type="text"
                  value={form.state}
                  onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))}
                  placeholder="e.g., Greater London"
                  className={inputControlClass}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <FormField id="fac-city" label="City">
                <input
                  id="fac-city"
                  type="text"
                  value={form.city}
                  onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                  placeholder="e.g., London"
                  className={inputControlClass}
                />
              </FormField>

              <FormField
                id="fac-ind-loc"
                label="Individual Location (State)"
                hint="Preserved independently from State for workbook parity."
              >
                <input
                  id="fac-ind-loc"
                  type="text"
                  value={form.individualLocation}
                  onChange={(e) => setForm((p) => ({ ...p, individualLocation: e.target.value }))}
                  placeholder="e.g., London, UK"
                  className={inputControlClass}
                />
              </FormField>
            </div>
          </section>

          {/* Section D: Faculty Classification */}
          <section className="space-y-3.5 pb-5 border-b border-slate-200">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                D. Faculty Classification
              </h3>
              {canManageOptions && (
                <button
                  type="button"
                  onClick={onOpenManageOptions}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:underline"
                >
                  <Settings2 className="h-3 w-3" aria-hidden="true" />
                  Configure Options
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <FormField id="fac-tier" label="Tiering">
                <SearchableSelect
                  id="fac-tier"
                  ariaLabel="Tiering"
                  value={form.tierId}
                  onChange={(val) => setForm((p) => ({ ...p, tierId: val }))}
                  options={tierOptions}
                  placeholder="Select tier..."
                  emptyLabel="No tiers configured"
                />
              </FormField>

              <FormField id="fac-type" label="Master Type">
                <SearchableSelect
                  id="fac-type"
                  ariaLabel="Master Type"
                  value={form.facultyTypeId}
                  onChange={(val) => setForm((p) => ({ ...p, facultyTypeId: val }))}
                  options={facultyTypeOptions}
                  placeholder="Select master type..."
                  emptyLabel="No master types configured"
                />
              </FormField>

              <FormField id="fac-lead-source" label="Original Lead Source">
                <SearchableSelect
                  id="fac-lead-source"
                  ariaLabel="Original Lead Source"
                  value={form.leadSourceId}
                  onChange={(val) => setForm((p) => ({ ...p, leadSourceId: val }))}
                  options={leadSourceOptions}
                  placeholder="Select lead source..."
                  emptyLabel="No lead sources configured"
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <FormField id="fac-focus" label="Focus Area (Multi-select)">
                <SearchableMultiSelect
                  id="fac-focus"
                  ariaLabel="Focus Area"
                  values={form.focusAreaIds}
                  onChange={(vals) => setForm((p) => ({ ...p, focusAreaIds: vals }))}
                  options={focusAreaOptions}
                  placeholder="Select focus areas..."
                  emptyLabel="No focus areas configured"
                />
              </FormField>

              <FormField id="fac-spec" label="Speciality (Multi-select)">
                <SearchableMultiSelect
                  id="fac-spec"
                  ariaLabel="Speciality"
                  values={form.specialityIds}
                  onChange={(vals) => setForm((p) => ({ ...p, specialityIds: vals }))}
                  options={specialityOptions}
                  placeholder="Select specialities..."
                  emptyLabel="No specialities configured"
                />
              </FormField>
            </div>
          </section>

          {/* Section E: Additional Information */}
          <section className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                E. Additional Information
              </h3>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500">Profile Status:</span>
                <StatusIndicator status={form.status} />
              </div>
            </div>

            <FormField
              id="fac-notes"
              label="General Faculty Notes"
              error={errors.notes}
              hint="Permanent profile notes only. Engagement-specific remarks belong on individual engagements."
            >
              <textarea
                id="fac-notes"
                rows={3}
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Preferred travel window, scheduling preferences, institutional relationship notes..."
                className="w-full p-3 text-xs text-slate-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </FormField>
          </section>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md disabled:opacity-50"
            >
              {saving
                ? 'Saving...'
                : editingFaculty
                ? 'Save Profile Changes'
                : 'Create Faculty Profile'}
            </button>
          </div>
        </form>
      </SidePanel>

      {/* Potential Duplicate Review Modal */}
      <Dialog
        open={duplicateModalOpen}
        onClose={() => !saving && setDuplicateModalOpen(false)}
        title="Potential Duplicate Profile Found"
        description={
          editingFaculty
            ? 'Review existing matching profiles before saving overlapping contact or identity details.'
            : 'Review existing matches below before creating a duplicate faculty record.'
        }
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-md flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-xs text-amber-900 leading-relaxed">
              EngageOS detected {duplicateMatches.length} existing{' '}
              {duplicateMatches.length === 1 ? 'profile' : 'profiles'} matching your contact
              details or name + organization/location. Reusing an existing profile keeps all future
              engagements consolidated.
            </p>
          </div>

          <div className="border border-slate-200 rounded-md divide-y divide-slate-100 max-h-60 overflow-y-auto">
            {duplicateMatches.map((match) => (
              <div
                key={match.faculty.id}
                className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-slate-900">
                      {match.faculty.salutation ? `${match.faculty.salutation} ` : ''}
                      {match.faculty.fullName}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      {match.faculty.referenceCode}
                    </span>
                    <StatusIndicator status={match.faculty.status} />
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {[
                      match.faculty.currentDesignation,
                      match.faculty.currentCompany,
                      formatLocationDisplay(match.faculty),
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'No company or location recorded'}
                  </div>
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {match.reasons.map((reason) => (
                      <span
                        key={reason}
                        className={`px-1.5 py-0.5 text-[10px] font-medium rounded border ${
                          match.confidence === 'high'
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {reason}
                      </span>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setDuplicateModalOpen(false);
                    onClose();
                    onOpenExistingProfile(match.faculty.id);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  Open Existing Profile
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-2.5">
            <label className="flex items-start gap-2 text-xs text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={overrideConfirmed}
                onChange={(e) => setOverrideConfirmed(e.target.checked)}
                className="mt-0.5 rounded border-slate-300"
              />
              <span>
                {editingFaculty
                  ? 'I confirm this is a distinct person and want to save these profile updates anyway.'
                  : 'I confirm this is a distinct person and want to continue creating a new profile anyway.'}
              </span>
            </label>

            {overrideConfirmed && (
              <div>
                <label
                  htmlFor="dup-override-reason"
                  className="block text-[11px] font-medium text-slate-700 mb-1"
                >
                  {editingFaculty
                    ? 'Reason for retaining separate profile (recorded in audit trail)'
                    : 'Reason for creating separate profile (recorded in audit trail)'}
                </label>
                <input
                  id="dup-override-reason"
                  type="text"
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  placeholder="e.g., Shared institutional office email; confirmed different faculty member"
                  className={inputControlClass}
                />
              </div>
            )}

            {overrideError && <p className="text-[11px] text-red-600">{overrideError}</p>}
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={saving}
              onClick={() => setDuplicateModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md"
            >
              Return to Edit Form
            </button>
            <button
              type="button"
              disabled={saving || !overrideConfirmed}
              onClick={() => void handleConfirmDuplicateOverride()}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md disabled:opacity-50"
            >
              {saving
                ? editingFaculty
                  ? 'Saving...'
                  : 'Creating...'
                : editingFaculty
                  ? 'Save Profile Changes Anyway'
                  : 'Continue Creating New Profile'}
            </button>
          </div>
        </div>
      </Dialog>
    </>
  );
};
