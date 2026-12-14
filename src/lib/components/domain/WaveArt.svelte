<script lang="ts">
	/**
	 * "Mental Tide": gelombang gradien dari Stitch. Gerak sangat pelan (dimatikan saat reduced motion).
	 * Kontainer harus `relative overflow-hidden`; komponen ini mengisi seluruh area (absolute inset-0).
	 */
	type Props = {
		/** hero = gelombang penuh (landing); strip = pita rendah di dasar panel (ringkasan/timer) */
		variant?: 'hero' | 'strip';
		/** posisi penanda amber (viewBox 560x300) */
		marker?: { x: number; y: number } | null;
		class?: string;
	};

	let { variant = 'hero', marker = { x: 492, y: 166 }, class: className = '' }: Props = $props();

	const uid = $props.id();
</script>

<svg
	viewBox={variant === 'hero' ? '0 0 560 300' : '0 0 1100 120'}
	preserveAspectRatio={variant === 'hero' ? 'none' : 'xMidYMax slice'}
	class="pointer-events-none absolute {variant === 'hero'
		? 'inset-0 h-full w-full'
		: 'inset-x-0 bottom-0 h-24 w-full sm:h-28'} {className}"
	aria-hidden="true"
>
	<defs>
		<linearGradient id="{uid}-teal" x1="0" y1="0" x2="1" y2="0">
			<stop offset="0%" stop-color="#14B8A6" stop-opacity="0.34" />
			<stop offset="62%" stop-color="#0284C7" stop-opacity="0.24" />
			<stop offset="100%" stop-color="#F59E0B" stop-opacity="0.32" />
		</linearGradient>
		<linearGradient id="{uid}-deep" x1="0" y1="0" x2="1" y2="0">
			<stop offset="0%" stop-color="#0284C7" stop-opacity="0.28" />
			<stop offset="100%" stop-color="#14B8A6" stop-opacity="0.16" />
		</linearGradient>
		<linearGradient id="{uid}-crest" x1="0" y1="0" x2="1" y2="0">
			<stop offset="0%" stop-color="#14B8A6" stop-opacity="0.85" />
			<stop offset="60%" stop-color="#38BDF8" stop-opacity="0.75" />
			<stop offset="100%" stop-color="#F59E0B" stop-opacity="0.95" />
		</linearGradient>
	</defs>

	{#if variant === 'hero'}
		<g class="anim-wave-slow">
			<path d="M -40,245 C 95,220 190,260 300,228 C 400,200 475,172 600,184 L 600,310 L -40,310 Z" fill="url(#{uid}-deep)" />
		</g>
		<g class="anim-wave">
			<path d="M -40,262 C 105,238 205,272 315,238 C 410,208 480,180 600,164 L 600,310 L -40,310 Z" fill="url(#{uid}-teal)" />
			<path d="M -40,234 C 95,212 190,248 300,216 C 400,188 475,165 600,154" fill="none" stroke="url(#{uid}-crest)" stroke-width="2" stroke-linecap="round" />
			<path d="M -40,254 C 110,232 210,265 325,232 C 420,204 490,182 600,174" fill="none" stroke="#5EEAD4" stroke-opacity="0.28" stroke-width="1" />
		</g>
		{#if marker}
			<circle cx={marker.x} cy={marker.y} r="4.5" fill="#F59E0B" />
			<circle cx={marker.x} cy={marker.y} r="10" fill="#F59E0B" fill-opacity="0.22" class="anim-tide-dot" />
		{/if}
	{:else}
		<g class="anim-wave-slow">
			<path d="M -60,96 C 150,70 300,104 520,84 C 740,64 900,48 1160,62 L 1160,130 L -60,130 Z" fill="url(#{uid}-deep)" />
		</g>
		<g class="anim-wave">
			<path d="M -60,104 C 160,80 320,110 540,92 C 760,72 920,56 1160,50 L 1160,130 L -60,130 Z" fill="url(#{uid}-teal)" />
			<path d="M -60,92 C 150,68 310,98 530,80 C 750,60 910,44 1160,40" fill="none" stroke="url(#{uid}-crest)" stroke-width="2" stroke-linecap="round" />
		</g>
		{#if marker}
			<circle cx={marker.x} cy={marker.y} r="4.5" fill="#F59E0B" />
			<circle cx={marker.x} cy={marker.y} r="10" fill="#F59E0B" fill-opacity="0.22" class="anim-tide-dot" />
		{/if}
	{/if}
</svg>
