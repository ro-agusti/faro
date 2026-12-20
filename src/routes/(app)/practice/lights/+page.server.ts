import { loadExplorer } from '$lib/server/explorer-page';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => loadExplorer(event, 'vessel');
