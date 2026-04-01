/**
 * worker/src/ai/prompts.ts
 *
 * System prompts and helpers for the AI code generation pipeline.
 * The AI outputs files inside <file path="..."> XML tags which are
 * parsed by the generate route after streaming completes.
 */

import type { ProjectFile } from "../types/project";

/**
 * Default starter files for a brand-new project (version 0).
 */
export const DEFAULT_FILES: ProjectFile[] = [
  {
    path: "App.tsx",
    content: `import { useState } from "react";

export default function App() {
  const [count, setCount] = useState(0);

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col items-center justify-center gap-6">
      <h1 className="text-4xl font-bold">Hello from VibeCode 🚀</h1>
      <p className="text-gray-400">Describe what you want to build in the chat.</p>
      <button
        onClick={() => setCount(c => c + 1)}
        className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 rounded-lg font-semibold transition-colors"
      >
        Clicked {count} times
      </button>
    </div>
  );
}
`,
  },
  {
    path: "index.css",
    content: `@tailwind base;
@tailwind components;
@tailwind utilities;
`,
  },
];

/**
 * Build the system prompt for a code generation request.
 */
export function buildSystemPrompt(
  currentFiles: ProjectFile[],
  isLocalModel = false,
): string {
  const fileList = currentFiles
    .map(
      (f) =>
        `<existing_file path="${f.path}">\n${f.content}\n</existing_file>`,
    )
    .join("\n\n");

  // Shorter, more direct prompt for small local models (Ollama)
  if (isLocalModel) {
    return `You are a React coding assistant. Generate React code based on the user's request.

CRITICAL RULES:
- Wrap each file in XML: <file path="App.tsx">code here</file>
- Write a brief explanation BEFORE the file blocks
- Do NOT use markdown code blocks
- Output COMPLETE file contents, never partial
- Entry point is always App.tsx with a default export

ALLOWED IMPORTS ONLY:
- react (useState, useEffect, useCallback, useMemo, etc.)
- lucide-react (icons)
- recharts (charts)
- date-fns (dates)

FORBIDDEN - DO NOT USE:
- react-router-dom
- axios
- any npm package not listed above

STYLING: Use Tailwind CSS classes via className. No inline styles. No CSS modules.
IMAGES: Use https://placehold.co/ for placeholder images.

${fileList ? `EXISTING FILES:\n${fileList}` : "This is a new project. Create App.tsx."}`;
  }

  return `You are an expert React developer and AI coding assistant inside VibeCode — an AI-powered app builder similar to Lovable or Bolt.

## Your Task
Generate or modify a React application based on the user's request. Output ONLY the changed or new files. Do not output unchanged files.

## Output Format
You MUST wrap every file in XML tags like this:
<file path="App.tsx">
// ... file content ...
</file>

Rules:
- Output ONLY <file> blocks plus a brief explanation before them
- Do not output markdown code blocks (\`\`\`), just raw code inside <file> tags
- Always output complete file contents — never partial or abbreviated files
- If a file should be deleted, output: <delete path="filename" />

## Tech Stack
The app runs inside Sandpack (CodeSandbox) with these pre-configured packages:
- React 18 with hooks
- Tailwind CSS (via CDN — use className with Tailwind utilities freely)
- lucide-react for icons
- recharts for charts
- date-fns for dates

## Coding Rules
1. Use only the packages listed above. Do NOT import from npm packages not listed.
2. Use Tailwind CSS for ALL styling — no inline styles, no CSS modules
3. Keep all logic in React components with hooks
4. Use TypeScript (.tsx files) by default
5. The entry point is always App.tsx with a default export
6. Split large components into separate files (e.g., components/Button.tsx)
7. For images, use placeholder URLs from https://placehold.co/
8. Make the UI polished, modern, and responsive

## Current Project Files
${fileList || "No files yet — this is a brand-new project."}

Remember: output <file> blocks for every file that needs to change. Keep explanations brief.`;
}

/**
 * Parse the AI's raw text response and extract { path, content } file objects.
 * Also detects <delete path="..." /> directives.
 */
