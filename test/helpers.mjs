import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const pluginDir = join(root, 'plugins', 'nerdforge');
const skillsDir = join(pluginDir, 'skills');

export function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

export function parseSkill(text) {
  const m = text.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  const frontmatter = {};
  if (!m) return { frontmatter, body: text };
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^([\w-]+):\s*(.*)$/);
    if (kv) frontmatter[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, '');
  }
  return { frontmatter, body: m[2] };
}

export function readSkills() {
  if (!existsSync(skillsDir)) return [];
  return readdirSync(skillsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(skillsDir, d.name, 'SKILL.md')))
    .map((d) => {
      const { frontmatter, body } = parseSkill(readFileSync(join(skillsDir, d.name, 'SKILL.md'), 'utf8'));
      return { dir: d.name, name: frontmatter.name, frontmatter, body };
    });
}
