import * as fs from "node:fs";
import * as path from "node:path";
import { log } from "./log.js";

export interface TemplateVars {
  __OTP_APP__: string;
  __OTP_APP_WEB__: string;
  __MODULE_NAME__: string;
  __MODULE_NAME_WEB__: string;
  __PRODUCT_NAME__: string;
  __CLIENT_NAME__: string;
  __PROJECT_SLUG__: string;
  __DEFAULT_LOCALE__: string;
  __ASSETS_DIR__: string;
  __DATE__: string;
  [key: string]: string;
}

const BINARY_EXTENSIONS = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".ico", ".woff", ".woff2",
  ".ttf", ".eot", ".pdf", ".zip", ".tar", ".gz",
]);

function isBinary(filePath: string): boolean {
  return BINARY_EXTENSIONS.has(path.extname(filePath).toLowerCase());
}

function substituteVars(content: string, vars: TemplateVars): string {
  let result = content;
  for (const [key, value] of Object.entries(vars)) {
    result = result.replaceAll(key, value);
  }
  return result;
}

export function overlayTemplates(
  templateDir: string,
  targetDir: string,
  vars: TemplateVars
): void {
  const entries = fs.readdirSync(templateDir, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(templateDir, entry.name);
    // Substitute placeholders in directory/file names too
    const destName = substituteVars(entry.name, vars);
    const destPath = path.join(targetDir, destName);

    if (entry.isDirectory()) {
      fs.mkdirSync(destPath, { recursive: true });
      overlayTemplates(srcPath, destPath, vars);
    } else if (entry.isFile()) {
      // Don't overwrite existing files (upstream-first principle)
      if (fs.existsSync(destPath)) {
        log.info(`Skipping ${path.relative(targetDir, destPath)} (exists)`);
        continue;
      }

      if (isBinary(entry.name)) {
        fs.copyFileSync(srcPath, destPath);
      } else {
        const content = fs.readFileSync(srcPath, "utf-8");
        const substituted = substituteVars(content, vars);
        fs.writeFileSync(destPath, substituted, "utf-8");
      }
    }
  }
}
