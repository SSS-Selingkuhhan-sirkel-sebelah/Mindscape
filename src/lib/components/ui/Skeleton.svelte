<script lang="ts">
	type Props = {
		/** Jumlah baris teks; abaikan bila memakai class ukuran sendiri. */
		lines?: number;
		class?: string;
		label?: string;
	};

	let { lines = 1, class: className = '', label = 'Memuat…' }: Props = $props();
</script>

<div role="status" aria-label={label} class="flex flex-col gap-2 {className}">
	{#each Array.from({ length: lines }, (_, i) => i) as i (i)}
		<span
			class="block h-3.5 animate-pulse rounded-full bg-subtle motion-reduce:animate-none"
			style:width={lines > 1 && i === lines - 1 ? '60%' : '100%'}
		></span>
	{/each}
</div>
