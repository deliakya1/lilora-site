import { execFileSync } from "node:child_process";

// Use the history of the published HTML, including cards rendered from other
// articles. Page-specific scripts and images can also change at the same URL.
export function setSitemapDates(routes, languages, origin, cwd = process.cwd()) {
  const git = (...args) => execFileSync("git", args, { cwd, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  const today = new Date().toISOString().slice(0, 10);
  const changed = new Set([
    ...git("diff", "--no-renames", "--name-only", "-z", "HEAD").split("\0"),
    ...git("ls-files", "--others", "--exclude-standard", "-z").split("\0"),
  ]);
  const committedDates = new Map();
  const savedDates = new Map();
  if (git("rev-parse", "--is-shallow-repository").trim() === "true") {
    // A shallow boundary makes every file look new. Use the published dates
    // for unchanged pages so a clean CI rebuild reproduces the sitemaps.
    const files = git("ls-tree", "--name-only", "HEAD", "--", ...languages.map(l => `sitemap-${l}.xml`));
    for (const file of files.trim().split("\n").filter(Boolean)) {
      for (const [, url, date] of git("show", `HEAD:${file}`).matchAll(/<url><loc>([^<]+)<\/loc><lastmod>([\d-]+)<\/lastmod>/g)) {
        savedDates.set(url, date);
      }
    }
  } else {
    const log = git("log", "--format=@%cs", "--name-only", "--", "*.html", "assets");
    let date;
    for (const line of log.split("\n")) {
      if (line.startsWith("@")) date = line.slice(1);
      else if (line && !committedDates.has(line)) committedDates.set(line, date);
    }
  }
  for (const route of routes) {
    const files = [route.path.slice(1) + "index.html", ...route.assets];
    const latest = files.map(file => committedDates.get(file)).filter(Boolean).sort().at(-1);
    route.lastmod = files.some(file => changed.has(file)) ? today : (latest || savedDates.get(origin + route.path) || today);
  }
}
