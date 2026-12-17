import { PARTS, SUPPLIES, CIRCLE } from "./bom.js";
const $ = (id) => document.getElementById(id);
const num = (s) => { const m = String(s).match(/^[\d.]+/); return m ? parseFloat(m[0]) : null; };
const fmt = (x) => (Math.round(x * 100) / 100).toLocaleString();
function row(cells, cls) { return "<tr>" + cells.map((c, i) => `<td${cls && cls[i] ? ` class="${cls[i]}"` : ""}>${c}</td>`).join("") + "</tr>"; }
function render() {
  const n3 = Math.max(0, +$("n3").value || 0), n4 = Math.max(0, +$("n4").value || 0);
  const y = n3 * 3 + n4 * 4, c = n3 + n4;
  $("ny").textContent = y; $("nc").textContent = c;
  $("t-parts").querySelector("tbody").innerHTML = PARTS.map(p => {
    const q = num(p[2]); const unit = String(p[2]).replace(/^[\d.]+\s*/, "");
    const total = q === null ? y + " x " + p[2] : fmt(q * y) + (unit ? " " + unit : "");
    return row([p[0], p[1], p[2], total, p[3]], ["c", "", "n", "n", ""]);
  }).join("");
  $("t-sup").querySelector("tbody").innerHTML = SUPPLIES.map(s => row([s[0], fmt(s[1]), fmt(s[1] * y), s[2], s[3]], ["", "n", "n", "", ""])).join("");
  $("t-circ").querySelector("tbody").innerHTML = CIRCLE.map(s => row([s[0], fmt(s[1]), fmt(s[1] * c), s[2], s[3]], ["", "n", "n", "", ""])).join("");
}
["n3", "n4"].forEach(id => $(id).addEventListener("input", render));
$("csv").addEventListener("click", () => {
  const n3 = +$("n3").value || 0, n4 = +$("n4").value || 0, y = n3 * 3 + n4 * 4, c = n3 + n4;
  const q = (s) => '"' + String(s).replace(/"/g, '""') + '"';
  const out = [["Section", "Code or item", "Part", "Per unit", "Total", "Unit", "Spec or note"].map(q).join(",")];
  PARTS.forEach(p => { const n = num(p[2]); out.push(["Yurt kit", p[0], p[1], p[2], n === null ? "" : n * y, "", p[3]].map(q).join(",")); });
  SUPPLIES.forEach(s => out.push(["Supplies", "", s[0], s[1], s[1] * y, s[2], s[3]].map(q).join(",")));
  CIRCLE.forEach(s => out.push(["Per circle", "", s[0], s[1], s[1] * c, s[2], s[3]].map(q).join(",")));
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([out.join("\n")], { type: "text/csv" })); a.download = "yurt-supplies.csv"; a.click();
});
render();
