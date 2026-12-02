import Database from 'better-sqlite3';
import {chmodSync, existsSync, mkdirSync, realpathSync} from 'node:fs';
import {basename, dirname, join} from 'node:path';

// A separate SQLite transaction holds an OS lock without blocking financial writes.
// Keep this file: deleting a locked inode would allow a second owner.
export function acquireDatasetOwnership(path:string) {
  mkdirSync(dirname(path), {recursive:true});
  const databasePath=existsSync(path)?realpathSync(path):join(realpathSync(dirname(path)),basename(path));
  const directory=databasePath+'.access';
  mkdirSync(directory,{recursive:true,mode:0o700});
  chmodSync(directory,0o700);
  const lockPath=join(directory,'owner.sqlite');
  const owner=new Database(lockPath,{timeout:0});
  try {
    chmodSync(lockPath,0o600);
    owner.exec('BEGIN EXCLUSIVE');
  } catch(error) {
    owner.close();
    if((error as {code?:string}).code==='SQLITE_BUSY')throw Error('This financial dataset is already open in another API process');
    throw error;
  }
  return {databasePath,close:()=>owner.close()};
}
