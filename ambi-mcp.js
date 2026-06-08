import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BRAIN_PATH = path.join(__dirname, "..", "extension-brain.md");

const server = new McpServer({ name: "ambi-mcp", version: "1.0.0" });

server.tool(
  "read_context",
  "Read the current build context. Call this at the start of every session before touching any code.",
  {},
  async () => {
    try {
      const content = await fs.readFile(BRAIN_PATH, "utf-8");
      return { content: [{ type: "text", text: content }] };
    } catch (err) {
      if (err.code === "ENOENT") {
        return { content: [{ type: "text", text: "# Extension Brain\n\nNo context yet. Start fresh." }] };
      }
      throw new Error(`read_context failed: ${err.message}`);
    }
  }
);

server.tool(
  "write_context",
  "Update the build context. Call this after every significant decision, completed task, or when tokens are running low.",
  { content: z.string().describe("Full updated markdown. Always write the entire file — this overwrites.") },
  async ({ content }) => {
    try {
      await fs.writeFile(BRAIN_PATH, content, "utf-8");
      return { content: [{ type: "text", text: `Written. ${content.length} chars saved.` }] };
    } catch (err) {
      throw new Error(`write_context failed: ${err.message}`);
    }
  }
);

server.tool(
  "patch_context",
  "Add or update a specific section in the build context without rewriting the entire file. Pass the section heading (e.g. '## AMBGTM') and the new content for that section.",
  {
    section: z.string().describe("The markdown heading to find or create, e.g. '## AMBGTM'"),
    content: z.string().describe("The new content to place under that section heading")
  },
  async ({ section, content }) => {
    try {
      let existing = "";
      try {
        existing = await fs.readFile(BRAIN_PATH, "utf-8");
      } catch (err) {
        if (err.code !== "ENOENT") throw err;
      }

      const escaped = section.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const sectionPattern = new RegExp(
        `(${escaped}\\n)([\\s\\S]*?)(?=\\n## |\\n# |$)`,
        "m"
      );

      let updated;
      if (sectionPattern.test(existing)) {
        updated = existing.replace(sectionPattern, `$1${content}\n`);
      } else {
        updated = existing.trimEnd() + `\n\n${section}\n${content}\n`;
      }

      await fs.writeFile(BRAIN_PATH, updated, "utf-8");
      return { content: [{ type: "text", text: `Patched "${section}". File is now ${updated.length} chars.` }] };
    } catch (err) {
      throw new Error(`patch_context failed: ${err.message}`);
    }
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
