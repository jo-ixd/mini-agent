import { readdirSync, readFileSync } from 'node:fs';
import { tool } from './index.ts';

const skillsDir = new URL('../skills/', import.meta.url);
const skills = new Map(readdirSync(skillsDir).map((name) => [name, readFileSync(new URL(`${name}/SKILL.md`, skillsDir), 'utf8')]));

export const skillList = [...skills].map(([name, text]) => `- ${name}: ${text.match(/^description: (.*)$/m)?.[1]}`).join('\n');

export const skillLoad = tool('skill_load', 'Load the full instructions for a skill by name. Use first when a request matches a skill in the skills list, then follow it.', 'name', (name) => skills.get(name) ?? `Error: no skill called ${name}`);
