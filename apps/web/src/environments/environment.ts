/**
 * Development configuration.
 *
 * Replaced at build time by `environment.production.ts` for the production configuration;
 * see the `fileReplacements` entry in angular.json.
 */
export const environment = {
  addressConfigUrl: '/address-config.json',
  production: false,
  /** The API runs on its own port locally, so this is absolute and CORS-allowlisted. */
  apiBaseUrl: 'http://localhost:4300/api/v1',
  /**
   * Supabase Auth. The publishable key is designed to ship in browser code: it only lets a
   * visitor ask Supabase to sign up or sign in. Never put the secret key here.
   */
  supabaseUrl: 'https://fnbadiondvrunonqwcmg.supabase.co',
  supabasePublishableKey: 'sb_publishable_FPqS_SNkRLptXcyrIpAhMw_Ky09zjPj',
} as const;
