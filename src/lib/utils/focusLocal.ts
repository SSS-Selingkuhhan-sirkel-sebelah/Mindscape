import type { FocusTask } from '#lib/types/domain.js';

const TASKS_PREFIX = 'mindscape.focus.tasks.v1';
const NOTES_PREFIX = 'mindscape.focus.notes.v1';
const SCHEDULE_PREFIX = 'mindscape.focus.schedule.v1';
const STEPS_PREFIX = 'mindscape.focus.steps.v1';

function isBrowser(): boolean {
	return typeof window !== 'undefined';
}

export function localDateKey(date = new Date()): string {
	const y = date.getFullYear();
	const m = String(date.getMonth() + 1).padStart(2, '0');
	const d = String(date.getDate()).padStart(2, '0');
	return `${y}-${m}-${d}`;
}

function scope(userId: string | null): string {
	return userId || 'guest';
}

function tasksKey(userId: string | null, date = localDateKey()): string {
	return `${TASKS_PREFIX}:${scope(userId)}:${date}`;
}

function notesKey(userId: string | null, date = localDateKey()): string {
	return `${NOTES_PREFIX}:${scope(userId)}:${date}`;
}

function scheduleKey(userId: string | null, date = localDateKey()): string {
	return `${SCHEDULE_PREFIX}:${scope(userId)}:${date}`;
}

function stepsKey(userId: string | null, date = localDateKey()): string {
	return `${STEPS_PREFIX}:${scope(userId)}:${date}`;
}

export function readFocusTasks(userId: string | null): FocusTask[] | null {
	if (!isBrowser()) return null;
	try {
		const raw = localStorage.getItem(tasksKey(userId));
		if (!raw) return null;
		const parsed = JSON.parse(raw) as unknown;
		if (!Array.isArray(parsed)) return null;
		return parsed.filter(
			(item): item is FocusTask =>
				typeof item === 'object' &&
				item !== null &&
				typeof (item as FocusTask).id === 'string' &&
				typeof (item as FocusTask).title === 'string' &&
				((item as FocusTask).category === 'berat' || (item as FocusTask).category === 'ringan') &&
				typeof (item as FocusTask).done === 'boolean'
		);
	} catch {
		return null;
	}
}

export function writeFocusTasks(userId: string | null, tasks: FocusTask[]): void {
	if (!isBrowser()) return;
	try {
		localStorage.setItem(tasksKey(userId), JSON.stringify(tasks));
	} catch {
		// Abaikan bila storage penuh/diblokir.
	}
}

export function readFocusNotes(userId: string | null): string {
	if (!isBrowser()) return '';
	try {
		return localStorage.getItem(notesKey(userId)) ?? '';
	} catch {
		return '';
	}
}

export function writeFocusNotes(userId: string | null, notes: string): void {
	if (!isBrowser()) return;
	try {
		localStorage.setItem(notesKey(userId), notes);
	} catch {
		// Abaikan bila storage penuh/diblokir.
	}
}

export function readFocusSchedule(userId: string | null): string[] {
	if (!isBrowser()) return [];
	try {
		const raw = localStorage.getItem(scheduleKey(userId));
		if (!raw) return [];
		const parsed = JSON.parse(raw) as unknown;
		return Array.isArray(parsed) ? parsed.filter((t): t is string => typeof t === 'string') : [];
	} catch {
		return [];
	}
}

export function writeFocusSchedule(userId: string | null, slots: string[]): void {
	if (!isBrowser()) return;
	try {
		localStorage.setItem(scheduleKey(userId), JSON.stringify(slots));
	} catch {
		// Abaikan bila storage penuh/diblokir.
	}
}

export function readCompletedSteps(userId: string | null): string[] {
	if (!isBrowser()) return [];
	try {
		const raw = localStorage.getItem(stepsKey(userId));
		if (!raw) return [];
		const parsed = JSON.parse(raw) as unknown;
		return Array.isArray(parsed) ? parsed.filter((t): t is string => typeof t === 'string') : [];
	} catch {
		return [];
	}
}

export function writeCompletedSteps(userId: string | null, keys: string[]): void {
	if (!isBrowser()) return;
	try {
		localStorage.setItem(stepsKey(userId), JSON.stringify([...new Set(keys)]));
	} catch {
		// Abaikan bila storage penuh/diblokir.
	}
}

function clearPrefix(prefix: string, userId: string | null): void {
	const marker = `${prefix}:${scope(userId)}:`;
	for (let i = localStorage.length - 1; i >= 0; i--) {
		const key = localStorage.key(i);
		if (key?.startsWith(marker)) localStorage.removeItem(key);
	}
}

export function clearFocusLocal(userId: string | null): void {
	if (!isBrowser()) return;
	try {
		clearPrefix(TASKS_PREFIX, userId);
		clearPrefix(NOTES_PREFIX, userId);
		clearPrefix(SCHEDULE_PREFIX, userId);
		clearPrefix(STEPS_PREFIX, userId);
	} catch {
		// Abaikan.
	}
}
