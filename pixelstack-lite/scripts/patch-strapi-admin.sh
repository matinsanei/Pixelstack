#!/bin/bash
# Patch Strapi admin panel JS for sort-undefined crash (Strapi 5.49.0 bug)
# See: https://github.com/strapi/strapi/issues/26839
set -e

node -e '
const fs = require("fs");
const path = require("path");
const dir = "/app/packages/cms/build";

const fixes = [
  { find: "u=[...s,...l].sort((m,p)=>m.title.localeCompare(p.title))", replace: "u=[...(s||[]),...(l||[])].sort((m,p)=>m.title.localeCompare(p.title))" },
  { find: "links:d.links.filter(g=>i(g.title,n.trim())).sort((g,M)=>c.compare(g.title,M.title))", replace: "links:(d.links||[]).filter(g=>i(g.title,n.trim())).sort((g,M)=>c.compare(g.title,M.title))" },
  { find: "p=[...e,...t].sort((E,D)=>c.compare(l(E.intlLabel),l(D.intlLabel)))", replace: "p=[...(e||[]),...(t||[])].sort((E,D)=>c.compare(l(E.intlLabel),l(D.intlLabel)))" },
];

let patched = 0;
const files = fs.readdirSync(dir).filter(x => x.endsWith(".js"));
for (const f of files) {
  let content = fs.readFileSync(path.join(dir, f), "utf8");
  let changed = false;
  for (const fix of fixes) {
    if (content.includes(fix.find)) {
      content = content.replace(fix.find, fix.replace);
      changed = true;
      patched++;
    }
  }
  if (changed) fs.writeFileSync(path.join(dir, f), content);
}
console.log("Patched " + patched + " Strapi admin sort-undefined bugs");
'
