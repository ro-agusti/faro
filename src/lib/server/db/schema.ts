import {
	boolean,
	date,
	integer,
	jsonb,
	numeric,
	pgEnum,
	pgSchema,
	pgTable,
	primaryKey,
	uniqueIndex,
	real,
	smallint,
	text,
	timestamp,
	uuid,
	type AnyPgColumn
} from 'drizzle-orm/pg-core';
import type { VisualSpec } from '$lib/engine/visual';
import type { QuizItem } from '$lib/quiz/item';

// ---------------------------------------------------------------------------
// Shared column helpers (used by every table instead of repeating definitions)
// ---------------------------------------------------------------------------
const id = () => uuid('id').primaryKey().defaultRandom();
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

/**
 * Every app table has RLS on and no policies: Supabase's public API (reachable with the publishable
 * key, which ships to the browser) gets nothing. The app connects with Drizzle as the tables' owner,
 * which bypasses RLS.
 */
const appTable = ((...args: Parameters<typeof pgTable>) => pgTable(...args).enableRLS()) as typeof pgTable;

// Supabase owns auth.users; we only reference it (drizzle.config filters to "public").
const auth = pgSchema('auth');
export const authUsers = auth.table('users', { id: uuid('id').primaryKey() });

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------
export const role = pgEnum('role', ['student', 'instructor', 'admin']);
export const category = pgEnum('category', ['timonel', 'conductor_nautico', 'patron']);
export const attemptMode = pgEnum('attempt_mode', ['quick', 'subject', 'mistakes', 'review', 'exam']);
export const questionType = pgEnum('question_type', ['choice', 'numeric', 'paper']);
export const questionSource = pgEnum('question_source', ['csv', 'manual']);

// ---------------------------------------------------------------------------
// People
// ---------------------------------------------------------------------------
export const groups = appTable('groups', {
	id: id(),
	name: text('name').notNull(),
	instructorId: uuid('instructor_id').references((): AnyPgColumn => profiles.id, {
		onDelete: 'set null'
	}),
	examDate: date('exam_date'),
	createdAt: createdAt()
});

export const profiles = appTable('profiles', {
	id: uuid('id')
		.primaryKey()
		.references(() => authUsers.id, { onDelete: 'cascade' }),
	email: text('email').notNull().unique(),
	fullName: text('full_name'),
	role: role('role').notNull().default('student'),
	groupId: uuid('group_id').references((): AnyPgColumn => groups.id, { onDelete: 'set null' }),
	targetCategory: category('target_category'),
	mustChangePassword: boolean('must_change_password').notNull().default(false),
	createdAt: createdAt()
});

/** Who may sign in. A Google sign-in is accepted only if its email is here (or already has a profile). */
export const allowedEmails = appTable('allowed_emails', {
	email: text('email').primaryKey(), // stored lowercased
	role: role('role').notNull().default('student'),
	groupId: uuid('group_id').references(() => groups.id, { onDelete: 'set null' }),
	usedAt: timestamptz('used_at'),
	createdAt: createdAt()
});

// ---------------------------------------------------------------------------
// Content
// ---------------------------------------------------------------------------
export const topics = appTable('topics', {
	id: id(),
	slug: text('slug').notNull().unique(),
	name: text('name').notNull(),
	subject: text('subject').notNull(), // materia del programa de Prefectura
	categories: category('categories').array().notNull().default([]),
	content: text('content').notNull().default(''), // ficha teórica en markdown
	sortOrder: integer('sort_order').notNull().default(0)
});

export const importBatches = appTable('import_batches', {
	id: id(),
	filename: text('filename').notNull(),
	importedBy: uuid('imported_by').references(() => profiles.id, { onDelete: 'set null' }),
	rowCount: integer('row_count').notNull().default(0),
	createdAt: createdAt()
});

