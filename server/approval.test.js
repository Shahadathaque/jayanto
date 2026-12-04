import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('owner and renter posts require real admin approval', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'flatmate-approval-'))
  const port = 33000 + Math.floor(Math.random() * 15000)
  const origin = `http://127.0.0.1:${port}`
  const child = spawn(process.execPath, ['server/index.js'], {
    cwd: new URL('../', import.meta.url).pathname,
    env: {
      ...process.env,
      FLATMATE_DB_PATH: join(directory, 'test.sqlite'),
      FLATMATE_API_PORT: String(port),
    },
    stdio: 'ignore',
  })
  async function request(path, method = 'GET', body, token) {
    const response = await fetch(`${origin}/api${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
    return { status: response.status, data: await response.json() }
  }
  try {
    let ready = false
    for (let attempt = 0; attempt < 100; attempt++) {
      try {
        ready = (await request('/health')).status === 200
        if (ready) break
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 50))
      }
    }
    assert.ok(ready, 'isolated API server started')
    assert.deepEqual((await request('/auth/admin/setup')).data, { needed: true })

    const base = {
      area: 'Savar',
      rent: 6000,
      seats: 1,
      description: 'One quiet room with shared kitchen access and Wi-Fi.',
      amenities: ['Wi-Fi'],
      authorName: 'Test poster',
      authorUid: 'test@example.com',
    }
    const owner = await request('/listings', 'POST', {
      ...base,
      title: 'Owner test room',
      type: 'Room for rent',
      authorRole: 'Owner',
    })
    const renter = await request('/listings', 'POST', {
      ...base,
      title: 'Renter test roommate',
      type: 'Roommate needed',
      authorRole: 'Roommate',
    })
    assert.equal(owner.status, 200)
    assert.equal(renter.status, 200)
    const pending = (await request('/listings?status=pending')).data
    assert.ok(pending.some((row) => row.id === owner.data))
    assert.ok(pending.some((row) => row.id === renter.data))
    assert.equal((await request(`/listings/${owner.data}`, 'PATCH', { status: 'approved' })).status, 403)

    assert.equal((await request('/auth/admin/setup', 'POST', {
      email: 'admin@example.com',
      password: 'testing-only-password',
    })).status, 200)
    assert.deepEqual((await request('/auth/admin/setup')).data, { needed: false })
    const signedIn = await request('/auth/admin', 'POST', {
      email: 'admin@example.com',
      password: 'testing-only-password',
    })
    assert.equal(signedIn.status, 200)
    assert.equal(signedIn.data.role, 'admin')
    const token = signedIn.data.token
    assert.equal((await request('/auth/admin', 'GET', undefined, token)).status, 200)
    assert.equal((await request(`/listings/${owner.data}`, 'PATCH', { status: 'approved' }, token)).status, 200)
    assert.equal((await request(`/listings/${renter.data}`, 'PATCH', { status: 'approved' }, token)).status, 200)
    const approved = (await request('/listings?status=approved')).data
    assert.ok(approved.some((row) => row.id === owner.data))
    assert.ok(approved.some((row) => row.id === renter.data))
  } finally {
    child.kill()
    rmSync(directory, { recursive: true, force: true })
  }
})
