import {test as base,expect} from '@playwright/test';
export {expect};
export type {Page,APIRequestContext} from '@playwright/test';
export const test=base.extend({
 request:async({playwright,baseURL},use)=>{
  const login=await playwright.request.newContext({baseURL});
  let api:Awaited<ReturnType<typeof playwright.request.newContext>>|undefined;
  let timer:ReturnType<typeof setInterval>|undefined;
  try {
   const response=await login.post('/api/access/unlock',{headers:{origin:baseURL!},data:{pin:'123456'}});
   expect(response.status()).toBe(200);
   const {csrf,proof}=await response.json();
   api=await playwright.request.newContext({baseURL,storageState:await login.storageState(),extraHTTPHeaders:{origin:baseURL!,'x-app-csrf':csrf,'x-app-proof':proof}});
   const presence=()=>api!.post('/api/access/presence',{data:{tabId:'test-seeding',visible:true,activity:false}}).catch(()=>{});
   await presence();timer=setInterval(()=>void presence(),5000);
   await use(api);
  }finally{clearInterval(timer);await api?.dispose();await login.dispose();}
 },
});
