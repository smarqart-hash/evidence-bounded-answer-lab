import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { writeRunPacket } from '../src/runtime/run-packet'

describe('run packet', () => {
  it('writes an inspectable packet with summary, JSONL log and report', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'answer-lab-'))
    const summary = await writeRunPacket(dir)

    expect(summary.status).toBe('pass')
    expect(summary.cases).toHaveLength(7)
    expect(summary.cases.map((item) => item.answerMode)).toContain('abstain_false_premise')

    const jsonl = await readFile(join(dir, 'run.jsonl'), 'utf8')
    expect(jsonl).toContain('"event":"case.completed"')
    expect(jsonl).toContain('"answer_mode":"abstain_source_gap"')

    const report = await readFile(join(dir, 'review-report.md'), 'utf8')
    expect(report).toContain('False premises should not become published claims.')
  })
})
