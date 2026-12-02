import type { AppState, Exercise, MuscleGroup, WorkoutPlan } from '../types';
import { FULL_BODY_DAYS } from './starterPlans';

export const SPECIALIZATION_PLAN_VERSION = 1;
export const SPECIALIZATION_DAYS = [
  { planId: 'specialization-monday', short: 'SEG', label: 'Segunda', workout: 'Peito + costas + braços', offset: 0 },
  { planId: 'specialization-tuesday', short: 'TER', label: 'Terça', workout: 'Pernas + ombros', offset: 1 },
  { planId: 'specialization-wednesday', short: 'QUA', label: 'Quarta', workout: 'Peito + costas + braços', offset: 2 },
  { planId: 'specialization-thursday', short: 'QUI', label: 'Quinta', workout: 'Ombros + panturrilhas', offset: 3 },
  { planId: 'specialization-friday', short: 'SEX', label: 'Sexta', workout: 'Costas + braços', offset: 4 },
  { planId: 'specialization-saturday', short: 'SÁB', label: 'Sábado', workout: 'Pernas + abdômen', offset: 5 },
] as const;

export function activeProgramDays(program: AppState['preferences']['activeTrainingProgram']) {
  return program === 'specialization-6x' ? SPECIALIZATION_DAYS : FULL_BODY_DAYS;
}

type Entry = [name: string, sets: number, minReps: number, maxReps: number, muscle: MuscleGroup, restSeconds: number];

const entries: { title: string; focus: string; exercises: Entry[] }[] = [
  { title: 'Especialização · Segunda', focus: 'Peito, costas e braços', exercises: [
    ['Supino inclinado com halteres', 3, 6, 10, 'peito', 150],
    ['Peck deck', 2, 10, 15, 'peito', 90],
    ['Supino declinado com barra livre', 2, 8, 12, 'peito', 150],
    ['Puxada alta na polia com triângulo', 3, 8, 12, 'costas', 120],
    ['Rosca direta com barra W', 2, 8, 12, 'biceps', 90],
    ['Tríceps corda na polia alta', 2, 10, 15, 'triceps', 90],
    ['Rosca direta unilateral na polia baixa', 2, 10, 15, 'biceps', 90],
  ] },
  { title: 'Especialização · Terça', focus: 'Pernas, ombros e abdômen', exercises: [
    ['Agachamento na máquina Hack', 3, 8, 12, 'quadriceps', 180],
    ['Cadeira extensora bilateral', 2, 12, 15, 'quadriceps', 90],
    ['Cadeira flexora sentada', 2, 10, 15, 'posterior', 90],
    ['Panturrilha em pé na máquina', 2, 12, 20, 'panturrilhas', 75],
    ['Elevação lateral bilateral com halteres', 3, 12, 20, 'ombros', 75],
    ['Crunch abdominal na máquina', 2, 12, 20, 'core', 75],
  ] },
  { title: 'Especialização · Quarta', focus: 'Peito, costas e braços', exercises: [
    ['Supino reto no Smith', 3, 6, 10, 'peito', 150],
    ['Supino declinado na máquina', 2, 8, 12, 'peito', 120],
    ['Puxada alta na máquina articulada com pegada neutra', 3, 6, 10, 'costas', 120],
    ['Pulldown na polia alta com peito apoiado a 45°', 2, 10, 15, 'costas', 90],
    ['Tríceps testa na polia com barra W', 2, 10, 15, 'triceps', 90],
    ['Rosca Scott unilateral com halter', 2, 8, 12, 'biceps', 90],
  ] },
  { title: 'Especialização · Quinta', focus: 'Ombros, panturrilhas e abdômen', exercises: [
    ['Elevação lateral unilateral na polia baixa', 3, 12, 20, 'ombros', 75],
    ['Elevação lateral bilateral na máquina', 2, 12, 20, 'ombros', 75],
    ['Crucifixo inverso na polia cruzada em X', 2, 12, 20, 'deltoide_posterior', 75],
    ['Panturrilha no leg press 45°', 2, 12, 20, 'panturrilhas', 75],
    ['Crunch abdominal ajoelhado na polia alta', 2, 12, 20, 'core', 75],
  ] },
  { title: 'Especialização · Sexta', focus: 'Costas, braços e deltoide posterior', exercises: [
    ['Remada média na polia com triângulo', 3, 8, 12, 'costas', 120],
    ['Puxada alta na máquina com pegada aberta pronada', 3, 8, 12, 'costas', 120],
    ['Remada curvada com barra pronada', 2, 6, 10, 'costas', 150],
    ['Crucifixo inverso na máquina reverse peck deck', 2, 12, 20, 'deltoide_posterior', 75],
    ['Rosca inclinada com dois halteres', 2, 10, 15, 'biceps', 90],
    ['Rosca martelo com halteres', 2, 8, 12, 'biceps', 90],
    ['Tríceps francês acima da cabeça na polia com corda', 2, 10, 15, 'triceps', 90],
  ] },
  { title: 'Especialização · Sábado', focus: 'Pernas completas e abdômen', exercises: [
    ['Leg press 45°', 3, 8, 12, 'quadriceps', 150],
    ['Levantamento terra romeno com barra', 3, 8, 12, 'posterior', 180],
    ['Mesa flexora deitada', 2, 10, 15, 'posterior', 90],
    ['Cadeira extensora unilateral', 2, 12, 15, 'quadriceps', 90],
    ['Panturrilha sentado na máquina', 3, 12, 20, 'panturrilhas', 75],
    ['Crunch abdominal no solo com anilha', 2, 15, 20, 'core', 75],
  ] },
];

