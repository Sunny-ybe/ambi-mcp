import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { patchSection } from "../patch-section.js";

const doc = "# Project\n\n## Status\nold line 1\nold line 2\n\n## Decisions\nkeep me\n";

test("replaces every line of a section and leaves the others alone", () => {
  const out = patchSection(doc, "## Status", "new");
  assert.equal(out, "# Project\n\n## Status\nnew\n\n## Decisions\nkeep me\n");
});

test("keeps dollar signs in the content exactly as written", () => {
  assert.match(patchSection(doc, "## Status", "budget $1 and $& left"), /budget \$1 and \$& left/);
});

test("adds the section when it is missing", () => {
  assert.ok(patchSection(doc, "## Next", "ship it").endsWith("keep me\n\n## Next\nship it\n"));
});

test("ignores # comments inside code fences", () => {
  const fenced = "## Setup\n```bash\n# install\nnpm i\n```\n\n## Decisions\nkeep me\n";
  assert.equal(patchSection(fenced, "## Setup", "done"), "## Setup\ndone\n\n## Decisions\nkeep me\n");
});

test("rejects a section that is not a heading", () => {
  assert.throws(() => patchSection(doc, "Status", "x"), /markdown heading/);
});

test("two MCP clients share one context", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "ambi-"));
  const connect = async (name) => {
    const client = new Client({ name, version: "1.0.0" });
    await client.connect(new StdioClientTransport({
      command: process.execPath,
      args: ["ambi-mcp.js"],
      env: { ...process.env, AMBI_BRAIN_PATH: path.join(dir, "brain.md") },
    }));
    return client;
  };
  const a = await connect("tool-a");
  const b = await connect("tool-b");
  await a.callTool({ name: "write_context", arguments: { content: doc } });
  await b.callTool({ name: "patch_context", arguments: { section: "## Status", content: "done" } });
  const seen = (await a.callTool({ name: "read_context", arguments: {} })).content[0].text;
  assert.match(seen, /## Status\ndone\n/);
  assert.match(seen, /keep me/);
  await a.close(); await b.close();
});
