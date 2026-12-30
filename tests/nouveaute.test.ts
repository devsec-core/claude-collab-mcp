import assert from 'node:assert/strict'
import test from 'node:test'
import { commande, lireVersion, plusRecente } from '../lib/nouveaute.ts'

test('une version plus récente est reconnue, nombre par nombre', () => {
  assert.ok(plusRecente('1.10.0', '1.9.9') && plusRecente('2.0.0', '1.99.99') && plusRecente('1.7.1', '1.7.0'))
  assert.ok(!plusRecente('1.7.0', '1.7.0') && !plusRecente('1.6.9', '1.7.0'))
})
test('un nom de version inattendu n’arrive jamais dans la commande à copier', () => {
  assert.equal(lireVersion('v1.7.0'), '1.7.0')
  for (const x of ['v1.7.0; rm -rf ~', '1.7', 'latest', '1.7.0-beta', '../1.0.0', '', null, 17]) assert.equal(lireVersion(x), null)
  assert.match(commande('1.7.0'), /^npx --yes https:\/\/github\.com\/devsec-core\/claude-collab-mcp\/releases\/download\/v1\.7\.0\/claude-collab-mcp-1\.7\.0\.tgz$/)
})
