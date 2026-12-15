import { DestroyRef, inject, signal } from '@angular/core';

/**
 * A countdown that stops a visitor asking for a new code more than once a minute, which is
 * also Supabase's own limit per address.
 */
export function resendCooldown(seconds = 60) {
  const remaining = signal(0);
  let timer: ReturnType<typeof setInterval> | undefined;

  const stop = () => {
    if (timer !== undefined) {
      clearInterval(timer);
      timer = undefined;
    }
  };
  inject(DestroyRef).onDestroy(stop);

  return {
    remaining: remaining.asReadonly(),
    start(): void {
      stop();
      remaining.set(seconds);
      timer = setInterval(() => {
        remaining.update((value) => value - 1);
        if (remaining() <= 0) {
          stop();
        }
      }, 1000);
    },
  };
}
