"use strict";
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const normal=require('./rules-core.js'),base=require('./data.js');
let source=fs.readFileSync(path.join(__dirname,'rules-core.js'),'utf8').replace(/\r\n/g,'\n');
// Names shown to players are cosmetic; template identity drives name-based native rules.
for(const [from,to,count] of [
 ['first_piece_data.name ===','diy_rule_name(first_piece_data) ===',1],
 ['piece_data.name ===','diy_rule_name(piece_data) ===',5],
 ['data.pieces[p].name ===','diy_rule_name(data.pieces[p]) ===',2],
 ['piece.name === name','diy_rule_name(piece) === name',1],
 ['replacement_data.name ===','diy_rule_name(replacement_data) ===',3],
 ['const name = data.pieces[unit].name','const name = diy_rule_name(data.pieces[unit])',1],
 ['let name = data.pieces[p].name','let name = diy_rule_name(data.pieces[p])',1],
 ['set_has(names, data.pieces[p].name)','set_has(names, diy_replacement_key(p))',2],
 ['set_add(names, data.pieces[p].name)','set_add(names, diy_replacement_key(p))',2]
]){if(source.split(from).length!==count+1)throw Error('DIY单位身份适配点与规则版本不符');source=source.split(from).join(to);}
source+='\nfunction diy_rule_name(piece){return piece.diy_rule_name??piece.name;}\nfunction diy_replacement_key(id){const p=data.pieces[id];return p.diy_rule_name===undefined?p.name:"DIY#"+id;}\n';
// Rule corrections stay inside the isolated DIY VM. Identity is derived from the
// validated template ID, never from an editable label or the counter artwork.
source+='\nfunction diy_template_id(p){return data.pieces[p]?.diy_template??p;}\nfunction diy_same_unit(p,t){return diy_template_id(p)===t;}\n';
const ruleCorrections=[
 ['return p === BEF_ARMY || p === BEF_CORPS','return diy_same_unit(p,BEF_ARMY) || diy_same_unit(p,BEF_CORPS)'],
 ['return piece === AUS_CORPS || piece === CND_CORPS || piece === PT_CORPS || piece === BRITISH_ANA_CORPS','return [AUS_CORPS,CND_CORPS,PT_CORPS,BRITISH_ANA_CORPS].some(t=>diy_same_unit(piece,t))'],
 ['if (unit === MONTENEGRIN_CORPS)', 'if (diy_same_unit(unit,MONTENEGRIN_CORPS))'],
 ['if (pieces.includes(MONTENEGRIN_CORPS))','if (pieces.some(p=>diy_same_unit(p,MONTENEGRIN_CORPS)))'],
 ['set_delete(game.attack.to_advance, MONTENEGRIN_CORPS)','game.attack.to_advance=game.attack.to_advance.filter(p=>!diy_same_unit(p,MONTENEGRIN_CORPS))'],
 ['if (p === MONTENEGRIN_CORPS) return SERBIA','if (diy_same_unit(p,MONTENEGRIN_CORPS)) return SERBIA'],
 ['if (p === MONTENEGRIN_CORPS && s === CETINJE)\n        return is_supply_not_blocked(s, AP)','if (diy_same_unit(p,MONTENEGRIN_CORPS))\n        return !is_supply_blocked_by_units(s, AP)'],
 [`    if (unit === BEF_ARMY) {
        if (available_replacements.includes(BEF_CORPS))
            options.push(BEF_CORPS)
        return options
    }`, `    if (diy_same_unit(unit,BEF_ARMY)) {
        const matching=available_replacements.filter(p=>diy_same_unit(p,BEF_CORPS));
        const full=matching.filter(p=>!is_unit_reduced(p));
        return full.length?full:matching;
    }`],
 [`        if (units.includes(BEF_ARMY) && to_satisfy >= get_piece_lf(BEF_ARMY)) return [BEF_ARMY]
        if (units.includes(BEF_CORPS) && to_satisfy >= get_piece_lf(BEF_CORPS)) return [BEF_CORPS]
        let priority_units = []
        if (units.includes(MEF_ARMY) && to_satisfy >= get_piece_lf(MEF_ARMY)) priority_units.push(MEF_ARMY)
        if (units.includes(CAU_ARMY) && to_satisfy >= get_piece_lf(CAU_ARMY)) priority_units.push(CAU_ARMY)
        if (priority_units.length > 0) return priority_units
        if (units.includes(AUS_CORPS) && to_satisfy >= get_piece_lf(AUS_CORPS)) return [AUS_CORPS]
        if (units.includes(CND_CORPS) && to_satisfy >= get_piece_lf(CND_CORPS)) return [CND_CORPS]
        if (priority_units.length > 0) return priority_units`, `        for(const group of [[BEF_ARMY],[BEF_CORPS],[MEF_ARMY,CAU_ARMY],[AUS_CORPS,CND_CORPS]]) {
            const eligible=units.filter(p=>group.includes(diy_template_id(p))&&to_satisfy>=get_piece_lf(p));
            if(eligible.length)return eligible;
        }`],
 [`        const belgian_spaces = [BRUSSELS, ANTWERP, OSTEND]
        for (let s of belgian_spaces) {
            if (is_controlled_by(s, AP) && is_unit_supplied_in(p, s) && !is_fully_stacked(s, AP))
                set_add(spaces, s)
        }
        if (spaces.length === 0) {`, `        const belgian_spaces = [BRUSSELS, ANTWERP, OSTEND]
        let has_friendly_supplied_space=false;
        for (let s of belgian_spaces) {
            if (is_controlled_by(s, AP) && is_unit_supplied_in(p, s)) {
                has_friendly_supplied_space=true;
                if(!is_fully_stacked(s, AP))set_add(spaces,s);
            }
        }
        if (!has_friendly_supplied_space) {`]
];
for(const [from,to] of ruleCorrections){if(source.split(from).length!==2)throw Error('DIY规则核对适配点与规则版本不符');source=source.replace(from,to);}
source=require('./diy-special-rules.js')(source);
// Only the isolated DIY VM routes replacement spending. The ordinary core stays byte-identical.
let sharedSource=source;
for(const [from,to] of [
 ['return game.rp[type]',"return (type === 'ge' || type === 'ah') ? game.rp.ge + game.rp.ah : game.rp[type]"],
 ['game.rp[type] = value',"if (type === 'ge' || type === 'ah') { game.rp.ge = value; game.rp.ah = 0 } else game.rp[type] = value"]
]){if(sharedSource.split(from).length!==2)throw Error('DIY共享补员适配点与规则版本不符');sharedSource=sharedSource.replace(from,to);}
const code=new vm.Script(source,{filename:'rules-core.js'}),sharedCode=new vm.Script(sharedSource,{filename:'rules-core-diy-shared-rp.js'});
function shared(g){return g.diy?.features?.germanAustrianUnion===true;}
function mergeRP(g){if(shared(g)){g.rp.ge+=g.rp.ah;g.rp.ah=0;}}
function features(g){const f=g.diy.features;if(f===undefined)return;if(!f||typeof f!=='object'||Array.isArray(f)||Object.keys(f).some(k=>k!=='germanAustrianUnion')||Object.values(f).some(v=>typeof v!=='boolean'))throw Error('DIY规则开关无效');}