export const questions = appTable('questions', {
	id: id(),
	topicId: uuid('topic_id')
		.notNull()
		.references(() => topics.id),
	type: questionType('type').notNull().default('choice'),
	prompt: text('prompt').notNull(),
	imageUrl: text('image_url'),
	visual: jsonb('visual').$type<VisualSpec>(),
	// choice
	options: text('options').array(),
	correctIndex: integer('correct_index'),
	// numeric
	answerValue: numeric('answer_value'),
	tolerance: numeric('tolerance'),
	unit: text('unit'),
	explanation: text('explanation'),
	source: questionSource('source').notNull().default('manual'),
	externalId: text('external_id').unique(), // "codigo" column of the CSV
	importBatchId: uuid('import_batch_id').references(() => importBatches.id, {
		onDelete: 'set null'
	}),
	archivedAt: timestamptz('archived_at'), // soft delete: keeps attempt history intact
	createdAt: createdAt()
});

// ---------------------------------------------------------------------------
// Practice & exams
// ---------------------------------------------------------------------------
export const examConfigs = appTable('exam_configs', {
	category: category('category').primaryKey(),
	questionCount: integer('question_count').notNull(),
	timeLimitMin: integer('time_limit_min').notNull(),
	passPercent: integer('pass_percent').notNull(),
	distribution: jsonb('distribution').$type<Record<string, number>>().notNull().default({}) // subject → n
});

export const attempts = appTable('attempts', {
	id: id(),
	userId: uuid('user_id')
		.notNull()
		.references(() => profiles.id, { onDelete: 'cascade' }),
	mode: attemptMode('mode').notNull(),
	category: category('category'),
	subject: text('subject'), // mode "subject"
	startedAt: timestamptz('started_at').notNull().defaultNow(),
	deadlineAt: timestamptz('deadline_at'), // exam time limit
	passPercent: integer('pass_percent'), // exam only, copied from exam_configs when it starts
	finishedAt: timestamptz('finished_at'),
	score: integer('score') // percent 0–100 over graded items (paper items don't count)
});

/** One row per question of an attempt, created when the attempt starts (order and options fixed). */
export const attemptAnswers = appTable(
	'attempt_answers',
	{
		id: id(),
		attemptId: uuid('attempt_id')
			.notNull()
			.references(() => attempts.id, { onDelete: 'cascade' }),
		position: integer('position').notNull(), // 0-based order in the attempt
		questionId: uuid('question_id').references(() => questions.id), // null for engine-generated items
		itemKey: text('item_key').notNull(), // "q:<uuid>" or e.g. "vessel:trawling:bow:night"
		item: jsonb('item').$type<QuizItem>().notNull(), // snapshot as shown (shuffled options, answer)
		selectedIndex: integer('selected_index'),
		enteredValue: numeric('entered_value'),
		isCorrect: boolean('is_correct'), // null until answered, and always for "paper" questions
		answeredAt: timestamptz('answered_at')
	},
	(t) => [uniqueIndex('attempt_answers_attempt_position').on(t.attemptId, t.position)]
);

/** Spaced repetition state per user and item (fields mirror ts-fsrs Card). */
export const reviewCards = appTable(
	'review_cards',
	{
		userId: uuid('user_id')
			.notNull()
			.references(() => profiles.id, { onDelete: 'cascade' }),
		itemKey: text('item_key').notNull(),
		dueAt: timestamptz('due_at').notNull().defaultNow(),
		stability: real('stability').notNull().default(0),
		difficulty: real('difficulty').notNull().default(0),
		reps: integer('reps').notNull().default(0),
		lapses: integer('lapses').notNull().default(0),
		scheduledDays: integer('scheduled_days').notNull().default(0),
		learningSteps: integer('learning_steps').notNull().default(0),
		state: smallint('state').notNull().default(0), // ts-fsrs State: 0 New, 1 Learning, 2 Review, 3 Relearning
		lastReview: timestamptz('last_review')
	},
	(t) => [primaryKey({ columns: [t.userId, t.itemKey] })]
);

export type Profile = typeof profiles.$inferSelect;
export type Role = (typeof role.enumValues)[number];
export type Category = (typeof category.enumValues)[number];
export type AttemptMode = (typeof attemptMode.enumValues)[number];
export type Attempt = typeof attempts.$inferSelect;
