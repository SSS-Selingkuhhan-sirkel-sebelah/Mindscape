export function safeNextPath(raw: string | null, fallback = '/app'): string {
	return raw && !raw.includes('..') && (raw === '/app' || raw.startsWith('/app/')) ? raw : fallback;
}
