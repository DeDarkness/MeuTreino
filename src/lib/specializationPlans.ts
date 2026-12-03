import type { AppState, Exercise, MuscleGroup, WorkoutPlan } from '../types';
import { FULL_BODY_DAYS } from './starterPlans';

export const SPECIALIZATION_PLAN_VERSION = 2;
export const SPECIALIZATION_DAYS = [
  { planId: 'specialization-monday', short: 'SEG', label: 'Segunda', workout: 'Peito + costas + braços', offset: 0 },
  { planId: 'specialization-tuesday', short: 'TER', label: 'Terça', workout: 'Pernas + ombros', offset: 1 },
  { planId: 'specialization-wednesday', short: 'QUA', label: 'Quarta', workout: 'Peito + costas + braços', offset: 2 },
  { planId: 'specialization-thursday', short: 'QUI', label: 'Quinta', workout: 'Ombros + peito + panturrilhas', offset: 3 },
  { planId: 'specialization-friday', short: 'SEX', label: 'Sexta', workout: 'Costas + peito + braços', offset: 4 },
  { planId: 'specialization-saturday', short: 'SÁB', label: 'Sábado', workout: 'Pernas + abdômen', offset: 5 },
] as const;

export function activeProgramDays(program: AppState['preferences']['activeTrainingProgram']) {
  return program === 'specialization-6x' ? SPECIALIZATION_DAYS : FULL_BODY_DAYS;
}

type Entry = [name: string, sets: number, minReps: number, maxReps: number, muscle: MuscleGroup, restSeconds: number, adaptation?: boolean, guidance?: string];

const entries: { title: string; focus: string; exercises: Entry[] }[] = [
  { title: 'Recesso · Segunda', focus: 'Peito, costas e braços', exercises: [
    ['Supino inclinado com halteres', 3, 6, 10, 'peito', 180],
    ['Supino declinado com barra livre', 2, 8, 12, 'peito', 150],
    ['Peck deck', 2, 10, 15, 'peito', 90],
    ['Puxada alta na polia com triângulo', 3, 6, 10, 'costas', 150],
    ['Remada máquina com apoio peitoral e pegada pronada', 2, 8, 12, 'costas', 120, true],
    ['Rosca direta com barra W', 2, 8, 12, 'biceps', 90],
    ['Tríceps corda na polia alta', 2, 10, 15, 'triceps', 90],
    ['Rosca direta unilateral na polia baixa', 2, 10, 15, 'biceps', 90],
    ['Tríceps extensão unilateral na polia alta', 2, 10, 15, 'triceps', 90],
  ] },
  { title: 'Recesso · Terça', focus: 'Pernas, ombros, panturrilhas e abdômen', exercises: [
    ['Agachamento na máquina Hack', 3, 8, 12, 'quadriceps', 180],
    ['Cadeira extensora bilateral', 2, 12, 15, 'quadriceps', 90],
    ['Cadeira flexora sentada', 3, 10, 15, 'posterior', 90],
    ['Desenvolvimento sentado na máquina', 2, 8, 12, 'ombros', 120, true],
    ['Elevação lateral em pé com halteres', 3, 12, 20, 'ombros', 90],
    ['Panturrilha em pé na máquina', 3, 12, 20, 'panturrilhas', 90, false, 'Na adaptação: 2 séries.'],
    ['Crunch abdominal na máquina', 2, 12, 20, 'core', 75],
  ] },
  { title: 'Recesso · Quarta', focus: 'Peito, costas, braços e ombros', exercises: [
    ['Supino reto no Smith', 3, 6, 10, 'peito', 180],
    ['Supino declinado na máquina', 2, 8, 12, 'peito', 150],
    ['Puxada alta na máquina articulada com pegada neutra', 3, 6, 10, 'costas', 150],
    ['Pulldown na polia alta com peito apoiado a 45°', 2, 10, 15, 'costas', 90],
    ['Rosca Scott unilateral com halter', 2, 8, 12, 'biceps', 90],
    ['Tríceps testa na polia com barra W', 2, 8, 12, 'triceps', 90],
    ['Rosca martelo sentado com halteres', 2, 10, 15, 'biceps', 90],
    ['Tríceps francês unilateral na polia', 2, 10, 15, 'triceps', 90],
    ['Elevação lateral sentado com halteres', 2, 12, 20, 'ombros', 75],
  ] },
  { title: 'Recesso · Quinta', focus: 'Ombros, peitoral complementar, panturrilhas e abdômen', exercises: [
    ['Elevação lateral unilateral na polia baixa', 3, 12, 20, 'ombros', 90],
    ['Crucifixo inverso na polia cruzada em X', 2, 12, 20, 'deltoide_posterior', 75],
    ['Crucifixo inverso na máquina reverse peck deck', 2, 12, 20, 'deltoide_posterior', 90],
    ['Crossover na polia alta', 2, 12, 15, 'peito', 90, true, 'Entre os treinos de peito de quarta e sexta: mantenha RIR 2–3, sem falha. Se prejudicar o supino de sexta, ajuste a distribuição.'],
    ['Panturrilha no leg press 45°', 3, 12, 20, 'panturrilhas', 90, false, 'Na adaptação: 2 séries.'],
    ['Crunch abdominal ajoelhado na polia alta', 3, 12, 20, 'core', 75, false, 'Na adaptação: 2 séries.'],
  ] },
  { title: 'Recesso · Sexta', focus: 'Costas, peito e braços', exercises: [
    ['Remada curvada com barra pronada', 2, 6, 10, 'costas', 180, false, 'Observe a recuperação lombar antes do terra romeno de sábado.'],
    ['Puxada alta na máquina com pegada aberta pronada', 3, 8, 12, 'costas', 150],
    ['Remada média na polia com triângulo', 3, 8, 12, 'costas', 120],
    ['Supino inclinado na máquina', 2, 8, 12, 'peito', 150],
    ['Rosca inclinada com halteres no banco a 45°', 2, 8, 12, 'biceps', 90],
    ['Tríceps francês bilateral na polia com corda', 2, 10, 15, 'triceps', 90],
    ['Rosca martelo na polia com corda', 2, 10, 15, 'biceps', 90],
    ['Tríceps testa deitado com halteres', 2, 10, 15, 'triceps', 90, true],
  ] },
  { title: 'Recesso · Sábado', focus: 'Pernas completas, panturrilhas e abdômen', exercises: [
    ['Agachamento no Smith', 2, 8, 12, 'quadriceps', 180, true],
    ['Leg press 45°', 3, 8, 12, 'quadriceps', 180],
    ['Levantamento terra romeno com barra', 3, 8, 12, 'posterior', 180],
    ['Mesa flexora deitada', 3, 10, 15, 'posterior', 90],
    ['Cadeira extensora unilateral', 2, 12, 15, 'quadriceps', 90],
    ['Panturrilha sentado na máquina', 3, 12, 20, 'panturrilhas', 90, false, 'Na adaptação: 2 séries.'],
    ['Crunch abdominal no solo com anilha', 2, 15, 20, 'core', 75],
  ] },
];

