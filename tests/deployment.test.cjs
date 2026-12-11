const { test } = require('node:test')
const assert = require('node:assert/strict')
const { prepareDemoDatabase } = require('../scripts/prepare-demo-db.cjs')
const { invariant, validImei } = require('../server/domain.cjs')
const { migrate } = require('../scripts/migrate-imei.cjs')
const { createApp } = require('../server/index.cjs')
const { createStore } = require('../server/store.cjs')

function seed() {
  return migrate({
    users: [{ id: 'user-real', fullName: 'Private Person', username: 'private', email: 'private@example.test', phone: '123456789', address: 'Private address', password: 'private-password', role: 'admin', status: 'active' }],
    categories: [{ id: 'category', name: 'Phones', description: 'Demo category' }],
    products: [{ id: 'product', name: 'Demo phone', brand: 'Brand', categoryId: 'category', status: 'active', quantity: 2, price: 100, variants: [{ id: 'variant', color: 'Black', storage: '128GB', price: 100 }] }],
    orders: [{ id: 'order', userId: 'user-real', customerName: 'Private Person', receiverName: 'Private Person', phone: '123456789', address: 'Private address', status: 'cancelled', items: [{ id: 'line', productId: 'product', quantity: 1 }] }],
    reviews: [{ id: 'review', userId: 'user-real', userName: 'Private Person', comment: 'Private review' }],
    coupons: [{ id: 'coupon', code: 'PRIVATE' }]
  }).db
}
const demoAdminPassword = 'fixture-admin-password-2026'

test('demo database keeps catalog and available stock while replacing personal and operational data', () => {
  const source = seed(), demo = prepareDemoDatabase(source, demoAdminPassword)
  assert.equal(source.users[0].email, 'private@example.test')
  assert.deepEqual(demo.users.map(user => user.username), ['admin', 'hung1'])
  assert.equal(demo.users[0].fullName, 'Admin')
  assert.equal(demo.users[0].password, demoAdminPassword)
  assert.equal(demo.users[1].password, '12345678')
  assert.deepEqual(demo.orders, [])
  assert.deepEqual(demo.reviews, [])
  assert.deepEqual(demo.categories.map(category => category.name), ['Phones'])
  assert.deepEqual(demo.products.map(product => product.name), ['Demo phone'])
  assert.equal(demo.devices.length, 2)
  assert.ok(demo.devices.every(device => device.origin === 'demo_generated' && device.simulated && device.status === 'available'))
  assert.ok(demo.devices.every(device => validImei(device.imei)))
  assert.ok(demo.devices.every(device => !Object.hasOwn(device, 'purchaseCost')))
  assert.ok(demo.users.every(user => user.email.endsWith('.invalid')))
  invariant(demo)
})

test('demo database requires an admin password of at least eight characters', () => {
  assert.throws(() => prepareDemoDatabase(seed(), '1234567'), /ít nhất 8 ký tự/)
  assert.doesNotThrow(() => prepareDemoDatabase(seed(), '12345678'))
})

test('demo database defaults to the requested eight-character admin password', () => {
  const demo = prepareDemoDatabase(seed(), '12345678')
  assert.equal(demo.users.find(user => user.role === 'admin').password, '12345678')
})

test('API supports browser preflight and configured CORS origin', async t => {
  const previous = process.env.CORS_ORIGIN
  process.env.CORS_ORIGIN = 'https://demo.example'
  const server = createApp(createStore(seed())).listen(0, '127.0.0.1')
  await new Promise(resolve => server.once('listening', resolve))
  t.after(() => {
    if (previous === undefined) delete process.env.CORS_ORIGIN
    else process.env.CORS_ORIGIN = previous
    return new Promise(resolve => server.close(resolve))
  })
  const response = await fetch(`http://127.0.0.1:${server.address().port}/commands/place`, {
    method: 'OPTIONS',
    headers: { Origin: 'https://demo.example', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization,content-type,idempotency-key' }
  })
  assert.equal(response.status, 204)
  assert.equal(response.headers.get('access-control-allow-origin'), 'https://demo.example')
  assert.match(response.headers.get('access-control-allow-headers'), /Idempotency-Key/)
})
