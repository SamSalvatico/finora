import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import type {FastifyInstance} from 'fastify';
import {buildApp} from '../../apps/api/src/app.ts';
import {createAppAccess} from '../../apps/api/src/access.ts';
export async function createAuthenticatedApi(options:Omit<Parameters<typeof buildApp>[0],'access'>):Promise<{app:FastifyInstance;inject:FastifyInstance['inject'];access:ReturnType<typeof createAppAccess>}> {
 const directory=mkdtempSync(join(tmpdir(),'authenticated-api-'));
 const access=createAppAccess({statePath:join(directory,'state.json')});
 await access.replaceCredential('123456','123456');
 const {token,session}=await access.unlock('123456','http://localhost');
 const app=buildApp({...options,access});
 app.addHook('onClose',async()=>rmSync(directory,{recursive:true,force:true}));
 const inject=((input:any,...rest:any[])=>{
   const request=typeof input==='string'?{url:input}:input;
   return (app.inject as any)({...request,headers:{host:'localhost',cookie:`app_session=${token}`,'x-app-csrf':session.csrf,'x-app-proof':session.proof,...request.headers}},...rest);
 }) as FastifyInstance['inject'];
 return {app,inject,access};
}