export function createSpecializationPlans(now = new Date().toISOString()): WorkoutPlan[] {
  return SPECIALIZATION_DAYS.map((day, dayIndex) => {
    const source = entries[dayIndex];
    const exercises: Exercise[] = source.exercises.map(([name, targetSets, minReps, targetReps, muscleGroup, restSeconds, adaptation, guidance], index) => ({
      id: `recesso-${day.offset}-${index + 1}`,
      name, targetSets, minReps, targetReps, muscleGroup, restSeconds,
      targetRirMin: 2, targetRirMax: adaptation && name === 'Crossover na polia alta' ? 3 : 2,
      notes: [`Meta: ${minReps}–${targetReps} repetições`, name === 'Crossover na polia alta' ? 'RIR 2–3 sugerido.' : 'RIR 2 sugerido; ajuste conforme recuperação.', adaptation ? 'Omitir nas primeiras 2 semanas de adaptação.' : '', guidance].filter(Boolean).join(' · '),
    }));
    return {
      id: day.planId, name: source.title,
      notes: `${source.focus} · ${exercises.reduce((total, item) => total + item.targetSets, 0)} séries completas · adaptação nas 2 primeiras semanas: omita os exercícios indicados e reduza panturrilhas e o crunch de quinta conforme as notas. Aquecimento separado. Progressão gradual, sem falha obrigatória. Histórico de dor torácica: obtenha avaliação médica antes de aumentar intensidade ou volume; se a dor voltar durante o esforço, interrompa e procure atendimento.`,
      exercises, createdAt: now, updatedAt: now,
    };
  });
}

/** Preserva fichas anteriores e sessões; a nova prescrição só substitui os IDs da opção 6x. */
export function installSpecializationPlans(state: AppState, now = new Date().toISOString()): AppState {
  const bundledIds = new Set<string>(SPECIALIZATION_DAYS.map((day) => day.planId));
  const previous = state.plans.filter((plan) => bundledIds.has(plan.id));
  if (state.specializationPlanVersion === SPECIALIZATION_PLAN_VERSION || (state.activeWorkout && previous.length > 0)) return state;
  const archived = previous.map((plan) => ({
      ...plan,
      id: `plan-arquivo-${plan.id}-${now.replace(/\W/g, '')}`,
      name: `${plan.name} (versão anterior)`,
    }));
  return {
    ...state,
    specializationPlanVersion: SPECIALIZATION_PLAN_VERSION,
    plans: [...state.plans.filter((plan) => !bundledIds.has(plan.id)), ...createSpecializationPlans(now), ...archived],
    updatedAt: now,
  };
}

export function selectTrainingProgram(state: AppState, program: 'full-body' | 'specialization-6x', now = new Date().toISOString()): AppState {
  if (state.activeWorkout) throw new Error('Finalize ou abandone a sessão atual antes de trocar a ficha ativa.');
  if (program === 'specialization-6x' && SPECIALIZATION_DAYS.some((day) => !state.plans.some((plan) => plan.id === day.planId))) {
    throw new Error('Uma das fichas da Especialização 6x não está disponível.');
  }
  if (state.preferences.activeTrainingProgram === program) return state;
  return { ...state, preferences: { ...state.preferences, activeTrainingProgram: program, activeProgramSince: now }, updatedAt: now };
}
