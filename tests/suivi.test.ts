import assert from 'node:assert/strict'
import { test } from 'node:test'
import { attenteEnvoi } from '../lib/suivi.ts'

test('l’équipe entière reste à six envois ordinaires par minute', () => {
  for (let n = 1; n <= 10; n++) assert.ok((n * 60_000) / attenteEnvoi(false, n) <= 6)
  assert.equal(attenteEnvoi(false, 1), 10_000)
  assert.equal(attenteEnvoi(true, 0), 4000)
})
