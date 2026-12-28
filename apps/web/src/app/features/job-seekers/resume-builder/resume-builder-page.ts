import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
  US_COUNTRY,
  US_STATES,
  RESUME_ALLOWED_EXTENSIONS,
  RESUME_MAX_BYTES,
  countries,
} from '@bluerise/shared-types';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type ElementRef,
  viewChild,
  computed,
  inject,
  signal,
} from '@angular/core';

import { ResumeUpload } from './resume-upload';
import { ResumeTextExtractor } from './resume-text-extractor.service';
import { ResumeImport, parseBuilderResume } from './resume-import';
import { toApiError } from '../../../core/api/api-error';
import { ResumeParserService } from '../../../core/api/resume-parser.service';
import { SavedResumeService } from '../../../core/api/saved-resume.service';
import { AuthService } from '../../../core/auth/auth.service';
import {
  RESUME_DELETED,
  RESUME_DELETE_CONFIRM,
  RESUME_DELETE_FAILED,
  RESUME_DRAFT_BACK,
  resumeFromEmployerNotice,
  RESUME_LOAD_FAILED,
  RESUME_MEDIA_NOT_SAVED,
  RESUME_SHARED_DETAILS,
  RESUME_SHARED_NOTE,
  RESUME_STATUS_LOADING,
  resumeSavedStatus,
  RESUME_NOT_SAVED_YET,
  RESUME_PHOTO_LOAD_FAILED,
  RESUME_PHOTO_SAVE_FAILED,
  RESUME_SAVED_PHOTO_NOTE,
  RESUME_SAVE_FAILED,
  RESUME_UNSAVED_CHANGES,
} from './resume-builder-content';
import {
  FORM_SECTIONS,
  JOB_CATEGORY_GROUPS,
  PHOTO_MAX_BYTES,
  POSITION_TYPES,
  SECTION_PERCENT,
  type Resume,
  type ResumeFlagField,
  type ResumeTextField,
  SKILL_LEVELS,
  SKILL_SUGGESTIONS,
  type SectionId,
  type SkillLevel,
  VIDEO_MAX_BYTES,
  VIDEO_WARN_SECONDS,
  WORK_MODES,
  blankAchievement,
  blankEducation,
  blankJob,
  blankReference,
  blankResume,
  completedSections,
  completionPercent,
  missingRequired,
  sampleResume,
} from './resume-builder-data';
import { PHONE_COUNTRIES } from '../../../core/phone/phone-countries';
import { formatPhoneInput } from '../../../core/phone/phone-format';
import { NO_CROP, PhotoEditor, type PhotoCrop } from './photo-editor';
import { PitchBox } from './pitch-box';
import { resumeFromSaved } from './saved-resume';
import { resumeFromUpload } from '../../employer/uploaded-resume';
import { ResumePreview } from './resume-preview';
import { VideoRecorder } from './video-recorder';

/** The repeatable lists, and the text fields each item has. */
interface ListItems {
  jobs: 'title' | 'company' | 'place' | 'dates' | 'desc';
  education: 'school' | 'degree' | 'place' | 'year';
  achievements: 'title' | 'year' | 'desc';
  references: 'name' | 'role' | 'company' | 'contact';
}
type ListKey = keyof ListItems;

const BLANK_ITEM: { [K in ListKey]: (id: number) => Resume[K][number] } = {
  jobs: blankJob,
  education: blankEducation,
  achievements: blankAchievement,
  references: blankReference,
};

const PHOTO_TYPES = ['image/jpeg', 'image/png'];
const OTHER = '__other__';
/** Where the resume waits (this tab only) while the visitor goes to log in. */
const DRAFT_KEY = 'br-resume-draft';
const RESUME_PATH = '/job-seekers/resume-builder';
const BLANK_JSON = JSON.stringify(blankResume());

type SaveState = 'idle' | 'loading' | 'saving' | 'deleting';

