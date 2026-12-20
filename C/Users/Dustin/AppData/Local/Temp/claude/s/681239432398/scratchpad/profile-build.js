const path = require("path");
const root = "C:/X/Projects/defectivereflections";
process.chdir(root);
process.env.NODE_ENV = "development";
const webpack = require(root + "/node_modules/webpack");
const configs = require(root + "/build/webpack.config.js");
const out = "C:/Users/Dustin/AppData/Local/Temp/claude/s/681239432398/scratchpad/wp";
configs[0].output.path = path.join(out, "web");
configs[1].output.path = path.join(out, "server");
configs.forEach(c => { c.profile = true; c.infrastructureLogging = { level: "error" }; });
const t0 = Date.now();
webpack(configs, (err, multi) => {
  if (err) { console.error(err); return; }
  console.log("TOTAL ms", Date.now() - t0);
  for (const s of multi.stats) {
    const j = s.toJson({ modules: true, assets: true, timings: true, reasons: false, source: false, nestedModules: false });
    console.log("\n==", j.outputPath, "time", j.time, "ms, modules", j.modules.length, "errors", j.errors.length, "warnings", j.warnings.length);
    const assets = j.assets.sort((a,b)=>b.size-a.size).slice(0,8);
    for (const a of assets) console.log("  asset", (a.size/1e6).toFixed(2)+"MB", a.name);
    const pkgs = {};
    for (const m of j.modules) {
      const mm = /node_modules[\\/](@[^\\/]+[\\/][^\\/]+|[^\\/]+)/.exec(m.name || "");
      const k = mm ? mm[1] : "(own code)";
      pkgs[k] = pkgs[k] || { size: 0, time: 0, n: 0 };
      pkgs[k].size += m.size || 0; pkgs[k].n++;
      const p = m.profile || {}; pkgs[k].time += (p.building||0) + (p.factory||0);
    }
    const top = Object.entries(pkgs).sort((a,b)=>b[1].time-a[1].time).slice(0,12);
    for (const [k,v] of top) console.log("  ", String(v.time).padStart(7), "ms", (v.size/1e6).toFixed(2).padStart(6)+"MB", String(v.n).padStart(5), k);
  }
});
