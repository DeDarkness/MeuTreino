import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const desktop = path.resolve(root, '..', '..');
const destination = path.join(desktop, 'MeuTreino - Treinos.txt');
const backupDir = path.join(root, 'RELATORIOS', 'Backups');
const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const date = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date());

function loadSource(relativePath, dependencies = {}) {
  const source = fs.readFileSync(path.join(root, relativePath), 'utf8');
  const javascript = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
  } }).outputText;
  const exports = {};
  const context = { exports, require: (name) => {
    if (!(name in dependencies)) throw new Error(`Dependência não prevista: ${name}`);
    return dependencies[name];
  } };
  vm.runInNewContext(javascript, context, { filename: relativePath });
  return exports;
}

const fullBody = loadSource('src/lib/starterPlans.ts');
const specialty = loadSource('src/lib/specializationPlans.ts', { './starterPlans': fullBody });
const current = fullBody.createVTaperPlans(74);
const alternative = specialty.createSpecializationPlans();
const sums = (plans) => plans.map((plan) => plan.exercises.reduce((total, item) => total + item.targetSets, 0));
if (JSON.stringify(sums(current)) !== '[24,26,24]' || JSON.stringify(sums(alternative)) !== '[16,14,14,11,16,15]') {
  throw new Error('Os totais das fichas divergiram; TXT não foi alterado.');
}

function renderPlan(plan, heading, suggested) {
  const lines = [`${heading} — ${plan.notes ?? ''}`];
  for (const [index, item] of plan.exercises.entries()) {
    const reps = item.minReps && item.minReps !== item.targetReps ? `${item.minReps}–${item.targetReps}` : `${item.targetReps}`;
    const range = item.notes?.match(/Descanso de (\d+) a (\d+) s/i);
    const rest = range ? `${range[1]}–${range[2]} s` : `${item.restSeconds} s`;
    const rir = item.targetRirMin === item.targetRirMax ? `${item.targetRirMin}` : `${item.targetRirMin}–${item.targetRirMax}`;
    const superset = item.supersetGroup ? ` | Supersérie ${item.supersetGroup}` : '';
    lines.push(`${index + 1}. ${item.name} | ${item.targetSets} × ${reps} | ${rest} | RIR ${rir}${superset}`);
    const guidance = item.notes?.split(' · ').filter((part) => !part.startsWith('Meta:') && !part.startsWith('RIR ') && !part.startsWith('Descanso e RIR 2 sugeridos'));
    if (guidance?.length) lines.push(`   ${guidance.join(' · ')}`);
  }
  lines.push(`Total: ${sums([plan])[0]} séries${suggested ? ' · descanso e RIR são sugestões editáveis' : ''}`);
  return lines.join('\n');
}

const text = [
  'MEUTREINO ELITE — FICHAS DISPONÍVEIS',
  `Versão ${version} | ${date}`,
  'As duas opções ficam no app. Escolha a ficha ativa em Início ou Ajustes. O histórico permanece intacto.',
  'Sem cargas pessoais neste arquivo. Uma série unilateral inclui ambos os lados. Aquecimentos não contam nos totais.',
  'OPÇÃO 1 — FULL BODY V-TAPER 3X | 74 séries semanais (24 / 26 / 24)',
  ...current.map((plan, index) => renderPlan(plan, ['SEGUNDA — A', 'QUARTA — B', 'SEXTA — C'][index], false)),
  'OPÇÃO 2 — ESPECIALIZAÇÃO 6X | 86 séries semanais (16 / 14 / 14 / 11 / 16 / 15)',
  'A rosca martelo com halteres foi acrescentada à sexta-feira: 2 × 8–12.',
  'Como a nova ficha não especificou descanso nem RIR, o app traz sugestões editáveis.',
  ...alternative.map((plan, index) => renderPlan(plan, ['SEGUNDA', 'TERÇA', 'QUARTA', 'QUINTA', 'SEXTA', 'SÁBADO'][index], true)),
  'DOMINGO — descanso completo.',
].join('\n\n');

fs.mkdirSync(backupDir, { recursive: true });
if (fs.existsSync(destination)) {
  fs.copyFileSync(destination, path.join(backupDir, `MeuTreino - Treinos-anterior-${timestamp}.txt`));
} else {
  const recovered = path.join(root, 'RELATORIOS', 'Entrega-Completa-2026-11-23', 'Ficha', 'MeuTreino - Treinos.txt');
  if (fs.existsSync(recovered)) fs.copyFileSync(recovered, path.join(backupDir, 'MeuTreino - Treinos-recuperado-2026-11-23.txt'));
}
fs.writeFileSync(destination, text, 'utf8');
console.log(`Ficha atualizada: ${destination}`);
console.log(`Full Body: ${sums(current).join('/')} · Especialização: ${sums(alternative).join('/')}`);
