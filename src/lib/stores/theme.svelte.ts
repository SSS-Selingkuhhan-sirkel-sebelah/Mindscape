export type ThemeChoice = 'light' | 'dark' | 'system';

const KEY = 'mindscape-theme';

class ThemeStore {
	choice = $state<ThemeChoice>('system');

	init() {
		const saved = localStorage.getItem(KEY) as ThemeChoice | null;
		this.set(saved ?? 'system');
	}

	set(choice: ThemeChoice) {
		const apply = () => {
			this.choice = choice;
			localStorage.setItem(KEY, choice);
			const root = document.documentElement;
			if (choice === 'system') root.removeAttribute('data-theme');
			else root.setAttribute('data-theme', choice);
		};
		const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		// Ganti tema dengan cross-fade lembut bila didukung.
		if (document.startViewTransition && !reduce) document.startViewTransition(apply);
		else apply();
	}
}

export const theme = new ThemeStore();
