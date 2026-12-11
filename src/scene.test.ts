import { click, expect, given, role, scene } from 'foldkit/scene'
import { test } from 'vitest'

import { update, view } from './main'
test('challenge list can be reopened', () => {
  scene(
    { update, view },
    given({ show: true }),
    click(role('button', { name: 'Hide challenges' })),
    click(role('button', { name: 'Show challenges' })),
    expect(
      role('link', { name: 'Basel-Stadt · Employment conditions (PDF)' }),
    ).toExist(),
  )
})
