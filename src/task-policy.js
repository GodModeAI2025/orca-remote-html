import { arr, str, safeId } from './support.js'
export function questionOf(x, features) {
  const q = x.question
  if (
    !q ||
    !safeId(x.uid) ||
    !Number.isSafeInteger(x.version) ||
    x.status !== 'needs_you' ||
    !/^e[1-9]\d*$/.test(q.eventId) ||
    !str(q.text).trim() ||
    arr(q.images).length ||
    (x.waitingAsk && x.waitingAsk !== q.eventId)
  )
    return null
  return features?.has('bots.item-comment-question-id.v1') &&
    features.has('bots.item-comment-request-id.v1')
    ? q
    : null
}
export function matchesJob(x, item, botId) {
  return (
    safeId(botId) &&
    safeId(x?.uid) &&
    item?.uid === x.uid &&
    item.owner?.botId === botId &&
    x.owner?.botId === botId &&
    x.number === item.number &&
    Number.isSafeInteger(item.number)
  )
}
