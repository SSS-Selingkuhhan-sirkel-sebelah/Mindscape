import {
	acknowledgeSafetyEvent,
	fetchSafetyStatus,
	triggerSafetyHelp,
	type SafetyStatusData
} from '#lib/api/coach.js';

class SafetyStore {
	status = $state<SafetyStatusData | null>(null);
	loading = $state(false);
	acknowledging = $state(false);

	active = $derived(Boolean(this.status?.active));
	pausedQuests = $derived(Boolean(this.status?.pausedQuests || this.status?.active));
	eventId = $derived(this.status?.eventId ?? null);

	setStatus(next: SafetyStatusData | null) {
		this.status = next;
	}

	async refresh(signal?: AbortSignal): Promise<SafetyStatusData | null> {
		this.loading = true;
		try {
			const res = await fetchSafetyStatus(signal);
			this.status = res;
			return res;
		} catch {
			return null;
		} finally {
			this.loading = false;
		}
	}

	async triggerManualHelp(): Promise<SafetyStatusData | null> {
		try {
			const res = await triggerSafetyHelp('manual_button');
			this.status = res;
			return res;
		} catch {
			return null;
		}
	}

	async acknowledge(): Promise<boolean> {
		const id = this.status?.eventId;
		if (!id) {
			if (this.status) {
				this.status = { ...this.status, active: false, pausedQuests: false };
			}
			return true;
		}
		this.acknowledging = true;
		try {
			await acknowledgeSafetyEvent(id);
			this.status = this.status
				? { ...this.status, active: false, pausedQuests: false, eventId: null }
				: null;
			return true;
		} catch {
			return false;
		} finally {
			this.acknowledging = false;
		}
	}
}

export const safetyStore = new SafetyStore();
