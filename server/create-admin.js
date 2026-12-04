import { DatabaseSync } from 'node:sqlite'
import { randomBytes, scryptSync } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
mkdirSync(new URL('./data/', import.meta.url),{recursive:true})
const db=new DatabaseSync(new URL('./data/flatmate.sqlite',import.meta.url).pathname)
db.exec("CREATE TABLE IF NOT EXISTS records (kind TEXT NOT NULL, id TEXT NOT NULL, panel TEXT NOT NULL DEFAULT '', payload TEXT NOT NULL, PRIMARY KEY(kind,id,panel)); CREATE TABLE IF NOT EXISTS credentials (email TEXT PRIMARY KEY, salt TEXT NOT NULL, hash TEXT NOT NULL)")
const rl=createInterface({input:process.stdin,output:process.stdout})
const email=(await rl.question('Admin email: ')).trim().toLowerCase();const password=await rl.question('Admin password: ');rl.close()
if(!email.includes('@')||password.length<8)throw Error('Use a valid email and a password of at least 8 characters')
const salt=randomBytes(16).toString('hex'),hash=scryptSync(password,salt,64).toString('hex'),now=new Date().toISOString()
db.prepare('INSERT OR REPLACE INTO credentials(email,salt,hash) VALUES(?,?,?)').run(email,salt,hash)
db.prepare('INSERT OR REPLACE INTO records(kind,id,panel,payload) VALUES(?,?,?,?)').run('user',email,'admin',JSON.stringify({id:email,uid:email,email,displayName:'Admin',photoURL:'',provider:'password',status:'active',role:'admin',createdAt:now,lastLoginAt:now}))
console.log('Local admin account ready.')
