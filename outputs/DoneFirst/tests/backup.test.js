'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{DatabaseSync}=require('node:sqlite');
test('online backup verifies a disposable SQLite database and retains unrelated files',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'donefirst-backup-test-')),source=path.join(dir,'family.sqlite'),backups=path.join(dir,'backups');
 const db=new DatabaseSync(source);db.exec("CREATE TABLE records(value TEXT); INSERT INTO records VALUES('fixture');");db.close();
 fs.mkdirSync(backups,{mode:0o700});const unrelated=path.join(backups,'do-not-delete.txt');fs.writeFileSync(unrelated,'fixture');
 const {createDatabaseBackup}=await import('../scripts/backup-database.mjs');
 t.after(()=>{for(const f of fs.readdirSync(backups))fs.unlinkSync(path.join(backups,f));fs.rmdirSync(backups);fs.unlinkSync(source);fs.rmdirSync(dir);});
 const old=await createDatabaseBackup({database:source,backupDirectory:backups,retentionDays:30,now:new Date('2026-10-01T00:00:00Z')});fs.utimesSync(old.backup,new Date('2026-10-01'),new Date('2026-10-01'));
 const backup=await createDatabaseBackup({database:source,backupDirectory:backups,retentionDays:30,now:new Date('2026-12-24T00:00:00Z')});
 assert.equal(backup.integrity,'ok');assert.equal(backup.pruned,1);assert.equal(fs.existsSync(unrelated),true);
 const copy=new DatabaseSync(backup.backup,{readOnly:true});assert.equal(copy.prepare('SELECT value FROM records').get().value,'fixture');copy.close();
});
