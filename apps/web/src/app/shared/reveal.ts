import {
  afterNextRender,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  Injectable,
} from '@angular/core';

/** Share one observer across lazy routes. Unobserved content stays visible by default. */
@Injectable({ providedIn: 'root' })
class RevealObserver {
  private observer?: IntersectionObserver;

  watch(element: HTMLElement, destroy: DestroyRef): void {
    if (
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    )
      return;

    this.observer ??= new IntersectionObserver((entries, observer) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        target.classList.add('br-revealed');
      }
    });
    this.observer.observe(element);
    destroy.onDestroy(() => this.observer?.unobserve(element));
  }
}

/** Opt in stationary content, never a whole interactive panel. */
@Directive({ selector: '[brReveal]' })
export class Reveal {
  constructor() {
    const observer = inject(RevealObserver);
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroy = inject(DestroyRef);
    afterNextRender(() => observer.watch(element, destroy));
  }
}