/**
 * Job seeker resume builder: the form on the left, the live BlueRise resume on the right.
 * A logged-in job seeker can save the written details and the photo to their account (one
 * resume per person); a video file stays in the browser tab.
 */
@Component({
  selector: 'br-resume-builder-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ResumeUpload,
    NgTemplateOutlet,
    PhotoEditor,
    PitchBox,
    ResumePreview,
    RouterLink,
    VideoRecorder,
  ],
  templateUrl: './resume-builder-page.html',
  styleUrl: './resume-builder-page.scss',
})
export class ResumeBuilderPage {
  private readonly auth = inject(AuthService);
  private readonly savedResumes = inject(SavedResumeService);

  protected readonly mediaNote = RESUME_MEDIA_NOT_SAVED;
  protected readonly sharedNote = RESUME_SHARED_NOTE;
  protected readonly sharedDetails = RESUME_SHARED_DETAILS;
  /** Whether "Learn more" about who sees the saved resume is open. */
  protected readonly sharedOpen = signal(false);
  protected readonly signedIn = this.auth.isSignedIn;
  protected readonly loginQuery = { returnUrl: RESUME_PATH };
  protected readonly sections = FORM_SECTIONS;
  protected readonly categoryGroups = JOB_CATEGORY_GROUPS;
  protected readonly workModes = WORK_MODES;
  protected readonly skillLevels = SKILL_LEVELS;
  protected readonly skillSuggestions = SKILL_SUGGESTIONS;

  /** The whole resume. Every edit replaces it with an updated copy, so the preview redraws. */
  protected readonly resume = signal<Resume>(blankResume());

  /** The sample person, shown as gray example text in empty boxes. */
  protected readonly ex = sampleResume();
  protected readonly states = US_STATES;
  protected readonly us = US_COUNTRY;
  /** The United States first (most job seekers), then every country by name. */
  protected readonly countries = [
    ...countries().filter((c) => c.code === US_COUNTRY),
    ...countries().filter((c) => c.code !== US_COUNTRY),
  ];
  /** Nothing typed or uploaded yet: the preview shows the faded sample instead. */
  protected readonly showingExample = computed(
    () =>
      !this.demo() &&
      !this.uploadName() &&
      !this.photo() &&
      !this.videoUrl() &&
      JSON.stringify(this.resume()) === BLANK_JSON,
  );
  protected readonly openSections = signal<ReadonlySet<SectionId>>(
    new Set(['personal', 'digital']),
  );

  protected readonly previewOnly = signal(false);

  /** The photo shown on the resume (after zoom and move). */
  protected readonly photo = signal('');
  /** The photo as uploaded, kept so editing again never loses quality. */
  protected readonly photoOriginal = signal('');
  protected readonly photoCrop = signal<PhotoCrop>(NO_CROP);
  protected readonly photoNote = signal('');
  protected readonly photoError = signal(false);
  protected readonly photoEditorOpen = signal(false);
  private photoEditorOpener: HTMLElement | null = null;

  protected readonly phoneCountries = PHONE_COUNTRIES;
  protected readonly phoneCountry = computed(
    () =>
      PHONE_COUNTRIES.find((c) => c.code === this.resume().phoneCountry) ??
      PHONE_COUNTRIES[0],
  );

  protected readonly videoUrl = signal('');
  protected readonly videoNote = signal('');
  protected readonly videoWarn = signal(false);

  protected readonly recorderOpen = signal(false);
  /** The button that opened the recorder, to give focus back when it closes. */
  private recorderOpener: HTMLElement | null = null;

  protected readonly customSkill = signal('');
  protected readonly skillCategory = signal(SKILL_SUGGESTIONS[0].label);
  protected readonly activeSuggestions = computed(
    () => SKILL_SUGGESTIONS.find((c) => c.label === this.skillCategory())?.skills ?? [],
  );

  /** Dropdown value for "Other (type your own)"; the typed text is what gets saved. */
  protected readonly other = OTHER;
  protected readonly customCategory = signal(false);
  protected readonly customPosition = signal(false);

