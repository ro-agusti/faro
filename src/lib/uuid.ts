const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Postgres rejects malformed uuids with an error: check before querying. */
export const isUuid = (value: string | null | undefined): value is string => !!value && UUID.test(value);
