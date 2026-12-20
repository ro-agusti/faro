/** Fails with a clear message instead of a confusing driver error when a variable is missing. */
export function requireEnv(name: string, value: string | undefined): string {
	if (!value) throw new Error(`Falta la variable de entorno ${name} (ver .env.example)`);
	return value;
}
