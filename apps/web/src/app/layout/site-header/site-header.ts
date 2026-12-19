import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { BrandLogo } from '../brand-logo/brand-logo';
import { PRIMARY_NAV } from '../navigation';

@Component({
  selector: 'br-site-header',
  imports: [NgTemplateOutlet, RouterLink, RouterLinkActive, BrandLogo],
  templateUrl: './site-header.html',
  styleUrl: './site-header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'escape()',
    '(document:click)': 'dismissOutside($event)',
    '(document:focusin)': 'dismissOutside($event)',
  },
})
export class SiteHeader {
  protected readonly navItems = PRIMARY_NAV;
  protected readonly menuOpen = signal(false);

  protected readonly servicesTrigger = signal<HTMLButtonElement | null>(null);

  protected toggleServices(button: HTMLButtonElement): void {
    this.servicesTrigger.update((current) => (current === button ? null : button));
  }

  protected dismissOutside(event: Event): void {
    const button = this.servicesTrigger();
    if (button && !button.parentElement?.contains(event.target as Node))
      this.servicesTrigger.set(null);
  }

  protected escape(): void {
    const button = this.servicesTrigger();
    if (!button) {
      this.closeMenu();
      return;
    }
    this.servicesTrigger.set(null);
    button.focus();
  }

  private readonly auth = inject(AuthService);
  protected readonly signedIn = this.auth.isSignedIn;
  protected readonly isAdmin = this.auth.isAdmin;
  /** Initials for the profile button, from the name given at sign-up, else the email. */
  protected readonly initials = computed(() => {
    const profile = this.auth.profile();
    if (!profile) {
      return '';
    }
    const fromName = `${profile.firstName.charAt(0)}${profile.lastName.charAt(0)}`;
    return (fromName || profile.email.charAt(0)).toUpperCase();
  });

  private readonly menuToggle = viewChild<ElementRef<HTMLButtonElement>>('menuToggle');

  protected toggleMenu(): void {
    this.servicesTrigger.set(null);
    this.menuOpen.update((open) => !open);
  }

  protected closeMenu(): void {
    this.servicesTrigger.set(null);
    if (!this.menuOpen()) {
      return;
    }
    this.menuOpen.set(false);
    // Returning focus to the trigger is what makes the menu usable by keyboard: without
    // it, closing the panel drops focus to the top of the document.
    this.menuToggle()?.nativeElement.focus();
  }
}
