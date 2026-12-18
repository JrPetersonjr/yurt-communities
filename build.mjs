// Build: static pages from src/bom.js + esbuild bundles. Run: npm run build
import { build } from "esbuild";
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { REV, SPEC, PARTS, SUPPLIES, CIRCLE, SITE, STEPS } from "./src/bom.js";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const css = readFileSync("./src/style.css", "utf8");
const head = (title) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&display=swap">
<style>
${css}
</style>
</head>
<body>
`;
const nav = `<nav class="nav"><a href="index.html">Yurt Communities</a> <a href="book.html">Build book</a> <a href="spec.html">Spec and supplies</a> <a href="walk.html">Site walkthrough</a></nav>`;

const partsRows = PARTS.map(p => `      <tr><td class="c">${p[0]}</td><td>${esc(p[1])}</td><td class="n">${esc(p[2])}</td><td>${esc(p[3])}</td></tr>`).join("\n");
const stepsHtml = STEPS.map((s, i) => `  <article class="step" id="step-${s.n}">
    <h3>Step ${s.n}. ${esc(s.title)}</h3>
    <div class="pic" id="pic-${i}"><span>Drawing...</span></div>
    <ol>${s.text.map(t => `<li>${esc(t)}</li>`).join("")}</ol>
    <p class="check"><strong>Check: </strong>${esc(s.check)}</p>
  </article>`).join("\n");
const specRows = SPEC.map(r => `      <tr><th scope="row">${esc(r[0])}</th><td>${esc(r[1])}</td></tr>`).join("\n");

const DRAFT = `<p class="note"><strong>Draft for planning.</strong> The deck says every plan is reviewed and stamped by a licensed Michigan engineer before construction. Until then, treat every size and quantity here as a starting point. The engineer's stamped plans win.</p>`;

writeFileSync("book.html", head("Yurt Build Book") + `<div class="wrap">
${nav}
<section>
  <h1>Yurt Build Book</h1>
  <p class="muted">The winter-ready yurt for Yurt Communities. 20 ft, 12 sides, framed walls, radiant slab, wood stove.</p>
  ${DRAFT}
</section>

<section>
  <h2>3D model</h2>
  <div class="viewer">
    <div class="vbar">
      <button type="button" data-view="iso">3/4 view</button>
      <button type="button" data-view="side">Side</button>
      <button type="button" data-view="top">Top</button>
      <button type="button" id="v-zin">Zoom in</button>
      <button type="button" id="v-zout">Zoom out</button>
      <button type="button" id="v-cut">Cut open</button>
    </div>
    <div class="stage" id="stage">
      <div class="vmsg" id="vmsg">Loading the model...</div>
      <div class="vinfo" id="vinfo"></div>
    </div>
    <div class="vhelp">Drag to turn it. Right-drag to slide it. Tap a part to see its name. "Cut open" shows the inside.</div>
  </div>
  <p><a href="walk.html">Walk through the whole community in 3D</a></p>
</section>

<section>
  <h2>Key numbers</h2>
  <div class="tblwrap"><table>
    <tbody>
${specRows}
    </tbody>
  </table></div>
</section>

<section>
  <h2>Parts</h2>
  <div class="tblwrap"><table>
    <thead><tr><th>Code</th><th>Part</th><th>Qty</th><th>Material and size</th></tr></thead>
    <tbody>
${partsRows}
    </tbody>
  </table></div>
  <p class="muted">Quantities are per yurt. Supplies, fasteners and site items are on the <a href="spec.html">spec and supplies sheet</a>.</p>
</section>

<section>
  <h2>Steps</h2>
  <p class="muted">Orange is what each step adds.</p>
  <div style="display:grid;gap:36px">
${stepsHtml}
  </div>
</section>

<section>
  <h2>Open items for the engineer</h2>
  <ul>
    <li>Snow, wind and seismic loads for each county site, and the roof and wall framing sizes they set.</li>
    <li>Frost depth, footing and slab edge detail, and the foam and PEX layout.</li>
    <li>Cable ring tension, rafter ties, and the connection of the 12-sided wall to the round roof.</li>
    <li>Roof venting, vapor control, and condensation control under the fabric cover.</li>
    <li>Wood stove clearances, chimney height and hearth to code and to the stove's listing.</li>
    <li>Egress, smoke and carbon monoxide alarm locations.</li>
  </ul>
</section>

<footer>${esc(REV)}. Sizes in inches.</footer>
</div>
<script src="js/yurt-parts.js"></script>
<script src="js/book.js"></script>
</body>
</html>
`);

