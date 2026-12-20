import { env } from '$env/dynamic/private';

/**
 * Google sign-in is off by default: students get an account with a temporary password.
 * GOOGLE_LOGIN=true turns it back on (button on /login and "habilitar emails" in the panel).
 */
export const googleLoginEnabled = () => env.GOOGLE_LOGIN === 'true';
