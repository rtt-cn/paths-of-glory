"use strict";
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),normal=require('./rules-core.js'),base=require('./data.js'),specs=require('./prewar-specs.js');
const clone=x=>JSON.parse(JSON.stringify(x));
let source=fs.readFileSync(path.join(__dirname,'rules-core.js'),'utf8').replace(/\r\n/g,'\n');
function replace(a,b,count=1){if(source.split(a).length!==count+1)throw Error('战前变体与当前规则版本不匹配');source=source.split(a).join(b);}
replace('if (game.turn === 1 && use_historical_scenario_rules() && player_actions.length === 0 && active_faction() === CP)', 'if (game.turn === 1 && use_historical_scenario_rules() && player_actions.length === 0 && active_faction() === CP && !pw_blocked(GUNS_OF_AUGUST) && !pw_event_blocked(GUNS_OF_AUGUST))');
replace('if (game.turn === 1)\n            return false','if (game.turn === 1 && !(pw_is("ge",2) && card_data.reinfnation === GERMANY))\n            return false');
replace('if (game.turn === 1\n        && moving_pieces.some','if (game.turn === 1 && !pw_russian_forts_unlocked()\n        && moving_pieces.some');
replace('if (game.turn === 1 && russian_attacker','if (game.turn === 1 && !pw_russian_forts_unlocked() && russian_attacker');
replace('if (game.cp.ws < 4 && game.events.oberost === undefined)','if (!pw_is("ge",4) && game.cp.ws < 4 && game.events.oberost === undefined)');
replace('if (active_faction() === CP && !game.events.race_to_the_sea && (s === AMIENS || s === CALAIS || s === OSTEND) && game.cp.ws < 4)','if (active_faction() === CP && !pw_race_exempt(s) && !game.events.race_to_the_sea && (s === AMIENS || s === CALAIS || s === OSTEND) && game.cp.ws < 4)');
replace('if (game.events.race_to_the_sea === undefined && game.cp.ws < 4)','if (!pw_is("ge",4) && game.events.race_to_the_sea === undefined && game.cp.ws < 4)');
replace('    // E.2. Determine if either player has won an Automatic Victory.','    pw_war_entries();\n    // E.2. Determine if either player has won an Automatic Victory.');
replace('    update_oos_pieces()\n}', '    pw_extra_supply();\n    update_oos_pieces()\n}');
replace('        game.vp++\n        record_score_event(1, HIGH_SEAS_FLEET)','        const points=pw_is("ge",3)?2:1;game.vp+=points\n        record_score_event(points, HIGH_SEAS_FLEET)');
replace('${card_name(HIGH_SEAS_FLEET)} +1 VP','${card_name(HIGH_SEAS_FLEET)} +${pw_is("ge",3)?2:1} VP');
replace('if (!game.events.reinforcements || !game.events.reinforcements.includes(c))','if (!pw_blocked(c) && (!game.events.reinforcements || !game.events.reinforcements.includes(c)))');
replace('            set_delete(destinations, AMIENS)','            if(!pw_race_exempt(AMIENS))set_delete(destinations, AMIENS)');
replace('game.rp.it += card_data.rpit !== undefined && nation_at_war(ITALY) ? card_data.rpit : 0','game.rp.it += !pw_is("it",3) && card_data.rpit !== undefined && nation_at_war(ITALY) ? card_data.rpit : 0');
replace('game.rp.br += card_data.rpbr ?? 0','game.rp.br += nation_at_war(BRITAIN) ? (card_data.rpbr ?? 0) : 0');
source+='\n'+fs.readFileSync(path.join(__dirname,'prewar-core.js'),'utf8');
const script=new vm.Script(source,{filename:'rules-core-prewar.js'});
function options(raw){if(raw.diy_mode)throw Error('战前变体与DIY是独立模式，请只选择一种');if(raw.prewar_mode!=='manual'&&raw.prewar_mode!=='random')throw Error('请选择战前变体的指定或掷骰方式');const choices={};for(const s of specs){const v=raw['prewar_'+s.id]??0;const n=typeof v==='string'&&/^\d+$/.test(v)?Number(v):v;if(!Number.isInteger(n)||n<0||n>s.variants.length)throw Error('战前变体编号无效：'+s.name);choices[s.id]=n;}return {mode:raw.prewar_mode,choices};}
function core(state,config){const data={...base,pieces:clone(base.pieces),spaces:clone(base.spaces),cards:clone(base.cards),utils:{...base.utils}};const module={exports:{}};const context=vm.createContext({module,exports:module.exports,console,Buffer,TextEncoder,TextDecoder,PREWAR_SPECS:specs,PREWAR_CONFIG:config,require:n=>{if(n==='./data.js')return data;if(n==='./lz4.js')return require('./lz4.js');throw Error('战前变体依赖无效');}});script.runInContext(context);if(state)module.exports.prewar_sync(state);return module.exports;}
function contextError(error,g,action){const suffix=' [战前变体：阶段 '+g.state+(action?'，操作 '+action:'，读取局面')+']';if(error&&typeof error.message==='string'){if(!error.message.includes('[战前变体：阶段 '))error.message+=suffix;return error;}return Error(String(error)+suffix);}
const api={...normal};for(const key of Object.keys(normal))if(typeof normal[key]==='function'&&key!=='setup')api[key]=(g,...args)=>core(g)[key](g,...args);
api.setup=function(seed,scenario,raw){if(scenario!=='Historical')throw Error('战前变体仅用于1914年历史剧本');return core(null,options(raw)).setup(seed,scenario,raw);};
api.view=function(g,role){let v;try{v=core(g).view(g,role);}catch(error){throw contextError(error,g);}v.prewar=clone(g.prewar);v.prewar.gameOver=g.state==='game_over';delete v.prewar.placements;v.prewar.labels=Object.fromEntries(specs.filter(s=>g.prewar.choices[s.id]).map(s=>[s.id,s.name+'：'+s.variants[g.prewar.choices[s.id]-1][0]]));v.prewar.factions={it:g.prewar.choices.it===3?'cp':'ap',be:g.prewar.belgianSide||'ap'};return v;};
api.action=function(g,role,action,arg){if(role!==g.active)throw Error('只有当前行动玩家可以操作');const input=clone(g),c=core(input),v=(()=>{try{return c.view(input,role);}catch(error){throw contextError(error,g,action);}})(),allowed=v.actions?.[action];if(!(allowed===1||(Array.isArray(allowed)&&allowed.includes(arg))))throw Error('当前战前变体局面不允许此操作或目标');try{return c.action(input,role,action,arg);}catch(error){throw contextError(error,g,action);}};
// Shape-only diagnostics: no seed, hands, deck order, logs or undo contents.
const nativeQuery=api.query;
api.query=function(g,role,q,...args){if(q!=='prewar_diagnostics')return nativeQuery(g,role,q,...args);const shape=v=>({type:v===undefined?'missing':v===null?'null':Array.isArray(v)?'array':typeof v,...(Array.isArray(v)?{length:v.length}:{})});return {format:'pog-prewar-diagnostics-v1',state:g.state,active:g.active,turn:g.turn,choices:Object.fromEntries(specs.map(s=>[s.id,g.prewar.choices[s.id]])),round:Object.fromEntries(['eligible_attackers','moved','attacked','ineligible_for_siege','retreated','entrenching','failed_entrench','broken_sieges','undo'].map(k=>[k,shape(g[k])])),activated:Object.fromEntries(['move','attack'].map(k=>[k,shape(g.activated?.[k])])),combat:g.attack&&typeof g.attack==='object'?Object.fromEntries(Object.keys(g.attack).map(k=>[k,shape(g.attack[k])])):shape(g.attack)};};
Object.assign(exports,api);
