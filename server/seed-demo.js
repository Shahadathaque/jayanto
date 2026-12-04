import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { seedDemoListings } from './demo-listings.js'
mkdirSync(new URL('./data/', import.meta.url), { recursive: true })
const db = new DatabaseSync(new URL('./data/flatmate.sqlite', import.meta.url).pathname)
console.log(`Added ${seedDemoListings(db)} showcase listings.`)
