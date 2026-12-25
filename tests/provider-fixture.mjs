#!/usr/bin/env node
// Local scripted test double for the Codex app-server interface. Does not run tools or send requests.
// Interface reference: stablyai/orca v1.4.316, src/main/codex/__fixtures__/codex-app-server-scripted-cli.mjs.
import { createInterface } from 'node:readline'
import { appendFileSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const home = process.env.HOME
if (!/^\/(?:private\/)?tmp\/ORH-[\w-]{6}\/home$/.test(home)) process.exit(2)
if (process.argv.includes('--version')) {
  console.log('codex-cli 0.158.0')
  process.exit(0)
}
if (!process.argv.includes('app-server')) process.exit(2)
const log = join(home, 'provider.jsonl')
const record = (entry) => appendFileSync(log, JSON.stringify(entry) + '\n')
const threadId = 'sample-thread-01'
const write = (frame) => process.stdout.write(JSON.stringify(frame) + '\n')
const notify = (method, fields = {}) => write({ method, params: { threadId, ...fields } })
let current = null,
  n = existsSync(log)
    ? readFileSync(log, 'utf8')
        .trim()
        .split('\n')
        .filter((line) => line && JSON.parse(line).input).length
    : 0
const finish = (status) => {
  if (!current) return
  notify('thread/status/changed', { status: { type: 'idle' } })
  notify('turn/completed', { turn: { id: current, status } })
  current = null
}
function say(text) {
  const item = { type: 'agentMessage', id: 'msg-' + n, text: '' }
  notify('item/started', { turnId: current, item })
  notify('item/agentMessage/delta', { turnId: current, itemId: item.id, delta: text })
  notify('item/completed', { turnId: current, item: { ...item, text } })
}
function start(id, content, frame) {
  current = id
  notify('thread/status/changed', { status: { type: 'active' } })
  notify('turn/started', { turn: { id, status: 'inProgress' } })
  const item = { type: 'userMessage', id: 'user-' + n, clientId: frame.clientUserMessageId, content }
  notify('item/started', { turnId: id, item })
  notify('item/completed', { turnId: id, item })
  const text = content.map((v) => (v.type === 'text' ? v.text : '')).join('\n')
  record({ input: text, model: frame.model, effort: frame.effort })
  say('Lokale Antwort Nummer ' + n)
  if (text.includes('TESTFREIGABE')) {
    write({
      id: 'approval-' + n,
      method: 'item/commandExecution/requestApproval',
      params: {
        threadId,
        turnId: id,
        itemId: 'cmd-' + n,
        command: 'pwd',
        reason: 'Lokale Freigabeprobe',
        availableDecisions: ['accept', 'decline', 'cancel']
      }
    })
  } else if (text.includes('TESTFRAGE')) {
    write({
      id: 'question-' + n,
      method: 'item/tool/requestUserInput',
      params: {
        threadId,
        turnId: id,
        itemId: 'ask-' + n,
        questions: [
          {
            id: 'pick',
            header: 'Ansicht',
            question: 'Welche der beiden Ansichten?',
            isOther: true,
            isSecret: false,
            options: [
              { label: 'Hochformat', description: 'Mobil' },
              { label: 'Querformat', description: 'Breit' }
            ]
          }
        ]
      }
    })
  } else if (!text.includes('TESTSTOPP')) finish('completed')
}
const handle = ({ method, id, params = {}, result }) => {
  if (!method) {
    if (/^(approval|question)-/.test(id)) {
      record({ decision: result })
      finish('completed')
    }
    return
  }
  if (id === undefined) return
  const answer = (result) => write({ id, result })
  switch (method) {
    case 'thread/start':
    case 'thread/resume':
      return answer({ thread: { id: threadId }, model: 'sample-local' })
    case 'turn/start': {
      const turn = 'turn-' + ++n
      answer({ turn: { id: turn, status: 'inProgress' } })
      return start(turn, params.input || [], params)
    }
    case 'turn/interrupt':
      record({ stop: true })
      answer({})
      return finish('interrupted')
    case 'account/read':
      return answer({ account: { type: 'apiKey' }, requiresOpenaiAuth: false })
    case 'config/read':
      return answer({
        config: {
          model: 'sample-local',
          model_reasoning_effort: 'medium',
          model_catalog_json: 'local-fixture.json'
        }
      })
    case 'model/list':
      return answer({
        data: [
          {
            model: 'sample-local',
            displayName: 'Lokales Testmodell',
            isDefault: true,
            defaultReasoningEffort: 'medium',
            supportedReasoningEfforts: ['low', 'medium', 'high'].map((reasoningEffort) => ({
              reasoningEffort,
              description: reasoningEffort
            }))
          }
        ],
        nextCursor: null
      })
    case 'skills/list':
    case 'thread/turns/list':
    case 'thread/backgroundTerminals/list':
      return answer({ data: [], nextCursor: null })
    default:
      return answer({})
  }
}
createInterface({ input: process.stdin }).on('line', (line) => {
  try {
    handle(JSON.parse(line))
  } catch {
    process.exit(3)
  }
})
setTimeout(() => process.exit(0), 100000).unref()
