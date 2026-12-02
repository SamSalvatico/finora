import {parseArgs} from 'node:util';
import {issueLocalAccessCapability} from './access-control.ts';
try {
 const {values,positionals}=parseArgs({options:{database:{type:'string'},'ui-origin':{type:'string'}},allowPositionals:true});
 const purpose=positionals[0];
 if(positionals.length!==1 || !['setup','recover'].includes(purpose!) || !values.database)throw Error('Usage: access-cli.ts setup|recover --database <absolute-path> [--ui-origin <configured-origin>]');
 const url=await issueLocalAccessCapability({databasePath:values.database,purpose:purpose as 'setup'|'recover',uiOrigin:values['ui-origin']});
 process.stdout.write(url+'\n');
}catch(error){process.stderr.write((error as Error).message+'\n');process.exitCode=1;}
