// Parser-time loader preserves the original deferred-script startup order.
(function () {
    const KEY='paths-of-glory/ui-language';
    let language='zh';
    try { language=localStorage.getItem(KEY)||'zh'; } catch (_) {}
    const requested=new URLSearchParams(location.search).get('ui_lang');
    if (requested==='en'||requested==='zh') language=requested;
    if (language!=='en') language='zh';
    window.pogUiLanguage=language;
    window.pogSetUiLanguage=function(checked) {
        const next=checked?'zh':'en';
        try { localStorage.setItem(KEY,next); } catch (_) {}
        const url=new URL(location.href);
        url.searchParams.set('ui_lang',next);
        location.replace(url.href);
    };
    document.documentElement.lang=language==='zh'?'zh-CN':'en';
    const scripts=language==='zh'?['localization-zh.js','prompt-zh.js','play-zh.js']:['play-en.js'];
    for (const file of scripts) document.write('<script defer src="'+file+'"><\/script>');
    document.addEventListener('DOMContentLoaded',function(){
        const control=document.getElementById('pog_ui_zh');
        if(control)control.checked=language==='zh';
        if(language==='en')pogEnglishStaticText();
    });
})();
function pogEnglishStaticText() {
 const dict={"光荣之路": "Paths of Glory", "卡牌": "Cards", "事件": "Event", "行动点数": "Operations", "战略调整": "Strategic Redeployment", "补员点数": "Replacement Points", "激活": "Activation", "移动": "Move", "进攻": "Attack", "进攻（法军兵变）": "Attack (French Mutiny)", "胜利点数查询": "Score Summary", "同盟国卡牌": "Central Powers Cards", "协约国卡牌": "Allied Powers Cards", "规则": "Rules", "辅助卡": "Charts", "自动拆开堆叠": "Auto-expand stacks", "算子风格一": "Beveled counters", "算子风格二": "Flat counters", "同盟国牌堆构成": "Central Powers Deck", "协约国牌堆构成": "Allied Powers Deck", "增援面板": "Reinforcements", "标记补给警告": "Flag Supply Warnings", "回退": "Propose Rollback", "显示同盟国补给": "Show Central Powers Supply", "显示东线协约国补给": "Show Eastern Allied Supply", "显示西线协约国补给": "Show Western Allied Supply", "显示地中海远征军补给": "Show MEF Supply", "协约国": "Allied Powers", "同盟国": "Central Powers", "战斗卡牌": "Combat Cards", "未使用战斗卡牌": "Unused Combat Cards", "手牌": "Hand", "已激活卡牌": "Active Cards", "提议回退": "Propose Rollback", "为纠正遗漏的补给警告，可能有必要将对局回退到更早的行动轮。": "A rollback to an earlier action round may be needed to correct a missed supply warning.", "若对手同意该回退提议，对局将重置到所选时间点。": "If your opponent accepts, the game will return to the selected checkpoint.", "此操作无法撤销。": "This operation cannot be undone.", "回退到：": "Roll back to:", "取消": "Cancel", "提交": "Submit", "审阅回退提议": "Review Rollback Proposal", "对手提议将本局回退到更早的行动轮。": "Your opponent proposes rolling back to an earlier action round.", "请查看下方详情，选择接受或拒绝该提议。": "Review the details below, then accept or reject the proposal.", "接受": "Accept", "拒绝": "Reject"};
 const walker=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_TEXT);
 let node;
 while((node=walker.nextNode())) {
  if(['SCRIPT','STYLE'].includes(node.parentElement?.tagName))continue;
  const value=node.nodeValue.trim();
  if(dict[value])node.nodeValue=node.nodeValue.replace(value,dict[value]);
  else { const suffix=value.match(/(事件|行动点数|战略调整|补员点数)$/); if(suffix)node.nodeValue=node.nodeValue.replace(suffix[1],dict[suffix[1]]); }
 }
 for(const e of document.querySelectorAll('[alt="设置"]'))e.setAttribute('alt','Settings');
 document.title='Paths of Glory';
 for(const a of document.querySelectorAll('a[href]')) {
  const href=a.getAttribute('href');
  if(/^info\/(cards_ap|cards_cp|notes|supply_warnings)\.html$/.test(href))a.setAttribute('href',href.replace('.html','-en.html'));
 }
}
