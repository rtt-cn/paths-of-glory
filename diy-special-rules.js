"use strict";
// Compile only into the DIY VM. The ordinary core and its global data are not
// edited. Every replacement is version-checked before the VM is constructed.
module.exports=function patchSpecialRules(source){
 const replace=(from,to,count=1)=>{if(source.split(from).length!==count+1)throw Error('DIY特殊单位适配点与规则版本不符');source=source.split(from).join(to);};
 const section=(start,end,fn)=>{const a=source.indexOf(start),b=source.indexOf(end,a+start.length);if(a<0||b<=a||source.indexOf(start,a+1)>=0)throw Error('DIY特殊规则区段与规则版本不符');let text=source.slice(a,b);const edit=(from,to)=>{if(text.split(from).length!==2)throw Error('DIY特殊规则子区段与版本不符');text=text.replace(from,to);};fn(edit);source=source.slice(0,a)+text+source.slice(b);};
 replace('if (p === BRITISH_ANA_CORPS) {','if (diy_same_unit(p,BRITISH_ANA_CORPS)) {');
 replace('if (p === BRITISH_ANA_CORPS)\n','if (diy_same_unit(p,BRITISH_ANA_CORPS))\n');
 replace('if (p === TURKISH_SN_CORPS) {','if (diy_same_unit(p,TURKISH_SN_CORPS)) {');
 replace('if (p === BRITISH_ANA_CORPS && data.spaces[s].map && is_neareast_space(s))','if (diy_same_unit(p,BRITISH_ANA_CORPS) && data.spaces[s].map && is_neareast_space(s))');
 replace('if (p === TURKISH_SN_CORPS && data.spaces[s].map && is_neareast_space(s))','if (diy_same_unit(p,TURKISH_SN_CORPS) && data.spaces[s].map && is_neareast_space(s))');
 replace('if (p === BRITISH_ANA_CORPS) return BRITAIN','if (diy_same_unit(p,BRITISH_ANA_CORPS)) return BRITAIN');
 replace('if (p === TURKISH_SN_CORPS) return TURKEY','if (diy_same_unit(p,TURKISH_SN_CORPS)) return TURKEY');
 replace('if (pieces.length === 1 && pieces[0] === BRITISH_ANA_CORPS)','if (pieces.length > 0 && pieces.every(p=>diy_same_unit(p,BRITISH_ANA_CORPS)))');
 replace('if (game.location[BRITISH_ANA_CORPS] === s && !has_undestroyed_fort(s, CP))','if (diy_has_unit_at(BRITISH_ANA_CORPS,s) && !has_undestroyed_fort(s, CP))');
 replace('if (controlling_faction === CP && game.location[TURKISH_SN_CORPS] === s)','if (controlling_faction === CP && diy_has_unit_at(TURKISH_SN_CORPS,s))');
 replace('neareast_armies.includes(p)','neareast_armies.includes(diy_template_id(p))',2);
 replace('game.location[BRITISH_NE_ARMY] === s','diy_has_unit_at(BRITISH_NE_ARMY,s)');
 replace('s !== game.location[BRITISH_NE_ARMY]','!diy_has_unit_at(BRITISH_NE_ARMY,s)');
 replace('if (p === MEF_ARMY)','if (diy_same_unit(p,MEF_ARMY))');
 replace("return p === MEF_ARMY || name === 'BRc' || name === 'AUSc'","return diy_same_unit(p,MEF_ARMY) || name === 'BRc' || name === 'AUSc'");
 // BEF sea SR must use the same template-aware restriction as overland SR.
 replace('(unit !== BEF_CORPS || can_bef_enter(s))','(!diy_same_unit(unit,BEF_CORPS) || can_bef_enter(s))');
 section('function can_sr(p) {','\nfunction any_capital_occupied_or_besieged(',edit=>{
  edit('let piece_data = data.pieces[p]','let piece_data = data.pieces[p]\n    const sr_nation=diy_sr_nation(p)');
  edit('any_capital_occupied_or_besieged(piece_data.nation)','any_capital_occupied_or_besieged(sr_nation)');
  edit('nation_at_war(piece_data.nation)','nation_at_war(sr_nation)');
 });
 section('function get_sr_destinations(unit) {','\nfunction set_ne_restriction_flags_for_sr(',edit=>{
  edit('const nation = data.pieces[unit].nation','const nation = diy_sr_nation(unit)');
  edit('p !== BRITISH_ANA_CORPS &&','!diy_same_unit(p,BRITISH_ANA_CORPS) &&');
  edit('p !== TURKISH_SN_CORPS)','!diy_same_unit(p,TURKISH_SN_CORPS))');
  edit('any_capital_occupied_or_besieged(data.pieces[unit].nation)','any_capital_occupied_or_besieged(nation)');
  edit('if (data.pieces[unit].nation === BRITAIN)','if (nation === BRITAIN)');
  edit('    set_delete(destinations, start)',`    if(diy_same_unit(unit,BRITISH_ANA_CORPS)) {
        set_delete(destinations,AP_RESERVE_BOX);
        if(is_neareast_space(start))destinations=destinations.filter(d=>is_neareast_space(d)||overland_destinations.includes(d));
    }
    set_delete(destinations, start)`);
 });
 section('function set_ne_restriction_flags_for_sr(p, start, destination) {','\nfunction update_russian_ne_restriction_flag(',edit=>{
  edit('data.pieces[p].nation !== TURKEY','diy_sr_nation(p) !== TURKEY');
  edit('let nation = data.pieces[p].nation','let nation = diy_sr_nation(p)');
 });
 // Capture effective ANA-held VP spaces before each real action. Using sets of
 // spaces handles multiple ANAs and avoids duplicate credit for the same city.
 replace('    game = state\n    update_supply_if_missing()\n\n    if (action in states[game.state])','    game = state\n    diy_ana_action_state=state;diy_ana_before=diy_ana_vp_spaces();\n    update_supply_if_missing()\n\n    if (action in states[game.state])');
 const begin=source.indexOf('function update_ana_vp() {'),end=source.indexOf('\nfunction capture_trench(',begin);
 if(begin<0||end<=begin)throw Error('DIY ANA计分适配点与版本不符');
 source=source.slice(0,begin)+`function update_ana_vp() {
    // Undo and native rollback already restore both control and VP. Do not apply
    // a second inverse delta to the restored object.
    if(game!==diy_ana_action_state)return;
    const after=diy_ana_vp_spaces();let changed=false;
    for(const s of diy_ana_before)if(!after.includes(s)){diy_ana_score(s,1);changed=true;}
    for(const s of after)if(!diy_ana_before.includes(s)){diy_ana_score(s,-1);changed=true;}
    game.ana_prev=game.location[BRITISH_ANA_CORPS];
    if(changed)update_russian_capitulation();
}
`+source.slice(end);
 source+=`
let diy_ana_before=[],diy_ana_action_state;
function diy_has_unit_at(template,s){return s>0&&s<map_space_count&&data.pieces.some((_,p)=>diy_same_unit(p,template)&&game.location[p]===s);}
function diy_sr_nation(p){if(diy_same_unit(p,BRITISH_ANA_CORPS))return BRITAIN;if(diy_same_unit(p,TURKISH_SN_CORPS))return TURKEY;return data.pieces[p].nation;}
function diy_ana_control_spaces(){const result=[];for(let p=1;p<data.pieces.length;p++){const s=game.location[p];if(diy_same_unit(p,BRITISH_ANA_CORPS)&&s>0&&s<map_space_count&&!has_undestroyed_fort(s,CP)&&!result.includes(s))result.push(s);}return result;}
function diy_ana_vp_spaces(){return diy_ana_control_spaces().filter(s=>get_control_bit(s)===1&&data.spaces[s].vp);}
function diy_ana_score(s,delta){game.vp+=delta;if(data.spaces[s].nation===RUSSIA)game.cp.ru_vp+=delta;logi((delta>0?'+1':'-1')+' VP '+space_name(s)+' ANA control');}
exports.diy_temporary_control=function(state){game=state;return diy_ana_control_spaces().filter(s=>get_control_bit(s)===1);};
`;
 return source;
};