const clone=x=>JSON.parse(JSON.stringify(x));
const mefSpaces=base.spaces.map((s,id)=>/^MEF[1-4]$/.test(s.name)?id:0).filter(Boolean);
function mefBeachhead(value){if(value!==null&&!mefSpaces.includes(value))throw Error('MEF滩头须为空或四个指定滩头之一');return value;}
const allowed={pieces:['cf','lf','mf','rcf','rlf','rmf','notreplaceable'],spaces:['vp','fort','supply','capital','apport','cpport'],cards:['ops','sr','ws','rpa','rpbr','rpfr','rpit','rpru','rpge','rpah','rpbu','rptu','remove']};
function integer(n,a,b){if(!Number.isInteger(n)||n<a||n>b)throw Error('数值超出允许范围');return n;}
function replacementPoints(v,max=99){if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>max||!Number.isInteger(v*2))throw Error('补员点须为0至'+max+'之间的整数或半点');return v;}
function factionOf(g,id){return id<base.pieces.length?base.pieces[id].faction:base.pieces[g.diy.created[id-base.pieces.length].template].faction;}
function pieceCount(g){return base.pieces.length+(g.diy?.created?.length||0);}
function effectiveOwner(g,id){
 const raw=(g.control[id>>5]>>>(id&31))&1;if(!raw)return 0;
 const fort=g.diy.definitions.spaces[id]?.fort??base.spaces[id].fort;
 if(fort>0&&base.spaces[id].faction==='cp'&&!g.forts.destroyed.includes(id))return raw;
 const ana=base.pieces.findIndex(p=>p.nation==='ana'&&p.name==='BR ANAc');
 for(let p=1;p<g.location.length;p++)if(g.location[p]===id&&(p<base.pieces.length?p:g.diy.created[p-base.pieces.length]?.template)===ana)return 0;
 return raw;
}
function createdPieces(g){const list=g.diy?.created||[];if(!Array.isArray(list)||list.length>128)throw Error('最多新增128个单位');return list.map(spec=>{integer(spec.template,1,base.pieces.length-1);if(typeof spec.name!=='string'||!spec.name.trim()||spec.name.length>48)throw Error('单位名称无效');return {...clone(base.pieces[spec.template]),name:spec.name,diy_rule_name:base.pieces[spec.template].name,diy_template:spec.template};});}
// These are engine sets (binary search), not arbitrary ordered lists such as decks or retreat paths.
const unitSets=['reduced','removed','entrenching','failed_entrench','oos_pieces','moved','retreated','eligible_attackers','ineligible_for_siege','attrition.ap.pieces','attrition.cp.pieces','ne_armies_placed_outside_neareast','attack.pieces','attack.to_advance','attack.to_retreat','attack.advancing_pieces','attack.retreating_pieces','attack.defender_loss_pieces','attack.ineligible_for_withdrawal','move.pieces','sr.done'];
const spaceSets=['forts.destroyed','forts.besieged','broken_sieges','attacked','activated.move','activated.attack','attrition.ap.spaces','attrition.cp.spaces'];
function getPath(g,path){return path.split('.').reduce((v,k)=>v?.[k],g);}
function sortSet(g,path,max){const values=getPath(g,path);if(values==null)return;if(!Array.isArray(values)||new Set(values).size!==values.length)throw Error('DIY编号列表无效：'+path);for(const value of values)if(!Number.isInteger(value)||value<1||value>max)throw Error('DIY编号列表超范围：'+path+' / '+JSON.stringify(value)+' / '+g.state);const dirty=values.some((v,i)=>i>0&&values[i-1]>v);values.sort((a,b)=>a-b);return dirty;}
function sortPairs(g,path,max,level=false){const values=getPath(g,path);if(values==null)return;if(!Array.isArray(values)||values.length%2)throw Error('DIY成对字段无效：'+path);const pairs=[],seen=new Set();for(let i=0;i<values.length;i+=2){integer(values[i],1,max);integer(values[i+1],level?1:0,level?2:99);if(seen.has(values[i]))throw Error('DIY成对字段重复：'+path);seen.add(values[i]);pairs.push([values[i],values[i+1]]);}const dirty=pairs.some((p,i)=>i>0&&pairs[i-1][0]>p[0]);pairs.sort((a,b)=>a[0]-b[0]);values.splice(0,values.length,...pairs.flat());return dirty;}
function canonicalize(g){if(!g?.diy)return g;features(g);mergeRP(g);if(!Array.isArray(g.reduced)||!Array.isArray(g.location)||g.location.length!==pieceCount(g))throw Error('DIY局面缺少完整单位位置或减损状态，不能安全推断正反面');let dirty=false;for(const path of unitSets)dirty=!!sortSet(g,path,pieceCount(g)-1)||dirty;for(const path of spaceSets)dirty=!!sortSet(g,path,base.spaces.length-1)||dirty;dirty=!!sortSet(g,'action_state.used_ccs',base.cards.length-1)||dirty;dirty=!!sortPairs(g,'ap.trenches',281,true)||dirty;dirty=!!sortPairs(g,'cp.trenches',281,true)||dirty;dirty=!!sortPairs(g,'activation_cost',base.spaces.length-1)||dirty;if(dirty)delete g.supply;
 // An old DIY game may already have cached an ineligible reduced attacker.
 if(g.state==='attacker_advance'&&g.attack){for(const key of ['to_advance','advancing_pieces'])if(Array.isArray(g.attack[key]))g.attack[key]=g.attack[key].filter(id=>!g.reduced.includes(id)&&base.pieces[id<base.pieces.length?id:g.diy.created[id-base.pieces.length]?.template]?.nation!=='mn');if(!g.attack.advancing_pieces?.length)g.attack.advance_length=0;}return g;}

