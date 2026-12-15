// Small product pictures for the account and admin pages: the photo if there is one, otherwise the drawing.
import { accSVG, garmentSVG, shoeSVG, watchSVG } from "./art.js";
import { esc, src } from "./ui.js";

const HEX = /^#[0-9a-f]{3}([0-9a-f]{3})?$/i;
const lum = (hex) => {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((x) => x + x).join("");
  const n = parseInt(h, 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};
const colours = (cs, fallback) => {
  const out = (Array.isArray(cs) ? cs : []).map((c) => {
    const o = {};
    for (const [k, v] of Object.entries(c || {})) o[k] = typeof v === "string" ? esc(v) : v;
    if (!HEX.test(String(c?.c || ""))) o.c = "#8A8D93";
    return o;
  });
  return out.length ? out : [{ n: "", c: fallback }];
};

/** p: a product in the API's public shape ({dept, image, photos, colours, style, …}) */
export function productThumb(p) {
  if (!p) return "";
  const photo = p.image || (p.photos || [])[0];
  if (photo) return `<img src="${src(photo, "sm")}" alt="" loading="lazy" decoding="async">`;
  const style = String(p.style || "").toLowerCase();
  try {
    if (p.dept === "sneakers") return shoeSVG({});
    if (p.dept === "clothing") {
      const cols = colours(p.colours, "#1C1D21").map((c) => ({ ...c, print: c.print || (p.printText ? esc(p.printText) : undefined), ink: c.ink || (lum(c.c) > 0.55 ? "#1C1D21" : "#F2EEE4") }));
      return garmentSVG({ colors: cols, kind: style || "hoodie" }, 0, "front");
    }
    if (p.dept === "accessories") return accSVG({ colors: colours(p.colours, "#1C1C1E"), kind: style || "tophandle" }, 0);
    if (p.dept === "watches") {
      const dials = colours(p.colours, "#141518").map((d) => (lum(d.c) > 0.55 && !d.ix ? { ...d, ix: "#2A2A2A", sub: "#1A1A1A" } : d));
      return watchSVG({
        colors: dials,
        sizes: p.sizes && p.sizes.length ? p.sizes : ["Leather"],
        caseC: HEX.test(p.caseColour || "") ? p.caseColour : "#C9CCD2",
        strapC: HEX.test(p.strapColour || "") ? p.strapColour : "#3A2A1E",
        bezel: style === "diver" ? "#16171A" : style === "gmt" ? "#B3202A" : undefined,
        bezel2: style === "gmt" ? "#1F3B78" : undefined,
        chrono: style === "chrono",
        date: style === "diver" || style === "gmt",
      }, 0);
    }
  } catch {}
  return `<span class="muted">${esc((p.name || "?").slice(0, 1))}</span>`;
}
