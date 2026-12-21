/**
 * Production configuration.
 *
 * The API base is same-origin and relative on purpose: a deployed environment puts a
 * reverse proxy in front of both the static bundle and the API, so no hostname is baked
 * into the JavaScript. See docs/deployment.md.
 */
export const environment = {
  addressConfigUrl: '/address-config.json',
  production: true,
  apiBaseUrl: '/api/v1',
  /**
   * Supabase Auth. The publishable key is designed to ship in browser code: it only lets a
   * visitor ask Supabase to sign up or sign in. Never put the secret key here.
   */
  supabaseUrl: 'https://fnbadiondvrunonqwcmg.supabase.co',
  supabasePublishableKey: 'sb_publishable_FPqS_SNkRLptXcyrIpAhMw_Ky09zjPj',
} as const;
