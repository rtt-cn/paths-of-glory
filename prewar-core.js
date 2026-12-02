// Executed only within the private pre-war VM; never required by ordinary/DIY.
function pw_is(n,v){return game?.prewar?.choices[n]===v;}
function pw_neutral_egypt(s){return pw_is('ge',4)&&!nation_at_war(BRITAIN)&&data.spaces[s]?.nation===EGYPT&&s!==LIBYA;}
function pw_s(name){return find_space(name);}
function pw_p(name){const p=data.pieces.findIndex(p=>p.name===name);if(p<1)throw Error('战前变体单位缺失：'+name);return p;}
function pw_blocked(c){return !!(game?.prewar?.removedCards?.includes(c)||game?.prewar?.withheldCards?.includes(c));}
function pw_event_blocked(c){return (pw_is('be',2)&&c===GUNS_OF_AUGUST)||(pw_is('be',3)&&c===RAPE_OF_BELGIUM)||(pw_is('tu',4)&&c===ARAB_NORTHERN_ARMY);}
function pw_raw(s,f){set_up_control(s,f);}
function pw_put(name,where,reduced=false){const p=pw_p(name);game.location[p]=typeof where==='number'?where:pw_s(where);if(reduced)set_add(game.reduced,p);else set_delete(game.reduced,p);return p;}
function pw_remove(c){if(!game.prewar.removedCards.includes(c))game.prewar.removedCards.push(c);}
function pw_card_num(n,f=AP){return data.cards.findIndex(c=>c.num===n&&c.faction===f);}
function pw_queue(p,spaces,faction,reduced=false,reason='战前部署'){game.location[p]=0;game.prewar.placements.push({p,spaces,faction,reduced,reason});}
function pw_init(){
 const config=PREWAR_CONFIG;if(!config)throw Error('战前选项缺失');const choices={...config.choices},rolls={};
 if(config.mode==='random')for(const spec of PREWAR_SPECS){const die=roll_die(6);rolls[spec.id]=die;choices[spec.id]=spec.variants.findIndex(v=>v[2].includes(die))+1;}
 const requested={...choices};if(choices.ge===4){choices.be=0;choices.br=0;}
 const finalVP=PREWAR_SPECS.reduce((n,s)=>n+(s.variants[choices[s.id]-1]?.[1]||0),0);
 game.prewar={version:1,mode:config.mode,choices,requested,rolls,finalVP,removedCards:[],placements:[],beachhead:null,belgianSide:null,sideOverThere:[2,3].includes(choices.us),italianFifthAvailable:false,italianFifthPlaced:false};
 game.options.prewar_mode=config.mode;
 log_h2('战前变体');for(const spec of PREWAR_SPECS){const variant=spec.variants[choices[spec.id]-1];log(spec.name+'：'+(variant?variant[0]:'史实线')+(rolls[spec.id]?'（骰点'+rolls[spec.id]+'）':''));}log('战前VP修正 '+(finalVP>=0?'+':'')+finalVP+'，只在最终计分时计算。');if(choices.ge===4&&(requested.be||requested.br))log('老毛奇方案优先：英国、比利时的其他战前选项不生效，不计其VP。');
 if(pw_is('be',1)){pw_put('BE 1','Brussels');pw_put('BR BEF','Brussels');}
 if(pw_is('be',2))pw_put('BE 1','Liege');
 if(pw_is('be',3)){for(const p of all_pieces_by_nation[BELGIUM]){game.location[p]=PERM_ELIMINATED_BOX;set_add(game.removed,p);}for(const s of ['Antwerp','Liege'])set_add(game.forts.destroyed,pw_s(s));}
 if(pw_is('br',1)){pw_put('BR BEF','Brussels');pw_put('BR BEFc','Brussels');}
 if(pw_is('br',2)){const s=pw_s('Wilhelmshaven');pw_put('BR BEF',s,true);game.prewar.beachhead=s;pw_raw(s,AP);}
 if(pw_is('br',3)){pw_queue(BEF_ARMY,['Rostock','Stettin'].map(pw_s),AP,true,'选择波罗的海登陆地点');pw_remove(GRAND_FLEET);}
 if(pw_is('br',4))pw_put('BR BEF','London');
 if([2,3,4].includes(choices.br))set_trench_level(BRUSSELS,0,AP);
 if(choices.fr){for(const name of ['FR 6','FR 9'])set_delete(game.reduced,pw_p(name));if(pw_is('fr',1)){pw_put('FR 6','Cambrai');pw_put('FR 9','Cambrai');set_trench_level(pw_s('Cambrai'),1,AP);}if(pw_is('fr',3)){pw_queue(pw_p('FR 10'),all_spaces_by_nation[FRANCE],AP,false,'部署法国第十集团军');pw_remove(pw_card_num(10));}}
 if(pw_is('it',3)){pw_remove(ITALY_ENTRY);pw_remove(pw_card_num(22));game.war.it=1;for(const p of all_pieces_by_nation[ITALY]){if(data.pieces[p].type===CORPS)game.location[p]=CP_RESERVE_BOX;else game.location[p]=0;}for(let i=1;i<=4;i++)pw_queue(pw_p('IT '+i),all_spaces_by_nation[ITALY],CP,true,'部署同盟国意大利集团军');for(const s of all_spaces_by_nation[ITALY]){pw_raw(s,CP);const level=get_trench_level(s,AP);if(level){set_trench_level(s,0,AP);set_trench_level(s,Math.max(level,get_trench_level(s,CP)),CP);}}}
 if(pw_is('ru',1)){for(const s of all_spaces_by_nation[RUSSIA])if(data.spaces[s].fort&&!['Warsaw','Riga','Odessa'].includes(data.spaces[s].name))set_add(game.forts.destroyed,s);pw_put('RU 9','Warsaw');pw_put('RU 10','Warsaw');pw_put('RU 11','Kovno');const extra=all_pieces_by_nation[RUSSIA].filter(p=>data.pieces[p].type===CORPS&&game.location[p]===0).slice(0,2);if(extra.length!==2)throw Error('十九号方案缺少两个可用俄国军');for(const p of extra)game.location[p]=pw_s('Lutsk');pw_remove(pw_card_num(3));pw_remove(pw_card_num(8));pw_remove(pw_card_num(11));}
 if(pw_is('ru',3))for(const p of all_pieces_by_nation[RUSSIA])if(data.pieces[p].type===ARMY&&game.location[p]>0&&game.location[p]<map_space_count)set_add(game.reduced,p);
 if(pw_is('us',4))for(const n of [38,43,47])pw_remove(pw_card_num(n));
 game.prewar.withheldCards=game.prewar.sideOverThere?[OVER_THERE]:[];
 if(pw_is('ah',1))pw_put('AH 2','Lemberg');
 if(pw_is('ah',2)){const s=pw_s('Timisvar');for(const p of all_pieces_by_nation[AUSTRIA_HUNGARY])if(game.location[p]===s&&data.pieces[p].type===CORPS)game.location[p]=pw_s('Lemberg');pw_put('AH 2',s);}
 if(pw_is('ge',1))pw_put('GE 8','Aachen');
 if(pw_is('ge',2)){pw_remove(HIGH_SEAS_FLEET);set_delete(game.reduced,pw_p('GE 7'));}
 if(pw_is('ge',3)){set_add(game.reduced,pw_p('GE 8'));for(const p of all_pieces_by_nation[GERMANY])if(game.location[p]===pw_s('Bremen')&&data.pieces[p].type===CORPS)game.location[p]=0;}
 if(pw_is('ge',4)){const east=['Cottbus','Stettin','Oppeln','Breslau','Posen','Thorn','Kolberg','Danzig','Konigsberg','Tannenberg','Insterberg','Memel'].map(pw_s);for(let i=1;i<=3;i++)pw_queue(pw_p('GE '+i),east,CP,false,'老毛奇方案东线部署');pw_remove(GUNS_OF_AUGUST);pw_remove(RAPE_OF_BELGIUM);game.war.be=0;game.war.br=0;for(const p of all_pieces_by_nation[BELGIUM])game.location[p]=0;game.location[BEF_ARMY]=0;game.location[BEF_CORPS]=0;set_trench_level(BRUSSELS,0,AP);set_trench_level(BRUSSELS,0,CP);}
 for(const c of game.prewar.removedCards)set_add(game[data.cards[c].faction].removed,c);
 pw_configure();
}
function pw_configure(){
 // Supply is derived. Invalidate a pre-6.30 mask that still supplies neutral Egypt; never rewrite board/history.
 if(game.supply&&all_spaces_by_nation[EGYPT].some(s=>pw_neutral_egypt(s)&&game.supply[s]))delete game.supply;
 const pw=game.prewar;if(!pw||pw.version!==1)throw Error('战前变体状态版本无效');
 for(const spec of PREWAR_SPECS){const v=pw.choices[spec.id];if(!Number.isInteger(v)||v<0||v>spec.variants.length)throw Error('战前变体状态编号无效');}
 for(const nation of [ITALY,BELGIUM]){const f=nation===ITALY?(pw_is('it',3)?CP:AP):(pw.belgianSide||AP);for(const p of all_pieces_by_nation[nation]){data.pieces[p].faction=f;if(nation===BELGIUM)data.pieces[p].rptype=f===CP?'ge':'allied';}for(const s of all_spaces_by_nation[nation])data.spaces[s].faction=f;}
 all_pieces_by_faction.ap=all_pieces.filter(p=>data.pieces[p].faction===AP);all_pieces_by_faction.cp=all_pieces.filter(p=>data.pieces[p].faction===CP);
 if(pw_is('it',2))data.cards[ITALY_ENTRY].commitment=COMMITMENT_MOBILIZATION;
 if(pw_is('tu',1))for(const c of [TURKISH_REINFORCEMENTS_1,TURKISH_REINFORCEMENTS_2])data.cards[c].commitment=COMMITMENT_LIMITED;
 if(pw_is('it',3)){for(const k of Object.keys(CP_MO_TABLE))if(CP_MO_TABLE[k]===AH_IT)CP_MO_TABLE[k]=NONE;for(const k of Object.keys(AP_MO_TABLE))if(AP_MO_TABLE[k]===ITALY)AP_MO_TABLE[k]=NONE;}
}
function pw_handoff(side){if(active_faction()!==side)clear_undo();set_active_faction(side);}
function pw_trim_handoff_undo(){const stage=game.state==='confirm_mo'?game.ap_mo_return_state:game.state;if(!['prewar_deploy','prewar_belgian_entry','action_phase'].includes(stage))return;let boundary=-1;for(let i=0;i<game.undo.length;i++){const point=game.undo[i];if(['prewar_deploy','prewar_belgian_entry','action_phase'].includes(point.state)&&point.active!==game.active&&point.prewar)boundary=i;}if(boundary>=0)game.undo=game.undo.slice(boundary+1);}
exports.prewar_sync=function(state){game=state;pw_configure();pw_trim_handoff_undo();};
const pw_native_allowed=data.utils.is_card_allowed_to_deal;
data.utils.is_card_allowed_to_deal=(c,opts)=>!pw_blocked(c)&&pw_native_allowed(c,opts);
const pw_native_decks=set_up_standard_decks;
set_up_standard_decks=function(start){pw_init();pw_native_decks(start&&!pw_blocked(GUNS_OF_AUGUST));};
const pw_native_start=goto_start_turn;
goto_start_turn=function(){if(game.prewar?.placements.length){game.state='prewar_deploy';game.phase='战前部署';set_active_faction(game.prewar.placements[0].faction);game.ap_mo_confirmation_needed=false;delete game.supply;return;}pw_native_start();};
states.prewar_deploy={inactive:'完成战前部署',prompt(){const item=game.prewar.placements[0];view.prompt=item.reason+'：'+piece_name(item.p)+'。点击合法地区。';for(const s of item.spaces)if(!is_fully_stacked(s,item.faction)&&!contains_piece_of_faction(s,other_faction(item.faction)))gen_action_space(s);},space(s){push_undo();const item=game.prewar.placements.shift();if(!item.spaces.includes(s)||is_fully_stacked(s,item.faction))throw Error('战前部署目标无效');game.location[item.p]=s;if(item.reduced)set_add(game.reduced,item.p);else set_delete(game.reduced,item.p);if(pw_is('br',3)&&item.p===BEF_ARMY){game.prewar.beachhead=s;pw_raw(s,AP);}log('战前部署：'+piece_name(item.p)+' → '+space_name(s));if(game.prewar.placements.length){pw_handoff(game.prewar.placements[0].faction);}else{clear_undo();pw_native_start();}delete game.supply;}};
// Fixed-ID event and activation changes are local to this mode.
const pw_native_can_event=can_play_event;
can_play_event=function(c){if(pw_blocked(c)||pw_event_blocked(c))return false;if(data.cards[c].reinfnation&&!nation_at_war(data.cards[c].reinfnation))return false;return pw_native_can_event(c);};
const pw_native_card_menu=gen_card_menu;
gen_card_menu=function(c,eventOnly){if(pw_blocked(c))return;return pw_native_card_menu(c,eventOnly||(pw_is('it',2)&&c===ITALY_ENTRY)||(pw_is('tu',1)&&[TURKISH_REINFORCEMENTS_1,TURKISH_REINFORCEMENTS_2].includes(c)));};
const pw_native_italy=events.italy_entry.can_play;
events.italy_entry.can_play=function(){if(nation_at_war(ITALY))return false;if(pw_is('it',1)&&!(game.vp<=10&&game.ap.commitment===COMMITMENT_TOTAL))return false;if(pw_is('it',2)&&game.turn===1&&game.ap.actions.length===0)return false;return pw_native_italy();};
const pw_native_tsar=events.fall_of_the_tsar.can_play;
events.fall_of_the_tsar.can_play=function(){if(pw_is('ru',2)){const total=all_spaces_by_nation[RUSSIA].filter(s=>data.spaces[s].map==='europe'&&data.spaces[s].vp&&is_controlled_by(s,CP)).reduce((n,s)=>n+data.spaces[s].vp,0);return game.events.tsar_takes_command>0&&total>=7;}return pw_native_tsar();};
const pw_native_zimmermann=events.zimmermann_telegram.can_play;
events.zimmermann_telegram.can_play=function(){return [1,3].includes(game.prewar.choices.us)||pw_native_zimmermann();};
const pw_native_over_there=events.over_there.can_play;
events.over_there.can_play=function(){return [2,3].includes(game.prewar.choices.us)?game.events.zimmermann_telegram>0:pw_native_over_there();};
const pw_native_hsf=events.high_seas_fleet.play;
events.high_seas_fleet.play=function(){pw_native_hsf();if(pw_is('br',3)&&game.prewar.beachhead){game.prewar.beachhead=null;delete game.supply;log('公海舰队移除波罗的海BEF滩头。');}};
const pw_native_mo=roll_mandated_offensives;
roll_mandated_offensives=function(){const saved={...AP_MO_TABLE};try{if(pw_is('fr',1)&&game.turn<=2)for(const k of Object.keys(AP_MO_TABLE))if(AP_MO_TABLE[k]===FRANCE)AP_MO_TABLE[k]=NONE;pw_native_mo();}finally{Object.assign(AP_MO_TABLE,saved);}if(pw_is('fr',1)&&game.turn<=2&&game.ap.mo===FRANCE)game.ap.mo=NONE;if(pw_is('it',3)){if(game.cp.mo===AH_IT)game.cp.mo=NONE;if(game.ap.mo===ITALY)game.ap.mo=NONE;}if(!nation_at_war(BRITAIN)&&game.ap.mo===BRITAIN)game.ap.mo=NONE;};
const pw_native_activate=cost_to_activate;
cost_to_activate=function(s,type){if(pw_is('br',3)&&game.turn===1&&game.ap.actions.length===0&&game.location[BEF_ARMY]===s)return Infinity;return pw_native_activate(s,type);};
const pw_native_act_nation=get_piece_nation_for_activation;
get_piece_nation_for_activation=function(p){if(pw_is('be',1)&&data.pieces[p].nation===BELGIUM&&game.location[p]===BRUSSELS)return BRITAIN;return pw_native_act_nation(p);};
function pw_russian_forts_unlocked(){return pw_is('ru',1)&&game.turn===1&&game.prewar.russianFortsUnlocked===true;}
function pw_race_exempt(s){return pw_is('ge',4)||(pw_is('ge',1)&&s===AMIENS&&(is_controlled_by(pw_s('Rouen'),CP)||all_pieces_by_nation[GERMANY].some(p=>game.location[p]===pw_s('Rouen')&&is_unit_supplied(p))));}
function pw_war_entries(){if(pw_is('tu',3)&&game.turn===1)set_nation_at_war(TURKEY);if(pw_is('tu',2)&&game.cp.commitment===COMMITMENT_TOTAL)set_nation_at_war(TURKEY);if(pw_is('ge',4)&&!nation_at_war(BRITAIN)&&game.cp.commitment!==COMMITMENT_MOBILIZATION){set_nation_at_war(BRITAIN);pw_put('BR BEF','London');log('老毛奇方案：英国参战，BEF部署至伦敦。');delete game.supply;}}
const pw_native_war=set_nation_at_war;
set_nation_at_war=function(n){if(n===TURKEY&&pw_is('tu',2)&&game.cp.commitment!==COMMITMENT_TOTAL)return;if(n===TURKEY&&pw_is('tu',3)&&game.turn===1&&game.phase!=='War Status Phase')return;pw_native_war(n);};
const pw_native_connections=get_connected_spaces;
get_connected_spaces=function(s,n){let list=pw_native_connections(s,n);if(pw_neutral_egypt(s))return [];if(list.some(pw_neutral_egypt))list=list.filter(t=>!pw_neutral_egypt(t));if(pw_is('ge',4)&&!nation_at_war(BELGIUM)){const sedan=pw_s('Sedan'),blocked=[pw_s('Koblenz'),pw_s('Metz')];return list.filter(t=>!(s===sedan&&blocked.includes(t))&&!(t===sedan&&blocked.includes(s)));}return list;};
// A British-only port needs a separate supply mask, otherwise native AP-port
// searches would incorrectly supply French and Belgian units through it.
const PW_BR_SUPPLY=1<<16,PW_IT_SUPPLY=1<<17;let pw_supply_context=false,pw_british_port=false;
const pw_native_any_cp=get_supply_mask_for_any_cp_source,pw_native_any_ap=get_supply_mask_for_any_ap_source;
get_supply_mask_for_any_cp_source=function(){return pw_native_any_cp()|(pw_is('it',3)?PW_IT_SUPPLY:0);};
get_supply_mask_for_any_ap_source=function(){return pw_native_any_ap()|(game.prewar?.beachhead?PW_BR_SUPPLY:0);};
const pw_native_is_port=is_port;
is_port=function(s,f,check){if(s===game.prewar?.beachhead)return f===AP&&(pw_british_port||(!check&&game.sr&&data.pieces[game.sr.unit]?.nation===BRITAIN));return pw_native_is_port(s,f,check);};
const pw_native_space_war=is_space_at_war;
is_space_at_war=function(s){if(pw_neutral_egypt(s))return false;if(pw_supply_context&&pw_is('ge',4)&&s===LONDON)return true;return pw_native_space_war(s);};
const pw_native_supply=update_supply;
update_supply=function(){pw_supply_context=true;try{return pw_native_supply();}finally{pw_supply_context=false;pw_british_port=false;}};
function pw_extra_supply(){if(game.prewar?.beachhead){pw_british_port=true;try{fill_supply_cache(AP,[LONDON],{use_ports:true,override_mask:PW_BR_SUPPLY});}finally{pw_british_port=false;}}if(pw_is('it',3))fill_supply_cache(CP,[ESSEN,BRESLAU],{use_ports:true,national_connections:ITALY,override_mask:PW_IT_SUPPLY});}
const pw_native_unit_supply=is_unit_supplied_in;
is_unit_supplied_in=function(p,s,rp){if(data.pieces[p].nation===BRITAIN&&game.prewar?.beachhead&&check_supply_cache(s,PW_BR_SUPPLY))return true;if(pw_is('it',3)&&data.pieces[p].nation===ITALY)return check_supply_cache(s,PW_IT_SUPPLY|get_supply_mask_for_any_cp_source());return pw_native_unit_supply(p,s,rp);};
const pw_native_supply_through_it=is_unit_supplied_through_italy;
is_unit_supplied_through_italy=function(p){return pw_is('it',3)&&data.pieces[p].faction===CP?false:pw_native_supply_through_it(p);};
const pw_native_capture=set_control;
set_control=function(s,f){if(f===CP&&game.prewar?.beachhead===s&&contains_piece_of_faction(s,CP)){game.prewar.beachhead=null;delete game.supply;log('同盟国进入BEF滩头，移除滩头。');}return pw_native_capture(s,f);};
const pw_native_rp=goto_play_rps;
goto_play_rps=function(c){pw_native_rp(c);const card=data.cards[c];if(pw_is('it',3)&&card.faction===CP&&['3/4','4/4','5/5'].includes(card.ops+'/'+card.sr)){game.rp.it++;log('战前变体：意大利补员 +1。');}if(pw_is('us',4)&&card.faction===AP&&game.events.over_there>0&&(!game.events.uboats_unleashed||game.events.convoy)){game.rp.fr++;game.rp.br++;log('威尔逊妥协：法国、英国补员各 +1。');}};
const pw_native_has_rp=has_rps,pw_native_remove_rp=remove_rps;
has_rps=function(f){if(pw_is('it',3)&&f===CP&&game.rp.it>0)return true;if(pw_is('it',3)&&f===AP){const it=game.rp.it;game.rp.it=0;try{return pw_native_has_rp(f);}finally{game.rp.it=it;}}return pw_native_has_rp(f);};
remove_rps=function(f){if(!pw_is('it',3))return pw_native_remove_rp(f);const it=game.rp.it;pw_native_remove_rp(f);game.rp.it=f===AP?it:0;};
const pw_native_rebuild=get_army_replacement_spaces;
get_army_replacement_spaces=function(p){if(data.pieces[p].nation===BELGIUM&&data.pieces[p].faction===CP){const homes=[BRUSSELS,ANTWERP,OSTEND],valid=homes.filter(s=>is_controlled_by(s,CP)&&is_unit_supplied_in(p,s));return (valid.length?valid:[CALAIS]).filter(s=>is_controlled_by(s,CP)&&is_unit_supplied_in(p,s)&&!is_fully_stacked(s,CP));}return pw_native_rebuild(p);};
// Italy's fifth army is optional and additional to the first eligible CP
// reinforcement. Its pending choice and return state are saved and rolled back.
const pw_native_reinf=goto_play_reinf;
goto_play_reinf=function(c){pw_native_reinf(c);if(pw_is('it',3)&&data.cards[c].faction===CP&&!game.prewar.italianFifthPlaced)game.prewar.italianFifthAvailable=true;};
const pw_native_reinf_done=states.place_reinforcements.done;
states.place_reinforcements.done=function(){if(game.prewar.italianFifthAvailable&&!game.prewar.italianFifthPlaced){game.state='prewar_italian_fifth';}else pw_native_reinf_done();};
states.prewar_italian_fifth={inactive:'决定额外意大利增援',prompt(){view.prompt='战前变体：可额外部署意大利第五集团军，或暂不部署。';get_available_reinforcement_spaces(pw_p('IT 5')).forEach(gen_action_space);gen_action_skip();},space(s){push_undo();game.location[pw_p('IT 5')]=s;set_delete(game.reduced,pw_p('IT 5'));game.prewar.italianFifthPlaced=true;game.prewar.italianFifthAvailable=false;log('额外意大利增援：第五集团军 → '+space_name(s));goto_end_action();},skip(){game.prewar.italianFifthAvailable=false;goto_end_action();}};
const pw_native_prompt=states.action_phase.prompt;
states.action_phase.prompt=function(){pw_native_prompt();if(pw_is('ge',4)&&!nation_at_war(BELGIUM)&&game[active_faction()].commitment===COMMITMENT_TOTAL)gen_action('prewar_declare_belgium');if(active_faction()===AP&&game.prewar.sideOverThere&&events.over_there.can_play())gen_action('prewar_over_there');};
states.action_phase.prewar_over_there=function(){push_undo();game.prewar.sideOverThere=false;game.ap.hand.push(OVER_THERE);goto_play_event(OVER_THERE);};
states.action_phase.prewar_declare_belgium=function(){push_undo();const side=other_faction(active_faction());game.prewar.belgianSide=side;game.war.be=game.turn;pw_configure();for(const s of all_spaces_by_nation[BELGIUM])set_control(s,side);game.location[pw_p('BEc')]=side===AP?AP_RESERVE_BOX:CP_RESERVE_BOX;game.prewar.declarationReturn={active:game.active,state:game.state};pw_handoff(side);game.state='prewar_belgian_entry';delete game.supply;log('向比利时宣战；比利时加入'+faction_name(side)+'。');};
states.prewar_belgian_entry={inactive:'部署比利时集团军',prompt(){view.prompt='比利时参战：由另一方在比利时部署第一集团军。';all_spaces_by_nation[BELGIUM].filter(s=>!is_fully_stacked(s,active_faction())&&!contains_piece_of_faction(s,other_faction(active_faction()))).forEach(gen_action_space);},space(s){push_undo();game.location[pw_p('BE 1')]=s;set_delete(game.reduced,pw_p('BE 1'));const saved=game.prewar.declarationReturn;if(game.active!==saved.active)clear_undo();game.active=saved.active;game.state=saved.state;delete game.prewar.declarationReturn;delete game.supply;}};
const pw_native_result=get_game_result_by_vp;
get_game_result_by_vp=function(){if(!game.prewar.finalApplied){game.vp+=game.prewar.finalVP;if(game.prewar.finalVP)record_score_event(game.prewar.finalVP);game.prewar.finalApplied=true;log('最终计分：战前变体VP修正 '+(game.prewar.finalVP>=0?'+':'')+game.prewar.finalVP+'。');}const result=pw_native_result();return pw_is('it',3)?AP:result;};
const pw_native_end_action=goto_end_action;
goto_end_action=function(){if(pw_is('ru',1)&&game.turn===1&&active_faction()===CP&&game.cp.actions.length>=3)game.prewar.russianFortsUnlocked=true;pw_native_end_action();};
const pw_native_guns=states.guns_of_august.space;
states.guns_of_august.space=function(s){pw_native_guns(s);if(s===LIEGE&&pw_is('ge',1)&&game.location[pw_p('GE 8')]===pw_s('Aachen'))game.state='prewar_guns_eighth';};
states.prewar_guns_eighth={inactive:'决定第八集团军是否随八月炮火前出',prompt(){view.prompt='更强的右翼：点击第八集团军令其随八月炮火进入列日，或完成以留在亚琛。';gen_action_piece(pw_p('GE 8'));gen_action_done();},piece(p){push_undo();game.location[p]=LIEGE;game.state='guns_of_august';delete game.supply;log('更强的右翼：第八集团军随八月炮火进入列日。');},done(){game.state='guns_of_august';}};
const pw_native_rps_prompt=states.rps.prompt;
states.rps.prompt=function(){const it=game.rp.it,apItalian=pw_is('it',3)&&active_faction()===AP;if(apItalian)game.rp.it=0;try{pw_native_rps_prompt();}finally{if(apItalian)game.rp.it=it;}if(pw_is('it',3))view.prompt+=active_faction()===CP?' 意大利补员：'+game.rp.it+'。':' 意大利补员属于同盟国。';};
const pw_native_rp_summary=summarize_rps;
summarize_rps=function(f){const it=game.rp.it,apItalian=pw_is('it',3)&&f===AP;if(apItalian)game.rp.it=0;let summary;try{summary=pw_native_rp_summary(f);}finally{if(apItalian)game.rp.it=it;}return summary+(pw_is('it',3)&&f===CP&&it>0?', '+it+' IT':'');};
const pw_native_replaceable=get_replaceable_units;
get_replaceable_units=function(){return pw_native_replaceable().filter(p=>nation_at_war(data.pieces[p].nation));};

// CP Italy is an explicit variant exception to the historical Italian theatre restrictions.
const pw_native_italian_space=is_blocked_italian_space,pw_native_italian_border=is_blocked_italian_border_space,pw_native_assert_italy=assert_italian_operation;
is_blocked_italian_space=function(s,pieces){return pw_is('it',3)?false:pw_native_italian_space(s,pieces);};
is_blocked_italian_border_space=function(s,pieces){return pw_is('it',3)?false:pw_native_italian_border(s,pieces);};
assert_italian_operation=function(){if(!pw_is('it',3))return pw_native_assert_italy();};

// SR includes special supply rules and sea destinations; do not let either bypass neutrality.
const pw_native_sr_destinations=get_sr_destinations;
get_sr_destinations=function(p){return pw_native_sr_destinations(p).filter(s=>!pw_neutral_egypt(s));};
