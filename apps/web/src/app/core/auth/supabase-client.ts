import { InjectionToken } from '@angular/core';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { environment } from '../../../environments/environment';

/**
 * The Supabase client, injected rather than created by the services that use it, so a test
 * can hand in a fake and never reach the network.
 */
export const SUPABASE_CLIENT = new InjectionToken<SupabaseClient>('SUPABASE_CLIENT', {
  providedIn: 'root',
  factory: () =>
    createClient(environment.supabaseUrl, environment.supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        // Every flow here uses 6-digit codes, never links, so there is no token in the URL
        // to pick up.
        detectSessionInUrl: false,
      },
    }),
});
