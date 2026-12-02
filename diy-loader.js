"use strict";
// Ordinary games do not fetch the editor. A downloaded script is not necessarily
// initialized; never retry over a partially installed editor.
document.addEventListener('DOMContentLoaded',()=>{
 const nativeUpdate=on_update;let loaded=false,loading=false,broken=false;
 function failure(script){
  loading=false;script.remove();
  const partial=on_update!==guardedUpdate||!!document.getElementById('pog-diy-panel');
  if(partial){broken=true;on_update=guardedUpdate;for(const id of ['pog-diy-panel','pog-diy-toggle']){const element=document.getElementById(id);if(element)element.hidden=true;}}
  let box=document.getElementById('pog-diy-load-error');
  if(!box){box=document.createElement('button');box.id='pog-diy-load-error';box.type='button';document.getElementById('toolbar').append(box);}
  box.textContent=partial?'DIY 编辑器初始化未完成，点击刷新页面':'DIY 编辑器加载失败，点击重试';
  box.onclick=partial?()=>location.reload():()=>on_update();
 }
 function guardedUpdate(){
  if(!view?.diy||loaded)return nativeUpdate();
  if(broken)return;
  if(loading)return;
  loading=true;const script=document.createElement('script');script.src='diy.js';
  script.onload=()=>{if(window.pogDiyEditorReady!==true){failure(script);return;}loaded=true;loading=false;document.getElementById('pog-diy-load-error')?.remove();on_update();};
  script.onerror=()=>failure(script);
  document.head.append(script);
 }
 on_update=guardedUpdate;
},{once:true});
