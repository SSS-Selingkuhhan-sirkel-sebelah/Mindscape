<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import {
		Check,
		Clock,
		GripVertical,
		Lock,
		Maximize2,
		RefreshCw,
		Minus,
		Moon,
		RotateCcw,
		Sun
	} from '@lucide/svelte';
	import { slide } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import AccentText from '#lib/components/ui/AccentText.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import MoodSelector from '#lib/components/ui/MoodSelector.svelte';
	import TagChip from '#lib/components/ui/TagChip.svelte';
	import { isApiError } from '#lib/api/client.js';
	import {
		fetchActivityTags,
		fetchCheckins,
		recomputeInsights,
		upsertCheckin,
		type ActivityTagItem,
		type ApiCheckinItem
	} from '#lib/api/mindscape.js';
	import {
		CHECKIN_TAGS,
		DEMO_TODAY,
		formatIndonesianDate,
		formatShortDate
	} from '#lib/mock/demo.js';
	import { auth } from '#lib/stores/auth.svelte.js';
	import { consent } from '#lib/stores/consent.svelte.js';
	import { checkin } from '#lib/stores/checkin.svelte.js';
	import { safetyStore } from '#lib/stores/safety.svelte.js';
	import { workspace } from '#lib/stores/workspace.svelte.js';
	import { toast } from '#lib/stores/toast.svelte.js';
	import { evaluateCheckinPoints, tierLabel } from '#lib/utils/pointSystem.js';
	import { formatNumber } from '#lib/utils/format.js';
	import { DURATION, motionSafe } from '#lib/utils/motion.js';
	import { reveal } from '#lib/utils/reveal.js';

	interface HistoryDay {
		date: string;
		label: string;
		mood: number;
		energy: number;
		subjectiveStress: number;
		sleepHours: number;
		tags: string[];
		note?: string;
	}

	const FALLBACK_TAGS: ActivityTagItem[] = CHECKIN_TAGS.map((label) => ({
		code: label,
		label,
		category: 'umum'
	}));

	function getLocalTodayIso(): string {
		const now = new Date();
		const y = now.getFullYear();
		const m = String(now.getMonth() + 1).padStart(2, '0');
		const d = String(now.getDate()).padStart(2, '0');
		return `${y}-${m}-${d}`;
	}

	function formatTimeHHMM(isoTimestamp?: string | null): string | null {
		if (!isoTimestamp) return null;
		const dt = new Date(isoTimestamp);
		if (Number.isNaN(dt.getTime())) return null;
		const hh = String(dt.getHours()).padStart(2, '0');
		const mm = String(dt.getMinutes()).padStart(2, '0');
		return `${hh}:${mm}`;
	}

	function deriveBedTimeFromSleep(hours: number, currentWake: string): string {
		const wakeMin = parseTimeMinutes(currentWake) ?? 6 * 60;
		const sleepMin = Math.round(Math.max(1, Math.min(18, hours)) * 60);
		let bedMin = (wakeMin - sleepMin) % (24 * 60);
		if (bedMin < 0) bedMin += 24 * 60;
		const bh = String(Math.floor(bedMin / 60)).padStart(2, '0');
		const bm = String(bedMin % 60).padStart(2, '0');
		return `${bh}:${bm}`;
	}

	function mapApiCheckinToDay(item: ApiCheckinItem): HistoryDay {
		return {
			date: item.checkin_date,
			label: formatShortDate(item.checkin_date),
			mood: Math.min(5, Math.max(1, Math.round(item.mood))),
			energy: item.energy != null ? Math.min(5, Math.max(1, Math.round(item.energy))) : 3,
			subjectiveStress:
				item.stress_self != null ? Math.min(5, Math.max(1, Math.round(item.stress_self))) : 3,
			sleepHours: item.sleep_hours != null ? Number(item.sleep_hours) : 7.0,
			tags: Array.isArray(item.tags) ? item.tags : [],
			note: item.note ?? undefined
		};
	}

	const isPersonalMode = $derived(auth.isPersonalAccount);
	const isDemoMode = $derived(auth.isDemoAccount);
	const isGuestMode = $derived(auth.isGuest);

	let mood = $state<number>(0);
	let energy = $state<number>(3);
	let subjectiveStress = $state<number>(3);
	let stressSlider = $state<number>(3);
	let draggingStress = $state(false);
	let bedTime = $state<string>('23:00');
	let wakeTime = $state<string>('06:30');
	let selectedTags = $state<string[]>([]);
	let note = $state<string>('');
	let formIdentity = $state<string | null>(null);
	let showNoteField = $state(false);
	let saving = $state(false);
	let updatedInSession = $state(false);
	let rippleKey = $state(0);
	let errorMsg = $state<string | undefined>(undefined);
	let inspectedIdx = $state<number>(6);

	let activityTags = $state<ActivityTagItem[]>(FALLBACK_TAGS);
	let usingServerTags = $state(false);
	let serverHistory = $state<HistoryDay[] | null>(null);
	let serverTodayIso = $state<string>(getLocalTodayIso());
	let serverUpdatedLabel = $state<string | null>(null);
	let loadingRemote = $state(false);
	let consentBlocked = $state(false);
	let consentMessage = $state<string | null>(null);
	let historyError = $state<string | null>(null);

	// Form hanya boleh diisi setelah identitas final. Mencegah nilai demo terkirim ke akun asli.
	$effect(() => {
		const key = `${auth.sessionMode}:${auth.user?.id ?? 'anon'}`;
		if (formIdentity === key) return;
		formIdentity = key;

		serverHistory = null;
		serverUpdatedLabel = null;
		updatedInSession = false;
		note = '';

		if (auth.sessionMode === 'account') {
			mood = 0;
			energy = 3;
			subjectiveStress = 3;
			stressSlider = 3;
			bedTime = '23:00';
			wakeTime = '06:30';
			selectedTags = [];
			return;
		}

		if (auth.sessionMode === 'demo' || auth.sessionMode === 'guest') {
			mood = checkin.today.mood;
			energy = checkin.today.energy;
			subjectiveStress = checkin.today.subjectiveStress;
			stressSlider = checkin.today.subjectiveStress;
			bedTime = checkin.today.bedTime ?? '00:30';
			wakeTime = checkin.today.wakeTime ?? '06:00';
			selectedTags = [...checkin.today.tags];
		}
	});

	const tagLabelMap = $derived(new Map(activityTags.map((t) => [t.code, t.label])));
	function getTagLabel(codeOrLabel: string): string {
		return tagLabelMap.get(codeOrLabel) ?? codeOrLabel;
	}

	// Akun pribadi (bukan demo) hanya menampilkan riwayat servernya sendiri — tidak pernah dicampur riwayat Rani.
	const displayHistory = $derived<HistoryDay[]>(
		isPersonalMode || isDemoMode ? (serverHistory ?? []) : checkin.last7Days
	);
	const latestDay = $derived<HistoryDay>(
		displayHistory[displayHistory.length - 1] ?? {
			date: isGuestMode ? DEMO_TODAY : serverTodayIso,
			label: formatShortDate(isGuestMode ? DEMO_TODAY : serverTodayIso),
			mood,
			energy,
			subjectiveStress,
			sleepHours: 7.0,
			tags: selectedTags
		}
	);
	const displayDateLabel = $derived(
		formatIndonesianDate(isGuestMode ? DEMO_TODAY : serverTodayIso)
	);
	const updatedTimeBadge = $derived(
		isPersonalMode || isDemoMode ? serverUpdatedLabel : checkin.today.updatedAt
	);

	async function refreshServerHistory(syncTodayForm = false): Promise<void> {
		const expectedUserId = auth.user?.id ?? null;
		let res: Awaited<ReturnType<typeof fetchCheckins>>;
		try {
			res = await fetchCheckins();
			historyError = null;
		} catch (err) {
			if ((auth.user?.id ?? null) !== expectedUserId) return;
			historyError = isApiError(err) ? err.message : 'Gagal memuat riwayat check-in. Coba lagi.';
			return;
		}
		if ((auth.user?.id ?? null) !== expectedUserId) return;
		const todayIso = res.to || getLocalTodayIso();
		serverTodayIso = todayIso;

		const sorted = [...res.checkins].sort((a, b) => a.checkin_date.localeCompare(b.checkin_date));
		const mapped = sorted.slice(-7).map(mapApiCheckinToDay);
		serverHistory = mapped;
		inspectedIdx = Math.max(0, mapped.length - 1);

		const todayItem = sorted.find((c) => c.checkin_date === todayIso);
		if (todayItem && syncTodayForm) {
			mood = Math.min(5, Math.max(1, Math.round(todayItem.mood)));
			if (todayItem.energy != null) {
				energy = Math.min(5, Math.max(1, Math.round(todayItem.energy)));
			}
			if (todayItem.stress_self != null) {
				const st = Math.min(5, Math.max(1, Math.round(todayItem.stress_self)));
				subjectiveStress = st;
				stressSlider = st;
			}
			if (todayItem.sleep_hours != null && Number.isFinite(todayItem.sleep_hours)) {
				bedTime = deriveBedTimeFromSleep(todayItem.sleep_hours, wakeTime);
			}
			note = todayItem.note ?? '';
			selectedTags = Array.isArray(todayItem.tags) ? [...todayItem.tags] : [];
			updatedInSession = true;
			serverUpdatedLabel = formatTimeHHMM(todayItem.updated_at || todayItem.created_at);
			checkin.saveToday({
				mood,
				energy,
				subjectiveStress,
				sleepHours: todayItem.sleep_hours ?? sleepCalc.hours,
				bedTime,
				wakeTime,
				tags: [...selectedTags]
			});
		} else if (!todayItem && syncTodayForm && usingServerTags) {
			const validCodes = new Set(activityTags.map((t) => t.code));
			selectedTags = selectedTags.filter((t) => validCodes.has(t));
			updatedInSession = false;
			serverUpdatedLabel = null;
		}
	}

	async function hydrateAndLoad() {
		await auth.hydrate();
		if (!auth.isAuthenticated) return;
		const expectedUserId = auth.user?.id ?? null;

		loadingRemote = true;
		consentBlocked = false;
		consentMessage = null;
		historyError = null;

		const [tagsRes, checkinsRes] = await Promise.allSettled([fetchActivityTags(), fetchCheckins()]);

		if (tagsRes.status === 'fulfilled' && tagsRes.value.length > 0) {
			activityTags = tagsRes.value;
			usingServerTags = true;
			const validCodes = new Set(tagsRes.value.map((t) => t.code));
			const labelToCode = new Map(tagsRes.value.map((t) => [t.label.toLowerCase(), t.code]));
			selectedTags = selectedTags
				.map((t) => (validCodes.has(t) ? t : labelToCode.get(t.toLowerCase())))
				.filter((t): t is string => Boolean(t));
		}

		if ((auth.user?.id ?? null) !== expectedUserId) {
			loadingRemote = false;
			return;
		}

		if (checkinsRes.status === 'fulfilled') {
			const res = checkinsRes.value;
			const todayIso = res.to || getLocalTodayIso();
			serverTodayIso = todayIso;

			const sorted = [...res.checkins].sort((a, b) => a.checkin_date.localeCompare(b.checkin_date));
			const mapped = sorted.slice(-7).map(mapApiCheckinToDay);
			serverHistory = mapped;
			inspectedIdx = Math.max(0, mapped.length - 1);

			const todayItem = sorted.find((c) => c.checkin_date === todayIso);
			if (todayItem) {
				mood = Math.min(5, Math.max(1, Math.round(todayItem.mood)));
				if (todayItem.energy != null) {
					energy = Math.min(5, Math.max(1, Math.round(todayItem.energy)));
				}
				if (todayItem.stress_self != null) {
					const st = Math.min(5, Math.max(1, Math.round(todayItem.stress_self)));
					subjectiveStress = st;
					stressSlider = st;
				}
				if (todayItem.sleep_hours != null && Number.isFinite(todayItem.sleep_hours)) {
					bedTime = deriveBedTimeFromSleep(todayItem.sleep_hours, wakeTime);
				}
				note = todayItem.note ?? '';
				selectedTags = Array.isArray(todayItem.tags) ? [...todayItem.tags] : [];
				updatedInSession = true;
				serverUpdatedLabel = formatTimeHHMM(todayItem.updated_at || todayItem.created_at);
				checkin.saveToday({
					mood,
					energy,
					subjectiveStress,
					sleepHours: todayItem.sleep_hours ?? sleepCalc.hours,
					bedTime,
					wakeTime,
					tags: [...selectedTags]
				});
			} else if (usingServerTags) {
				const validCodes = new Set(activityTags.map((t) => t.code));
				selectedTags = selectedTags.filter((t) => validCodes.has(t));
				updatedInSession = false;
				serverUpdatedLabel = null;
			}
		} else if (
			isApiError(checkinsRes.reason) &&
			checkinsRes.reason.status === 403 &&
			(checkinsRes.reason.code === 'CONSENT_REQUIRED' ||
				checkinsRes.reason.details?.signal === 'checkin_data')
		) {
			consentBlocked = true;
			consentMessage = checkinsRes.reason.message;
		} else {
			historyError = isApiError(checkinsRes.reason)
				? checkinsRes.reason.message
				: 'Gagal memuat riwayat check-in. Coba lagi.';
		}

		loadingRemote = false;
	}

	onMount(() => {
		void hydrateAndLoad();
	});

	// State floating window "Riwayat 7 Hari Terakhir" (bisa digeser ke mana saja & di-minimize)
	let winEl: HTMLElement | undefined = $state();
	let winMinimized = $state(true);
	let winDragging = $state(false);
	let winPos = $state<{ x: number; y: number } | null>(null);
	let winDragOffset = { x: 0, y: 0 };

	function clampWindowPosition() {
		if (!winEl || !winPos) return;
		const rect = winEl.getBoundingClientRect();
		const margin = 8;
		const maxX = Math.max(margin, window.innerWidth - rect.width - margin);
		const maxY = Math.max(margin, window.innerHeight - rect.height - margin);
		winPos = {
			x: Math.min(maxX, Math.max(margin, winPos.x)),
			y: Math.min(maxY, Math.max(margin, winPos.y))
		};
	}

	function startWindowDrag(e: PointerEvent) {
		if (e.button !== 0 && e.pointerType === 'mouse') return;
		if ((e.target as HTMLElement | null)?.closest('button')) return;
		if (!winEl) return;
		const rect = winEl.getBoundingClientRect();
		winPos = { x: rect.left, y: rect.top };
		winDragOffset = { x: e.clientX - rect.left, y: e.clientY - rect.top };
		winDragging = true;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	}

	function moveWindowDrag(e: PointerEvent) {
		if (!winDragging || !winEl) return;
		const rect = winEl.getBoundingClientRect();
		const margin = 8;
		const maxX = Math.max(margin, window.innerWidth - rect.width - margin);
		const maxY = Math.max(margin, window.innerHeight - rect.height - margin);
		winPos = {
			x: Math.min(maxX, Math.max(margin, e.clientX - winDragOffset.x)),
			y: Math.min(maxY, Math.max(margin, e.clientY - winDragOffset.y))
		};
	}

	function endWindowDrag(e: PointerEvent) {
		if (!winDragging) return;
		winDragging = false;
		try {
			(e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
		} catch {
			// Abaikan jika pointer sudah dilepas
		}
	}

	function toggleWindowMinimize() {
		winMinimized = !winMinimized;
		requestAnimationFrame(clampWindowPosition);
	}

	function resetWindowPosition() {
		winPos = null;
	}

	// Efek "Air Tenang": aura warna super lembut yang bergeser sesuai mood (1=hangat amber → 5=sejuk teal)
	const ambientMoodBg = $derived.by(() => {
		if (mood <= 1)
			return 'radial-gradient(60% 50% at 50% 0%, rgba(217, 119, 6, 0.12), transparent 72%)';
		if (mood === 2)
			return 'radial-gradient(60% 50% at 50% 0%, rgba(217, 119, 6, 0.08), transparent 72%)';
		if (mood === 3)
			return 'radial-gradient(60% 50% at 50% 0%, rgba(2, 132, 199, 0.08), transparent 72%)';
		if (mood === 4)
			return 'radial-gradient(60% 50% at 50% 0%, rgba(2, 132, 199, 0.13), transparent 72%)';
		return 'radial-gradient(60% 50% at 50% 0%, rgba(20, 184, 166, 0.15), transparent 72%)';
	});

	const moodLabels = ['Berat', 'Kurang', 'Biasa', 'Cukup', 'Baik'];
	const energyLabels = ['Sangat rendah', 'Rendah', 'Sedang', 'Baik', 'Penuh'];
	const stressLevels = [
		{ value: 1, label: '1 · Tenang', short: 'Tenang' },
		{ value: 2, label: '2 · Ringan', short: 'Ringan' },
		{ value: 3, label: '3 · Sedang', short: 'Sedang' },
		{ value: 4, label: '4 · Tinggi', short: 'Tinggi' },
		{ value: 5, label: '5 · Tertekan', short: 'Tertekan' }
	];

	const stressPct = $derived(((stressSlider - 1) / 4) * 100);
	const currentStress = $derived(stressLevels[subjectiveStress - 1] ?? stressLevels[2]);
	const stressTone = $derived.by(() => {
		if (stressSlider > 4 || subjectiveStress >= 5) {
			return { text: 'text-danger-ink', fill: 'bg-danger', accent: 'var(--danger)' };
		}
		if (subjectiveStress >= 4) {
			return { text: 'text-amber-ink', fill: 'bg-amber', accent: 'var(--amber)' };
		}
		if (subjectiveStress <= 2) {
			return { text: 'text-teal', fill: 'bg-teal', accent: 'var(--teal)' };
		}
		return { text: 'text-ocean', fill: 'bg-ocean', accent: 'var(--ocean)' };
	});

	function handleStressInput(e: Event) {
		const raw = Number((e.currentTarget as HTMLInputElement).value);
		stressSlider = raw;
		subjectiveStress = Math.min(5, Math.max(1, Math.round(raw)));
	}

	function snapStress() {
		draggingStress = false;
		stressSlider = subjectiveStress;
	}

	function setStressStep(val: number) {
		draggingStress = false;
		subjectiveStress = val;
		stressSlider = val;
	}

	function handleStressKeydown(e: KeyboardEvent) {
		if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
			e.preventDefault();
			setStressStep(Math.min(5, subjectiveStress + 1));
		} else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
			e.preventDefault();
			setStressStep(Math.max(1, subjectiveStress - 1));
		} else if (e.key === 'Home') {
			e.preventDefault();
			setStressStep(1);
		} else if (e.key === 'End') {
			e.preventDefault();
			setStressStep(5);
		}
	}

	const DAY_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
	function shortWeekday(iso: string): string {
		const [y, m, d] = iso.split('-').map(Number);
		return DAY_SHORT[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
	}

	function moodDotColor(val: number): string {
		if (val >= 4) return 'bg-teal';
		if (val === 3) return 'bg-ocean';
		return 'bg-amber';
	}

	function parseTimeMinutes(hhmm: string): number | null {
		const match = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
		if (!match) return null;
		const h = Number(match[1]);
		const m = Number(match[2]);
		if (h < 0 || h > 23 || m < 0 || m > 59) return null;
		return h * 60 + m;
	}

	// Hitung durasi tidur otomatis dari jam tidur dan jam bangun (mendukung lintas tengah malam)
	const sleepCalc = $derived.by(() => {
		const bed = parseTimeMinutes(bedTime);
		const wake = parseTimeMinutes(wakeTime);
		if (bed === null || wake === null) {
			return { valid: false, hours: 0, label: 'Isi jam tidur & bangun' };
		}
		let diffMin = wake - bed;
		if (diffMin <= 0) diffMin += 24 * 60;
		diffMin = Math.max(60, Math.min(18 * 60, diffMin));

		const h = Math.floor(diffMin / 60);
		const m = diffMin % 60;
		const hours = Math.round((diffMin / 60) * 10) / 10;
		const label = m === 0 ? `${h} jam` : `${h} jam ${m} mnt`;

		return { valid: true, hours, label };
	});

	const checkinPointPreview = $derived(
		evaluateCheckinPoints({
			filled: true,
			mood: mood || 3,
			energy,
			subjectiveStress,
			sleepHours: sleepCalc.valid ? sleepCalc.hours : 7.0,
			tags: selectedTags
		})
	);
	const previewStressIdx = $derived(
		Math.round((checkinPointPreview.stressPoints / checkinPointPreview.maxPoints) * 100)
	);
	const previewFocusIdx = $derived(
		Math.round((checkinPointPreview.focusPoints / checkinPointPreview.maxPoints) * 100)
	);

	let enablingCheckinConsent = $state(false);
	async function handleEnableCheckinConsent() {
		if (enablingCheckinConsent) return;
		enablingCheckinConsent = true;
		const ok = await consent.saveKeyToApi('checkin', true);
		enablingCheckinConsent = false;
		if (ok) {
			consentBlocked = false;
			consentMessage = '';
			toast.push('Izin data check-in diaktifkan.', 'teal');
			await refreshServerHistory(true);
		} else {
			toast.push('Gagal mengaktifkan izin check-in. Coba dari Pusat Privasi.', 'amber');
		}
	}

	function toggleTag(tag: string) {
		if (selectedTags.includes(tag)) {
			selectedTags = selectedTags.filter((t) => t !== tag);
		} else {
			selectedTags = [...selectedTags, tag];
		}
	}

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		if (auth.isResolving) {
			errorMsg = 'Tunggu sebentar, sesi akunmu sedang dipulihkan.';
			return;
		}
		if (auth.isPersonalAccount && loadingRemote) {
			errorMsg = 'Tunggu sebentar, data akunmu sedang dimuat.';
			return;
		}
		if (!mood) {
			errorMsg = 'Pilih suasana hatimu terlebih dahulu.';
			return;
		}
		if (!sleepCalc.valid) {
			errorMsg = 'Lengkapi jam tidur dan jam bangun terlebih dahulu.';
			return;
		}
		errorMsg = undefined;
		saving = true;

		if (auth.isAuthenticated) {
			try {
				const validSet = new Set(activityTags.map((t) => t.code));
				const selectedTagCodes = usingServerTags
					? selectedTags.filter((t) => validSet.has(t))
					: [...selectedTags];

				const res = await upsertCheckin({
					mood,
					energy,
					stress_self: subjectiveStress,
					sleep_hours: sleepCalc.hours,
					note: note.trim() ? note.trim() : undefined,
					tags: selectedTagCodes
				});

				checkin.saveToday({
					mood,
					energy,
					subjectiveStress,
					sleepHours: sleepCalc.hours,
					bedTime,
					wakeTime,
					tags: [...selectedTagCodes]
				});

				if (res.safety?.active) {
					safetyStore.setStatus(res.safety);
					saving = false;
					toast.push('Kami menyiapkan ruang bantuan tenang untukmu.', 'amber');
					await goto(resolve('/bantuan'));
					return;
				}

				const normalizedSaved: ApiCheckinItem = {
					...res.checkin,
					checkin_date: res.checkin.checkin_date || serverTodayIso,
					mood: res.checkin.mood ?? mood,
					energy: res.checkin.energy ?? energy,
					stress_self: res.checkin.stress_self ?? subjectiveStress,
					sleep_hours: res.checkin.sleep_hours ?? sleepCalc.hours,
					tags: Array.isArray(res.checkin.tags) ? res.checkin.tags : selectedTagCodes
				};
				workspace.upsertLocalCheckin(normalizedSaved);
				void recomputeInsights()
					.then(() => (auth.user ? workspace.loadCore(auth.user.id, true) : undefined))
					.catch(() => undefined);

				const savedDay = mapApiCheckinToDay(normalizedSaved);

				// Perbarui riwayat 7 hari secara langsung lalu sinkronkan dari server
				const existing = serverHistory ?? [];
				const merged = [...existing.filter((d) => d.date !== savedDay.date), savedDay]
					.sort((a, b) => a.date.localeCompare(b.date))
					.slice(-7);
				serverHistory = merged;
				serverUpdatedLabel =
					formatTimeHHMM(res.checkin.updated_at || res.checkin.created_at) ||
					checkin.today.updatedAt;
				updatedInSession = true;
				rippleKey += 1;
				inspectedIdx = Math.max(0, merged.length - 1);

				try {
					await refreshServerHistory(false);
				} catch {
					// Riwayat lokal hasil simpan tetap dipertahankan bila refresh gagal sementara
				}

				toast.push(
					`Check-in tersimpan (tidur ${sleepCalc.label}) dan tren 7 hari diperbarui.`,
					'teal'
				);
			} catch (err) {
				if (
					isApiError(err) &&
					err.status === 403 &&
					(err.code === 'CONSENT_REQUIRED' || err.details?.signal === 'checkin_data')
				) {
					consentBlocked = true;
					consentMessage = err.message;
				} else {
					const msg = isApiError(err)
						? err.message
						: 'Gagal menyimpan check-in ke server. Coba lagi sebentar.';
					errorMsg = msg;
					toast.push(msg, 'amber');
				}
			} finally {
				saving = false;
			}
			return;
		}

		// Mode tamu (lokal)
		setTimeout(() => {
			checkin.saveToday({
				mood,
				energy,
				subjectiveStress,
				sleepHours: sleepCalc.hours,
				bedTime,
				wakeTime,
				tags: [...selectedTags]
			});
			saving = false;
			updatedInSession = true;
			rippleKey += 1;
			inspectedIdx = Math.max(0, displayHistory.length - 1);
			toast.push(
				`Check-in tersimpan (tidur ${sleepCalc.label}) dan tren 7 hari diperbarui.`,
				'teal'
			);
		}, 280);
	}

	// Grafik SVG interaktif 7 hari (Mood & Stres subjektif, skala 1-5)
	const W = 640;
	const H = 166;
	const PAD = { top: 18, right: 20, bottom: 26, left: 28 };
	const innerW = W - PAD.left - PAD.right;
	const innerH = H - PAD.top - PAD.bottom;

	const xPos = (i: number, len: number) =>
		len <= 1 ? PAD.left + innerW / 2 : PAD.left + (i / (len - 1)) * innerW;
	const yPos = (v: number) => PAD.top + innerH - ((v - 1) / 4) * innerH;

	const moodPoints = $derived(
		displayHistory.map((d, i) => ({
			x: xPos(i, displayHistory.length),
			y: yPos(d.mood)
		}))
	);

	const moodPath = $derived(
		moodPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
	);

	const moodAreaPath = $derived.by(() => {
		if (moodPoints.length < 2) return '';
		const first = moodPoints[0];
		const last = moodPoints[moodPoints.length - 1];
		const baseY = PAD.top + innerH;
		return `${moodPath} L ${last.x.toFixed(1)} ${baseY.toFixed(1)} L ${first.x.toFixed(1)} ${baseY.toFixed(1)} Z`;
	});

	const stressPath = $derived(
		displayHistory
			.map(
				(d, i) =>
					`${i === 0 ? 'M' : 'L'} ${xPos(i, displayHistory.length).toFixed(1)} ${yPos(d.subjectiveStress).toFixed(1)}`
			)
			.join(' ')
	);

	const safeInspectedIdx = $derived(
		displayHistory.length > 0 ? Math.min(inspectedIdx, displayHistory.length - 1) : 0
	);
	const inspectedDay = $derived(displayHistory[safeInspectedIdx] ?? null);
	const hitColWidth = $derived(displayHistory.length > 1 ? innerW / displayHistory.length : innerW);
	const chartGradId = $props.id();
