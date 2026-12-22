// milan-fixer: syntax check for MILAN JavaScript. Compiles each item without running it.
const vm = require("vm"), fs = require("fs"), os = require("os"), path = require("path"), { spawnSync } = require("child_process");
const items = JSON.parse(fs.readFileSync(0, "utf8")), out = [];
const lineOf = (s) => { const m = String(s || "").match(/:(\d+)(?::\d+)?\s*\n/); return m ? +m[1] : 0; };
for (const it of items) {
  try {
    if (it.mode === "module") {
      const t = path.join(os.tmpdir(), "milan-fixer-" + process.pid + ".mjs");
      fs.writeFileSync(t, "\n".repeat(it.offset) + it.code);
      const r = spawnSync(process.execPath, ["--check", t], { encoding: "utf8" });
      fs.unlinkSync(t);
      if (r.status !== 0) {
        const err = r.stderr || "";
        out.push({ file: it.file, line: lineOf(err), msg: (err.split("\n").find((l) => /Error/.test(l)) || "syntax error").trim() });
      }
    } else if (it.mode === "file") {
      vm.compileFunction(it.code, ["exports", "require", "module", "__filename", "__dirname"], { filename: it.file });
    } else {
      new vm.Script(it.code, { filename: it.file, lineOffset: it.offset });
    }
  } catch (e) {
    out.push({ file: it.file, line: lineOf(e.stack), msg: (e.name || "Error") + ": " + e.message });
  }
}
process.stdout.write(JSON.stringify(out));
