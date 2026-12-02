import Database from 'better-sqlite3';
import {chmodSync, mkdirSync, statSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {canonicalDatabasePath} from './paths.ts';

// A separate SQLite transaction holds an OS lock without blocking financial writes.
// Keep this file: deleting a locked inode would allow a second owner.
export function acquireDatasetOwnership(path:string) {
  mkdirSync(dirname(path), {recursive:true,mode:0o700});
  const databasePath=canonicalDatabasePath(path);
  try {if(statSync(databasePath).nlink>1)throw Error('This financial dataset has multiple hard links. Use a single database file before starting the API');}
  catch(error) {if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;}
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
