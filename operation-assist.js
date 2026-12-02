"use strict";
const data=require('./data.js'),clone=x=>JSON.parse(JSON.stringify(x));
// Recommendations only. Every real mutation is still an ordinary engine action.
exports.suggest=function(engine,input,role){
 if(input.diy||input.prewar)return {unsupported:true};
 if(role!==input.active||!['Central Powers','Allied Powers'].includes(role))return {};
 const g=clone(input),v=engine.view(g,role),a=v.actions||{},phase=g.state;
 const result={phase,active:g.active};const propose=(action,arg,kind)=>({...result,next:{action,...(arg===undefined?{}:{arg}),kind}});
 if(phase==='attrition_phase'&&a.space?.length)return {...result,oos:a.space.length,next:{action:'space',arg:a.space[0],kind:'oos'}};
 if(phase==='place_reinforcements'&&a.space?.length===1&&[282,283].includes(a.space[0]))return propose('space',a.space[0],'reserve');
 if(['apply_attacker_losses','apply_defender_losses'].includes(phase)){
  if(a.done===1&&!a.piece?.length&&!a.space?.length)return propose('done',undefined,'loss_done');
  const defending=phase==='apply_defender_losses',f=role==='Central Powers'?'cp':'ap';
  const ids=defending?data.pieces.map((p,i)=>i).filter(i=>i>0&&data.pieces[i].faction===f&&g.location[i]===g.attack.space):g.attack.pieces;
  const remaining=defending?g.attack.defender_losses-g.attack.defender_losses_taken:g.attack.attacker_losses-g.attack.attacker_losses_taken;
  if(ids.length&&ids.every(id=>data.pieces[id].type==='corps')&&!a.space?.length){const total=ids.reduce((n,id)=>n+(g.reduced.includes(id)?data.pieces[id].rlf:data.pieces[id].lf+data.pieces[id].rlf),0);if(remaining>=total&&a.piece?.length)return propose('piece',a.piece[0],'all_dead');}
 }
 if(phase==='replacement_phase'&&!g.army_to_rebuild&&a.piece?.length){
  const faction=role==='Central Powers'?'cp':'ap';
  for(const pool of new Set(a.piece.map(id=>data.pieces[id].rptype))){
   const needed=data.pieces.map((p,id)=>({p,id})).filter(({p,id})=>id&&p.faction===faction&&p.rptype===pool&&!p.notreplaceable&&g.location[id]>0&&g.location[id]<360&&(g.reduced.includes(id)||[284,285].includes(g.location[id]))).map(x=>x.id);
   // Never choose an army rebuild location or spend a shared pool while another
   // member of that pool cannot also reach full strength through legal actions.
   if(!needed.length||needed.some(id=>data.pieces[id].type==='army'&&[284,285].includes(g.location[id])))continue;
   let probe=clone(g),first=null,complete=false;
   for(let n=0;n<needed.length*2+1;n++){
    const pending=needed.filter(id=>probe.reduced.includes(id)||[284,285].includes(probe.location[id]));if(!pending.length){complete=true;break;}
    const legal=engine.view(probe,role).actions?.piece||[],id=pending.find(id=>legal.includes(id));if(id===undefined)break;
    first??=id;probe=engine.action(probe,role,'piece',id);if(probe.state!==phase||probe.active!==role)break;
   }
   if(complete&&first!==null)return propose('piece',first,'rp_full');
  }
 }
 return result;
};
