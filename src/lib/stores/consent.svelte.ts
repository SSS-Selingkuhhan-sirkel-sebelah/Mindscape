import type { ConsentState } from '#lib/types/domain.js';

const KEY = 'mindscape-consent';

const DEMO_DEFAULT: ConsentState = {
	typing: true,
	tabSwitch: true,
	idle: true,
	checkin: true
};

const ALL_OFF: ConsentState = {
	typing: false,
	tabSwitch: false,
	idle: false,
	checkin: false
};

class ConsentStore {
	state = $state<ConsentState>({ ...DEMO_DEFAULT });

	init() {
		try {
			const raw = localStorage.getItem(KEY);
			if (raw) {
				const parsed = JSON.parse(raw) as Partial<ConsentState>;
				this.state = {
					typing: Boolean(parsed.typing),
					tabSwitch: Boolean(parsed.tabSwitch),
					idle: Boolean(parsed.idle),
					checkin: Boolean(parsed.checkin)
				};
			}
		} catch {
			// Abaikan jika storage tidak terbaca.
		}
	}

	#save() {
		try {
			localStorage.setItem(KEY, JSON.stringify(this.state));
		} catch {
			// Abaikan di mode privat ketat.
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
