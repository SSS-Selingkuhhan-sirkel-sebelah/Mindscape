import { DEMO_30_DAYS, DEMO_TODAY } from '#lib/mock/demo.js';
import type { CheckinEntry, DailyMetric } from '#lib/types/domain.js';

class CheckinStore {
	/** Entri check-in hari ini; awalnya terisi dari data demo hari terakhir. */
	today = $state<CheckinEntry>({
		date: DEMO_TODAY,
		mood: DEMO_30_DAYS[DEMO_30_DAYS.length - 1].mood,
		energy: DEMO_30_DAYS[DEMO_30_DAYS.length - 1].energy,
		subjectiveStress: DEMO_30_DAYS[DEMO_30_DAYS.length - 1].subjectiveStress,
		sleepHours: DEMO_30_DAYS[DEMO_30_DAYS.length - 1].sleepHours,
		bedTime: '00:30',
		wakeTime: '06:00',
		tags: [...DEMO_30_DAYS[DEMO_30_DAYS.length - 1].tags],
		updatedAt: '08:15'
	});

	/** Menandai apakah pengguna sudah menyimpan ulang hari ini di sesi ini. */
	savedCountToday = $state(1);

	/** Data 30 hari dengan hari terakhir sinkron terhadap check-in hari ini. */
	days = $derived<DailyMetric[]>(
		DEMO_30_DAYS.map((d, i) =>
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
		)
	);

	last7Days = $derived<DailyMetric[]>(this.days.slice(-7));
	last14Days = $derived<DailyMetric[]>(this.days.slice(-14));

	saveToday(entry: Omit<CheckinEntry, 'date' | 'updatedAt'>) {
		const now = new Date();
		const hh = String(now.getHours()).padStart(2, '0');
		const mm = String(now.getMinutes()).padStart(2, '0');
		this.today = {
			...entry,
			date: DEMO_TODAY,
			updatedAt: `${hh}:${mm}`
		};
		this.savedCountToday += 1;
	}

	reset() {
		this.today = {
			date: DEMO_TODAY,
			mood: 3,
			energy: 3,
			subjectiveStress: 2,
			sleepHours: 7.0,
			bedTime: '23:00',
			wakeTime: '06:00',
			tags: [],
			updatedAt: ''
		};
		this.savedCountToday = 0;
	}
}

export const checkin = new CheckinStore();
