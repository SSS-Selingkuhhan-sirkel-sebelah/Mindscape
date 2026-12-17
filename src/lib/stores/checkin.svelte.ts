import { DEMO_30_DAYS, DEMO_TODAY } from '#lib/mock/demo.js';
import type { CheckinEntry, DailyMetric } from '#lib/types/domain.js';

type CheckinMode = 'guest' | 'demo' | 'account';

const DEMO_CHECKIN: CheckinEntry = {
	date: DEMO_TODAY,
	mood: DEMO_30_DAYS[DEMO_30_DAYS.length - 1].mood,
	energy: DEMO_30_DAYS[DEMO_30_DAYS.length - 1].energy,
	subjectiveStress: DEMO_30_DAYS[DEMO_30_DAYS.length - 1].subjectiveStress,
	sleepHours: DEMO_30_DAYS[DEMO_30_DAYS.length - 1].sleepHours,
	bedTime: '00:30',
	wakeTime: '06:00',
	tags: [...DEMO_30_DAYS[DEMO_30_DAYS.length - 1].tags],
	updatedAt: '08:15'
};

const EMPTY_CHECKIN: CheckinEntry = {
	date: DEMO_TODAY,
	mood: 3,
	energy: 3,
	subjectiveStress: 3,
	sleepHours: 7.0,
	bedTime: '23:00',
	wakeTime: '06:30',
	tags: [],
	updatedAt: ''
};

class CheckinStore {
	userId = $state<string | null>(null);
	mode = $state<CheckinMode>('guest');
	cleared = $state(false);

	/** Entri check-in hari ini; hanya data demo pada mode demo/tamu. */
	today = $state<CheckinEntry>({ ...DEMO_CHECKIN });

	savedCountToday = $state(1);

	/** Penanda check-in selesai pada sesi ini (mode demo dan tamu). Tidak dipersistenkan. */
	completedInSession = $state(false);

	markCompletedInSession() {
		this.completedInSession = true;
	}

	/** Pindah identitas wajib membuang seluruh state milik akun sebelumnya. */
	syncIdentity(userId: string | null, isDemo: boolean) {
		const mode: CheckinMode = isDemo ? 'demo' : userId ? 'account' : 'guest';
		if (this.userId === userId && this.mode === mode) return;

		this.userId = userId;
		this.mode = mode;
		this.cleared = false;
		this.today = mode === 'account' ? { ...EMPTY_CHECKIN } : { ...DEMO_CHECKIN };
		this.savedCountToday = mode === 'account' ? 0 : 1;
		this.completedInSession = false;
	}

	/** Data 30 hari dengan hari terakhir sinkron terhadap check-in hari ini. */
	days = $derived.by<DailyMetric[]>(() => {
		if (this.mode === 'account' || this.cleared) return [];
		return DEMO_30_DAYS.map((d, i) =>
			i === DEMO_30_DAYS.length - 1
				? {
						...d,
						mood: this.today.mood,
						energy: this.today.energy,
						subjectiveStress: this.today.subjectiveStress,
						sleepHours: this.today.sleepHours,
						tags: this.today.tags
					}
				: d
		);
	});

	last7Days = $derived<DailyMetric[]>(this.days.slice(-7));
	last14Days = $derived<DailyMetric[]>(this.days.slice(-14));

	saveToday(entry: Omit<CheckinEntry, 'date' | 'updatedAt'>) {
		// Akun server-backed tidak boleh menerima nilai demo dari store lokal.
		if (this.mode === 'account') return;

		const now = new Date();
		const hh = String(now.getHours()).padStart(2, '0');
		const mm = String(now.getMinutes()).padStart(2, '0');
		this.today = {
			...entry,
			date: DEMO_TODAY,
			updatedAt: `${hh}:${mm}`
		};
		this.cleared = false;
		this.savedCountToday += 1;
	}

	reset() {
		this.today = { ...EMPTY_CHECKIN };
		this.cleared = true;
		this.savedCountToday = 0;
		this.completedInSession = false;
	}
}

export const checkin = new CheckinStore();