export function createSpecializationPlans(now = new Date().toISOString()): WorkoutPlan[] {
  return SPECIALIZATION_DAYS.map((day, dayIndex) => {
    const source = entries[dayIndex];
    const exercises: Exercise[] = source.exercises.map(([name, targetSets, minReps, targetReps, muscleGroup, restSeconds], index) => ({
      id: `${day.planId}-exercise-${index + 1}`,
      name, targetSets, minReps, targetReps, muscleGroup, restSeconds,
      targetRirMin: 2, targetRirMax: 2,
      notes: `Meta: ${minReps}–${targetReps} repetições · Descanso e RIR 2 sugeridos; ajuste conforme necessário.`,
    }));
    return {
      id: day.planId, name: source.title,
      notes: `${source.focus} · ${exercises.reduce((total, item) => total + item.targetSets, 0)} séries · descanso e RIR editáveis`,
      exercises, createdAt: now, updatedAt: now,
    };
  });
}

/** Adds the option once; never changes an existing plan or historical session. */
export function installSpecializationPlans(state: AppState, now = new Date().toISOString()): AppState {
  if (state.specializationPlanVersion === SPECIALIZATION_PLAN_VERSION) return state;
  const missing = createSpecializationPlans(now).filter((plan) => !state.plans.some((existing) => existing.id === plan.id));
  return { ...state, specializationPlanVersion: SPECIALIZATION_PLAN_VERSION,
    plans: [...state.plans, ...missing], updatedAt: now };
}

export function selectTrainingProgram(state: AppState, program: 'full-body' | 'specialization-6x', now = new Date().toISOString()): AppState {
  if (state.activeWorkout) throw new Error('Finalize ou abandone a sessão atual antes de trocar a ficha ativa.');
  if (program === 'specialization-6x' && SPECIALIZATION_DAYS.some((day) => !state.plans.some((plan) => plan.id === day.planId))) {
    throw new Error('Uma das fichas da Especialização 6x não está disponível.');
  }
  if (state.preferences.activeTrainingProgram === program) return state;
  return { ...state, preferences: { ...state.preferences, activeTrainingProgram: program, activeProgramSince: now }, updatedAt: now };
}
