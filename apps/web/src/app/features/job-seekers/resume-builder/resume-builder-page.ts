import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';

import { RESUME_NOT_SAVED_NOTE } from './resume-builder-content';
import {
  FORM_SECTIONS,
  JOB_CATEGORY_GROUPS,
  PHOTO_MAX_BYTES,
  POSITION_TYPES,
  SECTION_WEIGHTS,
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

/**
 * Job seeker resume builder: the form on the left, the live BlueRise resume on the right.
 * Step 1 of the spec's build order: everything stays in the browser, nothing is saved.
 */
@Component({
  selector: 'br-resume-builder-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, PhotoEditor, PitchBox, ResumePreview, VideoRecorder],
  templateUrl: './resume-builder-page.html',
  styleUrl: './resume-builder-page.scss',
})
export class ResumeBuilderPage {
  protected readonly notSavedNote = RESUME_NOT_SAVED_NOTE;
  protected readonly sections = FORM_SECTIONS;
  protected readonly categoryGroups = JOB_CATEGORY_GROUPS;
  protected readonly workModes = WORK_MODES;
  protected readonly skillLevels = SKILL_LEVELS;
  protected readonly skillSuggestions = SKILL_SUGGESTIONS;

  /** The whole resume. Every edit replaces it with an updated copy, so the preview redraws. */
  protected readonly resume = signal<Resume>(sampleResume());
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
    completedSections(this.resume(), {
      hasPhoto: !!this.photo(),
      hasVideo: !!this.videoUrl(),
    }),
  );
  protected readonly percent = computed(() => completionPercent(this.done()));
  protected readonly weights = SECTION_WEIGHTS;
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

  private nextId = 100;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.releaseVideo());
  }

  // ---- Top bar --------------------------------------------------------------------------

  protected fillSample(): void {
    this.resume.set(sampleResume());
    this.resetCustomChoices();
    this.previewOnly.set(false);
  }

  protected clearAll(): void {
    this.resume.set(blankResume());
    this.resetCustomChoices();
    this.removePhoto();
    this.removeVideo();
    this.customSkill.set('');
    this.openSections.set(new Set(['personal']));
    this.previewOnly.set(false);
  }

  protected togglePreview(): void {
    this.previewOnly.update((v) => !v);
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
    const value = (event.target as HTMLInputElement).value;
    this.resume.update((r) => ({ ...r, [field]: value }));
  }

  /** A new category clears the position unless that position is also in the new list. */
  protected setCategory(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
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
    const input = event.target as HTMLInputElement;
    const next = formatPhoneInput(input.value, input.selectionStart);
    if (next.value !== input.value) {
      input.value = next.value;
      input.setSelectionRange(next.caret, next.caret);
    }
    this.resume.update((r) => ({ ...r, phone: next.value }));
  }

  protected setDigits(field: 'years' | 'salaryMin' | 'salaryMax', event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = input.value.replace(/\D/g, '').slice(0, 7);
    input.value = value;
    this.resume.update((r) => ({ ...r, [field]: value }));
  }

  protected setFlag(field: ResumeFlagField, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.resume.update((r) => ({ ...r, [field]: checked }));
  }

  protected setSalaryUnit(unit: Resume['salaryUnit']): void {
    this.resume.update((r) => ({ ...r, salaryUnit: unit }));
  }

  /** Work modes stay in a fixed order (Part Time, Full Time, ...) however they are picked. */
  protected toggleMode(mode: string): void {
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
      skills: [...r.skills, { name: n, level: 'Intermediate' }],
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

  /** The photo stays in this browser tab as a data URL. Nothing is uploaded to a server. */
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
    const reader = new FileReader();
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
