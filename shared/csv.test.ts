process.env.TZ = 'Europe/Vienna'

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { entriesToCsv } from './csv.ts'
import { entry, local } from './fixtures.ts'

const HEADER = 'day,local_time,logged_at,drink,amount_ml,hydration_factor,effective_ml,id'

test('empty export has only the header', () => {
  assert.equal(entriesToCsv([], '04:00'), `${HEADER}\n`)
})

test('rows are sorted, bucketed by day start and skip tombstones', () => {
  const late = entry(local(2026, 12, 8, 1, 30), 250, 'milk', { id: 'b' })
  const early = entry(local(2026, 12, 7, 9, 5), 300, 'tea', { id: 'a' })
  const gone = entry(local(2026, 12, 7, 10), 100, 'water', { id: 'c', deletedAt: '2026-12-07T10:00:00Z' })
  assert.equal(
    entriesToCsv([late, gone, early], '04:00'),
    [
      HEADER,
      '2026-12-07,09:05,2026-12-07T08:05:00.000Z,tea,300,1,300,a',
      '2026-12-07,01:30,2026-12-08T00:30:00.000Z,milk,250,1.2,300,b',
      '',
    ].join('\n'),
  )
})

test('fields with commas or quotes are escaped', () => {
  const odd = entry(local(2026, 12, 7, 9), 250, 'water', { id: 'x,"y"' })
  assert.ok(entriesToCsv([odd], '04:00').trimEnd().endsWith(',"x,""y"""'))
})
