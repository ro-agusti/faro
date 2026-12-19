/** Spanish names for categories and practice modes (client + server). */
export const CATEGORIES = ['timonel', 'conductor_nautico', 'patron'] as const;
export type CategoryName = (typeof CATEGORIES)[number];

export const CATEGORY_LABEL: Record<CategoryName, string> = {
	timonel: 'Timonel',
	conductor_nautico: 'Conductor náutico',
	patron: 'Patrón'
};

export const MODE_LABEL = {
	quick: 'Práctica rápida',
	subject: 'Práctica por materia',
	mistakes: 'Repaso de errores',
	review: 'Repaso del día',
	exam: 'Simulacro'
} as const;
