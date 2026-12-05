'use strict';
// The frontend is intentionally build-free. Validate the deployable static
// assets and record their hashes instead of introducing a package manager.
const fs=require('node:fs');const path=require('node:path');const crypto=require('node:crypto');const {spawnSync}=require('node:child_process');
const checked=spawnSync(process.execPath,['scripts/check.cjs'],{stdio:'inherit'});if(checked.status)process.exit(checked.status);
const html=fs.readFileSync('dist/index.html','utf8');for(const match of html.matchAll(/(?:src|href)="([^"#]+)"/g)){const ref=match[1];if(/^(?:https?:|data:)/.test(ref))continue;if(!fs.existsSync(path.join('dist',ref)))throw Error('Missing asset: '+ref);}
if(/src="catalog.js"/.test(html))throw Error('Catalog must be loaded through the API.');
const assets={};function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,e.name);if(e.isDirectory())walk(file);else assets[path.relative('dist',file).replaceAll('\\','/')]=crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');}}walk('dist');fs.mkdirSync('data',{recursive:true});fs.writeFileSync('data/build-manifest.json',JSON.stringify({generatedAt:new Date().toISOString(),assets},null,2));console.log('Static build verified: '+Object.keys(assets).length+' assets.');
