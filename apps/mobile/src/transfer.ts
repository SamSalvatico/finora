import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { parseBackupDocument } from './backup-document';
import type { PortableBackup } from '@financial-life/data/backups';
export async function pickBackup(): Promise<unknown|null> {
  const result=await DocumentPicker.getDocumentAsync({type:'*/*',copyToCacheDirectory:true,multiple:false});
  if(result.canceled)return null;
  const file=new File(result.assets[0].uri);
  try {
    if(file.size>64*1024*1024)throw new Error('This file exceeds the 64 MiB phone import limit. Use a smaller financial backup.');
    return parseBackupDocument(await file.text());
  }catch(error){if(error instanceof SyntaxError)throw new Error('The selected file is not valid JSON. Select a Financial Life backup.');throw error;}
  finally {if(file.uri.startsWith(Paths.cache.uri))file.delete();}
}
export const shareBackup=(backup:PortableBackup,label='backup')=>shareJson(backup,label);
export async function shareJson(backup:unknown,label:string) {
  if(!await Sharing.isAvailableAsync())throw new Error('Android sharing is unavailable on this device.');
  const file=new File(Paths.cache,`financial-life-${label}-${Date.now()}.json`);
  file.create({overwrite:true});await file.write(JSON.stringify(backup,null,2));
  await Sharing.shareAsync(file.uri,{mimeType:'application/json',dialogTitle:'Export financial backup'});
}
