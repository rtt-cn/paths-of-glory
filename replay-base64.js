"use strict";
// Older browsers lack the typed-array Base64 methods used by the original rules.
// Supply a small Buffer-compatible fallback only for in-browser replay/debug.
// Live games still run the unchanged rules on the server.
(function () {
    const mode = new URLSearchParams(location.search).get("mode");
    if (mode !== "replay" && mode !== "debug") return;
    if (typeof window.Buffer !== "undefined") return;
    if (Uint8Array.prototype.toBase64 && Uint8Array.fromBase64) return;
    function from(value, encoding) {
        if (encoding === "base64") {
            const binary = atob(value);
            return Uint8Array.from(binary, c => c.charCodeAt(0));
        }
        const bytes = Uint8Array.from(value);
        return {
            toString(format) {
                if (format !== "base64") throw new TypeError("Unsupported replay encoding");
                let binary = "";
                for (let i = 0; i < bytes.length; i += 32768)
                    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
                return btoa(binary);
            }
        };
    }
    Object.defineProperty(window, "Buffer", { value: { from }, configurable: true });
})();
