import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { Directory, File, Paths } from 'expo-file-system';
import { randomUUID } from 'expo-crypto';
import { parseBackupDocument } from './backup-document';
import { createExportStaging } from './export-staging';
import type { PortableBackup } from '@financial-life/data/backups';
export async function pickBackup(): Promise<unknown|null> {
  const result=await DocumentPicker.getDocumentAsync({type:'*/*',copyToCacheDirectory:true,multiple:false});
  if(result.canceled)return null;
  const file=new File(result.assets[0].uri);
  try {
    if(file.size>64*1024*1024)throw new Error('This file exceeds the 64 MiB phone import limit. Use a smaller financial backup.');
    return parseBackupDocument(await file.text());
  }catch(error){if(error instanceof SyntaxError)throw new Error('The selected file is not valid JSON. Select a Vault In Time backup.');throw error;}
  finally {if(file.uri.startsWith(Paths.cache.uri))file.delete();}
}
export const shareBackup=(backup:PortableBackup,label='backup')=>shareJson(backup,label);
const exportDirectory=()=>new Directory(Paths.cache,'financial-life-exports');
const filesIn=(directory:Directory)=>directory.exists?directory.list().filter((entry):entry is File=>entry instanceof File):[];
const stagedExports=createExportStaging({
  list:()=>filesIn(exportDirectory()),
  listLegacy:()=>filesIn(Paths.cache),
  file(name) {
    const directory=exportDirectory();
    directory.create({idempotent:true});
    return new File(directory,name);
  },
  newId:randomUUID,
  share:uri=>Sharing.shareAsync(uri,{mimeType:'application/json',dialogTitle:'Export financial backup'}),
});
export function pruneStagedExports() {
  try {stagedExports.prune();}
  catch {console.warn('Could not remove expired Android export files.');}
}
export async function shareJson(backup:unknown,label:string) {
  if(!await Sharing.isAvailableAsync())throw new Error('Android sharing is unavailable on this device.');
  await stagedExports.share(backup,label);
}
