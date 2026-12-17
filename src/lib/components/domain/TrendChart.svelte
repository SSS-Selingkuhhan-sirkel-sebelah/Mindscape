<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import Card from '#lib/components/ui/Card.svelte';
	import type { DailyMetric } from '#lib/types/domain.js';
	import { formatNumber } from '#lib/utils/format.js';

	type Props = {
		data: DailyMetric[];
		baseline: number;
		title?: string;
		subtitle?: string;
		showFocus?: boolean;
		class?: string;
	};

	let {
		data,
		baseline,
		title = 'Tren stres & fokus · 14 hari',
		subtitle = 'Perbandingan terhadap baseline personalmu',
		showFocus = true,
		class: className = ''
	}: Props = $props();

	const uid = $props.id();

	let hoverIndex = $state<number | null>(null);
	let pinnedIndex = $state<number | null>(null);

	const activeIndex = $derived.by(() => {
		if (!data.length) return 0;
		const idx = hoverIndex ?? pinnedIndex ?? data.length - 1;
		return Math.max(0, Math.min(data.length - 1, idx));
	});

	const W = 580;
	const H = 220;
	const PLOT_LEFT = 48;
	const PLOT_RIGHT = 548;
	const PLOT_TOP = 24;
	const PLOT_BOTTOM = 174;
	const GRID_LEFT = 40;
	const GRID_RIGHT = 560;
	const innerW = PLOT_RIGHT - PLOT_LEFT;

	function xPos(i: number): number {
		if (data.length <= 1) return PLOT_LEFT + innerW / 2;
		return PLOT_LEFT + (i / (data.length - 1)) * innerW;
	}

	/** Skala 100=24, 75=74, 50=124, 25=174 (1 unit = 2px, selaras Stitch). */
	function yPos(val: number): number {
		const clamped = Math.max(20, Math.min(100, val));
		return PLOT_TOP + (100 - clamped) * 2;
	}

	/** Kurva Bezier halus (Catmull-Rom) dengan batas aman agar tidak overshoot. */
	function buildSmoothPath(points: { x: number; y: number }[]): string {
		if (!points.length) return '';
		if (points.length === 1) return `M ${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
		let d = `M ${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
		const tension = 0.2;
		for (let i = 0; i < points.length - 1; i++) {
			const p0 = points[Math.max(0, i - 1)];
			const p1 = points[i];
			const p2 = points[i + 1];
			const p3 = points[Math.min(points.length - 1, i + 2)];
			const cp1x = p1.x + (p2.x - p0.x) * tension;
			const cp1y = Math.max(PLOT_TOP, Math.min(PLOT_BOTTOM, p1.y + (p2.y - p0.y) * tension));
			const cp2x = p2.x - (p3.x - p1.x) * tension;
			const cp2y = Math.max(PLOT_TOP, Math.min(PLOT_BOTTOM, p2.y - (p3.y - p1.y) * tension));
			d += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
		}
		return d;
	}

	const stressPoints = $derived(data.map((d, i) => ({ x: xPos(i), y: yPos(d.stress) })));
	const focusPoints = $derived(data.map((d, i) => ({ x: xPos(i), y: yPos(d.focus) })));
	const recentSheets = $derived(data.slice(-7));

	const stressPath = $derived(buildSmoothPath(stressPoints));
	const focusPath = $derived(buildSmoothPath(focusPoints));

	const focusAreaPath = $derived.by(() => {
		if (!focusPath || !focusPoints.length) return '';
		const first = focusPoints[0];
		const last = focusPoints[focusPoints.length - 1];
		return `${focusPath} L ${last.x.toFixed(1)},${PLOT_BOTTOM} L ${first.x.toFixed(1)},${PLOT_BOTTOM} Z`;
	});

	const stressAreaPath = $derived.by(() => {
		if (!stressPath || !stressPoints.length) return '';
		const first = stressPoints[0];
		const last = stressPoints[stressPoints.length - 1];
		return `${stressPath} L ${last.x.toFixed(1)},${PLOT_BOTTOM} L ${first.x.toFixed(1)},${PLOT_BOTTOM} Z`;
	});

	const baselineY = $derived(yPos(baseline));
	const selected = $derived(data[activeIndex] ?? null);
	const activeX = $derived(data.length ? xPos(activeIndex) : PLOT_RIGHT);
	const activeStressY = $derived(selected ? yPos(selected.stress) : PLOT_BOTTOM);
	const activeFocusY = $derived(selected ? yPos(selected.focus) : PLOT_BOTTOM);

	const isTodaySelected = $derived(data.length > 0 && activeIndex === data.length - 1);

	const chipText = $derived.by(() => {
		if (!selected) return '';
		const dayText = isTodaySelected ? 'Hari Ini' : selected.label;
		return showFocus
			? `${dayText} · ${selected.stress} / ${selected.focus}`
			: `${dayText} · ${selected.stress}`;
	});

	const pillWidth = $derived(Math.max(118, chipText.length * 6.4 + 24));
	const pillX = $derived(
		Math.max(GRID_LEFT + 4, Math.min(GRID_RIGHT - pillWidth - 4, activeX - pillWidth + 10))
	);
	const pillY = $derived(Math.min(activeStressY, activeFocusY) < 56 ? 138 : 18);

	const xAxisTicks = $derived.by(() => {
		const n = data.length;
		if (!n) return [];
		const raw = [0, Math.round((n - 1) * 0.31), Math.round((n - 1) * 0.65), n - 1];
		const seen = new SvelteSet<number>();
		return raw
			.filter((i) => {
				if (seen.has(i)) return false;
				seen.add(i);
				return true;
			})
			.map((i) => {
				const daysAgo = n - 1 - i;
				const label = daysAgo === 0 ? 'Hari Ini' : `H-${daysAgo + 1}`;
				const anchor = n === 1 ? 'middle' : i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle';
				return { index: i, x: xPos(i), label, anchor, isToday: i === n - 1 };
			});
	});

	const summaryText = $derived.by(() => {
		if (!data.length) return 'Belum ada data tren.';
		const first = data[0];
		const last = data[data.length - 1];
		const maxStress = Math.max(...data.map((d) => d.stress));
		return `Grafik ${data.length} hari dari ${first.label} sampai ${last.label}. Skor stres hari terakhir ${last.stress}, fokus ${last.focus}, tertinggi ${maxStress}, baseline pribadi ${baseline}.`;
	});

	const sliderValueText = $derived(
		selected
			? `${isTodaySelected ? 'Hari Ini' : selected.label}: stres ${selected.stress}, fokus ${selected.focus}${
					selected.primaryPoints != null
						? `, poin ${selected.primaryPoints}/${selected.maxPoints ?? 100}`
						: ''
				}${selected.sleepHours > 0 ? `, tidur ${formatNumber(selected.sleepHours, 1)} jam` : ''}`
			: 'Belum ada data'
	);

	let svgEl = $state<SVGSVGElement | undefined>();

	function indexFromClientX(clientX: number): number {
		if (!svgEl || data.length <= 1) return 0;
		const rect = svgEl.getBoundingClientRect();
		if (rect.width <= 0) return data.length - 1;
		const svgX = ((clientX - rect.left) / rect.width) * W;
		const ratio = (svgX - PLOT_LEFT) / innerW;
		const idx = Math.round(ratio * (data.length - 1));
		return Math.max(0, Math.min(data.length - 1, idx));
	}

	function handlePointerMove(e: PointerEvent) {
		if (!data.length) return;
		hoverIndex = indexFromClientX(e.clientX);
	}

	function handleClick(e: MouseEvent) {
		if (!data.length) return;
		const idx = indexFromClientX(e.clientX);
		pinnedIndex = pinnedIndex === idx ? null : idx;
		hoverIndex = idx;
	}

	function handleKeydown(e: KeyboardEvent) {
		if (!data.length) return;
		if (e.key === 'ArrowLeft') {
			e.preventDefault();
			const next = Math.max(0, activeIndex - 1);
			pinnedIndex = next;
			hoverIndex = null;
		} else if (e.key === 'ArrowRight') {
			e.preventDefault();
			const next = Math.min(data.length - 1, activeIndex + 1);
			pinnedIndex = next;
			hoverIndex = null;
		} else if (e.key === 'Home') {
			e.preventDefault();
			pinnedIndex = 0;
			hoverIndex = null;
		} else if (e.key === 'End') {
			e.preventDefault();
			pinnedIndex = data.length - 1;
			hoverIndex = null;
		}
	}
</script>

<Card class="flex flex-col justify-between gap-4 rounded-2xl {className}">
	<div class="flex flex-wrap items-start justify-between gap-3">
		<div class="flex flex-col gap-0.5">
			<h2 class="font-display text-headline-md font-medium text-heading">{title}</h2>
			<p class="text-xs text-ink-2">{subtitle}</p>
		</div>

		<div class="flex flex-wrap items-center gap-4 text-xs font-medium text-ink-2">
			<span class="inline-flex items-center gap-1.5">
				<span class="inline-block h-0.5 w-3 rounded-full bg-amber"></span>
				Stres
			</span>
			{#if showFocus}
				<span class="inline-flex items-center gap-1.5">
					<span class="inline-block h-0.5 w-3 rounded-full bg-ocean"></span>
					Fokus
				</span>
			{/if}
			<span class="inline-flex items-center gap-1.5">
				<span class="inline-block w-3 border-t border-dashed border-ink-3"></span>
				Baseline
			</span>
		</div>
	</div>

	<div
		class="relative w-full cursor-pointer rounded-xl border border-border bg-canvas p-3 outline-none focus-visible:ring-2 focus-visible:ring-ocean sm:p-4"
		role="slider"
		aria-label="Telusuri data harian tren stres dan fokus"
		aria-valuemin={0}
		aria-valuemax={Math.max(0, data.length - 1)}
		aria-valuenow={activeIndex}
		aria-valuetext={sliderValueText}
		tabindex="0"
		onpointermove={handlePointerMove}
		onpointerleave={() => (hoverIndex = null)}
		onclick={handleClick}
		onkeydown={handleKeydown}
	>
		<svg
			bind:this={svgEl}
			viewBox="0 0 {W} {H}"
			class="h-auto w-full select-none"
			role="img"
			aria-label={summaryText}
		>
			<defs>
				<linearGradient id="{uid}-focus-area" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0%" stop-color="var(--ocean)" stop-opacity="0.22" />
					<stop offset="100%" stop-color="var(--ocean)" stop-opacity="0.01" />
				</linearGradient>
				<linearGradient id="{uid}-stress-area" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0%" stop-color="var(--amber)" stop-opacity="0.11" />
					<stop offset="100%" stop-color="var(--amber)" stop-opacity="0.0" />
				</linearGradient>
			</defs>

			<!-- Gridlines Y -->
			{#each [100, 75, 50, 25] as tick (tick)}
				{@const ty = yPos(tick)}
				<line
					x1={GRID_LEFT}
					y1={ty}
					x2={GRID_RIGHT}
					y2={ty}
					stroke="var(--border)"
					stroke-width="1"
				/>
				<text
					x="32"
					y={ty + 4}
					text-anchor="end"
					fill="var(--ink-3)"
					font-size="10.5"
					class="font-metric"
				>
					{tick}
				</text>
			{/each}

			<!-- Garis Baseline Pribadi -->
			<line
				x1={GRID_LEFT}
				y1={baselineY}
				x2={GRID_RIGHT}
				y2={baselineY}
				stroke="var(--ink-3)"
				stroke-width="1.4"
				stroke-dasharray="5 4"
			/>
			<text
				x={PLOT_LEFT}
				y={baselineY - 7}
				fill="var(--ink-2)"
				font-size="10.5"
				class="font-metric"
			>
				Baseline Pribadi
			</text>

			<!-- Area gradien lembut -->
			{#if showFocus && focusAreaPath}
				<path d={focusAreaPath} fill="url(#{uid}-focus-area)" />
			{/if}
			{#if stressAreaPath}
				<path d={stressAreaPath} fill="url(#{uid}-stress-area)" />
			{/if}

			<!-- Garis Fokus -->
			{#if showFocus && focusPath}
				<path
					d={focusPath}
					fill="none"
					stroke="var(--ocean)"
					stroke-width="2.4"
					stroke-linecap="round"
					stroke-linejoin="round"
					pathLength="1000"
					style="--len: 1000;"
					class="anim-draw"
				/>
			{/if}

			<!-- Garis Stres -->
			{#if stressPath}
				<path
					d={stressPath}
					fill="none"
					stroke="var(--amber)"
					stroke-width="2.4"
					stroke-linecap="round"
					stroke-linejoin="round"
					pathLength="1000"
					style="--len: 1000;"
					class="anim-draw"
				/>
			{/if}

			<!-- Titik data agar tren 1–7 hari tetap jelas terbaca -->
			{#if data.length <= 7}
				{#each data as d, i (d.date)}
					{#if i !== activeIndex}
						<circle
							cx={xPos(i)}
							cy={yPos(d.stress)}
							r="3"
							fill="var(--surface)"
							stroke="var(--amber)"
							stroke-width="1.75"
						/>
						{#if showFocus}
							<circle
								cx={xPos(i)}
								cy={yPos(d.focus)}
								r="3"
								fill="var(--surface)"
								stroke="var(--ocean)"
								stroke-width="1.75"
							/>
						{/if}
					{/if}
				{/each}
			{/if}

			<!-- Penanda aktif & garis panduan vertikal -->
			{#if selected}
				<g
					style="transform: translateX({activeX.toFixed(
						1
					)}px); transition: transform 160ms cubic-bezier(0.2, 0, 0, 1);"
				>
					<line
						x1="0"
						y1={PLOT_TOP}
						x2="0"
						y2={PLOT_BOTTOM}
						stroke="var(--border-strong)"
						stroke-width="1"
						stroke-dasharray="3 3"
					/>
					<circle
						cx="0"
						cy={activeStressY}
						r="4.5"
						fill="var(--amber-tint)"
						stroke="var(--amber)"
						stroke-width="2"
						style="transition: cy 160ms cubic-bezier(0.2, 0, 0, 1);"
					/>
					{#if showFocus}
						<circle
							cx="0"
							cy={activeFocusY}
							r="4.5"
							fill="var(--subtle)"
							stroke="var(--ocean)"
							stroke-width="2"
							style="transition: cy 160ms cubic-bezier(0.2, 0, 0, 1);"
						/>
					{/if}
				</g>

				<!-- Chip melayang aktif -->
				<g
					style="transform: translate({pillX.toFixed(1)}px, {pillY.toFixed(
						1
					)}px); transition: transform 180ms cubic-bezier(0.2, 0, 0, 1);"
					class="pointer-events-none"
				>
					<rect
						x="0"
						y="0"
						width={pillWidth}
						height="28"
						rx="14"
						fill="var(--deep)"
						stroke="var(--deep-border)"
						stroke-width="1"
					/>
					<text
						x={pillWidth / 2}
						y="17.5"
						text-anchor="middle"
						fill="var(--on-deep)"
						font-size="10.5"
						class="font-metric"
					>
						{chipText}
					</text>
				</g>
			{/if}

			<!-- Label Sumbu X -->
			{#each xAxisTicks as tick (tick.index)}
				<text
					x={tick.x}
					y="200"
					text-anchor={tick.anchor}
					fill={tick.isToday ? 'var(--heading)' : 'var(--ink-2)'}
					font-size="10.5"
					font-weight={tick.isToday ? '600' : '400'}
					class="font-metric"
				>
					{tick.label}
				</text>
			{/each}
		</svg>
	</div>

	{#if selected}
		<div class="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-2">
			<div class="flex flex-wrap items-center gap-x-3 gap-y-1">
				<span class="font-semibold text-heading">
					{isTodaySelected ? `Hari Ini (${selected.label})` : selected.label}
				</span>
				{#if selected.primaryPoints != null}
					<span
						class="font-metric rounded-full border border-teal/35 bg-teal-subtle px-2 py-0.5 text-[11px] font-semibold text-teal"
					>
						Poin {selected.primaryPoints}/{selected.maxPoints ?? 100}
					</span>
				{/if}
				{#if selected.sleepHours > 0}
					<span class="font-metric">Tidur {formatNumber(selected.sleepHours, 1)} jam</span>
				{/if}
				<span class="font-metric text-ink-3">Baseline {baseline}</span>
				{#if selected.isEpisode}
					<span class="font-medium text-amber-ink">· Beban naik</span>
				{/if}
			</div>
			<span class="text-[11px] text-ink-3">Geser titik atau gunakan panah ← →</span>
		</div>
	{/if}

	{#if recentSheets.length > 0}
		<div class="flex flex-wrap items-center gap-1.5 border-t border-border/80 pt-3">
			<span class="mr-1 text-[11px] font-medium text-ink-3">Sheet harian:</span>
			{#each recentSheets as sheet, idx (sheet.date)}
				{@const globalIdx = data.length - recentSheets.length + idx}
				{@const isTodaySheet = globalIdx === data.length - 1}
				{@const isActiveSheet = globalIdx === activeIndex}
				<button
					type="button"
					onclick={() => {
						pinnedIndex = globalIdx;
						hoverIndex = null;
					}}
					class="font-metric inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition-colors {isActiveSheet
						? 'border-ocean bg-subtle font-semibold text-heading'
						: isTodaySheet
							? 'border-teal/40 bg-teal-subtle/70 font-semibold text-teal hover:border-teal'
							: 'border-border bg-canvas text-ink-2 hover:border-border-strong hover:text-heading'}"
				>
					<span>{isTodaySheet ? 'Hari Ini' : sheet.label}</span>
					<span class="opacity-75">
						{sheet.primaryPoints != null
							? `${sheet.primaryPoints}/${sheet.maxPoints ?? 100} pt`
							: `${sheet.stress}/${sheet.focus}`}
					</span>
				</button>
			{/each}
		</div>
	{/if}

	<!-- Tabel alternatif untuk pembaca layar -->
	<table class="sr-only">
		<caption>{title}</caption>
		<thead>
			<tr>
				<th>Tanggal</th>
				<th>Stres</th>
				<th>Fokus</th>
				<th>Tidur (jam)</th>
			</tr>
		</thead>
		<tbody>
			{#each data as d (d.date)}
				<tr>
					<td>{d.label}</td>
					<td>{d.stress}</td>
					<td>{d.focus}</td>
					<td>{d.sleepHours}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</Card>
