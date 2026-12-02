"use strict";
(function(){
 let enabled=false,epoch=0,pending=null,busy=false,bulk=null,lastKey=null,steps=0,sequence=0;
 try{enabled=localStorage.getItem('pog-operation-assist')==='1';}catch{}
 let paused=false,lastLog=null,lastTurn=null;const pauseKey='pog-assist-paused:'+location.pathname+location.search;try{paused=sessionStorage.getItem(pauseKey)==='1';}catch{}
 function init(){
 if(typeof on_log==='function'){const nativeLog=on_log;on_log=function(text){const node=nativeLog.apply(this,arguments);if(typeof text!=='string'||!text.startsWith('简化操作：'))return node;const wrapper=document.createElement('div'),details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='简化操作记录';details.append(summary,node);wrapper.append(details);return wrapper;};}
 if(typeof params!=='undefined'&&(params.mode==='replay'||params.mode==='debug'))return;
 const inSnapshot=()=>typeof snap_view!=='undefined'&&!!snap_view;
 const menu=document.querySelector('#toolbar details menu');if(!menu)return;
 const li=document.createElement('li'),label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=enabled;check.id='pog_operation_assist';label.append(check,document.createTextNode(' 简化操作模式（试验）'));li.append(label);menu.append(li);
 const help=document.createElement('li');
 help.id='pog_assist_help';
 help.style.cssText='max-width:260px;white-space:normal;font-size:12px';
 help.textContent='仅普通模式。可代办固定开局步骤、后备格增援和确定的补员或战损。战斗目标、重建地点和替代军由你选择。断补地块需点按钮，已代办的动作可在日志查看。';
 check.setAttribute('aria-describedby',help.id);
 menu.append(help);
 const status=document.createElement('li');
 status.style.cssText=help.style.cssText;
 function setStatus(message=''){
  status.textContent=message;
  status.hidden=!message;
 }
 const pauseMessage='撤销或回滚后已暂停，核对局面后可继续简化操作。';
 setStatus(enabled&&paused?pauseMessage:'');
 menu.append(status);
 const button=document.createElement('button');button.textContent='一键处理断补地块';button.hidden=true;button.id='pog_assist_oos';menu.append(button);
 const resume=document.createElement('button');resume.id='pog_assist_resume';resume.textContent='继续简化操作';resume.hidden=!enabled||!paused;menu.append(resume);
 function pause(){if(!enabled)return;paused=true;epoch++;pending=null;busy=false;bulk=null;resume.hidden=false;button.hidden=true;setStatus(pauseMessage);try{sessionStorage.setItem(pauseKey,'1');}catch{}}
 function unpause(){paused=false;resume.hidden=true;steps=0;setStatus();try{sessionStorage.removeItem(pauseKey);}catch{}}
 resume.onclick=()=>{unpause();ask();};
 check.onchange=()=>{enabled=check.checked;epoch++;pending=null;busy=false;bulk=null;lastKey=null;steps=0;try{localStorage.setItem('pog-operation-assist',enabled?'1':'0');}catch{}if(enabled){unpause();ask();}else{button.hidden=true;resume.hidden=true;setStatus();}};
 button.onclick=()=>{if(!enabled||paused||button.hidden||!view?.actions?.space?.length)return;bulk={phase:'attrition_phase',active:view.active,turn:view.turn};steps=0;ask();};
 function ask(){if(inSnapshot())return;if(enabled&&!paused&&view?.rollback_proposal)pause();if(!enabled||paused||busy||pending||!view?.actions||!Object.keys(view.actions).length)return;pending={epoch,key:JSON.stringify(view.actions),request:++sequence};try{send_query('operation_assist',{request:pending.request});}catch{pending=null;setStatus('简化操作暂不可用，可继续手动操作。');}}
 const nativeSend=send_action;send_action=function(){if(['undo','propose_rollback','accept'].includes(arguments[0]))pause();epoch++;pending=null;busy=false;bulk=null;return nativeSend.apply(this,arguments);};
 const update=on_update;on_update=function(){
  epoch++;pending=null;busy=false;button.hidden=true;
  // Looking at a snapshot is not a rollback of the live game.
  if(inSnapshot()){bulk=null;return update.apply(this,arguments);}
  const length=Array.isArray(view?.log)?(view.log_start||0)+view.log.length:null;
  const rewound=lastLog!==null&&length!==null&&length<lastLog||lastTurn!==null&&view?.turn<lastTurn;
  if(rewound||view?.rollback_proposal)pause();
  if(length!==null)lastLog=length;
  if(view?.turn!==undefined)lastTurn=view.turn;
  if(bulk&&(bulk.active!==view?.active||bulk.turn!==view?.turn||!view?.actions?.space?.length))bulk=null;
  const out=update.apply(this,arguments);
  if(enabled)setTimeout(ask,0);
  return out;
 };
 const reply=on_reply;on_reply=function(q,result){if(q!=='operation_assist')return reply.apply(this,arguments);const request=pending;if(!request||result?.request!==request.request)return;pending=null;if(!enabled||paused||!request||request.epoch!==epoch||request.key!==JSON.stringify(view.actions))return;
 if(result?.unsupported){setStatus('DIY和战前变体继续手动操作。');bulk=null;return;}
 setStatus();
 if(bulk&&(result.phase!==bulk.phase||result.active!==bulk.active||!result.oos))bulk=null;
 button.hidden=!result.oos;const next=result.next;if(!next)return;if(next.kind==='oos'&&!bulk)return;
 const legal=view.actions?.[next.action];if(!(next.arg===undefined?legal===1:Array.isArray(legal)&&legal.includes(next.arg)))return;
 const key=epoch+':'+next.action+':'+next.arg;if(key===lastKey)return;if(++steps>500){enabled=false;check.checked=false;bulk=null;setStatus('自动处理已暂停，请手动核对。');return;}
 lastKey=key;busy=true;setTimeout(()=>{
  if(!enabled||paused||request.epoch!==epoch||inSnapshot())return;
  const actions=view.actions;if(request.key!==JSON.stringify(actions)){busy=false;return;}
  // The host sender accepts only advertised verbs. Authorize this checked
  // wrapper for this call only; retain the native cookie and action lock.
  const assisted={...actions,assist_execute:1};view.actions=assisted;
  try{if(nativeSend('assist_execute',{...next,checkpoint:result.checkpoint})===false)busy=false;}
  catch(error){busy=false;throw error;}
  finally{if(view.actions===assisted)view.actions=actions;}
 },80);
 };
 ask();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
