const fs = require('node:fs')
const path = require('node:path')
const { migrate } = require('./migrate-imei.cjs')
const { demoImei, id, invariant, now } = require('../server/domain.cjs')

const productFields = ['id', 'name', 'brand', 'categoryId', 'image', 'price', 'oldPrice', 'msrp', 'rating', 'reviews', 'screen', 'chip', 'ram', 'storage', 'rom', 'camera', 'battery', 'charge', 'description', 'status', 'memory', 'displayCamera', 'batteryCharge', 'utilities', 'connection', 'design', 'inventoryMode']
const variantFields = ['id', 'color', 'storage', 'price', 'oldPrice', 'image', 'status', 'warrantyMonths', 'ram']
const demoSoldOutVariants = [{ product: 'iPhone 17 Pro Max', color: 'Xanh đậm', storage: '2TB' }]
const pick = (value, fields) => Object.fromEntries(fields.filter(key => Object.hasOwn(value, key)).map(key => [key, value[key]]))

function prepareDemoDatabase(source, adminPassword = process.env.DEMO_ADMIN_PASSWORD || '12345678') {
  if (typeof adminPassword !== 'string' || adminPassword.length < 8) {
    throw new Error('DEMO_ADMIN_PASSWORD cần được đặt và có ít nhất 8 ký tự')
  }
  const { db: migrated } = migrate(source)
  const timestamp = now(), usedImeis = new Set()
  const soldOutKeys = new Set(migrated.products.flatMap(product => (product.variants || [])
    .filter(variant => demoSoldOutVariants.some(rule => product.name === rule.product && variant.color === rule.color && variant.storage === rule.storage))
    .map(variant => JSON.stringify([String(product.id), String(variant.id)]))))
  const devices = migrated.devices.filter(device => device.status === 'available' && !soldOutKeys.has(JSON.stringify([String(device.productId), String(device.variantId)]))).map(device => ({
    id: id(),
    imei: demoImei(usedImeis),
    productId: String(device.productId),
    variantId: String(device.variantId),
    status: 'available',
    assignment: null,
    origin: 'demo_generated',
    receivedAt: timestamp,
    revision: 0,
    simulated: true
  }))
  const db = {
    users: [
      { id: '9999999999991', fullName: 'Admin', username: 'admin', email: 'admin@demo.invalid', phone: '0000000000', address: 'Demo', password: adminPassword, role: 'admin', status: 'active', createdAt: timestamp },
      { id: '9999999999992', fullName: 'Gia Hưng', username: 'hung1', email: 'customer@demo.invalid', phone: '0000000000', address: 'Demo', password: '12345678', role: 'customer', status: 'active', createdAt: timestamp }
    ],
    categories: (migrated.categories || []).map(category => pick(category, ['id', 'name', 'description'])),
    products: migrated.products.map(product => ({
      ...pick(product, productFields),
      variants: (product.variants || []).map(variant => pick(variant, variantFields))
    })),
    orders: [],
    reviews: [],
    coupons: [],
    devices,
    warranties: [],
    warrantyClaims: [],
    inventoryOperations: [],
    suppliers: [],
    purchaseReceipts: [],
    inventoryMeta: {
      schemaVersion: 2,
      migratedAt: timestamp,
      imeiPolicy: 'one_per_device',
      generatedImeisAreSimulated: true,
      note: 'Public demo seed. Accounts, orders, reviews, device IDs and IMEIs are synthetic.'
    }
  }
  invariant(db)
  return db
}

if (require.main === module) {
  const root = path.resolve(__dirname, '..')
  const sourceFile = path.resolve(process.env.DEMO_SEED_FILE || path.join(root, 'db.json'))
  const outputFile = path.resolve(process.env.DEMO_DB_FILE || path.join(root, 'db.demo.json'))
  const source = JSON.parse(fs.readFileSync(sourceFile, 'utf8'))
  const database = prepareDemoDatabase(source)
  fs.writeFileSync(outputFile, JSON.stringify(database, null, 2) + '\n', { mode: 0o600 })
  console.log(JSON.stringify({ output: path.basename(outputFile), products: database.products.length, devices: database.devices.length, syntheticAccounts: database.users.length }))
}

module.exports = { prepareDemoDatabase }
