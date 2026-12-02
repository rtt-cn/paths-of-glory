"use strict";
// POG-local presentation guard. Repeated player initialization must not append
// duplicate resign items to the shared host menu. No rules or packets change.
(function () {
    const original = window.add_resign_menu;
    if (typeof original !== "function" || original.pogMenuGuard) return;
    function addResignOnce() {
        const menu = document.querySelector("#toolbar details menu");
        if (menu) for (const item of menu.querySelectorAll(".resign")) item.remove();
        return original.apply(this, arguments);
    }
    addResignOnce.pogMenuGuard = true;
    window.add_resign_menu = addResignOnce;
})();
