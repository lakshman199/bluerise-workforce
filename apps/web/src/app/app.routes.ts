import { type Routes } from '@angular/router';

import {
  authGuard,
  guestGuard,
  adminGuard,
  employerGuard,
} from './core/auth/auth.guards';
import { seoResolver } from './core/seo/seo';
import { ABOUT_SEO_DESCRIPTION, ABOUT_SEO_TITLE } from './features/about/about-content';
import {
  INCLUSION_SEO_DESCRIPTION,
  INCLUSION_SEO_TITLE,
} from './features/inclusion/inclusion-content';
import { PUBLIC_PAGE_SKELETONS } from './features/public-page/public-page-content';
import {
  CONTACT_SEO_DESCRIPTION,
  CONTACT_SEO_TITLE,
} from './features/contact/contact-content';
import {
  EMPLOYERS_SEO_DESCRIPTION,
  EMPLOYERS_SEO_TITLE,
} from './features/employers/employers-content';
import {
  RESOURCES_SEO_DESCRIPTION,
  RESOURCES_SEO_TITLE,
} from './features/resources/resources-content';
import {
  SEEKERS_SEO_DESCRIPTION,
  SEEKERS_SEO_TITLE,
} from './features/job-seekers/job-seekers-content';
import {
  SOLUTIONS_SEO_DESCRIPTION,
  SOLUTIONS_SEO_TITLE,
} from './features/solutions/solutions-content';
import {
  BENEFITS_SEO_DESCRIPTION,
  BENEFITS_SEO_TITLE,
} from './features/benefits/benefits-content';
import {
  INDUSTRIES_SEO_DESCRIPTION,
  INDUSTRIES_SEO_TITLE,
} from './features/industries/industries-content';
import {
  APPLY_SEO_DESCRIPTION,
  APPLY_SEO_TITLE,
} from './features/job-seekers/apply/apply-content';
import {
  CALC_SEO_DESCRIPTION,
  CALC_SEO_TITLE,
} from './features/cost-calculator/cost-calculator-content';
import {
  RESUME_SEO_DESCRIPTION,
  RESUME_SEO_TITLE,
} from './features/job-seekers/resume-builder/resume-builder-content';

