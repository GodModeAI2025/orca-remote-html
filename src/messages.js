import { structuredAgentSessionPayloadFingerprint } from '../vendor/orca/src/shared/agent-session/lifecycle/operations/structured-agent-session-mutation.ts'
import { need, safeId, Notice, uid } from './support.js'
export const changed = 'Diese Sitzung hat sich geändert. Prüfe den aktuellen Verlauf vor dem Senden.'
const failed =
  'Orca hat die Anfrage abgelehnt. Prüfe Sitzung, Modell und Berechtigungen auf dem Rechner.'
export function envelope(sessionId, fence, method, fields, hostNow) {
  need(safeId(sessionId) && Number.isSafeInteger(fence) && fence > 0, changed)
  const now = Number.isSafeInteger(hostNow) && hostNow >= 1e12 && hostNow < 1e13 ? hostNow : Date.now()
  // Orca keeps the prompt kind separate in its journal (see structured-agent-session-prompt-plan.ts).
  const operation =
    method === 'agentSession.respondToQuestion'
      ? 'agentSession.respondTo:question'
      : method === 'agentSession.respondToApproval'
        ? 'agentSession.respondTo:approval'
        : method
  return {
    envelope: {
      sessionId,
      clientOperationId: now + '-' + uid().replaceAll('-', ''),
      expectedRuntimeFence: fence,
      payloadFingerprint: structuredAgentSessionPayloadFingerprint({
        method: operation,
        sessionId,
        fields
      })
    },
    ...fields
  }
}
export function resultMessage(out) {
  if (out?.ok === false)
    throw new Notice(out.refusal?.code?.includes('stale') ? changed : failed, 'refused')
  if (out?.ok !== true)
    throw new Notice(
      'Die Antwort war nicht eindeutig. Prüfe den Verlauf vor dem nächsten Versuch.',
      'uncertain',
      true
    )
  if (out?.value?.accepted === false || out?.value?.status === 'refused') throw new Notice(failed)
}