function coreFor(g){
 if(!g?.diy)return normal;canonicalize(g);
 const data={...base,pieces:[...clone(base.pieces),...createdPieces(g)],spaces:clone(base.spaces),cards:clone(base.cards)};
 for(const table of Object.keys(allowed))for(const [id,patch] of Object.entries(g.diy.definitions?.[table]||{}))Object.assign(data[table][id],clone(patch));
 // Override legacy unit numeric patches as well.
 for(const [id,patch] of Object.entries(g.diy.units||{}))Object.assign(data.pieces[id],patch);
 for(const edge of g.diy.edges||[]){for(const [a,b] of [[edge.a,edge.b],[edge.b,edge.a]]){const s=data.spaces[a];s.connections=s.connections.filter(x=>x!==b);if(edge.connected)s.connections.push(b);for(const list of Object.values(s.limited_connections||{})){const i=list.indexOf(b);if(i>=0)list.splice(i,1);if(edge.connected&&!list.includes(b))list.push(b);}}}
 const module={exports:{}};
 const context=vm.createContext({module,exports:module.exports,console,Buffer,TextEncoder,TextDecoder,require:name=>{if(name==='./data.js')return data;if(name==='./lz4.js')return require('./lz4.js');throw Error('Unsupported dependency');}});
 (shared(g)?sharedCode:code).runInContext(context);return module.exports;
}
function edit(g,p){
 if(!p||typeof p!=='object')throw Error('编辑内容无效');
 if(p.kind==='unit-batch'){
  if(!Array.isArray(p.ids)||!p.ids.length||p.ids.length>=pieceCount(g)||new Set(p.ids).size!==p.ids.length)throw Error('请选择不重复的有效单位');
  if(!p.values||typeof p.values!=='object'||Array.isArray(p.values)||!Object.keys(p.values).length||Object.keys(p.values).some(k=>![...allowed.pieces,'location','status','reduced'].includes(k)))throw Error('批量单位属性无效');
  for(const id of p.ids)edit(g,{...p.values,kind:'unit',id});
 }else if(p.kind==='union'){
  if(typeof p.enabled!=='boolean')throw Error('德奥合并开关无效');
  mergeRP(g);const wasShared=shared(g);g.diy.features||={};g.diy.features.germanAustrianUnion=p.enabled;mergeRP(g);if(wasShared&&!p.enabled){const total=g.rp.ge;g.rp.ge=Math.min(99,total);g.rp.ah=total-g.rp.ge;}
 }else if(p.kind==='unit-pack'){
  if(!Array.isArray(p.units)||!p.units.length||p.units.length>128)throw Error('单位包需包含1至128个单位');
  for(const unit of p.units){if(!unit||typeof unit!=='object')throw Error('单位包条目无效');const values=unit.values||{};if(Object.keys(values).some(k=>!allowed.pieces.includes(k)))throw Error('单位属性不支持');edit(g,{kind:'spawn',template:unit.template,name:unit.name,location:unit.location});edit(g,{...values,kind:'unit',id:g.location.length-1,...(unit.reduced!==undefined?{reduced:unit.reduced}:{})});}
 }else if(p.kind==='spawn'){
  g.diy.created||=[];if(g.diy.created.length>=128)throw Error('最多新增128个单位');integer(p.template,1,base.pieces.length-1);integer(p.location,0,base.spaces.length-1);if(typeof p.name!=='string'||!p.name.trim()||p.name.length>48)throw Error('单位名称需1至48字');
  g.diy.created.push({template:p.template,name:p.name.trim()});g.location.push(p.location===361?360:p.location);
 }else if(p.kind==='definition'){
  if(!allowed[p.table])throw Error('未知对象类型');integer(p.id,1,p.table==='pieces'?pieceCount(g)-1:base[p.table].length-1);
  if(!p.values||typeof p.values!=='object'||Array.isArray(p.values))throw Error('属性无效');
  const values={};for(const [k,v] of Object.entries(p.values)){if(!allowed[p.table].includes(k))throw Error('不支持属性：'+k);if(['notreplaceable','supply','capital','apport','cpport','remove'].includes(k)){if(typeof v!=='boolean')throw Error('开关属性必须为布尔值');values[k]=v;}else values[k]=integer(v,['lf','rlf'].includes(k)?1:0,99);}
  g.diy.definitions[p.table][p.id]={...g.diy.definitions[p.table][p.id],...values};
  if(p.table==='pieces'&&g.diy.units[p.id])for(const key of Object.keys(values))delete g.diy.units[p.id][key];
 }else if(p.kind==='edge'){
  integer(p.a,1,281);integer(p.b,1,281);if(p.a===p.b||typeof p.connected!=='boolean')throw Error('连接无效');
  g.diy.edges=g.diy.edges.filter(e=>!(e.a===p.a&&e.b===p.b||e.a===p.b&&e.b===p.a));g.diy.edges.push({a:p.a,b:p.b,connected:p.connected});
 }else if(p.kind==='space'){
  const id=integer(p.id,1,281);integer(p.owner,0,1);if(p.score!==undefined&&typeof p.score!=='boolean')throw Error('计分联动必须是开关');const old=effectiveOwner(g,id);g.control[id>>5]=(g.control[id>>5]&~(1<<(id&31)))|(p.owner<<(id&31));const owner=effectiveOwner(g,id);if(p.score&&old!==owner){const vp=g.diy.definitions.spaces[id]?.vp??base.spaces[id].vp;if(vp){const delta=owner-old;g.vp+=delta;if(base.spaces[id].nation==='ru')g.cp.ru_vp+=delta;}}
 }else if(p.kind==='unit'){
  const id=integer(p.id,1,pieceCount(g)-1);const priorLocation=g.location[id];const values={};for(const k of allowed.pieces)if(p[k]!==undefined)values[k]=k==='notreplaceable'?(typeof p[k]==='boolean'?p[k]:(()=>{throw Error('不可补员必须是开关');})()):integer(p[k],['lf','rlf'].includes(k)?1:0,99);
  g.diy.units[id]={...g.diy.units[id],...values};if(p.location!==undefined)g.location[id]=integer(p.location,0,base.spaces.length-1);
  if(p.status!==undefined){
   if(!['map','reserve','eliminated','pe','offmap'].includes(p.status))throw Error('单位状态无效');
   const ap=factionOf(g,id)==='ap';if(p.status==='map')integer(g.location[id],1,281);else g.location[id]=p.status==='pe'?360:p.status==='offmap'?0:p.status==='reserve'?(ap?282:283):(ap?284:285);
  }
  if(g.location[id]===361)g.location[id]=360;
  if(g.location[id]!==priorLocation)for(const k of ['removed','entrenching','failed_entrench','oos_pieces'])if(Array.isArray(g[k]))g[k]=g[k].filter(x=>x!==id);
  if(p.reduced!==undefined){if(typeof p.reduced!=='boolean')throw Error('减损面必须是开关');g.reduced=g.reduced.filter(x=>x!==id);if(p.reduced)g.reduced.push(id);}
 }else if(p.kind==='tracks'){
  for(const [key,side] of [['ap_ws','ap'],['cp_ws','cp']])if(p[key]!==undefined)g[side].ws=integer(p[key],0,99);if(p.ru_vp!==undefined)g.cp.ru_vp=integer(p.ru_vp,0,99);if(p.tsar_fell_cp_russian_vp!==undefined)g.tsar_fell_cp_russian_vp=integer(p.tsar_fell_cp_russian_vp,0,99);
  for(const k of ['turn','vp','us_entry','russian_capitulation'])if(p[k]!==undefined)g[k]=integer(p[k],k==='vp'?-100:k==='turn'?1:0,k==='vp'?100:k==='turn'?20:k==='us_entry'?3:7);
 }else if(p.kind==='resources'){
  if(!p.values||typeof p.values!=='object'||Array.isArray(p.values))throw Error('补员点无效');
  for(const [k,v] of Object.entries(p.values)){if(!Object.hasOwn(g.rp,k))throw Error('未知补员国家');if(shared(g)&&k==='ah')throw Error('德奥共享时请编辑ge共享池，ah保持0');g.rp[k]=replacementPoints(v,shared(g)&&k==='ge'?198:99);}
 }else if(p.kind==='war'){
  if(!p.values||typeof p.values!=='object'||Array.isArray(p.values))throw Error('参战状态无效');
  for(const [k,v] of Object.entries(p.values)){if(!Object.hasOwn(g.war,k)||typeof v!=='boolean')throw Error('参战开关无效');g.war[k]=v?(g.war[k]||g.turn):0;}
 }else if(p.kind==='card'){
  integer(p.id,1,base.cards.length-1);if(!['hand','deck','discard','removed'].includes(p.zone))throw Error('卡牌区域无效');
  const faction=base.cards[p.id].faction;if(!['ap','cp'].includes(faction))throw Error('卡牌阵营无效');
  for(const f of ['ap','cp'])for(const zone of ['hand','deck','discard','removed'])g[f][zone]=g[f][zone].filter(c=>c!==p.id);
  g.combat_cards=g.combat_cards.filter(c=>c!==p.id);g[faction][p.zone].push(p.id);
 }else if(p.kind==='trench'){
  integer(p.id,1,281);integer(p.level,0,2);if(!['ap','cp'].includes(p.faction))throw Error('阵营无效');
  for(const f of ['ap','cp']){const a=g[f].trenches;for(let i=a.length-2;i>=0;i-=2)if(a[i]===p.id)a.splice(i,2);}
  if(p.level)g[p.faction].trenches.push(p.id,p.level);
 }else if(p.kind==='state'){if(p.basedOn!==undefined&&p.basedOn!==revision(g))throw Error('局面已变化，请重新读取高级状态后再修改');applyState(g,p.values);
 }else throw Error('不支持的编辑类型');
}

