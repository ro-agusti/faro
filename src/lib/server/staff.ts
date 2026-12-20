import { requireRole, STAFF_ROLES } from './guards';

/** Instructor or admin. Every instructor action calls it: layout guards don't run for actions. */
export const requireStaff = (locals: App.Locals) => requireRole(locals, STAFF_ROLES);

/** Form value → string or null (empty → null). */
export const formText = (form: FormData, key: string) => String(form.get(key) ?? '').trim() || null;
