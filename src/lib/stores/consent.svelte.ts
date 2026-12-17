import { fetchConsents, updateConsents, type ConsentSignalKey } from '#lib/api/coach.js';
import type { ConsentState } from '#lib/types/domain.js';
import { sessionStorageKey } from '#lib/utils/session.js';

const KEY = 'mindscape-consent';

const DEMO_DEFAULT: ConsentState = {
	typing: true,
	tabSwitch: true,
	idle: true,
	scroll: true,
	checkin: true,
	coachLlm: true,
	focusNotes: true
};

const ALL_OFF: ConsentState = {
	typing: false,
	tabSwitch: false,
	idle: false,
	scroll: false,
	checkin: false,
	coachLlm: false,
	focusNotes: false
};

export const CONSENT_KEY_TO_API: Record<keyof ConsentState, ConsentSignalKey> = {
	typing: 'typing_dynamics',
	tabSwitch: 'tab_activity',
	idle: 'idle_activity',
	scroll: 'scroll_activity',
	checkin: 'checkin_data',
	coachLlm: 'coach_llm',
	focusNotes: 'focus_notes'
};

export function toApiConsentSignals(
	state: Partial<ConsentState>
): Partial<Record<ConsentSignalKey, boolean>> {
	const out: Partial<Record<ConsentSignalKey, boolean>> = {};
	for (const [k, v] of Object.entries(state) as Array<[keyof ConsentState, boolean | undefined]>) {
		if (typeof v === 'boolean' && k in CONSENT_KEY_TO_API) {
			out[CONSENT_KEY_TO_API[k]] = v;
		}
	}
	return out;
}

function normalizeConsent(parsed: Partial<ConsentState>, fallback: boolean): ConsentState {
	return {
		typing: parsed.typing ?? fallback,
		tabSwitch: parsed.tabSwitch ?? fallback,
		idle: parsed.idle ?? fallback,
		scroll: parsed.scroll ?? fallback,
		checkin: parsed.checkin ?? fallback,
		coachLlm: parsed.coachLlm ?? fallback,
		focusNotes: parsed.focusNotes ?? fallback
	};
}

class ConsentStore {
	state = $state<ConsentState>({ ...DEMO_DEFAULT });
	syncedFromServer = $state(false);
	loading = $state(false);
	private identityKey = $state<string | null>(null);
	private scopeKey = KEY;
	private versions: Partial<Record<keyof ConsentState, number>> = {};

	init() {
		this.scopeKey = KEY;
		const stored = this.#read(KEY);
		if (stored) this.state = stored;
	}

	syncIdentity(userId: string | null, isDemo: boolean) {
		const key = sessionStorageKey(KEY, userId, isDemo);
		if (this.identityKey === key) return;
		this.identityKey = key;
		this.scopeKey = key;
		this.syncedFromServer = false;

		const stored = this.#read(key);
		if (stored) {
			this.state = stored;
		} else if (userId && !isDemo) {
			// Akun baru: jangan warisi izin demo. Privasi default = semua mati.
			this.state = { ...ALL_OFF };
		} else {
			this.state = { ...DEMO_DEFAULT };
		}
		this.#save();
	}

	#read(key: string): ConsentState | null {
		try {
			const raw = localStorage.getItem(key);
			if (!raw) return null;
			return normalizeConsent(JSON.parse(raw) as Partial<ConsentState>, false);
		} catch {
			return null;
		}
	}

	#save() {
		try {
			localStorage.setItem(this.scopeKey, JSON.stringify(this.state));
		} catch {
			// Abaikan di mode privat ketat.
		}
	}

	applyFromApiMap(map: Partial<Record<ConsentSignalKey, boolean>>) {
		this.state = {
			typing: Boolean(map.typing_dynamics),
			tabSwitch: Boolean(map.tab_activity),
			idle: Boolean(map.idle_activity),
			scroll: Boolean(map.scroll_activity),
			checkin: Boolean(map.checkin_data),
			coachLlm: Boolean(map.coach_llm),
			focusNotes: Boolean(map.focus_notes)
		};
		this.syncedFromServer = true;
		this.#save();
	}

	async syncFromApi(): Promise<ConsentState | null> {
		this.loading = true;
		try {
			const res = await fetchConsents();
			this.applyFromApiMap(res.map);
			return this.state;
		} catch {
			return null;
		} finally {
			this.loading = false;
		}
	}

	async saveKeyToApi(key: keyof ConsentState, value: boolean): Promise<boolean> {
		const prev = this.state[key];
		const version = (this.versions[key] ?? 0) + 1;
		this.versions[key] = version;
		this.setKey(key, value);
		try {
			const res = await updateConsents({ [CONSENT_KEY_TO_API[key]]: value });
			if (this.versions[key] === version) this.applyFromApiMap(res.map);
			return true;
		} catch {
			if (this.versions[key] === version) this.setKey(key, prev);
			return false;
		}
	}

	async saveAllToApi(next: ConsentState): Promise<boolean> {
		this.setAll(next);
		try {
			const res = await updateConsents(toApiConsentSignals(next));
			this.applyFromApiMap(res.map);
			return true;
		} catch {
			return false;
		}
	}

	setKey(key: keyof ConsentState, value: boolean) {
		this.state[key] = value;
		this.#save();
	}

	setAll(next: ConsentState) {
		this.state = { ...next };
		this.#save();
	}

	disableAll() {
		this.setAll(ALL_OFF);
	}

	enableDemo() {
		this.setAll(DEMO_DEFAULT);
	}
}

export const consent = new ConsentStore();
