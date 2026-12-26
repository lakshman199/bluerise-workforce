import type { OutgoingEmail } from '../email/email.service';

/** Where the email sends people: sign-up with their email filled in, then the builder. */
export const INVITE_RETURN_PATH = '/job-seekers/resume-builder';

export interface InviteDetails {
  uploadId: string;
  to: string;
  firstName: string;
  company: string;
  /** The website's address, e.g. https://bluerise-workforce-web.vercel.app */
  siteUrl: string;
}

export function inviteLink(siteUrl: string, email: string): string {
  const url = new URL('/sign-up', siteUrl);
  url.searchParams.set('email', email);
  url.searchParams.set('type', 'job_seeker');
  url.searchParams.set('returnUrl', INVITE_RETURN_PATH);
  return url.toString();
}

/** The "your BlueRise profile is ready" email for one uploaded resume. */
export function inviteEmail(invite: InviteDetails): OutgoingEmail {
  const link = inviteLink(invite.siteUrl, invite.to);
  const greeting = invite.firstName.trim() ? `Hi ${invite.firstName.trim()},` : 'Hello,';
  const company = invite.company.trim() || 'Your employer';
  const lines = [
    `${company} shared your resume with BlueRise Workforce, and we have turned it into a BlueRise profile for you.`,
    'Sign up or log in with this email address to check your details, add a profile photo and your 90-second pitch, and save your profile.',
  ];

  const text = [
    greeting,
    '',
    ...lines,
    '',
    `Set up your profile: ${link}`,
    '',
    'If you were not expecting this email, you can ignore it.',
    '',
    'BlueRise Workforce',
  ].join('\n');

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;font-family:Arial,Helvetica,sans-serif;color:#1f2937;line-height:1.5">
    <p>${escapeHtml(greeting)}</p>
    ${lines.map((line) => `<p>${escapeHtml(line)}</p>`).join('\n    ')}
    <p style="margin:28px 0">
      <a href="${escapeHtml(link)}" style="background:#1a56db;color:#ffffff;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:bold">Set up my profile</a>
    </p>
    <p style="font-size:14px;color:#4b5563">Or open this link: <a href="${escapeHtml(link)}">${escapeHtml(link)}</a></p>
    <p style="font-size:14px;color:#4b5563">If you were not expecting this email, you can ignore it.</p>
    <p>BlueRise Workforce</p>
  </body>
</html>`;

  return {
    to: invite.to,
    subject: 'Your BlueRise profile is ready to finish',
    html,
    text,
    idempotencyKey: `employer-upload-invite-${invite.uploadId}`,
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
