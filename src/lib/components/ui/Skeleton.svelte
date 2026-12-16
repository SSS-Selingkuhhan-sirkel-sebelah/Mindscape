<script lang="ts">
	type Props = {
		/** Jumlah baris teks; bila omitted dan ada class tinggi (h-*), tampil sebagai blok skeleton utuh. */
		lines?: number;
		class?: string;
		label?: string;
	};

	let { lines, class: className = '', label = 'Memuat…' }: Props = $props();
	const isBlock = $derived(lines === undefined && /\bh-\d/.test(className));
	const lineCount = $derived(lines ?? 1);
</script>

{#if isBlock}
	<div
		role="status"
		aria-label={label}
		class="animate-pulse rounded-2xl border border-border bg-subtle/80 motion-reduce:animate-none {className}"
	></div>
{:else}
	<div role="status" aria-label={label} class="flex flex-col gap-2 {className}">
		{#each Array.from({ length: lineCount }, (_, i) => i) as i (i)}
			<span
				class="block h-3.5 animate-pulse rounded-full bg-subtle motion-reduce:animate-none"
				style:width={lineCount > 1 && i === lineCount - 1 ? '60%' : '100%'}
			></span>
		{/each}
	</div>
{/if}
