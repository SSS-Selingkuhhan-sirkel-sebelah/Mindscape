export interface SessionLogEntry {
	at: string;
	event: string;
	detail?: string;
}

const KEY = 'mindscape.session_log.v1';
const MAX = 30;

export function logSession(event: string, detail?: string): void {
	if (typeof window === 'undefined') return;
	try {
		const raw = localStorage.getItem(KEY);
		const parsed = raw ? (JSON.parse(raw) as unknown) : [];
		const entries = Array.isArray(parsed)
			? parsed.filter(
					(entry): entry is SessionLogEntry =>
						typeof entry === 'object' &&
						entry !== null &&
						typeof (entry as SessionLogEntry).at === 'string' &&
						typeof (entry as SessionLogEntry).event === 'string'
				)
			: [];
		entries.push({ at: new Date().toISOString(), event, detail });
		localStorage.setItem(KEY, JSON.stringify(entries.slice(-MAX)));
		if (import.meta.env.DEV) console.debug('[session]', event, detail ?? '');
	} catch {
		// Diagnostik tidak boleh mengganggu sesi.
	}
}

export function readSessionLog(): SessionLogEntry[] {
	if (typeof window === 'undefined') return [];
	try {
		const raw = localStorage.getItem(KEY);
		const parsed = raw ? (JSON.parse(raw) as unknown) : [];
		return Array.isArray(parsed) ? (parsed as SessionLogEntry[]) : [];
	} catch {
		return [];
	}
}
