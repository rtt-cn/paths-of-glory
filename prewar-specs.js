"use strict";
// The IDs are stable saved-game rules, not translated labels. Roll ranges follow
// the supplied pre-war document. VP is applied at final scoring only.
const prewarSpecs=[
 {id:'be',name:'比利时',variants:[['比协合作',1,[1]],['守卫列日',1,[2]],['国王投降',-3,[3]]]},
 {id:'br',name:'英国',variants:[['增援远征军',1,[1]],['登陆北德意志',0,[2]],['波罗的海奇袭',0,[3]],['不列颠迟疑',-1,[4]]]},
 {id:'fr',name:'法国',variants:[['米歇尔方案',2,[1]],['霞飞启用预备役',1,[2]],['更早的三年法案',2,[3]]]},
 {id:'it',name:'意大利',variants:[['意大利迟疑',-1,[1]],['意大利冒进',2,[2]],['意大利加入同盟',0,[3]]]},
 {id:'ru',name:'俄罗斯',variants:[['十九号方案',1,[1]],['米哈伊尔沙皇',2,[2]],['俄军动员不力',-2,[3]]]},
 {id:'us',name:'美国',variants:[['罗斯福总统',3,[1]],['准战争状态',1,[2]],['山姆大叔随时待命',4,[3]],['威尔逊妥协',0,[4]]]},
 {id:'ah',name:'奥匈帝国',variants:[['俄罗斯方案',-1,[1,2]],['巴尔干方案',-1,[3]]]},
 {id:'ge',name:'德国',variants:[['更强的右翼',-1,[1]],['陆权优先',0,[2]],['海军大建',0,[3]],['老毛奇方案',-3,[4]]]},
 {id:'tu',name:'土耳其',variants:[['土耳其改革',-2,[1]],['土耳其晚战',-1,[2]],['土耳其早战',-1,[3]],['圣战',-1,[4]]]}
];
if(typeof module!=='undefined')module.exports=prewarSpecs;
