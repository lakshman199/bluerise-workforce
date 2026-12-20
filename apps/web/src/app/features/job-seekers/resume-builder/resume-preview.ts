import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { makeQrCode } from './qr-code';
import { dialCode } from '../../../core/phone/phone-countries';
import { type Resume, locationText } from './resume-builder-data';

/** "+1 (201) 555-0148"; no code is added when the number already starts with "+". */
function phoneWithCode(r: Resume): string {
  const phone = r.phone.trim();
  if (!phone || phone.startsWith('+')) return phone;
  return [dialCode(r.phoneCountry), phone].filter(Boolean).join(' ');
}

/** One row in a list section (a job, a school, an award, a reference). */
interface PreviewEntry {
  head: string;
  right: string;
  sub: string;
  desc: string;
}

type PreviewSection =
  | {
      kind: 'prefs';
      title: string;
      rows: { label: string; value: string }[];
      empty: string;
    }
  | { kind: 'text'; title: string; text: string; empty: string }
  | { kind: 'entries'; title: string; entries: PreviewEntry[]; empty: string }
  | { kind: 'chips'; title: string; chips: string[]; empty: string };

const money = (n: string) => '$' + Number(n).toLocaleString('en-US');
const join = (parts: string[], sep: string) => parts.filter(Boolean).join(sep);

/**
 * The BlueRise resume, drawn from the resume data on every change. Kept separate from the
 * form so the later PDF export can reuse it.
 */
@Component({
  selector: 'br-resume-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resume-preview.html',
  styleUrl: './resume-preview.scss',
})
export class ResumePreview {
  readonly resume = input.required<Resume>();
  /** The uploaded photo as a data URL, or '' when there is none. */
  readonly photo = input('');
  /** A browser-local URL for the uploaded video, or '' when there is none. */
  readonly videoUrl = input('');
  /**
   * For employers looking at a job seeker who is not theirs: the API has already taken
   * out the personal details, so show "Job seeker" and the state instead of the
   * builder's fill-in hints, and leave out References.
   */
  readonly anonymous = input(false);

  protected readonly name = computed(() =>
    this.anonymous()
      ? 'Job seeker'
      : join([this.resume().first.trim(), this.resume().last.trim()], ' ') || 'Your Name',
  );

  protected readonly initials = computed(() => {
    const r = this.resume();
    return ((r.first.trim()[0] ?? '') + (r.last.trim()[0] ?? '')).toUpperCase() || '?';
  });

  protected readonly titleLine = computed(() => {
    const r = this.resume();
    const years = r.years.trim();
    const experience =
      years && years !== '0'
        ? `${years} ${years === '1' ? 'year' : 'years'} experience`
        : '';
    return join([r.title.trim() || 'Professional Title', experience], ' · ');
  });

  protected readonly contactLine = computed(() => {
    const r = this.resume();
    if (this.anonymous()) {
      return locationText(r) || 'Location not given';
    }
    return (
      join([locationText(r), phoneWithCode(r), r.email.trim()], '  ·  ') ||
      'City, State  ·  Phone  ·  Email'
    );
  });

  protected readonly linksLine = computed(() => {
    const r = this.resume();
    const links: [string, string][] = [
      ['LinkedIn', r.linkedin.trim()],
      ['GitHub', r.github.trim()],
      ['Portfolio', r.portfolio.trim()],
    ];
    return links
      .filter(([, v]) => v)
      .map(([k, v]) => `${k}: ${v}`)
      .join('   ·   ');
  });

  protected readonly qr = computed(() => makeQrCode(this.resume().videoLink));

  protected readonly showVideoArea = computed(
    () => this.resume().showVideo && (!!this.qr() || !!this.videoUrl()),
  );

  protected readonly sections = computed<PreviewSection[]>(() => {
    const r = this.resume();
    const sections = this.allSections(r);
    if (!this.anonymous()) return sections;
    return sections
      .filter((s) => s.title !== 'References')
      .map((s) => ({ ...s, empty: 'Not given' }));
  });

  private allSections(r: Resume): PreviewSection[] {
    const per = r.salaryUnit === 'hour' ? ' / hour' : ' / year';
    const min = r.salaryMin;
    const max = r.salaryMax;
    const salary =
      min && max
        ? `${money(min)} – ${money(max)}${per}`
        : min
          ? `From ${money(min)}${per}`
          : max
            ? `Up to ${money(max)}${per}`
            : '';
    const prefRows = [
      { label: 'Category', value: join([r.category, r.positionType.trim()], ' · ') },
      { label: 'Work mode', value: r.modes.join(' · ') },
      { label: 'Target salary', value: salary },
      { label: 'Relocation', value: r.relocate ? 'Open to relocate' : '' },
    ].filter((row) => row.value);

    const jobs = r.jobs
      .filter((j) => j.title.trim() || j.company.trim() || j.desc.trim())
      .map((j) => ({
        head: join([j.title.trim(), j.company.trim()], ' · '),
        right: j.dates.trim(),
        sub: j.place.trim(),
        desc: j.desc.trim(),
      }));
    const education = r.education
      .filter((e) => e.school.trim() || e.degree.trim())
      .map((e) => ({
        head: e.degree.trim() || e.school.trim(),
        right: e.year.trim(),
        sub: join([e.degree.trim() ? e.school.trim() : '', e.place.trim()], ' · '),
        desc: '',
      }));
    const achievements = r.achievements
      .filter((a) => a.title.trim())
      .map((a) => ({
        head: a.title.trim(),
        right: a.year.trim(),
        sub: '',
        desc: a.desc.trim(),
      }));
    const references = r.references
      .filter((x) => x.name.trim())
      .map((x) => ({
        head: x.name.trim(),
        right: '',
        sub: join([x.role.trim(), x.company.trim(), x.contact.trim()], ' · '),
        desc: '',
      }));

    return [
      {
        kind: 'prefs',
        title: 'Job Preferences',
        rows: prefRows,
        empty: 'Add your job preferences on the left',
      },
      {
        kind: 'text',
        title: 'Professional Summary',
        text: r.summary.trim(),
        empty: 'Write a short summary on the left',
      },
      {
        kind: 'entries',
        title: 'Work Experience',
        entries: jobs,
        empty: 'Add your work experience on the left',
      },
      {
        kind: 'entries',
        title: 'Education',
        entries: education,
        empty: 'Add your education on the left',
      },
      {
        kind: 'chips',
        title: 'Skills',
        chips: r.skills.map((s) => (r.showLevels ? `${s.name} · ${s.level}` : s.name)),
        empty: 'Add skills on the left',
      },
      {
        kind: 'entries',
        title: 'Achievements & Awards',
        entries: achievements,
        empty: 'Add achievements on the left',
      },
      {
        kind: 'entries',
        title: 'References',
        entries: references,
        empty: 'Add references on the left',
      },
    ];
  }
}
