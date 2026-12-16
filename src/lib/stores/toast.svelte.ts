export type ToastTone = 'neutral' | 'teal' | 'amber';

export interface ToastItem {
	id: number;
	message: string;
	tone: ToastTone;
}

class ToastStore {
	items = $state<ToastItem[]>([]);
	#next = 1;
	#max = 3;

	push(message: string, tone: ToastTone = 'neutral', ms = 4000) {
		const id = this.#next++;
		this.items = [...this.items.slice(-(this.#max - 1)), { id, message, tone }];
		if (ms > 0) setTimeout(() => this.dismiss(id), ms);
		return id;
	}

	dismiss(id: number) {
		this.items = this.items.filter((t) => t.id !== id);
	}
}

export const toast = new ToastStore();
