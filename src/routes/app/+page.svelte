<script lang="ts">
	import { onMount } from 'svelte';
	import {
		ArrowRight,
		BookOpenCheck,
		CalendarCheck2,
		ChevronDown,
		Inbox,
		Lock,
		RefreshCw
	} from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import DeepPanel from '#lib/components/ui/DeepPanel.svelte';
	import Eyebrow from '#lib/components/ui/Eyebrow.svelte';
	import AccentText from '#lib/components/ui/AccentText.svelte';
	import CountUp from '#lib/components/ui/CountUp.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import WaveArt from '#lib/components/domain/WaveArt.svelte';
	import TrendChart from '#lib/components/domain/TrendChart.svelte';
	import MicroBreakCard from '#lib/components/domain/MicroBreakCard.svelte';
	import ProductiveNoticePopup from '#lib/components/domain/ProductiveNoticePopup.svelte';
	import { isApiError } from '#lib/api/client.js';
	import { recomputeInsights, type ApiTopFactor } from '#lib/api/mindscape.js';
	import {
		fetchQuestsToday,
		respondQuest,
		sendQuestFeedback,
		type QuestAction
	} from '#lib/api/coach.js';
	import {
		DEMO_TODAY,
		TODAY_SUMMARY,
		formatIndonesianDate,
		formatShortDate
	} from '#lib/mock/demo.js';
	import { auth } from '#lib/stores/auth.svelte.js';
	import { safetyStore } from '#lib/stores/safety.svelte.js';
	import { checkin } from '#lib/stores/checkin.svelte.js';
	import { baselineStatus } from '#lib/stores/baseline.svelte.js';
	import { productiveTime } from '#lib/stores/productiveTime.svelte.js';
	import { workspace } from '#lib/stores/workspace.svelte.js';
	import { toast } from '#lib/stores/toast.svelte.js';
	import type { DailyMetric } from '#lib/types/domain.js';
	import {
		localDateKey,
		readCompletedSteps,
		readFocusSchedule,
		readFocusSignals,
		readFocusTasks
	} from '#lib/utils/focusLocal.js';
	import { buildPointTrendSeries, computeDailyPointSummary } from '#lib/utils/pointSystem.js';
	import { formatNumber, formatSigma } from '#lib/utils/format.js';
	import { revealGroup } from '#lib/utils/reveal.js';

	function getGreeting(hour: number): string {
		if (hour >= 4 && hour <= 10) return 'Selamat pagi';
		if (hour >= 11 && hour <= 14) return 'Selamat siang';
		if (hour >= 15 && hour <= 17) return 'Selamat sore';
		return 'Selamat malam';
	}

	function parseHour(hhmm: string): number {
		const [h, m] = hhmm.split(':').map(Number);
		return (h || 0) + (m || 0) / 60;
	}

	function windowRangePct(range: string): { left: number; width: number; startLabel: string } {
		const [startStr = '09:00', endStr = '11:30'] = range.split('–');
		const start = parseHour(startStr);
		const end = parseHour(endStr);
		const left = Math.max(0, Math.min(86, (start / 24) * 100));
		const width = Math.max(12, Math.min(100 - left, ((end - start) / 24) * 100 + 4));
		return { left, width, startLabel: startStr };
	}

	function formatHourWindow(hours: number[]): string | null {
		const valid = [...new Set(hours.filter((h) => Number.isInteger(h) && h >= 0 && h <= 23))].sort(
			(a, b) => a - b
		);
		if (valid.length === 0) return null;

		let bestStart = valid[0];
		let bestEnd = valid[0];
		let runStart = valid[0];
		let runEnd = valid[0];

		for (let i = 1; i < valid.length; i++) {
			if (valid[i] === runEnd + 1) {
				runEnd = valid[i];
			} else {
				if (runEnd - runStart > bestEnd - bestStart) {
					bestStart = runStart;
					bestEnd = runEnd;
				}
				runStart = valid[i];
				runEnd = valid[i];
			}
		}
		if (runEnd - runStart > bestEnd - bestStart) {
			bestStart = runStart;
			bestEnd = runEnd;
		}

		const startStr = `${String(bestStart).padStart(2, '0')}:00`;
		const endHour = Math.min(24, bestEnd + 1);
		const endStr = `${String(endHour).padStart(2, '0')}:00`;
		return `${startStr}–${endStr}`;
	}

	function formatFactorNumber(code: string, val: number, peerVal: number): string {
		const c = code.toLowerCase();
		if (c.includes('sleep') || c.includes('screen')) {
			return `${formatNumber(val, 1)}j`;
		}
		if (c.includes('error') || c.includes('idle') || c.includes('ratio')) {
			const scaled = val <= 1 && peerVal <= 1 ? val * 100 : val;
			return `${formatNumber(scaled, 1)}%`;
		}
		if (c.includes('pause')) {
			return `${Math.round(val)} ms`;
		}
		if (c.includes('wpm')) {
			return `${Math.round(val)} kpm`;
		}
		if (c.includes('tab')) {
			return `${formatNumber(val, 1)}x`;
		}
		return formatNumber(val, 1);
	}

	function formatDeltaBadge(
		delta: number | null,
		unit = '',
		higherIsWorse = false
	): { text: string; toneClass: string } | null {
		if (delta === null || !Number.isFinite(delta)) return null;
		const abs = Math.abs(delta);
		if (abs < 0.05) {
			return { text: `0${unit}`, toneClass: 'text-ink-3' };
		}
		const sign = delta > 0 ? '+' : '−';
		const formatted = `${sign}${formatNumber(abs, unit === 'j' ? 1 : 0)}${unit}`;
		const isGood = higherIsWorse ? delta < 0 : delta > 0;
		return {
			text: formatted,
			toneClass: isGood ? 'text-teal' : 'text-amber-ink'
		};
	}

	interface LiveFactorView {
		code: string;
		label: string;
		valueText: string;
		baselineText: string;
		sigmaText: string;
		barPct: number;
		baselinePct: number;
		barColor: string;
	}

	function toLiveFactorView(factor: ApiTopFactor, idx: number): LiveFactorView {
		const val = Math.max(0, Number(factor.value) || 0);
		const base = Math.max(0, Number(factor.baseline) || 0);
		const maxScale = Math.max(val, base, 1) * 1.18;
		const barPct = Math.min(100, Math.max(4, Math.round((val / maxScale) * 100)));
		const baselinePct = Math.min(92, Math.max(8, Math.round((base / maxScale) * 100)));
		const colors = ['#38BDF8', '#FBBF24', '#F59E0B', '#2DD4BF'];
		return {
			code: factor.code || `factor-${idx}`,
			label: factor.label || factor.code,
			valueText: formatFactorNumber(factor.code, val, base),
			baselineText: formatFactorNumber(factor.code, base, val),
			sigmaText: formatSigma(factor.deviation_sigma),
			barPct,
			baselinePct,
			barColor: colors[idx % colors.length]
		};
	}

	let greeting = $state(getGreeting(new Date().getHours()));
	let showAllSignals = $state(false);
	let recomputing = $state(false);

	const dashboardData = $derived(workspace.dashboard);
	const questsData = $derived(workspace.quests);
	const focusDnaData = $derived(workspace.focusDna);
	const forecastData = $derived(workspace.forecast);
	const weeklyData = $derived(workspace.weekly);
	const consentRequiredSignal = $derived(workspace.consentSignal);
	const consentRequiredMsg = $derived(workspace.consentMessage);
	const remoteError = $derived(workspace.networkError);

	const qaState = $derived(page.url.searchParams.get('state'));
	const isQaSpecialState = $derived(
		qaState === 'loading' || qaState === 'error' || qaState === 'empty' || qaState === 'learning'
	);

	async function loadLiveDashboard(force = false) {
		if (!auth.isAuthenticated || !auth.user) return;
		await workspace.loadCore(auth.user.id, force);
	}

	async function handleRecompute() {
		if (recomputing) return;
		if (!auth.isAuthenticated) {
			toast.push(
				'Aktifkan sesi Demo live atau masuk untuk menyegarkan analisis server.',
				'neutral'
			);
			return;
		}
		recomputing = true;
		try {
			await recomputeInsights();
			await loadLiveDashboard(true);
			toast.push('Analisis harian berhasil disegarkan.', 'teal');
		} catch (err) {
			if (isApiError(err) && err.status === 403 && err.code === 'CONSENT_REQUIRED') {
				workspace.consentSignal = err.details?.signal || 'typing_dynamics';
				workspace.consentMessage = err.message;
				toast.push('Izin sinyal diperlukan untuk menghitung ulang analisis.', 'amber');
			} else {
				toast.push(isApiError(err) ? err.message : 'Gagal menyegarkan analisis saat ini.', 'amber');
			}
		} finally {
			recomputing = false;
		}
	}

	async function handleQuestRespond(logId: string, action: QuestAction): Promise<boolean> {
		try {
			let result;
			try {
				result = await respondQuest(logId, action);
			} catch (primaryErr) {
				if (isApiError(primaryErr) && (primaryErr.status === 404 || primaryErr.status === 405)) {
					result = await sendQuestFeedback(logId, action);
				} else {
					throw primaryErr;
				}
			}

			if (workspace.quests) {
				workspace.quests = {
					...workspace.quests,
					quests: workspace.quests.quests.map((q) =>
						q.logId === logId ? { ...q, status: result.status } : q
					)
				};
			}

			const toastCopy: Record<QuestAction, string> = {
				mulai: 'Langkah ringan dimulai.',
				selesai: 'Langkah ringan tercatat selesai.',
				nanti: 'Langkah ringan dijadwalkan untuk nanti.',
				lewati: 'Langkah ringan dilewati.'
			};
			toast.push(toastCopy[action], action === 'selesai' ? 'teal' : 'neutral');
			return true;
		} catch (err) {
			if (isApiError(err)) {
				if (err.code === 'SAFETY_ACTIVE') {
					toast.push('Langkah ringan dijeda karena ruang bantuan aktif.', 'amber');
					const [, qRes] = await Promise.allSettled([safetyStore.refresh(), fetchQuestsToday()]);
					if (qRes.status === 'fulfilled') workspace.quests = qRes.value;
					return false;
				}
				if (err.code === 'QUEST_COMPLETED') {
					if (workspace.quests) {
						workspace.quests = {
							...workspace.quests,
							quests: workspace.quests.quests.map((q) =>
								q.logId === logId ? { ...q, status: 'done' } : q
							)
						};
					}
					return true;
				}
				toast.push(err.message, 'amber');
			} else {
				toast.push('Gagal mengirim status langkah ke server.', 'amber');
			}
			return false;
		}
	}

	onMount(() => {
		greeting = getGreeting(new Date().getHours());
		if (isQaSpecialState) return;
		void (async () => {
			await auth.hydrate();
			if (auth.isAuthenticated && auth.user) {
				await Promise.allSettled([
					workspace.loadCore(auth.user.id),
					productiveTime.refreshRemoteSummary(7)
				]);
			}
		})();
	});

	const isLive = $derived(auth.isAuthenticated && !isQaSpecialState);
	/** Mode sesi terpisah tegas agar UI akun Demo, akun Pribadi (bukan demo), & tamu tidak pernah bertabrakan. */
	const isPersonalMode = $derived(auth.isPersonalAccount && !isQaSpecialState);
	const isDemoMode = $derived(auth.isDemoAccount && !isQaSpecialState);
	const isGuestMode = $derived(
		(auth.isGuest || isQaSpecialState) && !isPersonalMode && !isDemoMode
	);

	const hasLiveSummary = $derived(
		Boolean(isLive && dashboardData?.summary !== null && dashboardData?.summary !== undefined)
	);
	const isAwaitingLiveSync = $derived(
		Boolean(
			(isDemoMode || isPersonalMode) &&
			!workspace.loadedOnce &&
			!dashboardData &&
			!consentRequiredSignal
		)
	);

	const isLoading = $derived(qaState === 'loading');
	const isError = $derived(
		qaState === 'error' ||
			(isLive && Boolean(remoteError) && !dashboardData && !consentRequiredSignal)
	);
	// Jangan hapus seluruh kartu dashboard untuk akun baru; tampilkan kondisi pribadi mulai hari pertama.
	const isEmpty = $derived(qaState === 'empty' || (isGuestMode && baselineStatus.dataCleared));
	const isFallback = $derived(qaState === 'fallback');

	const todayLocalIso = (() => {
		const d = new Date();
		const y = d.getFullYear();
		const m = String(d.getMonth() + 1).padStart(2, '0');
		const day = String(d.getDate()).padStart(2, '0');
		return `${y}-${m}-${day}`;
	})();
	const effectiveTodayIso = $derived(
		isPersonalMode || isDemoMode ? dashboardData?.date || todayLocalIso : DEMO_TODAY
	);

	// Data menu playground milik user hari ini (sinkron dari API tabel user + penyimpanan lokal per identitas)
	const todayServerCheckin = $derived(
		workspace.checkins.find((c) => c.checkin_date === effectiveTodayIso) ?? null
	);
	const liveSummary = $derived(hasLiveSummary ? (dashboardData?.summary ?? null) : null);

	const todayTasks = $derived.by(() => {
		if (workspace.focusTasksToday.length > 0) return workspace.focusTasksToday;
		if (isPersonalMode || isDemoMode) {
			return readFocusTasks(auth.user?.id ?? null) ?? [];
		}
		return [];
	});
	const todayFocusSignals = $derived(readFocusSignals(auth.user?.id ?? null, localDateKey()));
	const todayCompletedSteps = $derived(readCompletedSteps(auth.user?.id ?? null));
	const todayScheduledSlots = $derived(readFocusSchedule(auth.user?.id ?? null));

	const pointSummary = $derived.by(() => {
		const hasCheckinInput =
			isPersonalMode || isDemoMode
				? Boolean(todayServerCheckin || (liveSummary && liveSummary.mood_avg != null))
				: !checkin.cleared && checkin.savedCountToday > 0;

		const checkinInput = hasCheckinInput
			? todayServerCheckin
				? {
						filled: true,
						mood: todayServerCheckin.mood,
						energy: todayServerCheckin.energy ?? 3,
						subjectiveStress: todayServerCheckin.stress_self ?? 3,
						sleepHours: todayServerCheckin.sleep_hours ?? 7.0,
						tags: todayServerCheckin.tags ?? []
					}
				: isPersonalMode || isDemoMode
					? {
							filled: true,
							mood: liveSummary?.mood_avg ?? 3,
							energy: 3,
							subjectiveStress: 3,
							sleepHours: liveSummary?.sleep_hours ?? 7.0,
							tags: []
						}
					: {
							filled: true,
							mood: checkin.today.mood,
							energy: checkin.today.energy,
							subjectiveStress: checkin.today.subjectiveStress,
							sleepHours: checkin.today.sleepHours,
							tags: checkin.today.tags
						}
			: { filled: false };

		const remoteDoneQuests = (questsData?.quests ?? []).filter((q) => q.status === 'done').length;
		const remoteStartedQuests = (questsData?.quests ?? []).filter(
			(q) => q.status === 'started'
		).length;
		const completedRecoveryCount = Math.max(remoteDoneQuests, todayCompletedSteps.length);

		const activeSecondsToday = Math.max(
			productiveTime.remoteToday?.active_seconds ?? 0,
			productiveTime.todayActiveSeconds
		);
		const tabSwitchesToday = Math.max(
			productiveTime.remoteToday?.tab_switch_count ?? 0,
			productiveTime.todayTabSwitches
		);

		return computeDailyPointSummary({
			checkin: checkinInput,
			focusRoom: {
				tasksCount: todayTasks.length,
				doneTasksCount: todayTasks.filter((t) => t.done).length,
				completedSessions: productiveTime.todayCompletedSessions,
				focusWindowCount: todayFocusSignals?.sentWindowCount ?? 0,
				activeSecondsInFocus: todayFocusSignals?.activeSecondsInFocus ?? 0,
				tabLeaveCount: todayFocusSignals?.tabLeaveCount ?? tabSwitchesToday,
				idleRatio: todayFocusSignals?.idleRatio ?? 0,
				errorRate: todayFocusSignals?.errorRate ?? 0
			},
			recovery: {
				completedCount: completedRecoveryCount,
				startedCount: remoteStartedQuests
			},
			rhythm: {
				activeSeconds: activeSecondsToday,
				tabSwitches: tabSwitchesToday,
				acceptedSlotsCount: todayScheduledSlots.length
			}
		});
	});

	const isPersonalCollecting = $derived(
		Boolean(
			isPersonalMode &&
			!pointSummary.hasAnyInput &&
			!hasLiveSummary &&
			!isAwaitingLiveSync &&
			!consentRequiredSignal
		)
	);

	const displayName = $derived(
		isPersonalMode || isDemoMode
			? auth.user?.displayName || (isDemoMode ? 'Tamu Mindscape' : 'Kamu')
			: TODAY_SUMMARY.personaName
	);
	const formattedDate = $derived(
		isPersonalMode || isDemoMode
			? formatIndonesianDate(effectiveTodayIso)
			: formatIndonesianDate(DEMO_TODAY)
	);
	const todaySleep = $derived<number | null>(
		todayServerCheckin?.sleep_hours != null
			? Number(todayServerCheckin.sleep_hours)
			: hasLiveSummary && dashboardData?.summary?.sleep_hours != null
				? dashboardData.summary.sleep_hours
				: isPersonalMode || isDemoMode
					? null
					: checkin.today.sleepHours
	);
