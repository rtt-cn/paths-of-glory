"use strict";
const normal=require('./rules-core.js');let diy,prewar;
// The host browser replay preloads literal require paths. Keep the Node-only
// editor engine lazy so an ordinary replay never fetches fs/vm/crypto.
const DIY_ENGINE_PATH='./diy-engine.js';
const engine=()=>{
 if(!diy)diy=require(DIY_ENGINE_PATH);
 if(!diy){
  const message='DIY 历史回放需要服务端支持，当前浏览器无法执行。';
  if(typeof document!=='undefined'){const prompt=document.getElementById('prompt');if(prompt)prompt.textContent=message;}
  throw Error(message);
 }
 return diy;
};
const PREWAR_ENGINE_PATH='./prewar-engine.js';
const prewarEngine=()=>{if(!prewar)prewar=require(PREWAR_ENGINE_PATH);if(!prewar){const message='战前变体历史回放需要服务端支持，当前浏览器无法执行。';if(typeof document!=='undefined'){const prompt=document.getElementById('prompt');if(prompt)prompt.textContent=message;}throw Error(message);}return prewar;};
const api={...normal};
for(const key of Object.keys(normal))if(typeof normal[key]==='function')api[key]=function(g,...args){return g?.diy?engine()[key](g,...args):g?.prewar?prewarEngine()[key](g,...args):normal[key](g,...args);};
api.setup=(seed,scenario,options={})=>options.prewar_mode?prewarEngine().setup(seed,scenario,options):options.diy_mode?engine().setup(seed,scenario,options):normal.setup(seed,scenario,options);
const ASSIST_PATH='./operation-assist.js';
const nativeQuery=api.query;api.query=function(g,role,q,...args){if(q==='operation_assist')return {...require(ASSIST_PATH).suggest(normal,g,role),request:args[0]?.request};return nativeQuery(g,role,q,...args);};
Object.assign(exports,api);