</script>

<svelte:window onresize={clampWindowPosition} />

<svelte:head>
	<title>Check-in Harian · Mindscape</title>
</svelte:head>

<div class="relative mx-auto flex w-full max-w-[740px] flex-col gap-6 pb-24 sm:pb-20">
	<!-- Efek Air Tenang: lapisan aura warna halus bergeser mengikuti mood -->
	<div
		aria-hidden="true"
		class="pointer-events-none fixed inset-x-0 top-0 -z-0 h-[420px] transition-[background] duration-700 ease-out"
		style:background={ambientMoodBg}
	></div>

	<!-- Header selaras Stitch -->
	<header class="relative z-10 flex flex-wrap items-end justify-between gap-3 pt-1">
		<div>
			<p class="font-metric text-xs text-ink-3">{displayDateLabel}</p>
			<h1
				class="font-display mt-1 text-[28px] leading-[34px] font-semibold tracking-[-0.02em] text-balance text-heading sm:text-display"
			>
				Bagaimana <AccentText>kondisimu</AccentText> hari ini?
			</h1>
		</div>

		{#if updatedInSession && updatedTimeBadge}
			<span
				class="font-metric inline-flex items-center gap-1.5 rounded-full border border-teal/40 bg-teal-subtle px-3.5 py-1.5 text-xs whitespace-nowrap text-teal shadow-soft"
			>
				<Clock class="size-3.5 shrink-0" aria-hidden="true" />
				<span>Diperbarui {updatedTimeBadge}</span>
			</span>
		{:else if loadingRemote}
			<span
				class="font-metric inline-flex items-center rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs whitespace-nowrap text-ink-3 shadow-soft"
			>
				Memuat riwayat…
			</span>
		{:else}
			<span
				class="font-metric inline-flex items-center rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs whitespace-nowrap text-ink-2 shadow-soft"
			>
				<span class="sm:hidden">~30 dtk</span>
				<span class="hidden sm:inline">~30 detik · Bisa diperbarui hari ini</span>
			</span>
		{/if}
	</header>

	{#if consentBlocked}
		<!-- Strip tenang ketika consent `checkin_data` nonaktif (tetap tampilkan form di bawah) -->
		<div
			role="status"
			class="relative z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber/45 bg-amber-tint/70 px-4 py-3.5"
		>
			<div class="flex items-start gap-2.5 text-xs leading-relaxed text-amber-ink sm:text-[13px]">
				<Lock class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
				<span>
					{consentMessage ||
						'Izin data check-in sedang nonaktif. Aktifkan terlebih dahulu agar isianmu tersimpan ke server.'}
				</span>
			</div>
			<Button
				variant="deep"
				shape="pill"
				size="md"
				loading={enablingCheckinConsent}
				onclick={handleEnableCheckinConsent}
				class="px-4 text-xs"
			>
				Aktifkan izin check-in
			</Button>
		</div>
	{/if}

	<!-- Kartu Formulir Check-in Utama -->
	<form
		onsubmit={handleSubmit}
		use:reveal={{ y: 10 }}
		aria-label="Formulir check-in harian"
		class="relative z-10 flex flex-col gap-6 overflow-hidden rounded-2xl border border-border bg-surface p-5 shadow-soft sm:gap-7 sm:p-8"
	>
		{#if rippleKey > 0}
			{#key rippleKey}
				<span
					aria-hidden="true"
					class="anim-water-ripple pointer-events-none absolute top-1/2 left-1/2 size-56 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-teal/40"
				></span>
			{/key}
		{/if}
		<!-- 1. Mood hari ini (Lucide + label teks) -->
		<MoodSelector bind:value={mood} error={errorMsg} />

		<!-- 2. Baris 2 kolom: Tingkat Energi (1-5) & Jam tidur semalam (step 0,5) -->
		<div class="grid grid-cols-1 items-start gap-5 md:grid-cols-2 md:gap-6">
			<!-- Kiri: Tingkat Energi 1-5 -->
			<div class="flex flex-col gap-2">
				<div class="flex items-baseline justify-between gap-2">
					<span id="energy-label" class="text-base font-semibold text-heading">Tingkat Energi</span>
					<span class="font-metric text-xs text-ink-2">
						{energyLabels[energy - 1]} · {energy}/5
					</span>
				</div>
				<div
					role="radiogroup"
					aria-labelledby="energy-label"
					class="grid grid-cols-5 gap-1 rounded-xl border border-border bg-canvas p-1"
				>
					{#each [1, 2, 3, 4, 5] as lvl (lvl)}
						{@const active = energy === lvl}
						<button
							type="button"
							role="radio"
							aria-checked={active}
							aria-label="Energi {lvl} dari 5 ({energyLabels[lvl - 1]})"
							onclick={() => (energy = lvl)}
							class="font-metric press min-h-10 rounded-lg text-sm font-semibold transition-all duration-[var(--dur-state)] {active
								? 'border border-border bg-surface text-heading shadow-soft'
								: 'border border-transparent text-ink-2 hover:text-heading'}"
						>
							{lvl}
						</button>
					{/each}
				</div>
				<div
					class="flex items-center justify-between px-1 text-[11px] text-ink-3"
					aria-hidden="true"
				>
					<span>Rendah</span>
					<span>Sedang</span>
					<span>Penuh</span>
				</div>
			</div>

			<!-- Kanan: Jam tidur semalam (input jam tidur & jam bangun → kalkulasi otomatis) -->
			<div class="flex flex-col gap-2">
				<div class="flex items-baseline justify-between gap-2">
					<span id="sleep-label" class="text-base font-semibold text-heading">
						Jam tidur semalam
					</span>
					<span
						class="font-metric text-xs font-semibold {sleepCalc.valid
							? sleepCalc.hours < 6.5
								? 'text-amber-ink'
								: 'text-teal'
							: 'text-ink-3'}"
						aria-live="polite"
					>
						{sleepCalc.label}
					</span>
				</div>

				<div
					role="group"
					aria-labelledby="sleep-label"
					class="grid grid-cols-2 gap-2 rounded-xl border border-border bg-canvas p-1.5"
				>
					<label
						for="bed-time"
						class="flex flex-col gap-0.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 transition-colors focus-within:border-ocean"
					>
						<span class="inline-flex items-center gap-1 text-[11px] font-medium text-ink-3">
							<Moon class="size-3 text-ocean" aria-hidden="true" />
							Jam tidur
						</span>
						<input
							id="bed-time"
							type="time"
							bind:value={bedTime}
							required
							class="font-metric w-full bg-transparent text-sm font-semibold text-heading focus:outline-none"
						/>
					</label>

					<label
						for="wake-time"
						class="flex flex-col gap-0.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 transition-colors focus-within:border-ocean"
					>
						<span class="inline-flex items-center gap-1 text-[11px] font-medium text-ink-3">
							<Sun class="size-3 text-amber" aria-hidden="true" />
							Jam bangun
						</span>
						<input
							id="wake-time"
							type="time"
							bind:value={wakeTime}
							required
							class="font-metric w-full bg-transparent text-sm font-semibold text-heading focus:outline-none"
						/>
					</label>
				</div>

				<p class="px-1 text-[11px] text-ink-3">
					{#if sleepCalc.valid}
						Total <span class="font-metric font-medium text-ink-2">
							{formatNumber(sleepCalc.hours, 1)} jam
						</span> · Baseline personal 7,0 jam
					{:else}
						Masukkan jam tidur dan jam bangun untuk menghitung durasi.
					{/if}
				</p>
			</div>
		</div>

		<!-- 3. Stres yang dirasa (1-5): slider garis dengan dot yang bisa digeser -->
		<div class="flex flex-col gap-2.5">
			<div class="flex items-baseline justify-between gap-2">
				<label for="stress-slider" class="text-base font-semibold text-heading">
					Stres yang dirasa (1–5)
				</label>
				<span class="font-metric text-xs font-semibold {stressTone.text}" aria-live="polite">
					{currentStress.short} · {subjectiveStress}/5
				</span>
			</div>

			<div
				class="rounded-2xl border border-border bg-canvas px-4 pt-5 pb-3 sm:px-5"
				style:--stress-accent={stressTone.accent}
			>
				<!-- Garis track + 5 titik snap + dot kustom yang mengalir halus lalu snap springy -->
				<div class="group relative flex h-10 items-center select-none">
					<!-- Garis dasar -->
					<div
						class="pointer-events-none absolute inset-x-3 h-1.5 rounded-full bg-border-strong/70"
						aria-hidden="true"
					>
						<!-- Garis aktif -->
						<div
							class="h-full rounded-full {stressTone.fill} {draggingStress
								? 'transition-[background-color] duration-200'
								: 'transition-[width,background-color] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]'}"
							style="width: {stressPct}%;"
						></div>
					</div>

					<!-- 5 titik penanda posisi di sepanjang garis -->
					<div
						class="pointer-events-none absolute inset-x-3 flex items-center justify-between"
						aria-hidden="true"
					>
						{#each stressLevels as item (item.value)}
							{@const passed = item.value <= subjectiveStress}
							{@const isCurrent = item.value === subjectiveStress}
							<span
								class="rounded-full border-2 transition-all duration-200 {isCurrent
									? 'size-2.5 scale-110 border-surface bg-[var(--stress-accent)]'
									: passed
										? 'size-2 border-surface bg-[var(--stress-accent)]'
										: 'size-2 border-canvas bg-border-strong'}"
							></span>
						{/each}
					</div>

					<!-- Dot geser kustom (mengikuti jari/kursor secara kontinu, snap memantul lembut saat dilepas) -->
					<div
						class="pointer-events-none absolute inset-x-3 top-1/2 -translate-y-1/2"
						aria-hidden="true"
					>
						<div
							class="stress-thumb-wrap absolute top-1/2 -translate-x-1/2 -translate-y-1/2 {draggingStress
								? 'is-dragging'
								: 'transition-[left] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]'}"
							style="left: {stressPct}%;"
						>
							<!-- Gelembung nilai melayang saat digeser -->
							<span
								class="font-metric absolute -top-8 left-1/2 -translate-x-1/2 rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap shadow-soft transition-all duration-150 {stressTone.text} {draggingStress
									? 'translate-y-0 scale-100 opacity-100'
									: 'translate-y-1 scale-90 opacity-0'}"
							>
								{subjectiveStress} · {currentStress.short}
							</span>

							<!-- Halo lembut + dot inti -->
							<span class="stress-halo absolute inset-0 rounded-full"></span>
							<span
								class="stress-dot relative block size-[22px] rounded-full border-[3px] border-surface"
							></span>
						</div>
					</div>

					<!-- Input range kontinu transparan untuk interaksi mouse, sentuh & aksesibilitas -->
					<input
						id="stress-slider"
						type="range"
						min={1}
						max={5}
						step={0.01}
						value={stressSlider}
						oninput={handleStressInput}
						onpointerdown={() => (draggingStress = true)}
						onpointerup={snapStress}
						onpointercancel={snapStress}
						onchange={snapStress}
						onblur={snapStress}
						onkeydown={handleStressKeydown}
						aria-valuemin={1}
						aria-valuemax={5}
						aria-valuenow={subjectiveStress}
						aria-valuetext="{currentStress.label} dari 5"
						class="stress-input relative z-10 h-10 w-full cursor-grab opacity-0 active:cursor-grabbing"
					/>
				</div>

				<!-- Label skala di bawah garis (klik langsung → dot meluncur halus) -->
				<div class="mt-1 grid grid-cols-5">
					{#each stressLevels as item, i (item.value)}
						{@const active = subjectiveStress === item.value}
						<button
							type="button"
							onclick={() => setStressStep(item.value)}
							class="flex cursor-pointer flex-col gap-0.5 py-0.5 text-[11px] transition-colors {i ===
							0
								? 'items-start text-left'
								: i === stressLevels.length - 1
									? 'items-end text-right'
									: 'items-center text-center'} {active
								? `font-semibold ${stressTone.text}`
								: 'text-ink-3 hover:text-heading'}"
						>
							<span class="font-metric text-xs">{item.value}</span>
							<span class="hidden sm:inline">{item.short}</span>
						</button>
					{/each}
				</div>

				<div
					class="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-border/80 pt-2.5 text-[11px]"
				>
					<span class="text-ink-2">
						{checkinPointPreview.stressSelfRule.statement}
					</span>
					<span class="font-metric font-semibold {stressTone.text}">
						Poin Stres +{checkinPointPreview.stressSelfRule.stressPoints}/12 · Ketenangan +{checkinPointPreview
							.stressSelfRule.focusPoints}/12
					</span>
				</div>
			</div>
		</div>

		<!-- 4. Tag Aktivitas (Opsional) -->
		<div class="flex flex-col gap-2.5">
			<span class="text-base font-semibold text-heading">
				Tag Aktivitas
				<span class="font-normal text-ink-3 sm:hidden">(Opsional)</span>
				<span class="hidden font-normal text-ink-3 sm:inline">(Opsional · membantu baca pola)</span>
			</span>
			<div class="flex flex-wrap items-center gap-2">
				{#each activityTags as tag (tag.code)}
					<TagChip selected={selectedTags.includes(tag.code)} onchange={() => toggleTag(tag.code)}>
						{tag.label}
					</TagChip>
				{/each}
			</div>
		</div>

		<!-- 4b. Catatan singkat (Opsional, terlipat default agar form tetap ringkas 1 layar) -->
		{#if showNoteField || note.length > 0}
			<div class="flex flex-col gap-2">
				<div class="flex items-baseline justify-between gap-2">
					<label for="checkin-note" class="text-sm font-semibold text-heading">
						Catatan singkat <span class="font-normal text-ink-3">(Opsional)</span>
					</label>
					<span class="font-metric text-[11px] text-ink-3">{note.length}/1000</span>
				</div>
				<textarea
					id="checkin-note"
					rows={2}
					maxlength={1000}
					bind:value={note}
					placeholder="Tulis singkat hal yang paling terasa hari ini (opsional)..."
					class="w-full resize-y rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm leading-relaxed text-heading placeholder:text-ink-3 transition-colors focus:border-ocean focus:bg-surface focus:outline-none"
				></textarea>
			</div>
		{:else}
			<div class="-mt-2">
				<button
					type="button"
					onclick={() => (showNoteField = true)}
					class="text-xs font-medium text-ocean transition-colors hover:underline underline-offset-4"
				>
					+ Tambah catatan singkat (opsional)
				</button>
			</div>
		{/if}

		<!-- 4c. Ringkasan Poin Check-in (Maks 35 pt → langsung masuk ke Indeks hari ini) -->
		<div
			class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal/30 bg-teal-subtle/50 px-4 py-3 text-xs"
		>
			<div class="space-y-0.5">
				<p class="font-semibold text-heading">
					Poin Check-in:
					<span class="font-metric text-teal">
						{checkinPointPreview.earnedPoints}/{checkinPointPreview.maxPoints} pt
					</span>
					<span class="font-metric ml-1 text-[11px] font-medium text-ink-2">
						({tierLabel(checkinPointPreview.tier)})
					</span>
				</p>
				<p class="text-[11px] text-ink-2">
					Langsung masuk ke Indeks Stres &amp; Fokus hari ini walau baru mengisi menu Check-in.
				</p>
			</div>
			<div class="font-metric flex flex-wrap items-center gap-2 text-[11px]">
				<span class="rounded-full border border-border bg-surface px-2.5 py-1 text-amber-ink">
					Stres {previewStressIdx}/100
				</span>
				<span class="rounded-full border border-border bg-surface px-2.5 py-1 text-ocean">
					Fokus {previewFocusIdx}/100
				</span>
			</div>
		</div>

		<!-- 5. Footer kartu + tombol pill deep -->
		<footer
			class="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between"
		>
			<p class="text-center text-xs text-ink-3 sm:text-left">
				Data ini melengkapi baseline personalmu, bukan diagnosis medis.
			</p>
			<Button
				type="submit"
				variant="deep"
				shape="pill"
				size="lg"
				loading={saving}
				disabled={loadingRemote && isPersonalMode}
				icon={Check}
				class="w-full sm:w-auto sm:px-7"
			>
				{updatedInSession ? 'Perbarui Check-in' : 'Simpan Check-in'}
			</Button>
		</footer>
	</form>

	<!-- Floating Window "Riwayat 7 Hari Terakhir" — terlihat dari awal, bisa digeser bebas & di-minimize -->
	<aside
		bind:this={winEl}
		aria-label="Riwayat 7 Hari Terakhir"
		style:left={winPos ? `${winPos.x}px` : undefined}
		style:top={winPos ? `${winPos.y}px` : undefined}
		class="fixed z-40 flex flex-col overflow-hidden rounded-2xl border glass transition-[box-shadow,border-color] duration-200 max-sm:static max-sm:mt-4 max-sm:w-full max-sm:max-w-none print:static print:w-full print:shadow-none {winPos
			? ''
			: 'top-16 right-3 sm:top-5 sm:right-6'} {winMinimized
			? 'w-auto max-w-[calc(100vw-1.5rem)]'
			: 'w-[min(calc(100vw-1.5rem),430px)]'} {winDragging
			? 'border-ocean/50 shadow-deep ring-2 ring-ocean/20'
			: 'border-border-strong/80 shadow-lift'}"
	>
		<!-- Window Title Bar (area geser / drag handle) -->
		<div
			role="toolbar"
			tabindex="0"
			aria-label="Kontrol jendela Riwayat 7 Hari Terakhir"
			onpointerdown={startWindowDrag}
			onpointermove={moveWindowDrag}
			onpointerup={endWindowDrag}
			onpointercancel={endWindowDrag}
			ondblclick={toggleWindowMinimize}
			class="flex touch-none items-center justify-between gap-2.5 px-3.5 py-2.5 select-none {winMinimized
				? ''
				: 'border-b border-border bg-canvas/80'} {winDragging ? 'cursor-grabbing' : 'cursor-grab'}"
		>
			<div class="flex min-w-0 items-center gap-2">
				<GripVertical class="size-4 shrink-0 text-ink-3" aria-hidden="true" />
				<span class="size-2 shrink-0 rounded-full {moodDotColor(latestDay.mood)}" aria-hidden="true"
				></span>
				<h2 class="truncate text-[13px] font-semibold text-heading">Riwayat 7 Hari Terakhir</h2>
				{#if winMinimized && displayHistory.length > 0}
					<span
						class="font-metric hidden items-center rounded-full border border-border bg-canvas px-2 py-0.5 text-[11px] text-ink-2 sm:inline-flex"
					>
						Mood {latestDay.mood}/5 · {formatNumber(latestDay.sleepHours, 1)}j
					</span>
				{/if}
			</div>

			<div class="flex shrink-0 items-center gap-1">
				{#if winPos}
					<button
						type="button"
						onclick={resetWindowPosition}
						aria-label="Kembalikan posisi jendela ke sudut awal"
						title="Reset posisi"
						class="press inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-subtle hover:text-heading"
					>
						<RotateCcw class="size-3.5" aria-hidden="true" />
					</button>
				{/if}
				<button
					type="button"
					onclick={toggleWindowMinimize}
					aria-expanded={!winMinimized}
					aria-label={winMinimized
						? 'Buka jendela Riwayat 7 Hari'
						: 'Minimize jendela Riwayat 7 Hari'}
					title={winMinimized ? 'Perbesar' : 'Minimize'}
					class="press inline-flex size-7 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-ink-2 transition-colors hover:border-border-strong hover:bg-subtle hover:text-heading"
				>
					{#if winMinimized}
						<Maximize2 class="size-3.5" aria-hidden="true" />
					{:else}
						<Minus class="size-3.5" aria-hidden="true" />
					{/if}
				</button>
			</div>
		</div>

		{#if !winMinimized}
			<div
				transition:slide={{ duration: motionSafe(DURATION.drawer), easing: cubicOut }}
				class="flex max-h-[min(68dvh,500px)] flex-col gap-3.5 overflow-y-auto p-4"
			>
				{#if loadingRemote && !serverHistory}
					<div class="space-y-2 rounded-xl border border-border bg-canvas/70 p-3" aria-busy="true">
						<Skeleton lines={4} label="Memuat riwayat check-in" />
					</div>
				{:else if historyError}
					<div
						class="space-y-2 rounded-xl border border-amber/40 bg-amber-tint/50 p-3 text-xs text-ink-2"
					>
						<p>{historyError}</p>
						<Button
							variant="outline"
							shape="pill"
							size="md"
							icon={RefreshCw}
							onclick={() => void refreshServerHistory(true)}
						>
							Coba lagi
						</Button>
					</div>
				{:else if displayHistory.length === 0}
					<p
						class="rounded-xl border border-border bg-canvas/70 px-3.5 py-4 text-center text-xs leading-relaxed text-ink-2"
					>
						Belum ada riwayat check-in di akun ini. Simpan check-in pertamamu hari ini untuk mulai
						merekam tren 7 hari.
					</p>
				{:else}
					<div class="flex flex-wrap items-center justify-between gap-2">
						<p class="text-[11px] text-ink-3">Klik titik atau hari di bawah untuk inspeksi</p>
						<div class="flex items-center gap-3 text-[11px] text-ink-2">
							<span class="inline-flex items-center gap-1.5">
								<span class="h-0.5 w-3.5 rounded-full bg-teal"></span>
								Mood
							</span>
							<span class="inline-flex items-center gap-1.5">
								<span class="h-0.5 w-3.5 border-t-2 border-dashed border-amber"></span>
								Stres
							</span>
						</div>
					</div>

					<!-- Grafik tren 7 hari interaktif dengan .anim-draw & area lembut -->
					<div
						class="w-full overflow-hidden rounded-xl border border-border bg-canvas/70 px-1.5 pt-1.5 pb-1"
					>
						<svg
							viewBox="0 0 {W} {H}"
							class="h-auto w-full select-none"
							role="img"
							aria-label="Tren 7 hari terakhir: mood terbaru {latestDay.mood} dari 5, stres subjektif {latestDay.subjectiveStress} dari 5, tidur {formatNumber(
								latestDay.sleepHours,
								1
							)} jam."
						>
							<defs>
								<linearGradient id="{chartGradId}-mood" x1="0" y1="0" x2="0" y2="1">
									<stop offset="0%" stop-color="var(--teal)" stop-opacity="0.22" />
									<stop offset="100%" stop-color="var(--teal)" stop-opacity="0" />
								</linearGradient>
							</defs>

							<!-- Garis grid 1, 3, 5 -->
							{#each [1, 3, 5] as t (t)}
								<line
									x1={PAD.left}
									y1={yPos(t)}
									x2={W - PAD.right}
									y2={yPos(t)}
									stroke="var(--border)"
									stroke-width="1"
								/>
								<text
									x={PAD.left - 8}
									y={yPos(t) + 4}
									text-anchor="end"
									fill="var(--ink-3)"
									font-size="11"
									class="font-metric"
								>
									{t}
								</text>
							{/each}

							<!-- Garis panduan hari terpilih -->
							{#if displayHistory[safeInspectedIdx]}
								{@const activeX = xPos(safeInspectedIdx, displayHistory.length)}
								<line
									x1={activeX}
									y1={PAD.top - 4}
									x2={activeX}
									y2={PAD.top + innerH}
									stroke="var(--ocean)"
									stroke-opacity="0.35"
									stroke-width="1.5"
									stroke-dasharray="3 3"
								/>
							{/if}

							<!-- Area lembut di bawah garis Mood -->
							{#if moodAreaPath}
								<path d={moodAreaPath} fill="url(#{chartGradId}-mood)" />
							{/if}

							<!-- Garis Mood & Stres dengan animasi draw -->
							{#if displayHistory.length > 1}
								<path
									d={moodPath}
									fill="none"
									stroke="var(--teal)"
									stroke-width="2.5"
									stroke-linecap="round"
									stroke-linejoin="round"
									class="anim-draw"
									style="--len: 900"
								/>
								<path
									d={stressPath}
									fill="none"
									stroke="var(--amber)"
									stroke-width="2"
									stroke-dasharray="5 4"
									stroke-linecap="round"
									stroke-linejoin="round"
								/>
							{/if}

							<!-- Titik data & area interaksi per hari -->
							{#each displayHistory as d, i (d.date)}
								{@const cx = xPos(i, displayHistory.length)}
								{@const cyMood = yPos(d.mood)}
								{@const cyStress = yPos(d.subjectiveStress)}
								{@const isSelected = i === safeInspectedIdx}

								{#if isSelected}
									<circle {cx} cy={cyMood} r="9" fill="var(--teal)" fill-opacity="0.16" />
									<circle {cx} cy={cyStress} r="8" fill="var(--amber)" fill-opacity="0.14" />
								{/if}

								<circle
									{cx}
									cy={cyMood}
									r={isSelected ? 5 : 3.5}
									fill="var(--surface)"
									stroke="var(--teal)"
									stroke-width={isSelected ? 2.5 : 2}
								/>
								<rect
									x={cx - (isSelected ? 4 : 3)}
									y={cyStress - (isSelected ? 4 : 3)}
									width={isSelected ? 8 : 6}
									height={isSelected ? 8 : 6}
									rx="1.5"
									fill="var(--surface)"
									stroke="var(--amber)"
									stroke-width={isSelected ? 2.25 : 2}
								/>
								<text
									x={cx}
									y={H - 6}
									text-anchor="middle"
									fill={isSelected ? 'var(--heading)' : 'var(--ink-3)'}
									font-size="11"
									font-weight={isSelected ? '600' : '400'}
									class="font-metric"
								>
									{d.label}
								</text>

								<!-- Kolom hit interaktif untuk hover & klik -->
								<rect
									x={cx - hitColWidth / 2}
									y={PAD.top - 8}
									width={hitColWidth}
									height={innerH + 30}
									fill="transparent"
									role="button"
									tabindex="0"
									aria-label="Inspeksi {d.label}: Mood {d.mood}/5, Stres {d.subjectiveStress}/5, Tidur {formatNumber(
										d.sleepHours,
										1
									)} jam"
									class="cursor-pointer outline-none"
									onmouseenter={() => (inspectedIdx = i)}
									onclick={() => (inspectedIdx = i)}
									onfocus={() => (inspectedIdx = i)}
									onkeydown={(e) => {
										if (e.key === 'Enter' || e.key === ' ') {
											e.preventDefault();
											inspectedIdx = i;
										}
									}}
								/>
							{/each}
						</svg>
					</div>

					<!-- Panel inspeksi hari terpilih -->
					{#if inspectedDay}
						{@const dayPts = evaluateCheckinPoints({
							filled: true,
							mood: inspectedDay.mood,
							energy: inspectedDay.energy,
							subjectiveStress: inspectedDay.subjectiveStress,
							sleepHours: inspectedDay.sleepHours,
							tags: inspectedDay.tags
						})}
						<div
							class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-subtle/60 px-3 py-2 text-[11px]"
						>
							<div class="flex flex-wrap items-center gap-x-2 gap-y-1">
								<span class="font-metric font-semibold text-heading">
									{inspectedDay.label}
									{#if safeInspectedIdx === displayHistory.length - 1 && inspectedDay.date === (auth.isAuthenticated ? serverTodayIso : DEMO_TODAY)}
										<span class="text-ocean">(Hari ini)</span>
									{/if}
								</span>
								<span
									class="font-metric rounded-full border border-teal/35 bg-teal-subtle px-2 py-0.5 text-[10px] font-semibold text-teal"
								>
									{dayPts.earnedPoints}/{dayPts.maxPoints} pt
								</span>
								<span class="text-ink-3">·</span>
								<span class="font-metric text-ink-2">
									Mood <strong class="text-teal">{inspectedDay.mood}/5</strong>
								</span>
								<span class="text-ink-3">·</span>
								<span class="font-metric text-ink-2">
									Stres <strong class="text-amber-ink">{inspectedDay.subjectiveStress}/5</strong>
								</span>
								<span class="text-ink-3">·</span>
								<span class="font-metric text-ink-2">
									Tidur <strong class="text-heading">
										{formatNumber(inspectedDay.sleepHours, 1)}j
									</strong>
								</span>
							</div>

							{#if inspectedDay.tags.length > 0}
								<div class="flex flex-wrap items-center gap-1">
									{#each inspectedDay.tags.slice(0, 2) as t (t)}
										<span
											class="rounded-full border border-border bg-surface px-2 py-0.5 text-[10px] text-ink-2"
										>
											{getTagLabel(t)}
										</span>
									{/each}
								</div>
							{/if}
						</div>
					{/if}

					<!-- Strip kartu harian -->
					<div
						class="grid gap-1"
						style="grid-template-columns: repeat({Math.max(
							1,
							displayHistory.length
						)}, minmax(0, 1fr));"
					>
						{#each displayHistory as d, i (d.date)}
							{@const active = i === safeInspectedIdx}
							<button
								type="button"
								onmouseenter={() => (inspectedIdx = i)}
								onclick={() => (inspectedIdx = i)}
								aria-pressed={active}
								class="press flex cursor-pointer flex-col items-center gap-1 rounded-xl border px-0.5 py-2 transition-colors duration-[var(--dur-state)] {active
									? 'border-ocean bg-subtle'
									: 'border-border bg-canvas hover:border-border-strong'}"
							>
								<span class="text-[10px] font-medium {active ? 'text-heading' : 'text-ink-3'}">
									{shortWeekday(d.date)}
								</span>
								<span
									class="size-2 rounded-full {moodDotColor(d.mood)}"
									title="Mood: {moodLabels[d.mood - 1] ?? d.mood}"
								></span>
								<span class="font-metric text-[10px] font-medium text-heading">
									{formatNumber(d.sleepHours, 1)}j
								</span>
							</button>
						{/each}
					</div>
				{/if}
			</div>
		{/if}
	</aside>
</div>

<style>
	.stress-dot {
		background: var(--stress-accent, var(--ocean));
		box-shadow:
			0 2px 8px rgba(11, 53, 71, 0.22),
			0 0 0 1px color-mix(in srgb, var(--stress-accent, var(--ocean)) 35%, transparent);
		transition:
			transform 200ms cubic-bezier(0.34, 1.56, 0.64, 1),
			background-color 200ms ease-out,
			box-shadow 200ms ease-out;
	}
	.stress-halo {
		background: var(--stress-accent, var(--ocean));
		opacity: 0;
		transform: scale(0.9);
		transition:
			transform 220ms cubic-bezier(0.22, 1, 0.36, 1),
			opacity 200ms ease-out,
			background-color 200ms ease-out;
	}
	.group:hover .stress-dot {
		transform: scale(1.1);
	}
	.group:hover .stress-halo {
		opacity: 0.16;
		transform: scale(1.65);
	}
	.stress-thumb-wrap.is-dragging .stress-dot {
		transform: scale(1.22);
		box-shadow:
			0 6px 16px rgba(11, 53, 71, 0.26),
			0 0 0 1px color-mix(in srgb, var(--stress-accent, var(--ocean)) 45%, transparent);
	}
	.stress-thumb-wrap.is-dragging .stress-halo {
		opacity: 0.24;
		transform: scale(1.95);
	}
	.group:has(.stress-input:focus-visible) .stress-dot {
		box-shadow:
			0 0 0 3px var(--surface),
			0 0 0 5px var(--stress-accent, var(--ocean));
	}
</style>
