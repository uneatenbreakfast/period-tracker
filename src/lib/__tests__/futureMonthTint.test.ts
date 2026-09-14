import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

const source = fs.readFileSync(path.resolve(__dirname, '../../components/Calendar.tsx'), 'utf8')

describe('future month background tint', () => {
  it('does not darken future month backgrounds', () => {
    expect(source).not.toContain('futureMonthBackground')
    expect(source).not.toContain('currentMonthKey')
  })
})