  /** Positions for the chosen job category; empty until a listed category is picked. */
  protected readonly positionOptions = computed(() =>
    this.customCategory() ? [] : (POSITION_TYPES[this.resume().category] ?? []),
  );

  protected readonly missing = computed(() => missingRequired(this.resume()));

  /** Which sections are done, and the total shown next to the live preview. */
  protected readonly done = computed(() =>
    completedSections(this.candidate(), {
      uploadRead: this.uploadRead(),
      hasPhoto: !!this.photo(),
      hasVideo: !!this.videoUrl(),
    }),
  );
  protected readonly percent = computed(() => completionPercent(this.done()));
  protected readonly sectionPercent = SECTION_PERCENT;
  protected readonly hasVideoLink = computed(() => !!this.resume().videoLink.trim());

  /** Item counts shown next to the list section titles. */
  protected readonly counts = computed<Partial<Record<SectionId, number>>>(() => {
    const r = this.resume();
    return {
      work: r.jobs.length,
      edu: r.education.length,
      skills: r.skills.length,
      ach: r.achievements.length,
      refs: r.references.length,
    };
  });

  // ---- Saving ---------------------------------------------------------------------------

  protected readonly saveState = signal<SaveState>('idle');
  /** When the saved copy was last written, or '' when there is none. */
  protected readonly savedAt = signal('');
  /** The resume as last saved or loaded, to tell whether there are unsaved changes. */
  private readonly savedJson = signal<string | null>(null);
  /** The photo as last saved or loaded ('' for none). */
  private readonly savedPhoto = signal('');
  protected readonly saveMessage = signal('');
  protected readonly saveError = signal(false);
  protected readonly unsaved = computed(
    () =>
      this.savedJson() !== JSON.stringify(this.resume()) ||
      this.savedPhoto() !== this.photo(),
  );

  /** The badge next to Save resume: where saving stands (logged in only). */
  protected readonly status = computed<{
    kind: 'loading' | 'unsaved' | 'saved';
    label: string;
  } | null>(() => {
    if (!this.signedIn()) return null;
    if (this.saveState() === 'loading') {
      return { kind: 'loading', label: RESUME_STATUS_LOADING };
    }
    if (!this.savedAt()) return { kind: 'unsaved', label: RESUME_NOT_SAVED_YET };
    return this.unsaved()
      ? { kind: 'unsaved', label: RESUME_UNSAVED_CHANGES }
      : { kind: 'saved', label: resumeSavedStatus(formatTime(this.savedAt())) };
  });

  private nextId = 100;
  private readonly parser = inject(ResumeParserService);
  private readonly extractor = inject(ResumeTextExtractor);
  private readonly demo = signal<Resume | null>(null);
  // The editable example is never evidence for completion or resume import.
  private readonly candidate = computed(() => {
    const r = this.resume(),
      demo = this.demo();
    if (!demo) return r;
    const candidate = blankResume();
    for (const field of Object.keys(r) as (keyof Resume)[]) {
      const value = r[field];
      if (Array.isArray(value)) {
        const samples = demo[field] as unknown[];
        const rows = value
          .filter((row) => !samples.includes(row))
          .map((row) => {
            if (typeof row !== 'object' || !('id' in row)) return row;
            // Keep only fields the user changed on a demonstration job, school or reference.
            const original = samples.find(
              (item) =>
                typeof item === 'object' &&
                item !== null &&
                'id' in item &&
                item.id === row.id,
            );
            if (!original) return row;
            return Object.fromEntries(
              Object.entries(row).map(([name, entry]) => [
                name,
                name !== 'id' && entry === Reflect.get(original as object, name)
                  ? ''
                  : entry,
              ]),
            );
          });
        if (rows.length) Object.assign(candidate, { [field]: rows });
      } else if (
        value !== demo[field] ||
        typeof value === 'boolean' ||
        this.importer.edited.has(field as ResumeTextField)
      ) {
        Object.assign(candidate, { [field]: value });
      }
    }
    return candidate;
  });
  private importer = new ResumeImport();
  private reading?: AbortController;
  private readonly uploadRead = signal(false);
  protected readonly uploadName = signal('');
  protected readonly uploadStatus = signal('');
  protected readonly restoring = signal(true);

