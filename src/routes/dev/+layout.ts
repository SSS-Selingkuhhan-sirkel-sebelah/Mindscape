import { error } from '@sveltejs/kit';

export const load = () => {
	// eslint-disable-next-line @typescript-eslint/only-throw-error
	if (!import.meta.env.DEV) throw error(404, 'Halaman tidak ditemukan');
};
