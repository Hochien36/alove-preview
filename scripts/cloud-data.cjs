'use strict';
try{process.loadEnvFile('.env.cloud.local');}catch(e){if(e.code!=='ENOENT')throw e;}
const {DatabaseSync}=require('node:sqlite'),{openPostgres}=require('../server/postgres.cjs'),{exportData,importData}=require('../server/data-transfer.cjs');
const [cmd,file,output]=process.argv.slice(2);let db;
try{if(cmd==='export-sqlite'){if(!file||!output)throw Error('export-sqlite <backup.sqlite> <output.jsonl>');db=new DatabaseSync(file,{readOnly:true});if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||db.prepare('PRAGMA foreign_key_check').all().length)throw Error('Database nguồn không hợp lệ.');console.log(JSON.stringify(exportData(db,output)));}
 else{if(!process.env.DATABASE_URL)throw Error('Cần DATABASE_URL trong .env.cloud.local (không gửi vào chat).');db=openPostgres(process.env.DATABASE_URL);if(cmd==='import'&&file)console.log(JSON.stringify(importData(db,file)));else if(cmd==='backup'&&file)console.log(JSON.stringify(exportData(db,file)));else throw Error('Lệnh: export-sqlite <backup.sqlite> <file.jsonl> | import <file.jsonl> | backup <file.jsonl>');}}
catch(e){console.error(e.message);process.exitCode=1;}finally{db?.close();}
