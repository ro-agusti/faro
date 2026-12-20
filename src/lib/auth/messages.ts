const MESSAGES = {
	auth: 'No pudimos iniciar sesión. Probá de nuevo.',
	not_allowed: 'Tu email no está habilitado. Pedile acceso a tu escuela.',
	invalid_credentials: 'Email o contraseña incorrectos.',
	password_short: 'La contraseña tiene que tener al menos 8 caracteres.',
	password_mismatch: 'Las contraseñas no coinciden.',
	same_password: 'Elegí una contraseña distinta a la que tenías.',
	weak_password: 'Esa contraseña es muy fácil de adivinar. Probá con otra más larga.'
} as const;

export type AuthMessageKey = keyof typeof MESSAGES;

export function authMessage(key: string | null | undefined): string | null {
	return key && key in MESSAGES ? MESSAGES[key as AuthMessageKey] : null;
}
