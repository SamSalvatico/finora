import {request,type FullConfig} from '@playwright/test';
import {spawnSync} from 'node:child_process';
export default async function setup(config:FullConfig) {
 const origin=config.projects[0].use.baseURL!;
 const api=await request.newContext({baseURL:origin});
 try {
  const health=await api.get('/api/health');if(!health.ok())throw Error('Local test API did not become ready');
  const issued=spawnSync(process.execPath,['apps/api/src/access-cli.ts','setup','--database',process.env.FINANCIAL_LIFE_TEST_DB!],{encoding:'utf8'});
  if(issued.status!==0)throw Error('Local test setup command failed: '+issued.stderr);
  const fragment=new URLSearchParams(new URL(issued.stdout.trim()).hash.slice(1));
  const response=await api.post('/api/access/setup',{headers:{origin},data:{capability:fragment.get('capability'),purpose:'setup',pin:'123456',confirmation:'123456'}});
  if(!response.ok())throw Error('Local test PIN setup failed: '+response.status());
 }finally{await api.dispose();}
}