/**
 * Every route is lazy-loaded, including the home page. The initial bundle then carries the
 * shell and the design system only, which is what keeps the entry payload small as the
 * Portal and Admin route groups arrive in later phases.
 */
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./features/home/home').then((m) => m.Home),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: 'BlueRise Workforce — Workforce Management, Made Simpler',
        description:
          'BlueRise helps small and growing businesses hire, pay, support, and retain their workforce with connected tools for payroll, benefits, timekeeping, and employee support.',
      },
    },
  },
  {
    path: 'about',
    loadComponent: () => import('./features/about/about-page').then((m) => m.AboutPage),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: ABOUT_SEO_TITLE,
        description: ABOUT_SEO_DESCRIPTION,
      },
    },
  },
  {
    path: 'inclusion',
    loadComponent: () =>
      import('./features/inclusion/inclusion-page').then((m) => m.InclusionPage),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: INCLUSION_SEO_TITLE,
        description: INCLUSION_SEO_DESCRIPTION,
      },
    },
  },
  {
    path: 'employers',
    loadComponent: () =>
      import('./features/employers/employers-page').then((m) => m.EmployersPage),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: EMPLOYERS_SEO_TITLE,
        description: EMPLOYERS_SEO_DESCRIPTION,
      },
    },
  },
  {
    path: 'job-seekers',
    loadComponent: () =>
      import('./features/job-seekers/job-seekers-page').then((m) => m.JobSeekersPage),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: SEEKERS_SEO_TITLE,
        description: SEEKERS_SEO_DESCRIPTION,
      },
    },
  },
  {
    path: 'our-solutions',
    loadComponent: () =>
      import('./features/solutions/solutions-page').then((m) => m.SolutionsPage),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: SOLUTIONS_SEO_TITLE,
        description: SOLUTIONS_SEO_DESCRIPTION,
      },
    },
  },
  {
    path: 'benefits',
    loadComponent: () =>
      import('./features/benefits/benefits-page').then((m) => m.BenefitsPage),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: BENEFITS_SEO_TITLE,
        description: BENEFITS_SEO_DESCRIPTION,
      },
    },
  },
  {
    path: 'industries',
    loadComponent: () =>
      import('./features/industries/industries-page').then((m) => m.IndustriesPage),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: INDUSTRIES_SEO_TITLE,
        description: INDUSTRIES_SEO_DESCRIPTION,
      },
    },
  },
  {
    path: 'resources',
    loadComponent: () =>
      import('./features/resources/resources-page').then((m) => m.ResourcesPage),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: RESOURCES_SEO_TITLE,
        description: RESOURCES_SEO_DESCRIPTION,
      },
    },
  },
  {
    path: 'contact',
    loadComponent: () =>
      import('./features/contact/contact-page').then((m) => m.ContactPage),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: CONTACT_SEO_TITLE,
        description: CONTACT_SEO_DESCRIPTION,
      },
    },
  },
  {
    path: 'job-seekers/apply',
    loadComponent: () =>
      import('./features/job-seekers/apply/apply-page').then((m) => m.ApplyPage),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: APPLY_SEO_TITLE,
        description: APPLY_SEO_DESCRIPTION,
      },
    },
  },
  {
    path: 'job-seekers/resume-builder',
    loadComponent: () =>
      import('./features/job-seekers/resume-builder/resume-builder-page').then(
        (m) => m.ResumeBuilderPage,
      ),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: RESUME_SEO_TITLE,
        description: RESUME_SEO_DESCRIPTION,
      },
    },
  },
  {
    path: 'cost-calculator',
    loadComponent: () =>
      import('./features/cost-calculator/cost-calculator-page').then(
        (m) => m.CostCalculatorPage,
      ),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: CALC_SEO_TITLE,
        description: CALC_SEO_DESCRIPTION,
      },
    },
  },
  // Account pages. Kept out of search results: they are personal, not marketing pages.
  {
    path: 'sign-up',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/sign-up/sign-up-page').then((m) => m.SignUpPage),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: 'Create your account',
        description: 'Create a BlueRise account as an employer or a job seeker.',
        noIndex: true,
      },
    },
  },
  {
    path: 'verify-email',
    loadComponent: () =>
      import('./features/auth/verify-email/verify-email-page').then(
        (m) => m.VerifyEmailPage,
      ),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: 'Verify your email',
        description:
          'Enter the 6-digit code we emailed you to verify your BlueRise account.',
        noIndex: true,
      },
    },
  },
  {
    path: 'log-in',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/log-in/log-in-page').then((m) => m.LogInPage),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: 'Log in',
        description: 'Log in to your BlueRise account.',
        noIndex: true,
      },
    },
  },
  {
    path: 'forgot-password',
    loadComponent: () =>
      import('./features/auth/forgot-password/forgot-password-page').then(
        (m) => m.ForgotPasswordPage,
      ),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: 'Reset your password',
        description:
          'Reset your BlueRise password with a 6-digit code sent to your email.',
        noIndex: true,
      },
    },
  },
  {
    path: 'account',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/auth/account/account-page').then((m) => m.AccountPage),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: 'My account',
        description: 'Manage your BlueRise account details.',
        noIndex: true,
      },
    },
  },
  {
    path: 'employer',
    canActivate: [employerGuard],
    loadComponent: () =>
      import('./features/employer/employer-uploads-page').then(
        (m) => m.EmployerUploadsPage,
      ),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: 'Your people’s resumes',
        description: 'Upload and see the resumes of your company’s people.',
        noIndex: true,
      },
    },
  },
  {
    path: 'employer/uploads/:id',
    canActivate: [employerGuard],
    loadComponent: () =>
      import('./features/employer/uploaded-resume-page').then(
        (m) => m.UploadedResumePage,
      ),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: 'Resume',
        description: 'One of your company’s uploaded resumes.',
        noIndex: true,
      },
    },
  },
  {
    path: 'employer/job-seekers',
    canActivate: [employerGuard],
    loadComponent: () =>
      import('./features/employer/job-seekers-page').then((m) => m.JobSeekersPage),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: 'BlueRise resumes',
        description: 'Resumes job seekers saved with the BlueRise resume builder.',
        noIndex: true,
      },
    },
  },
  {
    path: 'employer/job-seekers/:id',
    canActivate: [employerGuard],
    loadComponent: () =>
      import('./features/admin/admin-resume-page').then((m) => m.AdminResumePage),
    resolve: { seo: seoResolver },
    data: {
      audience: 'employer',
      seo: {
        title: 'Resume',
        description: 'One job seeker’s BlueRise resume.',
        noIndex: true,
      },
    },
  },
  {
    path: 'employer/talent-pool',
    canActivate: [employerGuard],
    loadComponent: () =>
      import('./features/talent-pool/talent-pool-page').then((m) => m.TalentPoolPage),
    resolve: { seo: seoResolver },
    data: {
      audience: 'employer',
      seo: {
        title: 'Talent pool',
        description: 'People who joined the BlueRise talent pool.',
        noIndex: true,
      },
    },
  },
  {
    path: 'employer/talent-pool/:id',
    canActivate: [employerGuard],
    loadComponent: () =>
      import('./features/talent-pool/talent-pool-entry-page').then(
        (m) => m.TalentPoolEntryPage,
      ),
    resolve: { seo: seoResolver },
    data: {
      audience: 'employer',
      seo: {
        title: 'Talent pool',
        description: 'One person in the BlueRise talent pool.',
        noIndex: true,
      },
    },
  },
  {
    path: 'admin/talent-pool',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./features/talent-pool/talent-pool-page').then((m) => m.TalentPoolPage),
    resolve: { seo: seoResolver },
    data: {
      audience: 'admin',
      seo: {
        title: 'Talent pool (admin)',
        description: 'BlueRise admin: talent pool sign-ups.',
        noIndex: true,
      },
    },
  },
  {
    path: 'admin/talent-pool/:id',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./features/talent-pool/talent-pool-entry-page').then(
        (m) => m.TalentPoolEntryPage,
      ),
    resolve: { seo: seoResolver },
    data: {
      audience: 'admin',
      seo: {
        title: 'Talent pool (admin)',
        description: 'BlueRise admin: one talent pool sign-up.',
        noIndex: true,
      },
    },
  },
  {
    path: 'admin/uploads',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./features/admin/admin-uploads-page').then((m) => m.AdminUploadsPage),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: 'Uploaded by employers (admin)',
        description: 'BlueRise admin: resumes employers uploaded.',
        noIndex: true,
      },
    },
  },
  {
    path: 'admin/uploads/:id',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./features/employer/uploaded-resume-page').then(
        (m) => m.UploadedResumePage,
      ),
    resolve: { seo: seoResolver },
    data: {
      admin: true,
      seo: {
        title: 'Uploaded resume (admin)',
        description: 'BlueRise admin: one resume an employer uploaded.',
        noIndex: true,
      },
    },
  },
  // Admin pages. The older /staff/... addresses forward here.
  { path: 'admin', pathMatch: 'full', redirectTo: 'admin/resumes' },
  { path: 'staff/resumes', pathMatch: 'full', redirectTo: 'admin/resumes' },
  { path: 'staff/resumes/:id', redirectTo: 'admin/resumes/:id' },
  {
    path: 'admin/resumes',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./features/admin/admin-resumes-page').then((m) => m.AdminResumesPage),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: 'Saved resumes (admin)',
        description: 'BlueRise admin: saved job seeker resumes.',
        noIndex: true,
      },
    },
  },
  {
    path: 'admin/resumes/:id',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./features/admin/admin-resume-page').then((m) => m.AdminResumePage),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: 'Resume (admin)',
        description: 'BlueRise admin: one saved job seeker resume.',
        noIndex: true,
      },
    },
  },
  ...PUBLIC_PAGE_SKELETONS.map((page) => ({
    path: page.path,
    loadComponent: () =>
      import('./features/public-page/public-page-skeleton').then(
        (m) => m.PublicPageSkeleton,
      ),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: page.seoTitle,
        description: page.seoDescription,
      },
    },
  })),
  {
    path: 'design-system',
    loadComponent: () =>
      import('./features/design-system/design-system').then((m) => m.DesignSystem),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: 'Design system',
        description:
          'Tokens and component patterns shared by the BlueRise Workforce public website, Portal, and Admin surfaces.',
        // A developer reference rather than a page anyone should find in search results.
        noIndex: true,
      },
    },
  },
  {
    path: '**',
    loadComponent: () => import('./features/not-found/not-found').then((m) => m.NotFound),
    resolve: { seo: seoResolver },
    data: {
      seo: {
        title: 'Page not found',
        description: 'The page you were looking for could not be found.',
        noIndex: true,
      },
    },
  },
];
