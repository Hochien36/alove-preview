'use strict';
try{process.loadEnvFile('.env');}catch(e){if(e.code!=='ENOENT')throw e;}
const {createApp}=require('./server/main.cjs');
const app=createApp();const host=process.env.HOST||'127.0.0.1',port=Number(process.env.PORT||4173);
app.server.listen(port,host,()=>console.log(`Alove: http://${host}:${port}`));