const siteRows = SITE.map(s => `      <tr><td class="c">${esc(s[0])}</td><td>${esc(s[1])}</td></tr>`).join("\n");
writeFileSync("spec.html", head("Yurt Spec and Supplies") + `<div class="wrap">
${nav}
<section>
  <h1>Spec and supplies</h1>
  <p class="muted">What to buy and how much, for one yurt, one circle, or a whole site.</p>
  ${DRAFT}
</section>

<section>
  <h2>How many?</h2>
  <div class="calc">
    <label>Circles of 3 yurts <input type="number" id="n3" min="0" value="1"></label>
    <label>Circles of 4 yurts <input type="number" id="n4" min="0" value="0"></label>
    <p>Yurts: <strong id="ny">3</strong> &nbsp; Circles: <strong id="nc">1</strong></p>
    <p><button type="button" id="csv">Download as CSV</button> <button type="button" onclick="window.print()">Print</button></p>
  </div>
</section>

<section>
  <h2>Yurt kit</h2>
  <div class="tblwrap"><table id="t-parts">
    <thead><tr><th>Code</th><th>Part</th><th>Per yurt</th><th>Total</th><th>Material and size</th></tr></thead>
    <tbody></tbody>
  </table></div>
</section>

<section>
  <h2>Supplies and fasteners</h2>
  <div class="tblwrap"><table id="t-sup">
    <thead><tr><th>Item</th><th>Per yurt</th><th>Total</th><th>Unit</th><th>Note</th></tr></thead>
    <tbody></tbody>
  </table></div>
</section>

<section>
  <h2>Each circle</h2>
  <div class="tblwrap"><table id="t-circ">
    <thead><tr><th>Item</th><th>Per circle</th><th>Total</th><th>Unit</th><th>Note</th></tr></thead>
    <tbody></tbody>
  </table></div>
</section>

<section>
  <h2>The site</h2>
  <p class="muted">One per site. Sized by the engineer from the number of yurts.</p>
  <div class="tblwrap"><table>
    <thead><tr><th>Item</th><th>What it covers</th></tr></thead>
    <tbody>
${siteRows}
    </tbody>
  </table></div>
</section>

<footer>${esc(REV)}. <a href="book.html">Back to the build book</a></footer>
</div>
<script src="js/spec.js"></script>
</body>
</html>
`);

writeFileSync("index.html", head("Yurt Communities") + `<div class="wrap narrow">
<h1>Yurt Communities</h1>
<p>Shelter, then neighbors, then home. A winter-ready yurt, the circle it sits in, and the village it grows into.</p>
<ul class="links">
  <li><a href="walk.html">Site walkthrough</a> <span class="muted">Walk the campground, one circle, and the village in 3D.</span></li>
  <li><a href="book.html">Build book</a> <span class="muted">3D yurt, parts list, and 10 assembly steps with checks.</span></li>
  <li><a href="spec.html">Spec and supplies</a> <span class="muted">What to buy, for one yurt, a circle or a site.</span></li>
</ul>
<h2>Renders</h2>
<p class="muted">Path-traced stills made from the same part-by-part CAD models. Draft dimensions; the stamped plans of a licensed Michigan engineer win.</p>
<p><img src="renders/hero.jpg" alt="A yurt at its door, afternoon light" style="width:100%;height:auto"></p>
<p><img src="renders/yard.jpg" alt="A back yard with raised beds and a fence" style="width:100%;height:auto"></p>
<p><img src="renders/circle.jpg" alt="The shared center of a circle at dusk, with a fire" style="width:100%;height:auto"></p>
<p><img src="renders/interior.jpg" alt="Inside a yurt: wood stove and bed" style="width:100%;height:auto"></p>
<p class="muted">${esc(REV)}</p>
</div>
</body>
</html>
`);


