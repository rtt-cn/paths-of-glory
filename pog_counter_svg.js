"use strict";
/**
 * pog_counter_svg.js — 浏览器端程序化生成 POG 算子美术（SVG data URI）
 *
 * 为什么用 SVG：
 *   · 数据侧本来就可推导（见 pog_pieces_derive.js：26 条配方覆盖 95.3% 算子），
 *     唯一缺的是「数值/名字一变，图就跟不上」。
 *   · SVG 可以在客户端按需生成，零文件上传、零服务端依赖、任意分辨率清晰。
 *   · 尺寸/版式严格对齐真实素材（2x：army 90×90、corps 72×72，上下两格＝满员/减损），
 *     所以套上现有 CSS（display 45×45 / 36×36，background-size 45px 90px）即与官方算子同观感。
 *
 * 用法：
 *   const url = pog_counter_svg({ nation:"ge", kind:"army", label:"19 Army",
 *                                 full:[5,4,3], reduced:[3,3,3] });
 *   el.style.backgroundImage = `url("${url}")`;
 *   el.style.backgroundSize = "45px 90px";      // army；corps 用 36px 72px
 *   el.classList.toggle("reduced", isReduced);   // 配合下面的 CSS 位移
 *
 * 配套 CSS（只需一条，作用于自制算子）：
 *   .unit.diy-counter.reduced { background-position: 0 -50% !important; }
 */

(function (global) {
	// 国家配色（与真实素材实测一致）
	const NATION = {
		ge: { bg: "#a8b8bf", code: "GE" },
		ah: { bg: "#e7e8e8", code: "AH" },
		it: { bg: "#fff9b8", code: "IT" },
		fr: { bg: "#63beeb", code: "FR" },
		br: { bg: "#dbd2b1", code: "BR" },
		ru: { bg: "#d1b682", code: "RU" },
		us: { bg: "#91b466", code: "US" },
		be: { bg: "#bae6fb", code: "BE" },
		sb: { bg: "#b08659", code: "SB" },
		tu: { bg: "#f3c576", code: "TU" },
		bu: { bg: "#c9d6a0", code: "BU" },
		ro: { bg: "#d9c3a5", code: "RO" },
		gr: { bg: "#b9d9ef", code: "GR" },
		mn: { bg: "#cfcfcf", code: "MN" },
		pol: { bg: "#d8c9ae", code: "PL" },
		czl: { bg: "#cbbfa4", code: "CZ" },
	}

	// 版面（2x 素材像素坐标，与实测一致）
	const GEO = {
		army: {
			cell: 90,
			name: { cy: 19, size: 17, maxW: 72 },   // 名字墨迹中心 y
			code: { x: 25, cy: 40, size: 15 },
			box: { x: 37, y: 30, w: 33, h: 23 },
			stats: { cy: 71, size: 33, maxW: 76 },
			band: { y: 30, h: 24 },
		},
		corps: {
			cell: 72,
			name: null,
			code: { x: 18, cy: 30, size: 13 },
			box: { x: 27, y: 21, w: 29, h: 18 },
			label: { cy: 15, size: 13 },             // 上方 XXX
			stats: { cy: 52, size: 25, maxW: 64 },
			band: { y: 20, h: 20 },
		},
	}

	// 字体：真实素材是较宽的粗衬线；Constantia / Noto Serif 与实测最接近，其余回退 serif
	const SERIF = "'Constantia', 'Noto Serif', Georgia, 'Times New Roman', Times, serif"

	function esc(s) {
		return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
	}

	// 估算字号，让文字宽度不超过 maxW（Times 粗体宽度约 0.5em/字符）
	function fitSize(text, size, maxW) {
		const est = text.length * size * 0.5
		if (est <= maxW) return size
		return Math.max(7, Math.floor(size * maxW / est))
	}

	/** 单面（满员或减损）的 SVG 内容 */
	function face(kind, nation, label, stats, reduced) {
		const g = GEO[kind]
		const n = NATION[nation] || NATION.ge
		const cell = g.cell

		// 减损面：铺一条该国家配色的浅化横条（模拟真实素材的高亮条）
		const bandSvg = reduced
			? `<rect x="0" y="${g.band.y}" width="${cell}" height="${g.band.h}" fill="#ffffff" opacity="0.55"/>`
			: ""

		// 竖排国家码
		const codeSvg = `<text x="${g.code.x}" y="${g.code.cy}" font-family="${SERIF}" font-weight="bold"
			font-size="${g.code.size}" text-anchor="middle" fill="#000"
			transform="rotate(-90 ${g.code.x} ${g.code.cy})">${esc(n.code)}</text>`

		// 方框 + 兵种符号（army: 方框内打叉；corps: 方框内打叉 + 上方 XXX）
		const b = g.box
		const boxSvg =
			`<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="#f2f2f2" stroke="#000" stroke-width="2.5"/>` +
			`<path d="M${b.x} ${b.y} L${b.x + b.w} ${b.y + b.h} M${b.x + b.w} ${b.y} L${b.x} ${b.y + b.h}" stroke="#000" stroke-width="2" fill="none"/>`

		const labelSvg = kind === "corps"
			? `<text x="${cell / 2 + 4}" y="${g.label.cy}" font-family="${SERIF}" font-weight="bold"
				font-size="${g.label.size}" text-anchor="middle" fill="#000">XXX</text>`
			: (label
				? `<text x="${cell / 2 + 5}" y="${g.name.cy}" font-family="${SERIF}" font-weight="bold"
					font-size="${fitSize(label, g.name.size, g.name.maxW)}" text-anchor="middle"
					dominant-baseline="middle" fill="#000">${esc(label)}</text>`
				: "")

		const sTxt = stats.join("-")
		const statsSvg = `<text x="${cell / 2 + 5}" y="${g.stats.cy}" font-family="${SERIF}" font-weight="bold"
			font-size="${fitSize(sTxt, g.stats.size, g.stats.maxW)}" text-anchor="middle"
			dominant-baseline="middle" fill="#000">${esc(sTxt)}</text>`

		return bandSvg + codeSvg + boxSvg + labelSvg + statsSvg
	}

	/**
	 * 生成算子贴图（横向 1 格 × 纵向 2 格：上满员 / 下减损）。
	 * @returns {string} SVG data URI
	 */
	function pog_counter_svg(opt) {
		const kind = opt.kind === "corps" ? "corps" : "army"
		const nation = opt.nation || "ge"
		const g = GEO[kind]
		const cell = g.cell
		const n = NATION[nation] || NATION.ge

		const body =
			`<g>${face(kind, nation, opt.label, opt.full || [1, 1, 1], false)}</g>` +
			`<g transform="translate(0,${cell})">${face(kind, nation, opt.label, opt.reduced || opt.full || [1, 1, 1], true)}</g>`

		const svg =
			`<svg xmlns="http://www.w3.org/2000/svg" width="${cell}" height="${cell * 2}" viewBox="0 0 ${cell} ${cell * 2}">` +
			`<rect width="${cell}" height="${cell * 2}" fill="${n.bg}"/>` +
			body +
			`</svg>`

		return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg)
	}

	global.pog_counter_svg = pog_counter_svg
	global.POG_COUNTER_NATIONS = NATION
	if (typeof module !== "undefined" && module.exports) module.exports = { pog_counter_svg, NATION, GEO }
})(typeof window !== "undefined" ? window : globalThis)
