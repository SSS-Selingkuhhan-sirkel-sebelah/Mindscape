class CalmModalStore {
	open = $state(false);
	initialMinutes = $state<1 | 2 | 3>(1);

	show(minutes: 1 | 2 | 3 = 1) {
		this.initialMinutes = minutes;
		this.open = true;
	}

	hide() {
		this.open = false;
	}
}

export const calmModal = new CalmModalStore();
