import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { setSitemapDates } from "./sitemap-dates.mjs";

test("sitemap dates follow rendered changes and page assets across full and shallow builds", t => {
  const temp = mkdtempSync(join(tmpdir(), "lilora-sitemap-"));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const repo = join(temp, "site");
  mkdirSync(repo);
  const git = (...args) => execFileSync("git", args, { cwd: repo, stdio: "pipe" });
  const put = (file, text) => writeFileSync(join(repo, file), text);
  function commit(date, message) {
    git("add", ".");
    execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", message], {
      cwd: repo, env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date },
    });
  }
  const origin = "https://lilora.app";
  const routes = [{ path: "/", assets: [] }, { path: "/tool/", assets: ["assets/tool.js"] }];
  function dates(dir, entries = routes) {
    setSitemapDates(entries, ["en"], origin, dir);
    return entries.map(route => route.lastmod);
  }
  const today = new Date().toISOString().slice(0, 10);
  git("init", "-q");
  mkdirSync(join(repo, "tool"));
  mkdirSync(join(repo, "assets"));
  put("index.html", "Related reading");
  put("tool/index.html", "Tool");
  put("assets/tool.js", "v1");
  commit("2020-01-01T12:00:00Z", "Publish pages");
  put("assets/tool.js", "v2");
  commit("2020-02-01T12:00:00Z", "Update the tool");
  put("sitemap-en.xml", "<urlset><url><loc>https://lilora.app/</loc><lastmod>2020-01-01</lastmod></url><url><loc>https://lilora.app/tool/</loc><lastmod>2020-02-01</lastmod></url></urlset>");
  commit("2020-03-01T12:00:00Z", "Record the sitemap");
  assert.deepEqual(dates(repo), ["2020-01-01", "2020-02-01"]);
  const shallow = join(temp, "shallow");
  git("clone", "-q", "--depth=1", pathToFileURL(repo).href, shallow);
  assert.deepEqual(dates(shallow), ["2020-01-01", "2020-02-01"]);
  put("article.md", "A source edit that does not affect these pages");
  assert.deepEqual(dates(repo), ["2020-01-01", "2020-02-01"]);
  put("index.html", "New related article summary");
  git("add", "index.html");
  assert.deepEqual(dates(repo), [today, "2020-02-01"]);
  writeFileSync(join(shallow, "assets/tool.js"), "v3");
  mkdirSync(join(shallow, "new"));
  writeFileSync(join(shallow, "new/index.html"), "New page");
  assert.deepEqual(dates(shallow, [...routes, { path: "/new/", assets: [] }]), ["2020-01-01", today, today]);
});
