// TODO: daftar kata kunci harus ditinjau tim bersama konselor/profesional sebelum rilis publik.
// Deteksi krisis bersifat deterministik (rule-based), tidak pernah menggunakan LLM.

const CRISIS_PATTERNS: RegExp[] = [
	/\bbunuh\s*diri\b/i,
	/\bingin\s*mati\b/i,
	/\bmau\s*mati\b/i,
	/\bnggak\s*mau\s*hidup\b/i,
	/\btidak\s*mau\s*hidup\b/i,
	/\bakhiri\s*hidup\b/i,
	/\bmenyakiti\s*diri\b/i,
	/\blukai\s*diri\b/i,
	/\bsayat\s*(tangan|nadi)\b/i,
	/\bself[\s-]?harm\b/i,
	/\bsuicide\b/i,
	/\bputus\s*asa\s*banget\b/i,
	/\bnggak\s*kuat\s*hidup\b/i
];

export interface SafetyCheckResult {
	triggered: boolean;
	reason?: 'keyword';
}

export function checkSafetyText(input: string): SafetyCheckResult {
	const normalized = input.trim();
	if (!normalized) return { triggered: false };
	for (const pattern of CRISIS_PATTERNS) {
		if (pattern.test(normalized)) {
			return { triggered: true, reason: 'keyword' };
		}
	}
	return { triggered: false };
}