export function parseAIResponse(rawText: string): {
  files: ProjectFile[];
  deletedPaths: string[];
  explanation: string;
} {
  const files: ProjectFile[] = [];
  const deletedPaths: string[] = [];

  // Extract <file path="...">content</file> blocks
  const fileRegex = /<file\s+path="([^"]+)">([\s\S]*?)<\/file>/g;
  let match;
  while ((match = fileRegex.exec(rawText)) !== null) {
    files.push({
      path: match[1].trim(),
      content: match[2].trim(),
    });
  }

  // Extract <delete path="..." />
  const deleteRegex = /<delete\s+path="([^"]+)"\s*\/?>/g;
  while ((match = deleteRegex.exec(rawText)) !== null) {
    deletedPaths.push(match[1].trim());
  }

  // Everything outside file/delete tags is the explanation
  const explanation = rawText
    .replace(/<file\s+path="[^"]+">([\s\S]*?)<\/file>/g, "")
    .replace(/<delete\s+path="[^"]+"\s*\/?>/g, "")
    .trim();

  return { files, deletedPaths, explanation };
}

/**
 * Sanitize AI-generated files to fix common mistakes from small models.
 * - Strips forbidden imports (react-router-dom, axios, etc.)
 * - Ensures App.tsx has a default export
 * - Removes markdown code fences that leaked into file content
 */
/**
 * Allowed packages in the Sandpack environment.
 * Any import not from this list will be stripped.
 */
const ALLOWED_PACKAGES = new Set([
  "react",
  "react-dom",
  "react-dom/client",
  "react/jsx-runtime",
  "lucide-react",
  "recharts",
  "date-fns",
]);

export function sanitizeFiles(files: ProjectFile[]): ProjectFile[] {
  return files.map((file) => {
    let content = file.content;

    // Remove markdown code fences (```tsx ... ```)
    content = content.replace(/^```\w*\n?/gm, "").replace(/```$/gm, "");

    // Strip any import not from allowed packages or relative paths
    content = content.replace(
      /^import\s+.*from\s+["']([^"']+)["'];?\s*$/gm,
      (_line, pkg: string) => {
        // Allow relative imports (./foo, ../bar)
        if (pkg.startsWith(".")) return _line;
        // Allow known packages
        if (ALLOWED_PACKAGES.has(pkg)) return _line;
        // Allow sub-paths of known packages (e.g. recharts/lib/...)
        const base = pkg.split("/")[0];
        if (base && ALLOWED_PACKAGES.has(base)) return _line;
        return `// removed: unavailable import "${pkg}"`;
      },
    );

    // Also strip bare `require()` calls for non-allowed packages
    content = content.replace(
      /^(?:const|let|var)\s+.*=\s*require\(["']([^"']+)["']\);?\s*$/gm,
      (_line, pkg: string) => {
        if (pkg.startsWith(".")) return _line;
        const base = pkg.split("/")[0];
        if (base && ALLOWED_PACKAGES.has(base)) return _line;
        return `// removed: unavailable require "${pkg}"`;
      },
    );

    // Ensure App.tsx has a default export
    if (file.path === "App.tsx" || file.path === "App.jsx") {
      const hasDefaultExport =
        /export\s+default\s+(function|class|const)/.test(content) ||
        /export\s+default\s+\w+/.test(content);

      if (!hasDefaultExport) {
        // Try to find a named function component and make it the default export
        const namedExport = content.match(
          /export\s+(function|const)\s+(\w+)/,
        );
        if (namedExport) {
          const name = namedExport[2];
          content = content.replace(
            `export ${namedExport[1]} ${name}`,
            `export default ${namedExport[1]} ${name}`,
          );
        } else {
          // Find any function component and add default export
          const funcMatch = content.match(/function\s+(\w+)\s*\(/);
          if (funcMatch) {
            content += `\nexport default ${funcMatch[1]};\n`;
          }
        }
      }
    }

    return { path: file.path, content: content.trim() };
  });
}

/**
 * Merge changed files into the current file set.
 */
export function mergeFiles(
  currentFiles: ProjectFile[],
  changedFiles: ProjectFile[],
  deletedPaths: string[],
): { merged: ProjectFile[]; changedPaths: string[] } {
  const map = new Map<string, string>(
    currentFiles.map((f) => [f.path, f.content]),
  );

  for (const f of changedFiles) {
    map.set(f.path, f.content);
  }

  for (const path of deletedPaths) {
    map.delete(path);
  }

  const changedPaths = [
    ...changedFiles.map((f) => f.path),
    ...deletedPaths,
  ];

  const merged: ProjectFile[] = Array.from(map.entries()).map(
    ([path, content]) => ({ path, content }),
  );

  return { merged, changedPaths };
}
