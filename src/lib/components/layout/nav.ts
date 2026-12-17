import {
	LayoutGrid,
	Timer,
	CalendarCheck2,
	Fingerprint,
	TrendingUp,
	MessageCircle,
	Shield,
	BarChart3
} from '@lucide/svelte';
import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { auth } from '#lib/stores/auth.svelte.js';
import { toast } from '#lib/stores/toast.svelte.js';
import type { IconComponent } from '#lib/types/ui.js';
import type { RouteId } from '$app/types';

export interface NavItem {
	href: RouteId;
	label: string;
	shortLabel?: string;
	icon: IconComponent;
	match?: (pathname: string) => boolean;
}

export const DESKTOP_NAV: NavItem[] = [
	{ href: '/app', label: 'Ringkasan', icon: LayoutGrid, match: (p) => p === '/app' },
	{ href: '/app/focus', label: 'Focus Room', icon: Timer },
	{ href: '/app/checkin', label: 'Check-in Harian', icon: CalendarCheck2 },
	{ href: '/app/focus-dna', label: 'Focus DNA', icon: Fingerprint },
	{ href: '/app/prediksi', label: 'Prediksi 7 Hari', icon: TrendingUp },
	{ href: '/app/coach', label: 'Coach AI', icon: MessageCircle },
	{ href: '/app/privasi', label: 'Pusat Privasi', icon: Shield }
];

export const MOBILE_NAV: NavItem[] = [
	{ href: '/app', label: 'Ringkasan', icon: LayoutGrid, match: (p) => p === '/app' },
	{ href: '/app/focus', label: 'Focus', icon: Timer },
	{ href: '/app/checkin', label: 'Check-in', icon: CalendarCheck2 },
	{
		href: '/app/focus-dna',
		label: 'Analitik',
		icon: BarChart3,
		match: (p) => p.startsWith('/app/focus-dna') || p.startsWith('/app/prediksi')
	},
	{ href: '/app/coach', label: 'Coach', icon: MessageCircle }
];

export function isNavActive(item: NavItem, pathname: string): boolean {
	if (item.match) return item.match(pathname);
	return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function getPageTitle(pathname: string): string {
	if (pathname === '/app') return 'Ringkasan';
	if (pathname.startsWith('/app/focus-dna')) return 'Focus DNA';
	if (pathname.startsWith('/app/focus')) return 'Focus Room';
	if (pathname.startsWith('/app/checkin')) return 'Check-in Harian';
	if (pathname.startsWith('/app/prediksi')) return 'Prediksi 7 Hari';
	if (pathname.startsWith('/app/coach')) return 'Coach AI';
	if (pathname.startsWith('/app/privasi')) return 'Pusat Privasi';
	return 'Mindscape';
}

/** Keluar dari sesi aktif, tampilkan notifikasi, lalu arahkan ke halaman masuk. */
export async function logoutSession(): Promise<boolean> {
	try {
		await auth.logout();
		toast.push('Kamu sudah keluar dari sesi.', 'neutral');
		await goto(resolve('/masuk'));
		return true;
	} catch {
		toast.push('Gagal keluar dari sesi. Coba lagi sebentar.', 'amber');
		return false;
	}
}
