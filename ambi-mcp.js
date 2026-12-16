#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { patchSection } from "./patch-section.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// The context file is personal: keep it out of git. Point several AI tools at the
// same file with AMBI_BRAIN_PATH and they share one context.
const BRAIN_PATH = process.env.AMBI_BRAIN_PATH ?? path.join(__dirname, "brain.md");

const server = new McpServer({ name: "ambi-mcp", version: "1.0.0" });
const text = (value) => ({ content: [{ type: "text", text: value }] });

async function readBrain() {
  try {
    return await fs.readFile(BRAIN_PATH, "utf-8");
  } catch (err) {
    if (err.code === "ENOENT") return "";
    throw err;
  }
}

server.tool(
  "read_context",
  "Read the current build context. Call this at the start of every session before touching any code.",
  {},
  async () => text((await readBrain()) || "# Build Context\n\nNo context yet. Start fresh.")
);

server.tool(
  "write_context",
  "Update the build context. Call this after every significant decision, completed task, or when tokens are running low.",
  { content: z.string().describe("Full updated markdown. Always write the entire file — this overwrites.") },
  async ({ content }) => {
    await fs.writeFile(BRAIN_PATH, content, "utf-8");
    return text(`Written. ${content.length} chars saved.`);
  }
);

server.tool(
  "patch_context",
  "Add or update one section of the build context without rewriting the whole file. Pass the section heading (e.g. '## Decisions') and the new content for that section.",
  {
    section: z.string().describe("The markdown heading to find or create, e.g. '## Decisions'"),
    content: z.string().describe("The new content to place under that heading"),
  },
  async ({ section, content }) => {
    const updated = patchSection(await readBrain(), section, content);
    await fs.writeFile(BRAIN_PATH, updated, "utf-8");
    return text(`Patched "${section}". File is now ${updated.length} chars.`);
  }
);

await server.connect(new StdioServerTransport());