<<<<<<< HEAD
=======
	const weeklyBreaks = $derived(
		isPersonalMode || isDemoMode
			? Math.max(weeklyData?.questCompleted ?? 0, todayCompletedSteps.length)
			: MICRO_BREAKS.length
	);
>>>>>>> 55c6153 (perubahan)

	// Hero metrics: di akun pribadi langsung memakai Point Primary jika minimal 1 menu sudah terisi
	const stressScore = $derived<number | null>(
		isPersonalMode
			? pointSummary.hasAnyInput
				? pointSummary.stressIndex
				: liveSummary && liveSummary.stress_score !== null
					? Math.round(liveSummary.stress_score)
					: null
			: liveSummary && liveSummary.stress_score !== null
				? Math.round(liveSummary.stress_score)
				: pointSummary.hasAnyInput
					? pointSummary.stressIndex
					: isGuestMode
						? TODAY_SUMMARY.stress.score
						: null
	);
	const focusScore = $derived<number | null>(
		isPersonalMode
			? pointSummary.hasAnyInput
				? pointSummary.focusIndex
				: liveSummary && liveSummary.focus_score !== null
					? Math.round(liveSummary.focus_score)
					: null
			: liveSummary && liveSummary.focus_score !== null
				? Math.round(liveSummary.focus_score)
				: pointSummary.hasAnyInput
					? pointSummary.focusIndex
					: isGuestMode
						? TODAY_SUMMARY.focus.score
						: null
	);
	const stressSigma = $derived<number | null>(
		liveSummary ? liveSummary.deviation_sigma : isGuestMode ? TODAY_SUMMARY.stress.sigma : null
	);
	const activeDaysCount = $derived(
		isPersonalMode
			? Math.max(
					liveSummary?.data_days ?? dashboardData?.data_days ?? 0,
					workspace.checkins.length,
					pointSummary.hasAnyInput ? 1 : 0
				)
			: isDemoMode
				? (liveSummary?.data_days ?? dashboardData?.data_days ?? 30)
				: TODAY_SUMMARY.activeDays
	);
	const confidenceRaw = $derived(
		liveSummary?.confidence ??
			(isPersonalMode ? (pointSummary.hasAnyInput ? 'aktif' : 'awal') : TODAY_SUMMARY.confidence)
	);
	const confidenceLabel = $derived(confidenceRaw.charAt(0).toUpperCase() + confidenceRaw.slice(1));

	const heroTone = $derived<'amber' | 'teal'>(
		isPersonalMode && pointSummary.hasAnyInput
			? (stressScore ?? 0) >= 65
				? 'amber'
				: 'teal'
			: hasLiveSummary && dashboardData?.insight
				? dashboardData.insight.tone === 'perhatian'
					? 'amber'
					: 'teal'
				: isPersonalMode || isAwaitingLiveSync
					? 'teal'
					: TODAY_SUMMARY.stress.status === 'waspada'
						? 'amber'
						: 'teal'
	);
	const heroEyebrow = $derived.by(() => {
		if (isPersonalMode) {
			if (pointSummary.hasAnyInput) {
				return (stressScore ?? 0) >= 65 ? 'Perlu Jeda Ringan' : 'Ritme Terjaga';
			}
			return 'Akun Pribadi · Hari ke-1';
		}
		if (hasLiveSummary && dashboardData?.insight) {
			if (dashboardData.insight.tone === 'perhatian') return 'Perlu Jeda Ringan';
			if (dashboardData.insight.tone === 'tenang') return 'Ritme Terjaga';
			return 'Ritme Stabil';
		}
		if (isDemoMode) return 'Mode Demo · Memuat Data';
		return TODAY_SUMMARY.stress.status === 'waspada' ? 'Perlu Jeda Ringan' : 'Ritme Terjaga';
	});
	const sigmaCaption = $derived.by(() => {
		if (isPersonalMode && pointSummary.hasAnyInput) {
			return `${pointSummary.filledEarnedPoints}/${pointSummary.filledMaxPoints} pt · ${pointSummary.filledMenuCount} menu terisi`;
		}
		if (stressSigma === null) {
			return isPersonalMode ? 'isi 1 menu untuk hitung indeks' : 'memuat ringkasan';
		}
		if (stressSigma >= 1.5) return 'di atas biasanya';
		if (stressSigma >= 0.5) return 'sedikit di atas biasanya';
		if (stressSigma <= -0.5) return 'lebih tenang dari biasanya';
		return 'sesuai baseline normal';
	});

	const liveFactors = $derived<LiveFactorView[]>(
		isLive && dashboardData
			? (dashboardData.explainer?.factors ?? dashboardData.summary?.top_factors ?? []).map((f, i) =>
					toLiveFactorView(f, i)
				)
			: []
	);
	const primaryLiveFactors = $derived(liveFactors.slice(0, 2));
	const extraLiveFactors = $derived(liveFactors.slice(2));

	// Waktu aktif di Mindscape dari Activity Tracking, bukan screen time perangkat.
	const mindscapeActiveHours = $derived.by(() => {
		const remoteSeconds = productiveTime.remoteToday?.active_seconds ?? 0;
		return Math.max(remoteSeconds, productiveTime.todayActiveSeconds) / 3600;
	});
	const mindscapeTargetHours = $derived(
		Math.max(0.5, (productiveTime.remoteToday?.target_minutes ?? 120) / 60)
	);
	const mindscapeMaxScale = $derived(Math.max(mindscapeActiveHours, mindscapeTargetHours) * 1.15);
	const mindscapeBarPct = $derived(
		Math.min(100, Math.round((mindscapeActiveHours / mindscapeMaxScale) * 100))
	);
	const mindscapeTargetPct = $derived(
		Math.min(95, Math.round((mindscapeTargetHours / mindscapeMaxScale) * 100))
	);

	const sleepBarPct = $derived(
		Math.min(
			100,
			Math.round(
				((todaySleep ?? TODAY_SUMMARY.sleep.hours) / (TODAY_SUMMARY.sleep.baseline * 1.19)) * 100
			)
		)
	);
	const sleepBaselinePct = $derived(Math.round((1 / 1.19) * 100));

	const tabFactor = $derived(TODAY_SUMMARY.explainerFactors.find((f) => f.id === 'tab_leave'));
	const tabMaxScale = $derived(
		Math.max(
			TODAY_SUMMARY.windowSignals.tabLeavePerWindow,
			TODAY_SUMMARY.windowSignals.baselineTabLeave
		) * 1.12
	);
	const tabBarPct = $derived(
		Math.min(100, Math.round((TODAY_SUMMARY.windowSignals.tabLeavePerWindow / tabMaxScale) * 100))
	);
	const tabBaselinePct = $derived(
		Math.min(95, Math.round((TODAY_SUMMARY.windowSignals.baselineTabLeave / tabMaxScale) * 100))
	);

	// Tren 14 hari (live API + check-ins + Point Primary hari ini dari hari pertama)
	const trendBaseline = $derived.by(() => {
		if (!isLive || !dashboardData) return TODAY_SUMMARY.stress.baseline;
		const stressFactor = (
			dashboardData.explainer?.factors ??
			dashboardData.summary?.top_factors ??
			[]
		).find((f) => f.code === 'stress' || f.code === 'stress_score');
		if (stressFactor && Number.isFinite(stressFactor.baseline) && stressFactor.baseline > 0) {
			return Math.round(stressFactor.baseline);
		}
		const validStressPoints = dashboardData.trend.filter(
			(p): p is typeof p & { stress_score: number } =>
				typeof p.stress_score === 'number' && Number.isFinite(p.stress_score)
		);
		if (validStressPoints.length > 0) {
			const avg =
				validStressPoints.reduce((acc, p) => acc + p.stress_score, 0) / validStressPoints.length;
			return Math.max(25, Math.min(85, Math.round(avg)));
		}
		return TODAY_SUMMARY.stress.baseline;
	});

	const trendChartData = $derived.by<DailyMetric[]>(() => {
		if (isPersonalMode) {
			return buildPointTrendSeries({
				todayIso: effectiveTodayIso,
				apiTrend: dashboardData?.trend ?? [],
				checkins: workspace.checkins,
				productiveDays: productiveTime.daysMap,
				todaySummary: pointSummary.hasAnyInput ? pointSummary : null,
				todayCheckin: todayServerCheckin
					? {
							sleepHours: todayServerCheckin.sleep_hours ?? undefined,
							mood: todayServerCheckin.mood,
							energy: todayServerCheckin.energy ?? undefined,
							subjectiveStress: todayServerCheckin.stress_self ?? undefined,
							tags: todayServerCheckin.tags
						}
					: null,
				baselineStress: trendBaseline,
				maxDays: 14
			});
		}
		if (isDemoMode && dashboardData && dashboardData.trend.length > 0) {
			return buildPointTrendSeries({
				todayIso: effectiveTodayIso,
				apiTrend: dashboardData.trend,
				checkins: workspace.checkins,
				productiveDays: productiveTime.daysMap,
				baselineStress: trendBaseline,
				maxDays: 14
			});
		}
		if (isDemoMode) return [];
		return checkin.last14Days;
	});

	// Focus DNA mini card (akun pribadi memakai data ritme & jam aktif user sendiri sejak hari ke-1)
	const focusDnaReady = $derived(Boolean(isLive && focusDnaData?.status === 'siap'));
	const userLiveGoldenWindow = $derived.by(() => {
		const remoteWin = productiveTime.remoteRhythm?.productive_window?.label;
		if (remoteWin) return remoteWin;
		const activeHours = productiveTime.todayHourlyBlocks
			.filter((b) => (b.activeSeconds ?? 0) > 0 || (b.completedSessions ?? 0) > 0)
			.sort((a, b) => b.score - a.score)
			.slice(0, 2)
			.map((b) => b.hour);
		return formatHourWindow(activeHours);
	});
	const userLiveSlumpWindow = $derived.by(() => {
		const remoteDist = productiveTime.remoteRhythm?.distraction_window?.label;
		if (remoteDist) return remoteDist;
		const slumpHours = productiveTime.todayHourlyBlocks
			.filter((b) => b.zone === 'lesu')
			.map((b) => b.hour);
		return formatHourWindow(slumpHours);
	});
	const goldenWindowDisplay = $derived(
		focusDnaReady && focusDnaData
			? (formatHourWindow(focusDnaData.golden_hours) ??
					userLiveGoldenWindow ??
					TODAY_SUMMARY.goldenWindow)
			: isPersonalMode
				? (userLiveGoldenWindow ?? '—')
				: TODAY_SUMMARY.goldenWindow
	);
	const slumpWindowDisplay = $derived(
		focusDnaReady && focusDnaData
			? (formatHourWindow(focusDnaData.sluggish_hours) ??
					userLiveSlumpWindow ??
					TODAY_SUMMARY.slumpWindow)
			: isPersonalMode
				? (userLiveSlumpWindow ?? 'Belum terdeteksi')
				: TODAY_SUMMARY.slumpWindow
	);
	const goldenBar = $derived(
		goldenWindowDisplay !== '—'
			? windowRangePct(goldenWindowDisplay)
			: { left: 37, width: 0, startLabel: '—' }
	);
	const slumpBar = $derived(
		slumpWindowDisplay.includes('–')
			? windowRangePct(slumpWindowDisplay)
			: { left: 58, width: 0, startLabel: '—' }
	);

	// Prediksi 7 hari mini card (terpisah: Akun Pribadi vs Akun Demo vs Tamu)
	const forecastReady = $derived(
		Boolean(isLive && forecastData?.status === 'siap' && forecastData.summary)
	);
	const burnoutRiskPct = $derived.by<number | null>(() => {
		if (forecastReady && forecastData?.summary) {
			const raw = forecastData.summary.peak_risk ?? forecastData.summary.average_risk;
			return raw <= 1 ? Math.round(raw * 100) : Math.round(raw);
		}
		return isGuestMode ? TODAY_SUMMARY.burnoutRiskPct : null;
	});
	const forecastNote = $derived.by(() => {
		if (isLive && forecastData) {
			if (forecastData.status === 'siap' && forecastData.summary) {
				const topDriver = forecastData.drivers[0]?.label;
				const peakDate = forecastData.summary.peak_date
					? formatShortDate(forecastData.summary.peak_date)
					: null;
				if (topDriver && peakDate) {
					return `Puncak diproyeksikan ${peakDate}. Faktor utama: ${topDriver}.`;
				}
				if (topDriver) return `Faktor utama pendorong risiko: ${topDriver}.`;
				return `Arah tren 7 hari ke depan: ${forecastData.summary.direction || 'stabil'}.`;
			}
			return `Data pribadimu baru terkumpul ${forecastData.data_days} hari — butuh ${forecastData.days_needed} hari lagi untuk proyeksi 7 hari.`;
		}
		if (isPersonalMode) {
			return 'Isi check-in harian dan aktifkan izin perilaku agar proyeksi burnout 7 hari personal terbentuk.';
		}
		if (isDemoMode) {
			return 'Menyelaraskan proyeksi 7 hari dari data demo…';
		}
		return `Beban berpotensi menyentuh ambang waspada bila tidur tetap di bawah ${formatNumber(TODAY_SUMMARY.sleep.baseline, 1)} jam.`;
	});

	// Quest safety pause
	const questsPausedBySafety = $derived(
		isLive && Boolean(questsData?.pausedBySafety || safetyStore.pausedQuests)
	);

	// Weekly Reflection deltas
	const weeklyStressDelta = $derived(
		weeklyData ? formatDeltaBadge(weeklyData.stressDelta, '', true) : null
	);
	const weeklyFocusDelta = $derived(
		weeklyData ? formatDeltaBadge(weeklyData.focusDelta, '', false) : null
	);
	const weeklySleepDelta = $derived(
		weeklyData ? formatDeltaBadge(weeklyData.sleepDelta, 'j', false) : null
	);