writeFileSync("walk.html", `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<title>Yurt Communities - Site Walkthrough</title>
<style>
:root{--cream:#f4efdc;--green:#0d3a2a;--rust:#b5502a}
html,body{margin:0;height:100%;overflow:hidden;background:#0d3a2a;font-family:Georgia,"Times New Roman",serif;color:var(--cream)}
#c{position:fixed;inset:0;width:100%;height:100%;display:block;touch-action:none}
.hud{position:fixed;z-index:5}
#top{top:12px;left:14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;max-width:calc(100% - 270px)}
#top a,#top button,.stages button{font:inherit;font-size:.9rem;background:rgba(13,58,42,.82);color:var(--cream);border:1px solid rgba(244,239,220,.35);padding:6px 12px;cursor:pointer;text-decoration:none;border-radius:3px}
#top a:hover,#top button:hover,.stages button:hover{border-color:var(--rust);background:rgba(13,58,42,.95)}
#top strong{font-size:1.05rem;margin-right:6px}
#mm{top:12px;right:14px;border:1px solid rgba(244,239,220,.35);border-radius:3px;width:230px;height:188px}
.stages{bottom:14px;left:14px;display:flex;gap:6px;flex-wrap:wrap;max-width:calc(100% - 28px)}
#cap{left:50%;bottom:70px;transform:translate(-50%,12px);width:min(620px,calc(100% - 28px));background:rgba(13,58,42,.88);border:1px solid rgba(244,239,220,.3);border-left:5px solid var(--rust);padding:12px 18px 14px;opacity:0;transition:opacity .5s,transform .5s;pointer-events:none;border-radius:3px}
#cap.on{opacity:1;transform:translate(-50%,0)}
#capk{font-size:.78rem;letter-spacing:.14em;text-transform:uppercase;color:#e8b08c}
#capt{font-size:1.5rem;font-weight:bold;margin:2px 0 4px;line-height:1.2}
#capb{font-size:1rem;line-height:1.5;color:#e9e4cf}
#progw{left:0;right:0;bottom:0;height:4px;background:rgba(244,239,220,.15)} #prog{height:100%;width:0;background:var(--rust)}
#intro{position:fixed;inset:0;z-index:10;display:grid;place-items:center;background:linear-gradient(rgba(13,58,42,.55),rgba(13,58,42,.8));text-align:center;padding:20px}
#intro .box{max-width:560px}
#intro h1{font-size:2.6rem;margin:0 0 6px;line-height:1.1} #intro p{font-size:1.15rem;line-height:1.5;margin:6px 0 14px;color:#e9e4cf}
#go{font:inherit;font-size:1.15rem;background:var(--rust);color:#fff;border:0;padding:12px 28px;cursor:pointer;border-radius:3px}
#go:hover{filter:brightness(1.12)}
.keys{font-size:.9rem;color:#cfd8c9;margin-top:14px;line-height:1.7}
body.nohud .hud{display:none}
body.touring .stages{opacity:.55}
@media (max-width:700px){#mm{width:140px;height:114px}#top{max-width:calc(100% - 160px)}#capt{font-size:1.2rem}#capb{font-size:.9rem}}
</style>
</head>
<body>
<canvas id="c"></canvas>
<div class="hud" id="top"><a href="index.html">Yurt Communities</a><button id="tour" type="button">Guided tour</button><button id="dusk" type="button">Dusk</button><a href="book.html">Build book</a></div>
<canvas class="hud" id="mm" width="230" height="188"></canvas>
<div class="hud stages"><button data-stage="1" type="button">1 Campground</button><button data-stage="2" type="button">2 One yurt</button><button data-stage="3" type="button">3 One circle</button><button data-stage="4" type="button">4 Back yard</button><button data-stage="5" type="button">5 Boiler</button><button data-stage="6" type="button">6 Village from above</button></div>
<div class="hud" id="cap"><div id="capk"></div><div id="capt"></div><div id="capb"></div></div>
<div class="hud" id="progw"><div id="prog"></div></div>
<div id="intro"><div class="box">
<h1>Yurt Communities</h1>
<p>Shelter, then neighbors, then home. Walk the campground, step inside a yurt, sit by the fire in a circle, and see how it grows into a village.</p>
<button id="go" type="button">Start walking</button>
<div class="keys">W A S D or arrows to move &middot; Shift to run &middot; mouse to look (click to capture, Esc to release)<br>T guided tour &middot; N dusk &middot; 1 to 6 jump to a stage &middot; H hide the panels<br>On a phone: drag the left half to walk, the right half to look</div>
</div></div>
<script src="js/yurt-parts.js"></script>
<script src="js/yurt-finished.js"></script>
<script src="js/site-assets.js"></script>
<script src="js/nature.js"></script>
<script src="js/walk.js"></script>
</body>
</html>
`);

for (const [n, g] of [["parts", "YURT_PARTS"], ["finished", "YURT_FINISHED"]]) {
  const f = `cad/out/yurt_${n}.glb`;
  if (existsSync(f)) writeFileSync(`js/yurt-${n}.js`, `window.${g}="${readFileSync(f).toString("base64")}";`);
}
if (existsSync("cad/out/site_assets.glb")) writeFileSync("js/site-assets.js", `window.SITE_ASSETS="${readFileSync("cad/out/site_assets.glb").toString("base64")}";`);
if (existsSync("cad/out/nature.glb")) writeFileSync("js/nature.js", `window.NATURE="${readFileSync("cad/out/nature.glb").toString("base64")}";`);
const common = { bundle: true, format: "iife", minify: true, target: "es2020", logLevel: "info" };
const entries = [["src/book.js", "js/book.js"], ["src/spec.js", "js/spec.js"]];
if (existsSync("src/walk.js")) entries.push(["src/walk.js", "js/walk.js"]);
for (const [i, o] of entries) await build({ ...common, entryPoints: [i], outfile: o });
console.log("built");
