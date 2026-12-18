import { isApiError } from '#lib/api/client.js';
import type { QuestItem, QuestStatus } from '#lib/api/coach.js';

export type RespondOutcome =
	| { kind: 'ok'; status: QuestStatus }
	| { kind: 'already-done' } // 409 QUEST_COMPLETED
	| { kind: 'safety' } // 409 SAFETY_ACTIVE
	| { kind: 'error'; message: string };

const FALLBACK_MESSAGE = 'Gagal menandai quest selesai.';

/**
 * Mengelompokkan hasil `respondQuest`: `409 QUEST_COMPLETED` dianggap sudah selesai,
 * `409 SAFETY_ACTIVE` berarti panel dijeda, sisanya error biasa.
 */
export function classifyRespondError(err: unknown): RespondOutcome {
	if (isApiError(err)) {
		if (err.status === 409 && err.code === 'QUEST_COMPLETED') return { kind: 'already-done' };
		if (err.status === 409 && err.code === 'SAFETY_ACTIVE') return { kind: 'safety' };
		return { kind: 'error', message: err.message || FALLBACK_MESSAGE };
	}
	return {
		kind: 'error',
		message: err instanceof Error && err.message ? err.message : FALLBACK_MESSAGE
	};
}

/**
 * Menghasilkan daftar quest + flag jeda setelah respond. Quest lain tidak berubah:
 * `ok` → status server, `already-done` → `done`, `safety`/`error` → `previousStatus`.
 * `paused` bernilai true tepat ketika outcome `safety`.
 */
export function applyQuestRespondResult(
	quests: QuestItem[],
	logId: string,
	previousStatus: QuestStatus,
	outcome: RespondOutcome
): { quests: QuestItem[]; paused: boolean } {
	const nextStatus: QuestStatus =
		outcome.kind === 'ok'
			? outcome.status
			: outcome.kind === 'already-done'
				? 'done'
				: previousStatus;
	return {
		quests: quests.map((quest) =>
			quest.logId === logId ? { ...quest, status: nextStatus } : quest
		),
		paused: outcome.kind === 'safety'
	};
}
