import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const source = fs.readFileSync(path.resolve(__dirname, '../../components/MenstrualHealthCard.tsx'), 'utf8')

describe('health predicted-period ring icon', () => {
  it('keeps ring icon at least half smaller than original h-7/w-7 size', () => {
    expect(source).toContain('className="h-3 w-3"')
    expect(source).not.toContain('className="h-7 w-7"')
  })
})
