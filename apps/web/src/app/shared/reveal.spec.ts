import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, expect, it, vi } from 'vitest';
import { Reveal } from './reveal';

@Component({
  imports: [Reveal],
  template: '<h1 brReveal>Title</h1><p brReveal>Copy</p><input />',
})
class Example {}

afterEach(() => vi.unstubAllGlobals());

function render() {
  const fixture = TestBed.createComponent(Example);
  fixture.detectChanges();
  return fixture;
}

it('shares an observer, reveals only intersecting targets and releases detached elements', () => {
  const observe = vi.fn(),
    unobserve = vi.fn();
  let notify!: (target: Element, visible: boolean) => void;
  const Observer = vi.fn(
    class {
      constructor(callback: IntersectionObserverCallback) {
        notify = (target, visible) =>
          callback(
            [{ target, isIntersecting: visible } as IntersectionObserverEntry],
            this as unknown as IntersectionObserver,
          );
      }
      observe = observe;
      unobserve = unobserve;
    },
  );
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('IntersectionObserver', Observer);
  const fixture = render();
  const root = fixture.nativeElement as HTMLElement;
  const [title, copy] = root.children;
  expect(Observer).toHaveBeenCalledTimes(1);
  expect(observe.mock.calls).toEqual([[title], [copy]]);
  notify(title, false);
  expect(title.classList.contains('br-revealed')).toBe(false);
  notify(title, true);
  expect(title.classList.contains('br-revealed')).toBe(true);
  expect(unobserve).toHaveBeenCalledWith(title);
  fixture.destroy();
  expect(unobserve).toHaveBeenCalledWith(copy);
});

it('skips animation for reduced motion', () => {
  const observer = vi.fn();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('IntersectionObserver', observer);
  const fixture = render();
  expect(observer).not.toHaveBeenCalled();
  expect(fixture.nativeElement.querySelector('.br-revealed')).toBeNull();
});

it('leaves the page readable without IntersectionObserver', () => {
  vi.stubGlobal('IntersectionObserver', undefined);
  const fixture = render();
  expect(fixture.nativeElement.querySelector('h1').textContent).toBe('Title');
  expect(fixture.nativeElement.querySelector('.br-revealed')).toBeNull();
});