  protected skipUpload(personal: HTMLElement) {
    this.openSections.update((open) => {
      const next = new Set(open);
      next.delete('upload');
      next.add('personal');
      return next;
    });
    personal.querySelector<HTMLButtonElement>('#rb-sec-personal button')?.focus();
  }

  private resetImport() {
    this.demo.set(null);
    this.importer = new ResumeImport();
    void this.readUpload(null);
  }

  protected async readUpload(file: File | null) {
    this.reading?.abort();
    this.uploadRead.set(false);
    this.uploadName.set(file?.name ?? '');
    this.uploadStatus.set('');
    if (!file) return;
    const name = file.name.toLowerCase();
    if (
      !file.size ||
      file.size > RESUME_MAX_BYTES ||
      !RESUME_ALLOWED_EXTENSIONS.some((ext) => name.endsWith(ext))
    ) {
      this.uploadStatus.set('Choose a non-empty PDF, DOCX or DOC file up to 4 MB.');
      return;
    }
    const controller = (this.reading = new AbortController());
    this.uploadStatus.set('Reading and analyzing your resume…');
    const failure =
      "We couldn't read this resume, but you can continue building your resume manually.";
    try {
      const text = await this.extractor.extract(file, controller.signal);
      if (controller.signal.aborted) return;
      if (!text) {
        this.uploadStatus.set(failure);
        return;
      }
      this.uploadRead.set(true);
      const parsed = await this.parser.parse(text, controller.signal);
      if (controller.signal.aborted) return;
      let source: ReturnType<typeof parseBuilderResume>;
      try {
        source = parseBuilderResume(text, parsed ?? {});
      } catch {
        source = parseBuilderResume(text);
      }
      this.resetPreviewScroll();
      const current = this.resume();
      const next = this.importer.merge(this.candidate(), source, () => this.nextId++);
      const changed = JSON.stringify(next) !== JSON.stringify(current);
      if (changed || this.demo()) {
        this.demo.set(null);
        this.resume.set(next);
        if (
          next.category !== current.category ||
          next.positionType !== current.positionType
        )
          this.syncChoices(next);
      }
      this.uploadStatus.set(
        changed
          ? 'We filled in what we could from your resume. Please review each section.'
          : "We couldn't automatically fill every section, but you can continue building your resume manually.",
      );
    } catch {
      if (!controller.signal.aborted) this.uploadStatus.set(failure);
    }
  }

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.photoReader?.abort();
      this.reading?.abort();
      this.reading?.abort();
      this.releaseVideo();
    });
    void this.restore().finally(() => this.restoring.set(false));
  }

  /** On opening: the saved copy (when logged in), then any resume kept while logging in. */
  private async restore(): Promise<void> {
    const draft = takeDraft();
    await this.auth.whenReady();
    if (this.auth.isSignedIn()) {
      this.saveState.set('loading');
      try {
        const saved = await this.savedResumes.load();
        if (saved) {
          this.applyResume(saved.resume);
          this.markSaved(saved.updatedAt);
          if (saved.hasPhoto) await this.restorePhoto();
        } else if (draft === null) {
          await this.startFromEmployer();
        }
      } catch (error) {
        this.problem(`${RESUME_LOAD_FAILED} ${toApiError(error).message}`);
      } finally {
        this.saveState.set('idle');
      }
    }
    if (draft !== null) {
      this.applyResume(draft);
      if (this.auth.isSignedIn()) this.notice(RESUME_DRAFT_BACK);
    }
  }

  /**
   * Nothing saved yet: start from the resume an employer uploaded with this person's
   * verified email, if there is one. Not saved until they press Save resume.
   */
  private async startFromEmployer(): Promise<void> {
    try {
      const shared = await this.savedResumes.loadFromEmployer();
      if (!shared) return;
      // Uploads have no photo or video; the person adds their own, so show both again.
      this.applyResume({
        ...resumeFromUpload(shared.text, shared.parsed),
        showPhoto: true,
        showVideo: true,
      });
      this.notice(resumeFromEmployerNotice(shared.company));
    } catch {
      // Starting empty is fine: they can still upload their own resume or type it in.
    }
  }

  private photoChanged = false;
  private async restorePhoto(): Promise<void> {
    try {
      const blob = await this.savedResumes.loadPhoto();
      if (!blob) return;
      const url = await blobToDataUrl(blob);
      if (this.photoChanged) return;
      this.photoOriginal.set(url);
      this.photo.set(url);
      this.photoCrop.set(NO_CROP);
      this.photoNote.set(RESUME_SAVED_PHOTO_NOTE);
      this.photoError.set(false);
      this.savedPhoto.set(url);
    } catch (error) {
      this.problem(`${RESUME_PHOTO_LOAD_FAILED} ${toApiError(error).message}`);
    }
  }

  /** Saves the written details, then the photo if it changed (added, replaced or removed). */
  protected async saveResume(): Promise<void> {
    if (this.saveState() !== 'idle') return;
    this.saveState.set('saving');
    const resume = this.resume();
    const photo = this.photo();
    try {
      const saved = await this.savedResumes.save(resume);
      this.savedJson.set(JSON.stringify(resume));
      this.savedAt.set(saved.updatedAt);
      this.notice('');
      if (photo !== this.savedPhoto()) {
        try {
          if (photo) await this.savedResumes.savePhoto(dataUrlToBlob(photo));
          else if (saved.hasPhoto) await this.savedResumes.removePhoto();
          this.savedPhoto.set(photo);
        } catch (error) {
          this.problem(`${RESUME_PHOTO_SAVE_FAILED} ${toApiError(error).message}`);
        }
      }
    } catch (error) {
      this.problem(`${RESUME_SAVE_FAILED} ${toApiError(error).message}`);
    } finally {
      this.saveState.set('idle');
    }
  }

  protected async deleteSaved(): Promise<void> {
    if (this.saveState() !== 'idle' || !window.confirm(RESUME_DELETE_CONFIRM)) return;
    this.saveState.set('deleting');
    try {
      await this.savedResumes.remove();
      this.savedJson.set(null);
      this.savedPhoto.set('');
      this.savedAt.set('');
      this.notice(RESUME_DELETED);
    } catch (error) {
      this.problem(`${RESUME_DELETE_FAILED} ${toApiError(error).message}`);
    } finally {
      this.saveState.set('idle');
    }
  }

  /** Keeps the resume in this tab while the visitor logs in; it comes back afterwards. */
  protected keepDraft(): void {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(this.resume()));
    } catch {
      // Private browsing or storage full: logging in still works, the typing is lost.
    }
  }

  private applyResume(data: unknown): void {
    const r = resumeFromSaved(data);
    this.syncChoices(r);
    this.nextId = Math.max(
      this.nextId,
      r.jobs.length +
        r.education.length +
        r.achievements.length +
        r.references.length +
        1,
    );
    this.resume.set(r);
  }
  private syncChoices(r: Resume) {
    const listed = JOB_CATEGORY_GROUPS.some((g) => g.options.includes(r.category));
    const custom = !!r.category && !listed;
    this.customCategory.set(custom);
    this.customPosition.set(
      !custom &&
        !!r.positionType &&
        !(POSITION_TYPES[r.category] ?? []).includes(r.positionType),
    );
  }

  private markSaved(updatedAt: string): void {
    this.savedJson.set(JSON.stringify(this.resume()));
    this.savedAt.set(updatedAt);
  }

  private notice(message: string): void {
    this.saveMessage.set(message);
    this.saveError.set(false);
  }

  private problem(message: string): void {
    this.saveMessage.set(message);
    this.saveError.set(true);
  }

  // ---- Top bar --------------------------------------------------------------------------

  protected fillSample(): void {
    this.resetImport();
    const sample = sampleResume();
    this.demo.set(sample);
    this.resume.set(sample);
    this.resetCustomChoices();
    this.resetPreviewScroll();
    this.previewOnly.set(false);
  }

  protected clearAll(): void {
    this.resetImport();
    this.resume.set(blankResume());
    this.resetCustomChoices();
    this.removePhoto();
    this.removeVideo();
    this.customSkill.set('');
    this.openSections.set(new Set(['personal']));
    this.resetPreviewScroll();
    this.previewOnly.set(false);
  }

  protected printResume(): void {
    window.print();
  }

  private readonly previewPane =
    viewChild.required<ElementRef<HTMLElement>>('previewPane');
  private resetPreviewScroll() {
    this.previewPane().nativeElement.scrollTop = 0;
  }
  protected togglePreview(): void {
    this.resetPreviewScroll();
    this.previewOnly.update((v) => !v);
  }

  /** "e.g. Daniel" as the gray hint in an empty box; no hint when the sample has none. */
  protected eg(example: string): string {
    return example ? `e.g. ${example}` : '';
  }

  // ---- Sections -------------------------------------------------------------------------

  protected isOpen(id: SectionId): boolean {
    return this.openSections().has(id);
  }

  protected toggleSection(id: SectionId): void {
    this.openSections.update((open) => {
      const next = new Set(open);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  // ---- Plain fields ---------------------------------------------------------------------

  protected setText(field: ResumeTextField, event: Event): void {
    this.importer.edited.add(field);
    const value = (event.target as HTMLInputElement).value;
    this.resume.update((r) => ({ ...r, [field]: value }));
  }

  /** The State box is only for the US, so another country clears it. */
  protected setCountry(event: Event): void {
    const country = (event.target as HTMLSelectElement).value;
    this.resume.update((r) => ({
      ...r,
      country,
      state: country === US_COUNTRY ? r.state : '',
    }));
  }

  /** A new category clears the position unless that position is also in the new list. */
  protected setCategory(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.importer.edited.add('category');
    this.importer.edited.add('positionType');
    const keepPosition = !this.customPosition();
    this.customCategory.set(value === OTHER);
    this.customPosition.set(false);
    // "Other" starts both boxes empty, ready for the person to type.
    const category = value === OTHER ? '' : value;
    this.resume.update((r) => ({
      ...r,
      category,
      positionType:
        keepPosition && POSITION_TYPES[category]?.includes(r.positionType)
          ? r.positionType
          : '',
    }));
  }

  protected setPosition(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.importer.edited.add('positionType');
    this.customPosition.set(value === OTHER);
    this.resume.update((r) => ({ ...r, positionType: value === OTHER ? '' : value }));
  }

  private resetCustomChoices(): void {
    this.customCategory.set(false);
    this.customPosition.set(false);
  }

  /** Digits only (years, salary). The box is corrected too, so letters never show. */
  /** Keeps the phone as 201-555-0148 while typing, without moving the cursor. */
  protected setPhone(event: Event): void {
    this.importer.edited.add('phone');
    const input = event.target as HTMLInputElement;
    const next = formatPhoneInput(input.value, input.selectionStart);
    if (next.value !== input.value) {
      input.value = next.value;
      input.setSelectionRange(next.caret, next.caret);
    }
    this.resume.update((r) => ({ ...r, phone: next.value }));
  }

  protected setDigits(field: 'years' | 'salaryMin' | 'salaryMax', event: Event): void {
    this.importer.edited.add(field);
    const input = event.target as HTMLInputElement;
    const value =
      field === 'years'
        ? (input.value.replace(/[^\d.]/g, '').match(/^\d{1,2}(?:\.\d?)?/)?.[0] ?? '')
        : input.value.replace(/\D/g, '').slice(0, 7);
    input.value = value;
    this.resume.update((r) => ({ ...r, [field]: value }));
  }

  protected setFlag(field: ResumeFlagField, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.resume.update((r) => ({ ...r, [field]: checked }));
  }

  protected setSalaryUnit(unit: Resume['salaryUnit']): void {
    this.importer.edited.add('salaryUnit');
    this.resume.update((r) => ({ ...r, salaryUnit: unit }));
  }

  /** Work modes stay in a fixed order (Part Time, Full Time, ...) however they are picked. */
  protected toggleMode(mode: string): void {
    this.importer.modesEdited = true;
    this.resume.update((r) => {
      const on = r.modes.includes(mode);
      const modes = WORK_MODES.filter((m) => (m === mode ? !on : r.modes.includes(m)));
      return { ...r, modes };
    });
  }

  // ---- Repeatable lists -----------------------------------------------------------------

  protected addItem(key: ListKey): void {
    const item = BLANK_ITEM[key](this.nextId++);
    this.resume.update((r) => ({ ...r, [key]: [...r[key], item] }));
  }

  protected removeItem(key: ListKey, index: number): void {
    this.resume.update((r) => ({ ...r, [key]: r[key].filter((_, i) => i !== index) }));
  }

  protected setItem<K extends ListKey>(
    key: K,
    index: number,
    field: ListItems[K],
    event: Event,
  ): void {
    this.importer.editedRows.add(key + this.resume()[key][index].id);
    const value = (event.target as HTMLInputElement).value;
    this.resume.update((r) => ({
      ...r,
      [key]: r[key].map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    }));
  }

  // ---- Skills ---------------------------------------------------------------------------

  protected hasSkill(name: string): boolean {
    const n = name.toLowerCase();
    return this.resume().skills.some((s) => s.name.toLowerCase() === n);
  }

  protected addSkill(name: string): void {
    const n = name.trim().slice(0, 60);
    if (!n || this.hasSkill(n)) return;
    this.resume.update((r) => ({
      ...r,
      skills: [...r.skills, { name: n, level: '' }],
    }));
  }

  protected addCustomSkill(event?: Event): void {
    event?.preventDefault();
    this.addSkill(this.customSkill());
    this.customSkill.set('');
  }

  protected onCustomSkillInput(event: Event): void {
    this.customSkill.set((event.target as HTMLInputElement).value);
  }

  protected removeSkill(index: number): void {
    this.importer.removeSkill(this.resume().skills[index].name);
    this.resume.update((r) => ({ ...r, skills: r.skills.filter((_, i) => i !== index) }));
  }

  protected setSkillLevel(index: number, event: Event): void {
    const level = (event.target as HTMLSelectElement).value as SkillLevel;
    this.resume.update((r) => ({
      ...r,
      skills: r.skills.map((s, i) => (i === index ? { ...s, level } : s)),
    }));
  }

  // ---- Photo ----------------------------------------------------------------------------

  private photoReader?: FileReader;
  /** Only the explicit save action sends this image to the API. */
  protected onPhoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) {
      this.photoProblem('Please choose a JPG or PNG photo.');
      return;
    }
    if (file.size > PHOTO_MAX_BYTES) {
      this.photoProblem('That photo is over 5 MB. Please pick a smaller one.');
      return;
    }
    this.photoChanged = true;
    this.photoReader?.abort();
    const reader = new FileReader();
    this.photoReader = reader;
    reader.onload = () => {
      const url = String(reader.result);
      this.photoOriginal.set(url);
      this.photo.set(url);
      this.photoCrop.set(NO_CROP);
      this.photoNote.set(file.name);
      this.photoError.set(false);
      // Straight into the editor, so the face can be framed before it lands on the resume.
      this.photoEditorOpener = input;
      this.photoEditorOpen.set(true);
    };
    reader.onerror = () =>
      this.photoProblem('That photo could not be read. Try another one.');
    reader.readAsDataURL(file);
  }

  protected removePhoto(): void {
    this.photoChanged = true;
    this.photoReader?.abort();
    this.photo.set('');
    this.photoOriginal.set('');
    this.photoCrop.set(NO_CROP);
    this.photoNote.set('');
    this.photoError.set(false);
  }

  protected openPhotoEditor(event: Event): void {
    this.photoEditorOpener = event.currentTarget as HTMLElement;
    this.photoEditorOpen.set(true);
  }

  protected onPhotoEdited(result: { image: string; crop: PhotoCrop }): void {
    this.photo.set(result.image);
    this.photoCrop.set(result.crop);
    this.closePhotoEditor();
  }

  protected closePhotoEditor(): void {
    this.photoEditorOpen.set(false);
    this.photoEditorOpener?.focus();
    this.photoEditorOpener = null;
  }

  private photoProblem(message: string): void {
    this.photoNote.set(message);
    this.photoError.set(true);
  }

  // ---- Video ----------------------------------------------------------------------------

  /**
   * The video plays from a temporary browser-only address (an object URL). It is released
   * when the video is removed or replaced, on Clear all, and when the page closes.
   */
  protected onVideo(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      this.videoProblem('Please choose a video file (MP4 or MOV).');
      return;
    }
    if (file.size > VIDEO_MAX_BYTES) {
      this.videoProblem(
        'That video is over 100 MB. Please pick a shorter or smaller one.',
      );
      return;
    }
    this.showVideoFile(file);
  }

  // ---- Recording ------------------------------------------------------------------------

  protected openRecorder(event: Event): void {
    this.recorderOpener = event.currentTarget as HTMLElement;
    this.recorderOpen.set(true);
  }

  protected closeRecorder(): void {
    this.recorderOpen.set(false);
    this.recorderOpener?.focus();
    this.recorderOpener = null;
  }

  /** A recording made in the browser is used exactly like an uploaded video. */
  protected onRecorded(file: File): void {
    this.showVideoFile(file, 'Your recording');
  }

  protected setPitch(pitch: string): void {
    this.resume.update((r) => ({ ...r, pitch }));
  }

  private showVideoFile(file: File, label = file.name): void {
    this.releaseVideo();
    const url = URL.createObjectURL(file);
    this.videoUrl.set(url);
    this.videoNote.set(`${label}, shown on your resume`);
    this.videoWarn.set(false);
    this.checkVideoLength(url, label);
  }

  protected removeVideo(): void {
    this.releaseVideo();
    this.videoNote.set('');
    this.videoWarn.set(false);
  }

  /** Reads only the video's length, to warn when it runs well over 90 seconds. */
  private checkVideoLength(url: string, fileName: string): void {
    if (typeof document === 'undefined') return;
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => {
      if (this.videoUrl() !== url) return;
      const seconds = Math.round(probe.duration || 0);
      if (seconds > VIDEO_WARN_SECONDS) {
        this.videoNote.set(
          `${fileName} is ${seconds} seconds. Aim for about 90 seconds.`,
        );
        this.videoWarn.set(true);
      } else if (seconds) {
        this.videoNote.set(`${fileName} (${seconds} sec), shown on your resume`);
      }
    };
    probe.src = url;
  }

  private videoProblem(message: string): void {
    this.videoNote.set(message);
    this.videoWarn.set(true);
  }

  private releaseVideo(): void {
    const url = this.videoUrl();
    if (url) URL.revokeObjectURL(url);
    this.videoUrl.set('');
  }
}

function takeDraft(): unknown {
  try {
    const text = sessionStorage.getItem(DRAFT_KEY);
    sessionStorage.removeItem(DRAFT_KEY);
    return text ? (JSON.parse(text) as unknown) : null;
  } catch {
    return null;
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the photo.'));
    reader.readAsDataURL(blob);
  });
}

/** The photo on screen is a data URL; the API wants the image file itself. */
function dataUrlToBlob(url: string): Blob {
  const [head = '', base64 = ''] = url.split(',');
  const type = /^data:([^;]+);base64$/.exec(head)?.[1] ?? 'image/jpeg';
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type });
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
