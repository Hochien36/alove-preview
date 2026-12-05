'use strict';
const fs=require('node:fs');const path=require('node:path');const {spawnSync}=require('node:child_process');
let failed=false;function visit(dir){for(const f of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,f.name);if(f.isDirectory())visit(p);else if(/\.(cjs|js)$/.test(p)){const r=spawnSync(process.execPath,['--check',p],{encoding:'utf8'});if(r.status){failed=true;console.error(r.stderr);}else console.log('OK '+p);}}}
for(const dir of ['server','scripts','tests','dist'])if(fs.existsSync(dir))visit(dir);process.exitCode=failed?1:0;