const stateShape=normal.setup(1,'Historical',{});
const protectedKeys=new Set(['seed','scenario','options','active','state','phase','log','undo','diy','supply','rollback_state','rollback','rollback_proposal','rollback_confirmation']);
function safeJSON(value,depth=0){if(depth>20)throw Error('数据嵌套过深');if(value===null||typeof value==='string'||typeof value==='boolean')return;if(typeof value==='number'){if(!Number.isFinite(value))throw Error('数值无效');return;}if(typeof value!=='object')throw Error('数据类型无效');for(const [k,v] of Object.entries(value)){if(['__proto__','constructor','prototype'].includes(k))throw Error('保留字段不能编辑');safeJSON(v,depth+1);}}
function inspectState(g){return Object.fromEntries(Object.entries(g).filter(([k])=>!protectedKeys.has(k)));}
function revision(g){return require('node:crypto').createHash('sha256').update(JSON.stringify([g.active,g.state,inspectState(g),g.diy.created,g.diy.units,g.diy.definitions,g.diy.edges,g.diy.features||{},g.diy.preparation||null])).digest('hex');}
function applyState(g,values){if(!values||Array.isArray(values)||typeof values!=='object'||JSON.stringify(values).length>250000)throw Error('高级编辑内容无效或过大');safeJSON(values);for(const [k,v] of Object.entries(values)){if(protectedKeys.has(k)||!Object.hasOwn(g,k))throw Error('字段不可编辑：'+k);if(k==='mef_beachhead'){g[k]=mefBeachhead(v);continue;}if(v===null&&g[k]!==null)throw Error('不能将现有结构清空为null');if(Array.isArray(g[k])!==Array.isArray(v)||typeof g[k]!==typeof v)throw Error('字段类型不匹配：'+k);g[k]=clone(v);}checkState(g);}
function ids(a,max,label){if(!Array.isArray(a)||a.length>max||new Set(a).size!==a.length)throw Error(label+'列表无效');for(const id of a)integer(id,1,max);}
function checkState(g){features(g);createdPieces(g);
 mefBeachhead(g.mef_beachhead);if(typeof g.mef_beachhead_captured!=='boolean')throw Error('MEF滩头占领状态无效');
 for(const k of ['activated','events','action_state','reinf_this_turn','ne_restrictions'])if(!g[k]||typeof g[k]!=='object'||Array.isArray(g[k]))throw Error('必要局面结构缺失或类型错误：'+k);
 for(const k of ['move','attack'])ids(g.activated[k],281,'激活地区 '+k);
 if(g.events.reinforcements!==undefined){if(!Array.isArray(g.events.reinforcements))throw Error('增援事件记录必须为卡牌编号数组');for(const id of g.events.reinforcements)integer(id,1,base.cards.length-1);}

 integer(g.turn,1,20);integer(g.vp,-100,100);integer(g.us_entry,0,3);integer(g.russian_capitulation,0,7);
 if(!Array.isArray(g.location)||g.location.length!==pieceCount(g))throw Error('单位位置结构无效');for(const v of g.location)integer(v,0,base.spaces.length-1);
 if(!Array.isArray(g.control)||g.control.length!==stateShape.control.length)throw Error('归属结构无效');for(const v of g.control)integer(v,-2147483648,4294967295);
 for(const k of ['reduced','removed','entrenching'])ids(g[k],pieceCount(g)-1,k);
 const seen=new Set();for(const f of ['ap','cp']){const side=g[f];if(side)for(const [key,value] of Object.entries(stateShape[f])){if(!Object.hasOwn(side,key)||typeof side[key]!==typeof value||Array.isArray(side[key])!==Array.isArray(value))throw Error('阵营字段缺失或类型错误：'+key);}
 if(!side||!['mobilization','limited','total'].includes(side.commitment))throw Error('战争投入阶段无效');integer(side.ws,0,99);if(typeof side.mo!=='string'||typeof side.shuffle!=='boolean')throw Error('阵营状态无效');
 for(const zone of ['hand','deck','discard','removed']){ids(side[zone],base.cards.length-1,'卡牌');for(const id of side[zone]){if(base.cards[id].faction!==f||seen.has(id))throw Error('卡牌阵营或重复冲突');seen.add(id);}}
 const t=side.trenches;if(!Array.isArray(t)||t.length%2)throw Error('堑壕结构无效');const places=new Set();for(let i=0;i<t.length;i+=2){integer(t[i],1,281);integer(t[i+1],1,2);if(places.has(t[i]))throw Error('堑壕重复');places.add(t[i]);}}
 for(const table of ['rp','war'])for(const key of Object.keys(stateShape[table]))if(!Object.hasOwn(g[table],key))throw Error('国家字段缺失');
 for(const k of ['destroyed','besieged'])ids(g.forts[k],281,'要塞');for(const [k,v] of Object.entries(g.rp))replacementPoints(v,shared(g)&&k==='ge'?198:99);for(const v of Object.values(g.war))integer(v,0,20);
}