</script>

<svelte:head>
	<title>Ringkasan · Mindscape</title>
</svelte:head>

<!-- Mini popup pemberitahuan penghitung Jam Produktif aktif sejak awal di Dashboard -->
<ProductiveNoticePopup />

<div class="mx-auto max-w-[1100px] space-y-6">
	<!-- 1. Editorial Header -->
	<header class="anim-fade-up flex flex-wrap items-center justify-between gap-4 pb-1">
		<div class="flex flex-col gap-1">
			<h1
				class="font-display text-[26px] leading-[32px] font-semibold tracking-[-0.02em] text-heading sm:text-[32px] sm:leading-[38px]"
			>
				{greeting}, <AccentText>{displayName}.</AccentText>
			</h1>
			<p class="text-sm text-ink-2 sm:text-[15px]">{formattedDate}</p>
		</div>

		<div class="flex flex-wrap items-center gap-2 print:hidden">
			{#if isLive}
				<button
					type="button"
					onclick={handleRecompute}
					disabled={recomputing}
					aria-label="Segarkan analisis"
					title="Segarkan analisis"
					class="press inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-border-strong bg-surface text-ink-2 shadow-soft transition-colors hover:bg-canvas hover:text-heading disabled:cursor-wait disabled:opacity-60"
				>
					<RefreshCw
						class="size-4 {recomputing ? 'animate-spin text-ocean' : ''}"
						aria-hidden="true"
					/>
				</button>
			{/if}
			<Button href="/app/checkin" variant="outline" shape="pill" class="px-5">
				Check-in 30 dtk
			</Button>
			<Button href="/app/focus" variant="deep" shape="pill" class="px-5">Mulai Focus Room</Button>
		</div>
	</header>

	{#if isLive && consentRequiredSignal}
		<!-- Banner tenang ketika izin sinyal (mis. typing_dynamics) dicabut -->
		<div
			role="status"
			class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber/45 bg-amber-tint/70 px-4 py-3.5 print:hidden"
		>
			<div class="flex items-start gap-2.5 text-xs leading-relaxed text-amber-ink sm:text-[13px]">
				<Lock class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
				<span>
					{consentRequiredMsg ||
						'Sebagian analisis otomatis dijeda karena izin sinyal perilaku sedang dinonaktifkan.'}
				</span>
			</div>
			<Button
				href="/app/privasi?signal={encodeURIComponent(consentRequiredSignal)}"
				variant="outline"
				shape="pill"
				size="md"
				class="px-4 text-xs"
			>
				Atur di Privasi
			</Button>
		</div>
	{:else if isPersonalCollecting}
		<!-- Strip ajakan pengisian menu pertama hari ini (tanpa menahan 7 hari) -->
		<div
			role="status"
			class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ocean/30 bg-subtle/80 px-4 py-3 print:hidden"
		>
			<p class="text-xs leading-relaxed text-ink-2 sm:text-[13px]">
				<strong class="font-semibold text-heading"> Belum ada input menu hari ini. </strong>
				Isi salah satu menu (Check-in 30 detik, Focus Room, atau Langkah Ringan) — poin, indeks, dan grafik
				trenmu langsung muncul mulai hari ini.
			</p>
			<Button href="/app/checkin" variant="deep" shape="pill" size="md" class="px-4 text-xs">
				Isi Check-in Hari Ini
			</Button>
		</div>
	{/if}

	{#if isLoading || isAwaitingLiveSync}
		<div class="space-y-6">
			<Card padding="lg" class="rounded-[20px]">
				<Skeleton lines={5} label="Memuat insight harian" />
			</Card>
			<div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
				<Card class="rounded-2xl lg:col-span-7">
					<Skeleton lines={6} label="Memuat grafik tren 14 hari" />
				</Card>
				<div class="flex flex-col gap-6 lg:col-span-5">
					<Card class="rounded-2xl"><Skeleton lines={4} label="Memuat Focus DNA" /></Card>
					<Card class="rounded-2xl"><Skeleton lines={4} label="Memuat langkah ringan" /></Card>
				</div>
			</div>
		</div>
	{:else if isError}
		<Card class="rounded-2xl">
			<EmptyState
				icon={RefreshCw}
				title="Ringkasan belum bisa dimuat"
				body={remoteError ||
					'Terjadi kendala sementara saat membaca data. Coba muat ulang halaman ini.'}
			>
				{#snippet action()}
					{#if isLive}
						<Button
							variant="outline"
							shape="pill"
							icon={RefreshCw}
							onclick={() => loadLiveDashboard()}
						>
							Coba lagi
						</Button>
					{:else}
						<Button href="/app" variant="outline" shape="pill" icon={RefreshCw}>Coba lagi</Button>
					{/if}
				{/snippet}
			</EmptyState>
		</Card>
	{:else if isEmpty}
		<Card class="rounded-2xl">
			<EmptyState
				icon={Inbox}
				title="Belum ada data perilaku"
				body="Semua data telah dihapus atau belum ada catatan. Mulai dengan check-in singkat atau sesi Focus Room."
			>
				{#snippet action()}
					<div class="flex flex-wrap justify-center gap-3">
						<Button href="/app/checkin" variant="deep" shape="pill" icon={CalendarCheck2}>
							Isi check-in pertama
						</Button>
						{#if isLive}
							<Button href="/app/focus" variant="outline" shape="pill">Mulai Focus Room</Button>
						{:else}
							<Button variant="outline" shape="pill" onclick={() => baselineStatus.restoreDemo()}>
								Pulihkan data demo
							</Button>
						{/if}
					</div>
				{/snippet}
			</EmptyState>
		</Card>
	{:else}
		<!-- 2. Hero DeepPanel Insight Card -->
		<DeepPanel
			as="section"
			aria-label="Insight utama"
			class="anim-fade-up flex flex-col gap-5 p-5 sm:gap-6 sm:p-8 print:break-inside-avoid"
		>
			<WaveArt variant="strip" marker={{ x: 760, y: 74 }} class="opacity-85" />

			<!-- Baris Metadata Atas -->
			<div class="relative z-10 flex flex-wrap items-center justify-between gap-2">
				<Eyebrow onDeep tone={heroTone} class="tracking-normal [text-transform:none]">
					{heroEyebrow}
				</Eyebrow>
				<Eyebrow onDeep tone="teal" class="tracking-normal [text-transform:none]">
					{#if isPersonalMode && pointSummary.hasAnyInput}
						Poin Utama: {pointSummary.filledEarnedPoints}/{pointSummary.filledMaxPoints} pt · {pointSummary.filledMenuCount}/{pointSummary.totalMenuCount}
						Menu
					{:else if isPersonalMode}
						Hari ke-{Math.max(1, activeDaysCount)} · Sistem Poin Utama
					{:else}
						Keyakinan: {confidenceLabel} · {activeDaysCount} Hari
					{/if}
				</Eyebrow>
			</div>

			<!-- Split 2 Kolom (65% Kiri / 35% Kanan) -->
			<div
				class="relative z-10 grid grid-cols-1 items-center gap-6 lg:grid-cols-[65fr_35fr] lg:gap-8"
			>
				<!-- Kolom Kiri: Headline + Ringkasan Poin Menu Playground -->
				<div class="order-2 flex flex-col gap-5 lg:order-1">
					{#if isFallback}
						<div class="space-y-2">
							<span
								class="font-metric inline-flex items-center rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] text-on-deep-2"
							>
								Ringkasan angka lokal
							</span>
							<h2
								class="font-display text-[20px] leading-[1.35] font-medium text-[#F8FAFC] text-balance sm:text-[24px]"
							>
								{TODAY_SUMMARY.insight.fallbackBody}
							</h2>
						</div>
					{:else if isPersonalMode && pointSummary.hasAnyInput}
						<h2
							class="font-display text-[20px] leading-[1.32] font-medium text-[#F8FAFC] text-balance sm:text-[26px] sm:leading-[1.3]"
						>
							{pointSummary.headlineStatement}
						</h2>
					{:else if hasLiveSummary && dashboardData?.insight}
						{@const rawTitle = dashboardData.insight.title.replace(/\.$/, '')}
						{@const parts = rawTitle.split(' ')}
						<h2
							class="font-display text-[20px] leading-[1.32] font-medium text-[#F8FAFC] text-balance sm:text-[26px] sm:leading-[1.3]"
						>
							{#if parts.length > 3}
								{parts.slice(0, -2).join(' ')}
								<AccentText tone={heroTone === 'amber' ? 'amber' : 'ocean'}>
									{parts.slice(-2).join(' ')}
								</AccentText>
								— ambil jeda singkat sebelum lanjut.
							{:else}
								{rawTitle} —
								<AccentText tone={heroTone === 'amber' ? 'amber' : 'ocean'}>
									ambil jeda singkat
								</AccentText>
								sebelum lanjut.
							{/if}
						</h2>
					{:else if isPersonalMode}
						<h2
							class="font-display text-[20px] leading-[1.32] font-medium text-[#F8FAFC] text-balance sm:text-[26px] sm:leading-[1.3]"
						>
							Isi minimal satu menu hari ini — mulai
							<AccentText tone="ocean">Check-in 30 detik</AccentText> atau Focus Room agar poin dan indeksmu
							langsung terbaca.
						</h2>
					{:else if isDemoMode}
						<h2
							class="font-display text-[20px] leading-[1.32] font-medium text-[#F8FAFC] text-balance sm:text-[26px] sm:leading-[1.3]"
						>
							Menyelaraskan ringkasan
							<AccentText tone="ocean">Mode Demo 30 hari</AccentText> dari server…
						</h2>
					{:else}
						<h2
							class="font-display text-[20px] leading-[1.32] font-medium text-[#F8FAFC] text-balance sm:text-[26px] sm:leading-[1.3]"
						>
							Waktu di Mindscape dan pindah tab meningkat sejak 20:00 —
							<AccentText tone="amber">ambil jeda 10 menit</AccentText> sebelum lanjut.
						</h2>
					{/if}

					<!-- Blok Interaktif "Kenapa saya bilang ini?" & Poin Menu Playground -->
					<div
						class="flex flex-col gap-3 rounded-[12px] border border-white/15 bg-white/[0.04] p-4"
					>
						{#if isPersonalMode}
							<button
								type="button"
								onclick={() => (showAllSignals = !showAllSignals)}
								aria-expanded={showAllSignals}
								aria-controls="sinyal-detail-panel"
								class="flex w-full items-center justify-between gap-2 text-left transition-opacity hover:opacity-90"
							>
								<span class="text-xs font-semibold text-white">
									Rincian Poin Menu Playground ({pointSummary.totalEarnedPoints}/{pointSummary.totalMaxPoints}
									pt)
								</span>
								<span
									class="font-metric inline-flex items-center gap-1 text-xs leading-none text-[#99F6E4]"
								>
									<span>
										{showAllSignals ? '4 menu' : `${pointSummary.filledMenuCount} terisi · semua 4`}
									</span>
									<ChevronDown
										class="size-3.5 transition-transform duration-200 {showAllSignals
											? 'rotate-180'
											: ''}"
										aria-hidden="true"
									/>
								</span>
							</button>

							<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
								{#each pointSummary.menus.slice(0, 2) as menu (menu.id)}
									{@const pct = Math.round((menu.earnedPoints / menu.maxPoints) * 100)}
									<a
										href={resolve(menu.href as '/app/checkin' | '/app/focus')}
										class="group flex flex-col gap-1.5"
									>
										<div class="font-metric flex items-center justify-between gap-2 text-xs">
											<span class="truncate text-on-deep-2 group-hover:text-white">
												{menu.label}
											</span>
											<span class="shrink-0 font-medium text-white">
												{menu.earnedPoints}/{menu.maxPoints} pt
											</span>
										</div>
										<div class="relative h-2 w-full rounded-full bg-white/15">
											<div
												class="h-full rounded-full transition-[width] duration-500 ease-out {menu.filled
													? 'bg-[#2DD4BF]'
													: 'bg-white/25'}"
												style="width: {menu.filled ? Math.max(8, pct) : 0}%;"
											></div>
										</div>
										<div
											class="flex items-center justify-between gap-2 text-[11px] leading-tight text-on-deep-2"
										>
											<span class="truncate">{menu.statement}</span>
											<span
												class="font-metric shrink-0 {menu.filled
													? 'text-[#99F6E4]'
													: 'text-on-deep-2/70'}"
											>
												{menu.filled ? 'Terisi' : 'Belum diisi'}
											</span>
										</div>
									</a>
								{/each}
							</div>

							{#if showAllSignals}
								<div
									id="sinyal-detail-panel"
									class="anim-fade-up flex flex-col gap-3 border-t border-white/15 pt-3"
								>
									<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
										{#each pointSummary.menus.slice(2) as menu (menu.id)}
											{@const pct = Math.round((menu.earnedPoints / menu.maxPoints) * 100)}
											<a
												href={resolve(menu.href as '/app' | '/app/focus-dna')}
												class="group flex flex-col gap-1.5"
											>
												<div class="font-metric flex items-center justify-between gap-2 text-xs">
													<span class="truncate text-on-deep-2 group-hover:text-white">
														{menu.label}
													</span>
													<span class="shrink-0 font-medium text-white">
														{menu.earnedPoints}/{menu.maxPoints} pt
													</span>
												</div>
												<div class="relative h-2 w-full rounded-full bg-white/15">
													<div
														class="h-full rounded-full transition-[width] duration-500 ease-out {menu.filled
															? 'bg-[#38BDF8]'
															: 'bg-white/25'}"
														style="width: {menu.filled ? Math.max(8, pct) : 0}%;"
													></div>
												</div>
												<p class="truncate text-[11px] text-on-deep-2">{menu.statement}</p>
											</a>
										{/each}
									</div>
									<div
										class="flex flex-wrap items-center justify-between gap-2 text-xs text-on-deep-2"
									>
										<p class="leading-relaxed">
											Indeks dihitung langsung dari menu yang sudah diisi hari ini, walau baru satu
											menu.
										</p>
										<a
											href={resolve('/app/coach')}
											class="inline-flex items-center gap-1 font-semibold text-[#99F6E4] hover:underline"
										>
											Bahas bersama Coach AI
											<ArrowRight class="size-3.5" aria-hidden="true" />
										</a>
									</div>
								</div>
							{/if}
						{:else if hasLiveSummary && dashboardData}
							<button
								type="button"
								onclick={() => (showAllSignals = !showAllSignals)}
								aria-expanded={showAllSignals}
								aria-controls="sinyal-detail-panel"
								class="flex w-full items-center justify-between gap-2 text-left transition-opacity hover:opacity-90"
							>
								<span class="text-xs font-semibold text-white">
									{dashboardData.explainer?.question || 'Kenapa saya bilang ini?'}
								</span>
								<span
									class="font-metric inline-flex items-center gap-1 text-xs leading-none text-[#99F6E4]"
								>
									<span>
										{#if liveFactors.length === 0}
											Sinyal harian
										{:else if showAllSignals}
											{liveFactors.length} sinyal utama
										{:else}
											{Math.min(2, liveFactors.length)} sinyal utama
										{/if}
									</span>
									<ChevronDown
										class="size-3.5 transition-transform duration-200 {showAllSignals
											? 'rotate-180'
											: ''}"
										aria-hidden="true"
									/>
								</span>
							</button>

							{#if primaryLiveFactors.length > 0}
								<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
									{#each primaryLiveFactors as factor (factor.code)}
										<div class="flex flex-col gap-1.5">
											<div class="font-metric flex items-center justify-between gap-2 text-xs">
												<span class="truncate text-on-deep-2">{factor.label}</span>
												<span class="shrink-0 font-medium text-white">
													{factor.valueText} vs {factor.baselineText}
												</span>
											</div>
											<div class="relative h-2 w-full rounded-full bg-white/15">
												<div
													class="h-full rounded-full transition-[width] duration-500 ease-out"
													style="width: {factor.barPct}%; background-color: {factor.barColor};"
												></div>
												<span
													class="absolute -top-1 -bottom-1 border-l-2 border-dashed border-white/90"
													style="left: {factor.baselinePct}%;"
													aria-hidden="true"
												></span>
											</div>
											<div
												class="flex items-center justify-between text-[11px] leading-none text-on-deep-2"
											>
												<span class="font-metric">Baseline {factor.baselineText}</span>
												<span class="font-metric text-[#FDE68A]">{factor.sigmaText}</span>
											</div>
										</div>
									{/each}
								</div>
							{:else}
								<p class="text-xs leading-relaxed text-on-deep-2">
									Sinyal harianmu sedang dianalisis terhadap baseline personal.
								</p>
							{/if}

							{#if showAllSignals}
								<div
									id="sinyal-detail-panel"
									class="anim-fade-up flex flex-col gap-3 border-t border-white/15 pt-3"
								>
									{#each extraLiveFactors as factor (factor.code)}
										<div class="flex flex-col gap-1.5">
											<div
												class="font-metric flex flex-wrap items-center justify-between gap-2 text-xs"
											>
												<span class="text-on-deep-2">{factor.label}</span>
												<span class="font-medium text-white">
													{factor.valueText} vs {factor.baselineText}
													<span class="ml-1 text-[#FDE68A]">({factor.sigmaText})</span>
												</span>
											</div>
											<div class="relative h-2 w-full rounded-full bg-white/15">
												<div
													class="h-full rounded-full transition-[width] duration-500 ease-out"
													style="width: {factor.barPct}%; background-color: {factor.barColor};"
												></div>
												<span
													class="absolute -top-1 -bottom-1 border-l-2 border-dashed border-white/90"
													style="left: {factor.baselinePct}%;"
													aria-hidden="true"
												></span>
											</div>
										</div>
									{/each}
									<div
										class="flex flex-wrap items-center justify-between gap-2 text-xs text-on-deep-2"
									>
										<p class="leading-relaxed">
											{dashboardData.disclaimer ||
												'Angka dibandingkan dengan baseline personalmu sendiri, bukan standar klinis.'}
										</p>
										<a
											href={resolve('/app/coach')}
											class="inline-flex items-center gap-1 font-semibold text-[#99F6E4] hover:underline"
										>
											Bahas bersama Coach AI
											<ArrowRight class="size-3.5" aria-hidden="true" />
										</a>
									</div>
								</div>
							{/if}
						{:else}
							<button
								type="button"
								onclick={() => (showAllSignals = !showAllSignals)}
								aria-expanded={showAllSignals}
								aria-controls="sinyal-detail-panel"
								class="flex w-full items-center justify-between gap-2 text-left transition-opacity hover:opacity-90"
							>
								<span class="text-xs font-semibold text-white">
									{isPersonalMode ? 'Pratinjau · ' : ''}Kenapa saya bilang ini?
								</span>
								<span
									class="font-metric inline-flex items-center gap-1 text-xs leading-none text-[#99F6E4]"
								>
									<span>
										{showAllSignals
											? `${TODAY_SUMMARY.explainerFactors.length} sinyal utama`
											: '2 sinyal utama'}
									</span>
									<ChevronDown
										class="size-3.5 transition-transform duration-200 {showAllSignals
											? 'rotate-180'
											: ''}"
										aria-hidden="true"
									/>
								</span>
							</button>

							<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
								<!-- Sinyal 1: Waktu di Mindscape -->
								<div class="flex flex-col gap-1.5">
									<div class="font-metric flex items-center justify-between text-xs">
										<span class="text-on-deep-2">Waktu di Mindscape</span>
										<span class="font-medium text-white">
											{formatNumber(mindscapeActiveHours, 1)}j aktif vs target {formatNumber(
												mindscapeTargetHours,
												1
											)}j
										</span>
									</div>
									<div class="relative h-2 w-full rounded-full bg-white/15">
										<div
											class="h-full rounded-full bg-[#38BDF8] transition-[width] duration-500 ease-out"
											style="width: {mindscapeBarPct}%;"
										></div>
										<span
											class="absolute -top-1 -bottom-1 border-l-2 border-dashed border-white/90"
											style="left: {mindscapeTargetPct}%;"
											aria-hidden="true"
										></span>
									</div>
									<div class="relative h-3.5">
										<span
											class="font-metric absolute -translate-x-1/2 text-[11px] leading-none text-on-deep-2"
											style="left: {mindscapeTargetPct}%;"
										>
											Target
										</span>
									</div>
								</div>

								<!-- Sinyal 2: Tidur semalam (sinkron dengan checkin.today.sleepHours) -->
								<div class="flex flex-col gap-1.5">
									<div class="font-metric flex items-center justify-between text-xs">
										<span class="text-on-deep-2">Tidur semalam</span>
										<span class="font-medium text-white">
											{formatNumber(todaySleep ?? TODAY_SUMMARY.sleep.hours, 1)}j vs {formatNumber(
												TODAY_SUMMARY.sleep.baseline,
												1
											)}j
										</span>
									</div>
									<div class="relative h-2 w-full rounded-full bg-white/15">
										<div
											class="h-full rounded-full bg-[#FBBF24] transition-[width] duration-500 ease-out"
											style="width: {sleepBarPct}%;"
										></div>
										<span
											class="absolute -top-1 -bottom-1 border-l-2 border-dashed border-white/90"
											style="left: {sleepBaselinePct}%;"
											aria-hidden="true"
										></span>
									</div>
									<div class="flex justify-end pr-[8%]">
										<span class="font-metric text-[11px] text-on-deep-2">Baseline</span>
									</div>
								</div>
							</div>

							<!-- Detail Faktor ke-3 (tab_leave) saat diklik -->
							{#if showAllSignals && tabFactor}
								<div
									id="sinyal-detail-panel"
									class="anim-fade-up flex flex-col gap-2.5 border-t border-white/15 pt-3"
								>
									<div class="flex flex-col gap-1.5">
										<div
											class="font-metric flex flex-wrap items-center justify-between gap-2 text-xs"
										>
											<span class="text-on-deep-2">{tabFactor.label}</span>
											<span class="font-medium text-white">
												{TODAY_SUMMARY.windowSignals.tabLeavePerWindow} vs
												{TODAY_SUMMARY.windowSignals.baselineTabLeave} kali /
												{TODAY_SUMMARY.windowSignals.windowMinutes} mnt
												<span class="ml-1 text-[#FDE68A]">({tabFactor.delta})</span>
											</span>
										</div>
										<div class="relative h-2 w-full rounded-full bg-white/15">
											<div
												class="h-full rounded-full bg-[#F59E0B] transition-[width] duration-500 ease-out"
												style="width: {tabBarPct}%;"
											></div>
											<span
												class="absolute -top-1 -bottom-1 border-l-2 border-dashed border-white/90"
												style="left: {tabBaselinePct}%;"
												aria-hidden="true"
											></span>
										</div>
									</div>
									<div
										class="flex flex-wrap items-center justify-between gap-2 text-xs text-on-deep-2"
									>
										<p class="leading-relaxed">{tabFactor.note}</p>
										<a
											href={resolve(TODAY_SUMMARY.insight.actionHref)}
											class="inline-flex items-center gap-1 font-semibold text-[#99F6E4] hover:underline"
										>
											{TODAY_SUMMARY.insight.actionLabel}
											<ArrowRight class="size-3.5" aria-hidden="true" />
										</a>
									</div>
								</div>
							{/if}
						{/if}
					</div>
				</div>

				<!-- Kolom Kanan: Indeks Stres + Sub-stats -->
				<div
					class="order-1 flex flex-col items-start justify-center gap-3.5 lg:order-2 lg:items-end lg:border-l lg:border-white/15 lg:pl-6"
				>
					<div
						class="flex w-full items-end justify-between gap-3 lg:w-auto lg:flex-col lg:items-end lg:gap-1"
					>
						<div class="flex flex-col items-start gap-1 lg:items-end">
							<span class="font-metric text-xs leading-none text-on-deep-2">
								Indeks stres saat ini
							</span>
							<div class="flex items-baseline gap-1.5">
								{#if stressScore !== null}
									<CountUp
										value={stressScore}
										class="font-display text-[56px] leading-none font-medium text-white sm:text-[68px]"
									/>
								{:else}
									<span
										class="font-display text-[56px] leading-none font-medium text-white/80 sm:text-[68px]"
									>
										—
									</span>
								{/if}
								<span class="font-metric text-sm text-on-deep-2">/100</span>
							</div>
						</div>

						<span
							class="font-metric inline-flex items-center rounded-full border px-3 py-1 text-xs lg:mt-1 {stressSigma !==
							null
								? 'border-[#FBBF24]/45 bg-[#F59E0B]/20 text-[#FDE68A]'
								: 'border-white/20 bg-white/10 text-on-deep-2'}"
						>
							{#if stressSigma !== null}
								{formatSigma(stressSigma)} · {sigmaCaption}
							{:else}
								{sigmaCaption}
							{/if}
						</span>
					</div>

					<div class="font-metric flex flex-wrap items-center gap-2.5 pt-1 text-xs text-[#E2E8F0]">
						<span class="rounded-lg border border-white/15 bg-white/10 px-3 py-1.5">
							Fokus {focusScore !== null ? focusScore : '—'}
						</span>
						<span class="rounded-lg border border-white/15 bg-white/10 px-3 py-1.5">
							Tidur {todaySleep !== null ? `${formatNumber(todaySleep, 1)} jam` : '—'}
						</span>
					</div>
				</div>
			</div>
		</DeepPanel>

		<!-- 3. Aksi Cepat Utama: Langkah Ringan Hari Ini / Recharge Quest -->
		<MicroBreakCard
			layout="banner"
			remoteQuests={isLive ? questsData?.quests : undefined}
			remoteLoaded={isLive && Boolean(questsData)}
			onReload={isLive
				? async () => {
						const res = await fetchQuestsToday();
						workspace.quests = res;
					}
				: undefined}
			pausedBySafety={questsPausedBySafety}
			onQuestRespond={isLive ? handleQuestRespond : undefined}
		/>

		<!-- 4. Grid Bawah (12 kolom: 7 Kiri + 5 Kanan) -->
		<div
			use:revealGroup={{ gap: 0.08 }}
			class="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12"
		>
			<!-- Kiri (7 kolom): Tren 14 Hari -->
			<div data-item class="lg:col-span-7 print:break-inside-avoid">
				{#if trendChartData.length > 0}
					<TrendChart
						data={trendChartData}
						baseline={trendBaseline}
						title="Tren stres & fokus · {trendChartData.length} hari tercatat"
						subtitle="Rekap hingga 14 hari · Hari Ini sebagai sheet poin utama"
						class="h-full"
					/>
				{:else}
					<Card
						padding="lg"
						class="flex h-full min-h-[320px] flex-col justify-between gap-4 rounded-2xl"
					>
						<div>
							<h3 class="font-display text-headline-md font-medium text-heading">
								Tren stres &amp; fokus · 14 hari
							</h3>
							<p class="mt-0.5 text-xs text-ink-2">
								Rekap harian · langsung tampil mulai dari 1 input menu hari ini
							</p>
						</div>
						<div
							class="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border-strong bg-canvas/70 px-6 py-8 text-center"
						>
							<p class="font-display text-base font-medium text-heading">
								{isPersonalMode ? 'Belum ada input menu hari ini' : 'Menyiapkan grafik tren…'}
							</p>
							<p class="max-w-sm text-xs leading-relaxed text-ink-2">
								{isPersonalMode
									? 'Isi salah satu menu (Check-in 30 detik, Focus Room, atau Langkah Ringan) agar grafik stres, fokus, dan sheet poin harimu langsung muncul hari ini.'
									: 'Memuat data tren 14 hari dari sesi Mode Demo.'}
							</p>
							{#if isPersonalMode}
								<Button
									href="/app/checkin"
									variant="outline"
									shape="pill"
									size="md"
									class="mt-1 text-xs"
								>
									Isi Check-in Hari Ini
								</Button>
							{/if}
						</div>
					</Card>
				{/if}
			</div>

			<!-- Kanan (5 kolom): Focus DNA Mini + Ringkasan Cepat ke Prediksi & Coach -->
			<div data-item class="flex flex-col gap-6 lg:col-span-5">
				<!-- Kartu Focus DNA Mini -->
				<section
					aria-label="Focus DNA"
					class="lift flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 shadow-soft sm:p-6 print:break-inside-avoid"
				>
					<div class="flex items-center justify-between gap-2">
						<h3 class="font-display text-headline-md font-medium text-heading">Focus DNA</h3>
						<span
							class="font-metric text-xs leading-none {isPersonalMode ? 'text-teal' : 'text-ink-2'}"
						>
							{#if focusDnaReady && focusDnaData}
								{focusDnaData.active_days} hari aktif
							{:else if isPersonalMode}
								Hari ini · {productiveTime.todayActiveHourCount} jam aktif
							{:else}
								Ritme 24 jam
							{/if}
						</span>
					</div>

					<a
						href={resolve('/app/focus-dna')}
						aria-label="Buka halaman Focus DNA — Jam emas {goldenWindowDisplay}, jam lesu {slumpWindowDisplay}"
						class="group flex flex-col gap-1.5 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ocean"
					>
						<div
							class="relative flex h-7 w-full items-center overflow-hidden rounded-full border border-border bg-canvas transition-colors duration-[var(--dur-state)] group-hover:border-border-strong"
						>
							<div
								class="absolute h-full border-x border-teal bg-teal/25"
								style="left: {goldenBar.left}%; width: {goldenBar.width}%;"
								title="Jam emas {goldenWindowDisplay}"
							></div>
							<div
								class="absolute h-full border-x border-amber bg-amber/25"
								style="left: {slumpBar.left}%; width: {slumpBar.width}%;"
								title="Jam lesu {slumpWindowDisplay}"
							></div>
						</div>
						<div
							class="font-metric flex items-center justify-between px-0.5 text-xs leading-none text-ink-2"
						>
							<span>00:00</span>
							<span class="font-medium text-teal">{goldenBar.startLabel}</span>
							<span class="font-medium text-amber-ink">{slumpBar.startLabel}</span>
							<span>24:00</span>
						</div>
					</a>

					<div class="grid grid-cols-2 gap-2.5">
						<a
							href={resolve('/app/focus-dna')}
							class="flex flex-col gap-0.5 rounded-xl border border-teal/40 bg-teal-subtle px-3 py-2 transition-colors duration-[var(--dur-state)] hover:border-teal"
						>
							<span class="inline-flex items-center gap-1.5 text-xs font-medium text-teal">
								<span class="size-1.5 rounded-full bg-teal" aria-hidden="true"></span>
								{focusDnaReady || goldenWindowDisplay !== '—' ? 'Jam emas' : 'Jam produktif'}
							</span>
							<span class="font-metric text-[13px] font-semibold text-teal">
								{focusDnaReady || goldenWindowDisplay !== '—'
									? goldenWindowDisplay
									: productiveTime.todayTimerDisplay}
							</span>
						</a>
						<a
							href={resolve('/app/focus-dna')}
							class="flex flex-col gap-0.5 rounded-xl border border-amber/50 bg-amber-tint px-3 py-2 transition-colors duration-[var(--dur-state)] hover:border-amber"
						>
							<span class="text-xs font-medium text-amber-ink">Jam lesu</span>
							<span class="font-metric text-[13px] font-medium text-amber-ink">
								{slumpWindowDisplay}
							</span>
						</a>
					</div>
				</section>

				<!-- Kartu Navigasi Preventif (Prediksi 7 Hari & Coach AI) -->
				<section
					aria-label="Tindak lanjut preventif"
					class="lift flex flex-1 flex-col justify-between gap-4 rounded-2xl border border-border bg-surface p-5 shadow-soft sm:p-6 print:break-inside-avoid"
				>
					<div class="flex items-start justify-between gap-3">
						<div>
							<p class="font-metric text-xs text-ink-3">Prediksi 7 hari</p>
							{#if isPersonalMode && !forecastReady}
								<p class="mt-1 font-display text-headline-md font-medium text-heading">
									Mengumpulkan pola ({forecastData?.data_days ?? 0}/14 hr)
								</p>
							{:else if burnoutRiskPct === null}
								<p class="mt-1 font-display text-headline-md font-medium text-heading">
									Memuat proyeksi…
								</p>
							{:else}
								<p class="mt-1 font-display text-headline-md font-medium text-heading">
									Risiko burnout <span class="font-metric text-amber-ink">{burnoutRiskPct}%</span>
								</p>
							{/if}
							<p class="mt-1 text-xs leading-relaxed text-ink-2">
								{forecastNote}
							</p>
						</div>
					</div>
					<div class="flex flex-wrap items-center gap-2.5 pt-1 print:hidden">
						<Button href="/app/prediksi" variant="outline" shape="pill" class="flex-1">
							Lihat Prediksi
						</Button>
						<Button
							href={resolve('/app/coach')}
							variant="secondary"
							shape="pill"
							icon={ArrowRight}
							class="flex-1"
						>
							Tanya Coach
						</Button>
					</div>
				</section>
			</div>
		</div>

		<!-- 5. Laporan Mingguan (7 hari) — tampil khusus saat dicetak PDF agar layar tetap ringkas -->
		{#if isLive && weeklyData}
			<section
				aria-label="Laporan Mingguan 7 hari"
				class="hidden rounded-2xl border border-border bg-surface p-5 shadow-soft sm:p-6 print:block print:break-inside-avoid"
			>
				<div
					class="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3.5"
				>
					<div class="flex items-center gap-2.5">
						<span
							class="inline-flex size-8 items-center justify-center rounded-full border border-teal/35 bg-teal-subtle text-teal"
						>
							<BookOpenCheck class="size-4" aria-hidden="true" />
						</span>
						<div>
							<h2 class="font-display text-headline-md font-medium text-heading">
								Laporan Mingguan (7 hari)
							</h2>
							{#if weeklyData.periodStart && weeklyData.periodEnd}
								<p class="font-metric text-xs text-ink-3">
									{formatShortDate(weeklyData.periodStart)} – {formatShortDate(
										weeklyData.periodEnd
									)}
								</p>
							{/if}
						</div>
					</div>

					<div class="font-metric flex flex-wrap items-center gap-2 text-xs text-ink-2">
						{#if weeklyData.checkinDays != null}
							<span class="rounded-full border border-border bg-canvas px-2.5 py-1">
								Check-in {weeklyData.checkinDays} hr
							</span>
						{/if}
						{#if weeklyData.questCompleted != null && weeklyData.questTotal != null}
							<span class="rounded-full border border-teal/35 bg-teal-subtle px-2.5 py-1 text-teal">
								Quest {weeklyData.questCompleted}/{weeklyData.questTotal}
							</span>
						{/if}
					</div>
				</div>

				{#if weeklyData.status === 'siap'}
					<div class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
						<div class="rounded-xl border border-border bg-canvas px-3.5 py-3">
							<p class="text-xs text-ink-3">Rata-rata Stres</p>
							<div class="mt-1 flex items-baseline justify-between gap-2">
								<span class="font-metric text-xl font-semibold text-heading">
									{weeklyData.stressAvg != null ? formatNumber(weeklyData.stressAvg, 0) : '—'}
									<span class="text-xs font-normal text-ink-3">/100</span>
								</span>
								{#if weeklyStressDelta}
									<span class="font-metric text-xs font-medium {weeklyStressDelta.toneClass}">
										{weeklyStressDelta.text} vs minggu lalu
									</span>
								{/if}
							</div>
						</div>

						<div class="rounded-xl border border-border bg-canvas px-3.5 py-3">
							<p class="text-xs text-ink-3">Rata-rata Fokus</p>
							<div class="mt-1 flex items-baseline justify-between gap-2">
								<span class="font-metric text-xl font-semibold text-heading">
									{weeklyData.focusAvg != null ? formatNumber(weeklyData.focusAvg, 0) : '—'}
									<span class="text-xs font-normal text-ink-3">/100</span>
								</span>
								{#if weeklyFocusDelta}
									<span class="font-metric text-xs font-medium {weeklyFocusDelta.toneClass}">
										{weeklyFocusDelta.text} vs minggu lalu
									</span>
								{/if}
							</div>
						</div>

						<div class="rounded-xl border border-border bg-canvas px-3.5 py-3">
							<p class="text-xs text-ink-3">Rata-rata Tidur</p>
							<div class="mt-1 flex items-baseline justify-between gap-2">
								<span class="font-metric text-xl font-semibold text-heading">
									{weeklyData.sleepAvg != null
										? `${formatNumber(weeklyData.sleepAvg, 1)} jam`
										: '—'}
								</span>
								{#if weeklySleepDelta}
									<span class="font-metric text-xs font-medium {weeklySleepDelta.toneClass}">
										{weeklySleepDelta.text} vs minggu lalu
									</span>
								{/if}
							</div>
						</div>
					</div>

					{#if weeklyData.summary || weeklyData.bestDay || weeklyData.hardestDay}
						<div class="mt-4 flex flex-wrap items-center justify-between gap-3">
							{#if weeklyData.summary}
								<p class="max-w-[68ch] text-sm leading-relaxed text-ink-2">
									{weeklyData.summary}
								</p>
							{/if}
							{#if weeklyData.bestDay || weeklyData.hardestDay}
								<div class="font-metric flex flex-wrap items-center gap-2 text-xs">
									{#if weeklyData.bestDay}
										<span
											class="rounded-lg border border-teal/35 bg-teal-subtle px-2.5 py-1 text-teal"
										>
											Hari terbaik: {weeklyData.bestDay}
										</span>
									{/if}
									{#if weeklyData.hardestDay}
										<span
											class="rounded-lg border border-amber/40 bg-amber-tint px-2.5 py-1 text-amber-ink"
										>
											Hari terberat: {weeklyData.hardestDay}
										</span>
									{/if}
								</div>
							{/if}
						</div>
					{/if}

					{#if weeklyData.reflections.length > 0}
						<div class="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
							{#each weeklyData.reflections.slice(0, 2) as question, i (i)}
								<div class="rounded-xl border border-border bg-subtle/50 px-3.5 py-3">
									<p class="font-metric text-[11px] font-medium text-ocean">
										Pertanyaan refleksi {i + 1}
									</p>
									<p class="mt-1 text-[13px] leading-relaxed text-heading">
										{question}
									</p>
								</div>
							{/each}
						</div>
					{/if}
				{:else}
					<p class="mt-3.5 text-sm leading-relaxed text-ink-2">
						{weeklyData.summary ||
							'Laporan mingguan akan muncul setelah beberapa hari check-in dan aktivitas Focus Room terkumpul.'}
					</p>
				{/if}
			</section>
		{/if}
	{/if}
</div>
