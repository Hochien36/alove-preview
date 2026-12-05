'use strict';
try{process.loadEnvFile('.env.cloud.local');}catch(e){if(e.code!=='ENOENT')throw e;}
if(!process.env.DATABASE_URL)throw Error('Cần DATABASE_URL trong .env.cloud.local. Không tự chuyển sang database local.');
process.argv[2]='admin';require('./manage.cjs');
