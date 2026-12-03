type StagedFile = {
  name: string;
  uri: string;
  exists: boolean;
  modificationTime: number | null;
  create(): void;
  write(contents: string): void | Promise<void>;
  delete(): void;
};

export function createExportStaging({list,listLegacy,file,share,newId,now=Date.now}:{
  list(): StagedFile[];
  listLegacy(): StagedFile[];
  file(name: string): StagedFile;
  share(uri: string): Promise<void>;
  newId(): string;
  now?: () => number;
}) {
  const active=new Set<string>();
  const retention=24*60*60*1000;
  const stagedName=/^(?:financial-life|vault-in-time)-[a-z0-9-]+-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.json$/;
  const legacyName=/^financial-life-(backup|recovery|sync-recovery|resolution-draft)-\d{13}\.json$/;

  function prune() {
    const cutoff=now()-retention;
    const staged=list().filter(entry=>stagedName.test(entry.name));
    const legacy=listLegacy().filter(entry=>legacyName.test(entry.name));
    for(const entry of [...staged,...legacy]) {
      if(active.has(entry.name))continue;
      const modified=entry.modificationTime;
      if(modified!==null&&modified<cutoff)entry.delete();
    }
  }

  async function shareSnapshot(snapshot:unknown,label:string) {
    if(!/^[a-z0-9-]+$/.test(label))throw Error('Invalid export label');
    prune();
    const contents=JSON.stringify(snapshot,null,2);
    if(contents===undefined)throw Error('There is no data to export');
    const output=file(`vault-in-time-${label}-${newId()}.json`);
    if(output.exists)throw Error('The export file already exists. Try again.');
    active.add(output.name);
    try {
      output.create();
      await output.write(contents);
      // Android resolves for both cancellation and handoff. The recipient may open the URI later.
      await share(output.uri);
    } catch (error) {
      try {if(output.exists)output.delete();}
      catch {console.warn('Could not remove a staged Android export. Cleanup will retry later.');}
      throw error;
    } finally {active.delete(output.name);}
  }

  return {prune,share:shareSnapshot};
}
