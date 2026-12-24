// Run against the persistent database, not a Git checkout containing demo data.
// Uses SQLite's online backup API and verifies before retention cleanup.
import {DatabaseSync, backup} from 'node:sqlite';
import {mkdir,lstat,realpath,open,rename,unlink,readdir,chmod} from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';

const backupPattern=/^donefirst-backup-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.\d{3}Z-[a-f0-9]{8}\.sqlite3$/;
export async function createDatabaseBackup({database,backupDirectory,retentionDays=30,now=new Date()}){
  if(typeof database!=='string'||!path.isAbsolute(database)||typeof backupDirectory!=='string'||!path.isAbsolute(backupDirectory))
    throw new Error('Explicit absolute database and backup directory paths are required.');
  if(!Number.isSafeInteger(retentionDays)||retentionDays<1||retentionDays>365)throw Error('Retention must be 1–365 days.');
  const source=await realpath(database);
  if(!(await lstat(source)).isFile())throw Error('Source database is not a regular file.');
  await mkdir(backupDirectory,{recursive:true,mode:0o700});
  if(!(await lstat(backupDirectory)).isDirectory()||(await lstat(backupDirectory)).isSymbolicLink())throw Error('Use a dedicated non-symlink backup directory.');
  const dir=await realpath(backupDirectory);
  const rel=path.relative(dir,source);
  if(rel===''||(!rel.startsWith('..'+path.sep)&&!path.isAbsolute(rel)&&rel!=='..'))throw Error('The primary database must not be inside the backup directory.');
  if(process.platform!=='win32'&&((await lstat(dir)).mode&0o077)!==0)throw Error('Backup directory must be owner-only (0700).');
  const suffix=now.toISOString().replaceAll(':','-')+'-'+randomUUID().slice(0,8);
  const final=path.join(dir,'donefirst-backup-'+suffix+'.sqlite3');
  const temp=final+'.partial';
  const handle=await open(temp,'wx',0o600);
  await handle.close();
  let completed=false;
  try{
    const db=new DatabaseSync(source,{readOnly:true});
    try{await backup(db,temp);}finally{db.close();}
    const checkDb=new DatabaseSync(temp,{readOnly:true});
    try{
      const results=checkDb.prepare('PRAGMA quick_check').all();
      if(!results.length||results.some(row=>Object.values(row)[0]!=='ok'))throw Error('Backup integrity check failed.');
    }finally{checkDb.close();}
    if(process.platform!=='win32')await chmod(temp,0o600);
    await rename(temp,final);
    completed=true;
  }finally{if(!completed)await unlink(temp).catch(()=>{});}
  // Prune only backups produced by this script, never the source or other files.
  let pruned=0;
  const cutoff=now.getTime()-retentionDays*86400000;
  for(const entry of await readdir(dir,{withFileTypes:true})){
    if(!entry.isFile()||!backupPattern.test(entry.name))continue;
    const file=path.join(dir,entry.name);
    if(file===final||file===source)continue;
    const stat=await lstat(file);
    if(!stat.isFile()||stat.isSymbolicLink()||stat.mtimeMs>=cutoff)continue;
    await unlink(file);pruned++;
  }
  return {backup:final,pruned,integrity:'ok'};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    const result=await createDatabaseBackup({database:process.env.DAYKEY_DB,backupDirectory:process.env.DONEFIRST_BACKUP_DIR,retentionDays:Number(process.env.DONEFIRST_BACKUP_RETENTION_DAYS||30)});
    console.log('DoneFirst verified SQLite backup:',result.backup,'| expired backups pruned:',result.pruned);
  }catch(err){console.error('Backup failed:',err.message);process.exitCode=1;}
}
