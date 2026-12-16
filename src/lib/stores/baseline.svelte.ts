class BaselineStore {
	/** Jumlah hari data terkumpul. Default 30 di Mode Demo; < 7 memicu status Belajar baseline. */
	activeDays = $state(30);
	dataCleared = $state(false);
	private identityKey = $state<string | null>(null);

	isLearning = $derived(this.activeDays < 7);

	syncIdentity(userId: string | null, isDemo: boolean) {
		const key = isDemo ? 'demo' : userId ? `account:${userId}` : 'guest';
		if (this.identityKey === key) return;
		this.identityKey = key;

		if (isDemo) {
			this.restoreDemo();
			return;
		}
		if (userId) {
			this.activeDays = 0;
			this.dataCleared = false;
			return;
		}
		this.restoreDemo();
	}

	clearAllData() {
		this.activeDays = 0;
		this.dataCleared = true;
	}

	restoreDemo() {
		this.activeDays = 30;
		this.dataCleared = false;
	}
}

export const baselineStatus = new BaselineStore();
