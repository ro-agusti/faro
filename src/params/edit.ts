import type { ParamMatcher } from '@sveltejs/kit';
import { isUuid } from '$lib/uuid';

/** `new` (create form) or the uuid of the row to edit. */
export const match: ParamMatcher = (param) => param === 'new' || isUuid(param);
