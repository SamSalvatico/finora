import {replicaStatus} from '@financial-life/sync/local';
import { useState } from 'react';
import {withFinancialWrite} from '@financial-life/sync/access';
import { Button, Checkbox, Switch, Text } from 'react-native-paper';
import { View } from 'react-native';
import * as Crypto from 'expo-crypto';
import type { Database } from '@financial-life/data/database';
import type { BackupConfiguration, PortableBackup, RestorePreview, RestoreOperation } from '@financial-life/data/backups';
import { Page, Section, Notice, Row, ErrorMessage } from '../components';
import { backups } from '../storage';
import { pickBackup, shareBackup } from '../transfer';
import { useAppUnlock } from '../AppUnlock';
export function Transfer({db,config,onChanged}:{db:Database;config:BackupConfiguration;onChanged:()=>void}) {
  const unlock = useAppUnlock();
  const [error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[confirmed,setConfirmed]=useState(false);
  const [pending,setPending]=useState<{raw:unknown;preview:RestorePreview;id:string}|null>(null);
  const status=backups.backupStatus(db),readOnly=replicaStatus(db).blocked;
  const latest=db.prepare('SELECT result_json FROM restore_operations ORDER BY rowid DESC LIMIT 1').get() as {result_json:string}|undefined;
  const operation=latest?JSON.parse(latest.result_json) as RestoreOperation:null;
  async function run(action:()=>Promise<void>|void,financial=false){if(busy)return;setBusy(true);setError('');setMessage('');try{if(financial)await withFinancialWrite(db,action);else await action();}catch(e){setError(ErrorMessage(e));}finally{setBusy(false);}}
  function preview(raw:unknown){setPending({raw,preview:backups.previewRestore(db,raw,config),id:Crypto.randomUUID()});setConfirmed(false);}
  function recovery():PortableBackup {const row=db.prepare('SELECT backup_json FROM backup_recovery WHERE singleton=1').get() as {backup_json:string}|undefined;if(!row)throw new Error('No recovery copy is available.');return backups.validateBackup(JSON.parse(row.backup_json));}
  return <Page>
    <Section title="App unlock">
      <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:16}}>
        <Text style={{flex:1}}>Verify with this phone</Text>
        <Switch accessibilityLabel="App unlock" value={unlock.enabled} disabled={unlock.busy} onValueChange={enabled=>{void unlock.setEnabled(enabled);}}/>
      </View>
      <Notice>{unlock.enabled?'App unlock is enabled. Verification is required at startup and after 30 seconds in the background.':'App unlock is disabled. Screenshots and recordings are allowed.'} Changes require verification. Recent-app previews stay hidden.</Notice>
      <Notice>This setting stays on this phone. It is not included in backups or sync.</Notice>
      {!!unlock.error&&<Notice error>{unlock.error}</Notice>}
    </Section>
    <Text variant="headlineSmall" accessibilityRole="header">JSON transfer</Text>
    <Notice>Exports are unencrypted financial backups. Store and share them privately. Provider credentials stay on this phone.</Notice>
    <Button mode="contained" icon="export" disabled={busy||!!pending} onPress={()=>run(async()=>{await shareBackup(backups.createBackup(db,config));setMessage('Export opened in Android sharing. Choose Files or a destination to retain the backup.');})} contentStyle={{minHeight:48}}>Export complete dataset</Button>
    <Button mode="outlined" icon="import" disabled={busy||readOnly||!!pending} onPress={()=>run(async()=>{const raw=await pickBackup();if(raw!==null)preview(raw);},true)} contentStyle={{minHeight:48}}>Choose JSON backup</Button>
    <Notice>Import replaces every financial record and retained desktop record. It does not merge data. Validation finishes before replacement.</Notice>
    {pending&&<Section title="Review replacement">
      <Text>{pending.preview.compatibility}. {pending.preview.conversion}.</Text>
      <Text>Backup created: {pending.preview.incoming.createdAt}</Text>
      <Text>Application version: {pending.preview.incoming.applicationVersion}</Text>
      {Object.keys(pending.preview.incoming.counts).map(table=><Row key={table} title={table.replaceAll('_',' ')} detail={`Current: ${pending.preview.current.counts[table]??0} → Incoming: ${pending.preview.incoming.counts[table]}`}/>)}
      {pending.preview.empty&&<Notice error>This backup is empty. Replacement removes all current financial records.</Notice>}
      {pending.preview.warnings.map((warning,index)=><Notice key={index}>{warning}</Notice>)}
      {pending.preview.configurationDifferences.map((warning,index)=><Notice key={'config'+index}>{warning}</Notice>)}
      <Notice>The current dataset will become the recovery copy. The previous recovery copy will be replaced only after successful import.</Notice>
      <Checkbox.Item label="I confirm replacement of this phone's complete dataset" status={confirmed?'checked':'unchecked'} onPress={()=>setConfirmed(!confirmed)} disabled={busy}/>
      <Button mode="contained" disabled={busy||readOnly||!confirmed} loading={busy} onPress={()=>run(()=>{
        const result=backups.restoreBackup(db,pending.raw,config,pending.preview.token,pending.id);
        setMessage(result.message);setPending(null);setConfirmed(false);onChanged();
      },true)} contentStyle={{minHeight:48}}>Replace local dataset</Button>
      <Button mode="outlined" disabled={busy} onPress={()=>{setPending(null);setConfirmed(false);}} contentStyle={{minHeight:48}}>Cancel import</Button>
    </Section>}
    <Section title="Recovery copy">
      <Text>{status.recovery?`Retained before replacement: ${status.recovery.createdAt}`:'No recovery copy yet. A successful replacement retains the previous dataset.'}</Text>
      <Button mode="outlined" disabled={busy||readOnly||!!pending||!status.recovery} onPress={()=>run(()=>preview('recovery'),true)} contentStyle={{minHeight:48}}>Review recovery restore</Button>
      <Button mode="outlined" disabled={busy||!!pending||!status.recovery} onPress={()=>run(()=>shareBackup(recovery(),'recovery'))} contentStyle={{minHeight:48}}>Export recovery copy</Button>
    </Section>
    {operation&&<Section title="Last replacement"><Text>{operation.status==='succeeded'?'Committed':'Not applied'} · {operation.at}</Text><Notice>{operation.message}</Notice></Section>}
    {busy&&<Notice>Working. Keep this screen open until the operation finishes.</Notice>}
    {!!message&&<Text accessibilityLiveRegion="polite">{message}</Text>}{!!error&&<Notice error>{error}</Notice>}
  </Page>;
}
