export type ThemeChoice = 'light' | 'dark' | 'system';

const KEY = 'mindscape-theme-v2';
const LEGACY_KEY = 'mindscape-theme';

function isThemeChoice(value: string | null): value is ThemeChoice {
	return value === 'light' || value === 'dark' || value === 'system';
}

class ThemeStore {
	choice = $state<ThemeChoice>('light');

	private applyDom(choice: ThemeChoice) {
		this.choice = choice;
		document.documentElement.setAttribute('data-theme', choice);
	}

	init() {
		try {
			// Bersihkan kunci lama agar default awal selalu light mode mengikuti desain Stitch.
			localStorage.removeItem(LEGACY_KEY);
			const saved = localStorage.getItem(KEY);
			this.applyDom(isThemeChoice(saved) ? saved : 'light');
		} catch {
			this.applyDom('light');
		}
	}

	set(choice: ThemeChoice) {
		const apply = () => {
			this.applyDom(choice);
			try {
				localStorage.setItem(KEY, choice);
			} catch {
				// Abaikan jika penyimpanan browser tidak tersedia.
			}
		};
		const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		// Ganti tema dengan cross-fade lembut bila didukung.
		if (document.startViewTransition && !reduce) document.startViewTransition(apply);
		else apply();
	}
}

export const theme = new ThemeStore();
