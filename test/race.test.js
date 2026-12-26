import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Race, stages, distance, DT, BLOCK_SIZE, HZ } from '../src/race.js'

// Single-lane inputs, no teleporting or direct simulation state changes.
function follow(stage, frameHz) {
  const r = new Race(stage)
  const gems = r.objects.filter((o) => o.kind === 'gem')
  const spikes = r.objects.filter((o) => o.kind === 'spikes')
  let gem = 0,
    jump = 0,
    bank = 0
  while (r.status === 'running') {
    bank += 1 / frameHz
    while (bank + 1e-10 >= DT && r.status === 'running') {
      if (gems[gem]?.done) gem++
      if (gems[gem] && gems[gem].beat - r.beat < 0.65) {
        r.steer(Math.sign(gems[gem].lane - r.lane))
      }
      if (spikes[jump] && (spikes[jump].beat - r.beat) * stage.spb < 0.198) {
        r.jump()
        jump++
      }
      r.step()
      bank -= DT
    }
    assert.ok(r.seconds < 40)
  }
  assert.equal(r.status, 'clear', stage.title)
  assert.equal(r.hits, 0)
  assert.equal(r.heat, 5)
  assert.equal(r.gems, gems.length)
  assert.equal(r.progress, 1)
  return [r.tick, r.score, r.events]
}

for (const stage of stages) {
  test(stage.title + ' • perfect route and render independence', () => {
    const expected = follow(stage, 60)
    assert.deepEqual(follow(stage, 30), expected)
    assert.deepEqual(follow(stage, 144), expected)
    assert.ok(Math.abs(expected[0] * DT - stage.end * stage.spb) < DT)
  })
  test(stage.title + ' • idle crash, ranked restart, practice checkpoint', () => {
    for (const practice of [false, true]) {
      const r = new Race(stage, practice)
      while (r.status === 'running') r.step()
      assert.equal(r.status, 'crashed')
      assert.equal(r.hits, 3)
      const retry = r.retry()
      assert.equal(retry.status, 'running')
      assert.equal(retry.hits, 0)
      assert.equal(retry.tick, practice ? r.checkpoint.tick : 0)
      assert.equal(retry.score, practice ? r.checkpoint.score : 0)
      if (practice) assert.ok(retry.tick > 0 && retry.tick < r.tick)
      const tick = r.tick
      r.step()
      assert.equal(r.tick, tick)
    }
  })
}

test('Native constants, lane bounds, jump arc and buffered landing', () => {
  assert.equal(HZ, 240)
  assert.equal(BLOCK_SIZE, 60)
  const r = new Race(stages[0])
  r.steer(-1)
  r.steer(-1)
  r.jump()
  let apex = 0
  for (let i = 0; i < 110; i++) {
    if (i === 93) r.jump()
    r.step()
    apex = Math.max(r.y, apex)
    assert.ok(r.x >= -1 && r.x <= 1)
  }
  assert.equal(r.x, -1)
  assert.ok(apex > 122 && apex < 128)
  assert.equal(r.events.filter((e) => e === 'jump').length, 2)
})

test('Beat map stays continuous through changes in speed', () => {
  for (const stage of stages)
    for (const beat of stage.heat) {
      const at = distance(stage, beat)
      assert.ok(at > distance(stage, beat - 0.00001))
      assert.ok(distance(stage, beat + 0.00001) - at < 0.001)
    }
})