function empty(){return {version:3,created:[],units:{},definitions:{pieces:{},spaces:{},cards:{}},edges:[],features:{},history:[]};}
function normalize(g){g.diy.definitions||={pieces:{},spaces:{},cards:{}};g.diy.edges||=[];g.diy.features||={};}
function editable(g,role){return g.options.diy_mode&&g.diy&&role===g.active&&normal.roles.includes(role)&&(g.diy.preparation?.owner===role||['confirm_mo','action_phase'].includes(g.state));}
function validate(g){if(g.diy.preparation&&(g.diy.preparation.owner!==g.active||!normal.roles.includes(g.diy.preparation.owner)))throw Error('初设准备方无效');canonicalize(g);checkState(g);delete g.supply;g.undo=[];const c=coreFor(g);c.view(g,g.active);}
const api={...normal};
for(const k of Object.keys(normal))if(typeof normal[k]==='function'&&k!=='setup')api[k]=function(g,...args){return coreFor(g)[k](g,...args);};
api.setup=function(seed,scenario,options){let g=normal.setup(seed,scenario,options);if(options.diy_mode){g.options.diy_mode=1;g.diy=empty();if(options.diy_setup){const list=typeof options.diy_setup==='string'?JSON.parse(options.diy_setup):options.diy_setup;if(!list||typeof list!=='object')throw Error('初设模板必须为JSON对象或编辑数组');if(list.format!==undefined&&!['pog-diy-v3','pog-unit-pack-v1'].includes(list.format))throw Error('不支持此初设文件格式或版本');const edits=list.format==='pog-unit-pack-v1'?[{kind:'unit-pack',units:list.units}]:Array.isArray(list)?list:list.edits;if(!Array.isArray(list)&&list.scenario&&list.scenario!==scenario)throw Error('初设模板剧本不一致');if(!Array.isArray(edits)||edits.length>1000)throw Error('初设模板无效');for(const p of edits)edit(g,p);g.diy.history.push({turn:g.turn,role:g.active,edits:clone(edits)});validate(g);}if(options.diy_prepare===true||options.diy_prepare===1||options.diy_prepare==='true'){g.diy.preparation={owner:g.active};delete g.options.diy_setup;}}return g;};
api.view=function(g,role){const c=coreFor(g),v=c.view(g,role);if(g.diy){normalize(g);if(shared(g)&&v.prompt)v.prompt=v.prompt.replace(/([0-9.]+) GE, 0 AH/g,'$1 GE/AH（德奥共享）').replace(/([0-9.]+) GE(?=[,)])/g,'$1 GE/AH（德奥共享）');v.scenario=g.scenario;v.diy=clone({...g.diy,previous:undefined});v.diy.temporary_ap_control=Array.from(c.diy_temporary_control(g));if(!editable(g,role))v.diy.history=[];if(g.state==='game_over')delete v.diy.preparation;if(g.diy.preparation&&g.state!=='game_over'){v.actions={};v.prompt=role===g.diy.preparation.owner?'DIY初设准备：通过扳手编辑或导入模板，确认后开始对局。':'等待初设方完成DIY初设准备。';}if(editable(g,role)){v.diy.revision=revision(g);v.actions||={};v.actions.diy_edit=1;if(g.diy.previous)v.actions.diy_undo=1;if(!g.diy.preparation)v.actions.diy_restore=1;else v.actions.diy_begin=1;}}return v;};
api.resign=function(g,role){const input=clone(g);const result=coreFor(input).resign(input,role);if(result.diy&&result.state==='game_over'){delete result.diy.preparation;delete result.diy.previous;}return result;};
api.action=function(g,role,action,arg){
 if(g.diy?.preparation){if(role!==g.diy.preparation.owner||role!==g.active)throw Error('只有初设方可以完成准备');if(!['diy_edit','diy_undo','diy_begin'].includes(action))throw Error('请先完成DIY初设准备');if(action==='diy_begin'){if(arg?.basedOn!==revision(g))throw Error('初设已更新，请刷新后确认');const next=clone(g);delete next.diy.preparation;delete next.diy.previous;next.undo=[];next.rollback=[];next.log.push('DIY：初设确认完成，开始对局。');return next;}}else if(action==='diy_begin')throw Error('当前不在初设准备阶段');
 if(!['diy_edit','diy_undo','diy_restore'].includes(action)){const input=g.diy?.previous?clone(g):g;if(input.diy)delete input.diy.previous;const result=coreFor(input).action(input,role,action,arg);if(result.diy){canonicalize(result);delete result.diy.previous;}return result;}
 if(!editable(g,role))throw Error('当前不能编辑DIY对局');
 if(action==='diy_undo'){if(!g.diy.previous)throw Error('没有可撤销的编辑');return canonicalize(JSON.parse(g.diy.previous));}
 if(arg?.basedOn!==undefined&&arg.basedOn!==revision(g))throw Error('局面已变化，请重新读取表单、刷新列表或重新导入文件');
 if(action==='diy_restore')return restore(g,arg);
 const next=clone(g);normalize(next);const list=arg?.kind==='batch'?arg.edits:[arg];if(!Array.isArray(list)||!list.length||list.length>1000)throw Error('批量编辑需包含1至1000项');
 for(const p of list)edit(next,p);validate(next);
 const prior=clone(g);delete prior.diy.previous;next.diy.previous=JSON.stringify(prior);next.diy.history.push({turn:g.turn,role,edits:clone(list.map(p=>({...p,basedOn:undefined})))});next.log.push('DIY: '+role+' edited '+list.length+' item(s).');return next;
};
const signature=require('node:crypto').createHash('sha256').update(JSON.stringify(['pog-diy-v6-units-20261104',base.pieces,base.spaces,base.cards])).digest('hex');
const unionSignature=require('node:crypto').createHash('sha256').update(signature+'-shared-ge-ah-20261105').digest('hex');
function snapshot(g){const state=clone(g);delete state.diy.previous;state.undo=[];return {format:'pog-diy-save-v1',signature:shared(g)?unionSignature:signature,state};}
function restore(current,arg){
 if(!arg||arg.format!=='pog-diy-save-v1'||![signature,unionSignature].includes(arg.signature)||JSON.stringify(arg).length>8000000)throw Error('存档版本或大小不匹配');
 const next=clone(arg.state);if(arg.signature!==(shared(next)?unionSignature:signature))throw Error('存档规则开关与版本签名不匹配');if(next?.diy?.version!==3||!next.options?.diy_mode||!normal.roles.includes(next.active)||!['confirm_mo','action_phase'].includes(next.state))throw Error('只能恢复当前版本行动间隙的DIY存档');
 if(next.scenario!==current.scenario)throw Error('存档剧本与当前对局不一致');
 if(!Array.isArray(next.location)||next.location.length!==pieceCount(next)||!Array.isArray(next.control)||next.control.length!==current.control.length)throw Error('存档结构不匹配');
 for(const loc of next.location)integer(loc,0,base.spaces.length-1);for(const x of next.control)integer(x,-2147483648,4294967295);
 if(!Array.isArray(next.reduced)||new Set(next.reduced).size!==next.reduced.length)throw Error('单位减损列表无效');for(const id of next.reduced)integer(id,1,pieceCount(next)-1);
 if(!Array.isArray(next.diy.history)||next.diy.history.some(h=>!h||!Array.isArray(h.edits)))throw Error('编辑记录结构无效');
 features(next);const check=empty();check.features=clone(next.diy.features||{});check.created=clone(next.diy.created||[]);createdPieces(next);const test={...next,diy:check};normalize(next);
 edit(test,{kind:'tracks',turn:next.turn,vp:next.vp,us_entry:next.us_entry,russian_capitulation:next.russian_capitulation});
 for(const [id,values] of Object.entries(next.diy.units||{}))edit(test,{kind:'unit',id:Number(id),...values});
 for(const table of Object.keys(allowed))for(const [id,values] of Object.entries(next.diy.definitions[table]||{}))edit(test,{kind:'definition',table,id:Number(id),values});
 for(const edge of next.diy.edges||[])edit(test,{kind:'edge',...edge});
 next.diy.units=check.units;next.diy.definitions=check.definitions;next.diy.edges=check.edges;next.diy.features=check.features;delete next.diy.previous;validate(next);next.log.push('DIY: restored complete saved game.');return next;
}
api.query=function(g,role,q,...args){if(g?.diy)canonicalize(g);if(q==='diy_cards'){if(!editable(g,role))throw Error('当前不能查看DIY牌区');return {revision:revision(g),cards:base.cards.slice(1).map((c,n)=>{const id=n+1;return {id,faction:c.faction,zone:['hand','deck','discard','removed'].find(z=>g[c.faction][z].includes(id))||'unavailable',active:g.combat_cards.includes(id)};})};}if(q==='diy_inspect'){if(!editable(g,role))throw Error('当前不能查看高级状态');return {...clone(inspectState(g)),__diy_revision:revision(g)};}if(q==='diy_snapshot'){if(!editable(g,role))throw Error('当前不能导出DIY存档');return snapshot(g);}return coreFor(g).query(g,role,q,...args);};
Object.assign(exports,api);
