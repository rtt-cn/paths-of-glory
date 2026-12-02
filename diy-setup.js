"use strict";
const pogSetupPreview=true;
const setupClone=x=>JSON.parse(JSON.stringify(x));
let view,setupPrevious=null,setupScenario;
function newSetup(){const scenario=document.getElementById('scenario').value;setupScenario=scenario;view={scenario,...setupClone(pogSetupStates[scenario]),actions:{diy_edit:1},diy:{units:{},definitions:{pieces:{},spaces:{},cards:{}},edges:[],history:[]}};setupPrevious=null;}
newSetup();
function on_reply(){}
function send_query(){throw Error('初设预览请使用“导出初设模板”');}
function on_update(){
 const map=document.getElementById('map');map.querySelectorAll('.setup-space,.setup-unit').forEach(e=>e.remove());
 for(let id=1;id<282;id++){const s=data.spaces[id],box=layout[s.name];if(!box)continue;const e=document.createElement('button');e.className='setup-space '+(((view.control[id>>5]>>>(id&31))&1)?'cp':'ap');e.space=id;e.title=id+' · '+s.name;e.style.left=(box[0]+box[2]/2-8)+'px';e.style.top=(box[1]+box[3]/2-8)+'px';map.append(e);}
 const counts={};for(let id=1;id<data.pieces.length;id++){const loc=view.location[id];if(loc<1||loc>281)continue;const box=layout[data.spaces[loc].name];if(!box)continue;const e=document.createElement('button');e.className='setup-unit';e.piece=id;e.textContent=data.pieces[id].name+' '+data.pieces[id].cf+'-'+data.pieces[id].lf+'-'+data.pieces[id].mf;e.title='单位 '+id;const n=counts[loc]||0;counts[loc]=n+1;e.style.left=(box[0]+n%2*35)+'px';e.style.top=(box[1]+20+Math.floor(n/2)*19)+'px';map.append(e);}
 document.getElementById('status').textContent='已记录 '+view.diy.history.flatMap(h=>h.edits).length+' 项修改。关闭或刷新页面会丢失未导出的修改。';
}
function previewEdit(g,p){
 if(p.kind==='unit-batch'){if(!Array.isArray(p.ids)||!p.ids.length||new Set(p.ids).size!==p.ids.length)throw Error('批量单位无效');for(const id of p.ids){if(!data.pieces[id])throw Error('单位不存在');previewEdit(g,{...p.values,kind:'unit',id});}}
 else if(p.kind==='union'){if(typeof p.enabled!=='boolean')throw Error('德奥开关无效');const was=g.diy.features?.germanAustrianUnion;if(was){g.rp.ge+=g.rp.ah;g.rp.ah=0;}g.diy.features||={};g.diy.features.germanAustrianUnion=p.enabled;if(was&&!p.enabled){const total=g.rp.ge;g.rp.ge=Math.min(99,total);g.rp.ah=total-g.rp.ge;}}
 else if(p.kind==='unit-pack'){if(!Array.isArray(p.units)||!p.units.length||p.units.length>128)throw Error('单位包无效');for(const unit of p.units){previewEdit(g,{...unit,kind:'spawn'});previewEdit(g,{...unit.values,kind:'unit',id:g.location.length-1,reduced:!!unit.reduced});}}
 else if(p.kind==='spawn'){g.diy.created||=[];g.diy.created.push({template:p.template,name:p.name});g.location.push(p.location);}
 else if(p.kind==='definition'){Object.assign(g.diy.definitions[p.table][p.id]??={},p.values);if(p.table==='pieces'&&g.diy.units[p.id])for(const k of Object.keys(p.values))delete g.diy.units[p.id][k];}
 else if(p.kind==='unit'){const {kind,id,location,reduced,status,...values}=p;Object.assign(g.diy.units[id]??={},values);if(location!==undefined)g.location[id]=location===361?360:location;if(status){const ap=data.pieces[id].faction==='ap';if(status==='map'){if(g.location[id]<1||g.location[id]>281)throw Error('请选择地图位置');}else g.location[id]=status==='pe'?360:status==='offmap'?0:status==='reserve'?(ap?282:283):(ap?284:285);}if(reduced!==undefined){g.reduced=g.reduced.filter(x=>x!==id);if(reduced)g.reduced.push(id);}}
 else if(p.kind==='space'){const old=(g.control[p.id>>5]>>>(p.id&31))&1;if(p.score&&old!==p.owner&&(g.diy.definitions.spaces[p.id]?.vp??data.spaces[p.id].vp)){const delta=p.owner-old;g.vp+=delta;if(data.spaces[p.id].nation==='ru')g.cp.ru_vp+=delta;}g.control[p.id>>5]=(g.control[p.id>>5]&~(1<<(p.id&31)))|(p.owner<<(p.id&31));}
 else if(p.kind==='tracks'){for(const [k,side] of [['ap_ws','ap'],['cp_ws','cp']])if(p[k]!==undefined){g[side]||={};g[side].ws=p[k];}if(p.ru_vp!==undefined){g.cp||={};g.cp.ru_vp=p.ru_vp;}if(p.tsar_fell_cp_russian_vp!==undefined)g.tsar_fell_cp_russian_vp=p.tsar_fell_cp_russian_vp;for(const k of ['turn','vp','us_entry','russian_capitulation'])if(p[k]!==undefined)g[k]=p[k];}
 else if(p.kind==='edge'){g.diy.edges=g.diy.edges.filter(e=>!((e.a===p.a&&e.b===p.b)||(e.a===p.b&&e.b===p.a)));g.diy.edges.push(setupClone(p));}
 else if(p.kind==='resources'||p.kind==='war'){const t=p.kind==='resources'?'rp':'war';for(const [k,v] of Object.entries(p.values))if(t==='rp'&&g.diy.features?.germanAustrianUnion&&k==='ah')throw Error('德奥共享时只编辑共享池');g[t][k]=p.kind==='war'?(v?(g.war[k]||g.turn):0):v;}
 else if(!['trench','card'].includes(p.kind))throw Error('模板包含不支持的修改类型');
}
function send_action(action,arg){try{
 if(action==='diy_undo'){if(setupPrevious){view=setupPrevious;setupPrevious=null;delete view.actions.diy_undo;}on_update();return;}
 if(action!=='diy_edit')throw Error('初设页只支持编辑模板');
 const list=arg?.kind==='batch'?arg.edits:[arg];if(!Array.isArray(list)||!list.length||list.length>1000)throw Error('每批最多1000项');
 const next=setupClone(view);for(const p of list)previewEdit(next,p);if(next.diy.features?.germanAustrianUnion){next.rp.ge+=next.rp.ah;next.rp.ah=0;}setupPrevious=setupClone(view);next.diy.history.push({edits:setupClone(list)});next.actions.diy_undo=1;view=next;on_update();
 }catch(e){alert(e.message);}}
document.addEventListener('DOMContentLoaded',()=>{on_update();document.getElementById('reset').onclick=()=>{if(view.diy.history.length&&!confirm('清除全部初设修改？'))return;newSetup();on_update();};document.getElementById('scenario').onchange=()=>{if(view.diy.history.length&&!confirm('切换剧本会清除全部修改，继续？')){document.getElementById('scenario').value=setupScenario;return;}newSetup();on_update();};});
