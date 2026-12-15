<script lang="ts">
	/**
	 * Grafik gelombang Mindscape (inline SVG buatan sendiri, tanpa library grafik).
	 * - variant="hero": grafik tren 14 hari terakhir dengan garis baseline "kebiasaanmu",
	 *   satu gradien teal memudar, dan segmen/titik amber hanya saat menyimpang ("Hari ini").
	 * - variant="strip": pita gelombang dekoratif halus di dasar panel (Ringkasan / Focus Room).
	 */
	type Props = {
		/** hero = grafik tren 14 hari (landing); strip = pita rendah di dasar panel */
		variant?: 'hero' | 'strip';
		/** posisi penanda amber pada variant strip */
		marker?: { x: number; y: number } | null;
		class?: string;
	};

	let { variant = 'hero', marker = { x: 492, y: 166 }, class: className = '' }: Props = $props();

	const uid = $props.id();
</script>

{#if variant === 'hero'}
	<svg
		viewBox="0 0 520 148"
		role="img"
		aria-labelledby="{uid}-title {uid}-desc"
		class="block h-auto w-full select-none {className}"
	>
		<title id="{uid}-title">Tren skor stres 14 hari terakhir</title>
		<desc id="{uid}-desc">
			Grafik garis gelombang 14 hari terakhir dibandingkan garis putus-putus kebiasaanmu (baseline). Sebagian besar
			hari berada stabil di kisaran kebiasaanmu, lalu sedikit naik di atas baseline pada hari ini dengan penanda
			amber.
		</desc>
		<defs>
			<!-- Satu gradien teal memudar ke transparan (tanpa gradien keruh di kanan bawah) -->
			<linearGradient id="{uid}-teal-fade" x1="0" y1="0" x2="0" y2="1">
				<stop offset="0%" stop-color="var(--wave-teal)" stop-opacity="0.28" />
				<stop offset="100%" stop-color="var(--wave-teal)" stop-opacity="0" />
			</linearGradient>
		</defs>

		<!-- Label periode kiri atas -->
		<text x="4" y="16" fill="var(--on-deep-2)" font-size="12" font-family="var(--font-sans)">
			14 hari terakhir
		</text>

		<!-- Garis baseline tipis putus-putus berlabel "kebiasaanmu" -->
		<line
			x1="4"
			y1="78"
			x2="516"
			y2="78"
			stroke="var(--wave-baseline)"
			stroke-width="1"
			stroke-dasharray="4 4"
		/>
		<text x="4" y="70" fill="var(--on-deep-2)" font-size="11" font-family="var(--font-sans)" opacity="0.9">
			kebiasaanmu
		</text>

		<!-- Area isi satu gradien teal memudar -->
		<path
			d="M 4,104 C 52,98 92,108 140,94 C 188,80 228,100 280,88 C 328,78 364,84 398,78 C 430,72 454,54 488,44 L 488,140 L 4,140 Z"
			fill="url(#{uid}-teal-fade)"
		/>

		<!-- Segmen normal (teal) sampai titik perlintasan baseline (x=398, y=78) -->
		<path
			d="M 4,104 C 52,98 92,108 140,94 C 188,80 228,100 280,88 C 328,78 364,84 398,78"
			fill="none"
			stroke="var(--wave-teal)"
			stroke-width="2.5"
			stroke-linecap="round"
			class="anim-draw"
			style="--len: 440"
		/>

		<!-- Segmen penyimpangan di atas baseline (amber lembut) menuju Hari ini -->
		<path
			d="M 398,78 C 430,72 454,54 488,44"
			fill="none"
			stroke="var(--wave-amber)"
			stroke-width="2.75"
			stroke-linecap="round"
			class="anim-draw"
			style="--len: 120"
		/>

		<!-- Garis bantu vertikal halus untuk titik Hari ini -->
		<line
			x1="488"
			y1="44"
			x2="488"
			y2="136"
			stroke="var(--wave-amber)"
			stroke-opacity="0.3"
			stroke-width="1"
			stroke-dasharray="2 3"
		/>

		<!-- Titik amber "Hari ini" -->
		<circle cx="488" cy="44" r="11" fill="var(--wave-amber)" fill-opacity="0.22" class="anim-tide-dot" />
		<circle cx="488" cy="44" r="4.5" fill="var(--wave-amber)" stroke="var(--deep)" stroke-width="2" />
		<text
			x="488"
			y="26"
			text-anchor="middle"
			fill="var(--deep-badge-amber-ink)"
			font-size="12"
			font-weight="600"
			font-family="var(--font-sans)"
		>
			Hari ini
		</text>
	</svg>
{:else}
	<svg
		viewBox="0 0 1100 120"
		preserveAspectRatio="xMidYMax slice"
		class="pointer-events-none absolute inset-x-0 bottom-0 h-24 w-full sm:h-28 {className}"
		aria-hidden="true"
	>
		<defs>
			<linearGradient id="{uid}-teal" x1="0" y1="0" x2="0" y2="1">
				<stop offset="0%" stop-color="var(--wave-teal)" stop-opacity="0.24" />
				<stop offset="100%" stop-color="var(--wave-teal)" stop-opacity="0" />
			</linearGradient>
			<linearGradient id="{uid}-deep" x1="0" y1="0" x2="1" y2="0">
				<stop offset="0%" stop-color="var(--ocean)" stop-opacity="0.2" />
				<stop offset="100%" stop-color="var(--wave-teal)" stop-opacity="0.12" />
			</linearGradient>
		</defs>

		<g class="anim-wave-slow">
			<path
				d="M -60,96 C 150,70 300,104 520,84 C 740,64 900,48 1160,62 L 1160,130 L -60,130 Z"
				fill="url(#{uid}-deep)"
			/>
		</g>
		<g class="anim-wave">
			<path
				d="M -60,104 C 160,80 320,110 540,92 C 760,72 920,56 1160,50 L 1160,130 L -60,130 Z"
				fill="url(#{uid}-teal)"
			/>
			<path
				d="M -60,92 C 150,68 310,98 530,80 C 750,60 910,44 1160,40"
				fill="none"
				stroke="var(--wave-teal)"
				stroke-opacity="0.72"
				stroke-width="2"
				stroke-linecap="round"
			/>
		</g>
		{#if marker}
			<circle cx={marker.x} cy={marker.y} r="4.5" fill="var(--wave-amber)" />
			<circle cx={marker.x} cy={marker.y} r="10" fill="var(--wave-amber)" fill-opacity="0.22" class="anim-tide-dot" />
		{/if}
	</svg>
{/if}
