"use strict";
document.addEventListener('DOMContentLoaded',()=>{
 const native=on_update;let loaded=false,loading=false,broken=false;
 function update(){if(!view?.prewar||loaded)return native();if(loading||broken)return;loading=true;const script=document.createElement('script');script.src='prewar.js';
 function fail(){loading=false;script.remove();broken=window.pogPrewarInstalling===true||on_update!==update||!!document.getElementById('pog-prewar-summary');if(broken)on_update=update;let button=document.getElementById('pog-prewar-load-error');if(!button){button=document.createElement('button');button.id='pog-prewar-load-error';document.getElementById('actions').append(button);}button.textContent=broken?'战前界面初始化未完成，点击刷新':'战前界面加载失败，点击重试';button.onclick=broken?()=>location.reload():()=>on_update();}
 script.onerror=fail;script.onload=()=>{if(window.pogPrewarReady!==true)return fail();loaded=true;loading=false;document.getElementById('pog-prewar-load-error')?.remove();on_update();};document.head.append(script);}
 on_update=update;
},{once:true});
