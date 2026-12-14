class BaselineStore {
	/** Jumlah hari data terkumpul. Default 30 di Mode Demo; < 7 memicu status Belajar baseline. */
	activeDays = $state(30);
	dataCleared = $state(false);

	isLearning = $derived(this.activeDays < 7);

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
