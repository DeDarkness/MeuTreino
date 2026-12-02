import { describe, expect, it } from 'vitest';
import { createSeedState, validateAppState } from './database';
import { createVTaperPlans } from './starterPlans';
import { createSpecializationPlans, installSpecializationPlans, selectTrainingProgram, SPECIALIZATION_DAYS } from './specializationPlans';
import { missedFullBodyPlans } from './workout';
import { weeklyInsights } from './weeklyInsights';

const at = '2026-11-30T12:00:00.000Z';

describe('Especialização 6x', () => {
  it('preserva a ordem e a prescrição exata, com rosca martelo na sexta', () => {
    const plans = createSpecializationPlans(at);
    expect(plans.map((plan) => plan.exercises.reduce((sum, item) => sum + item.targetSets, 0))).toEqual([16, 14, 14, 11, 16, 15]);
    expect(plans.reduce((sum, plan) => sum + plan.exercises.length, 0)).toBe(37);
    expect(plans[4].exercises.map((item) => item.name)).toEqual([
      'Remada média na polia com triângulo', 'Puxada alta na máquina com pegada aberta pronada',
      'Remada curvada com barra pronada', 'Crucifixo inverso na máquina reverse peck deck',
      'Rosca inclinada com dois halteres', 'Rosca martelo com halteres',
      'Tríceps francês acima da cabeça na polia com corda',
    ]);
    expect(plans[4].exercises[5]).toMatchObject({ targetSets: 2, minReps: 8, targetReps: 12 });
    expect(SPECIALIZATION_DAYS.map((day) => day.offset)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('instala sem alterar a ficha atual, histórico, cargas ou segunda instalação', () => {
    const original = createSeedState(at);
    original.plans = createVTaperPlans(74, at);
    original.plans[0].exercises[0].notes = 'Meu ajuste';
    const before = structuredClone(original.plans);
    const installed = installSpecializationPlans(original, at);
    expect(installed.plans.slice(0, 3)).toEqual(before);
    expect(installed.plans).toHaveLength(9);
    expect(installed.history).toBe(original.history);
    expect(installSpecializationPlans(installed, at)).toBe(installed);
    expect(() => validateAppState(installed)).not.toThrow();
  });

  it('troca a ficha ativa sem apagar as duas opções nem somar suas metas', () => {
    const original = installSpecializationPlans(createSeedState(at), at);
    const active = selectTrainingProgram(original, 'specialization-6x', '2026-12-02T12:00:00.000Z');
    expect(active.plans).toBe(original.plans);
    expect(active.preferences.activeTrainingProgram).toBe('specialization-6x');
    expect(weeklyInsights(active.plans, [], new Date(at), active.preferences.activeTrainingProgram).plannedSets).toBe(86);
    expect(weeklyInsights(original.plans, [], new Date(at)).plannedSets).toBe(66);
    const back = selectTrainingProgram(active, 'full-body', '2026-12-03T12:00:00.000Z');
    expect(back.plans).toBe(original.plans);
    expect(back.preferences.activeTrainingProgram).toBe('full-body');
  });

  it('cria pendências somente para a ficha ativa e após sua ativação', () => {
    const original = installSpecializationPlans(createSeedState(at), at);
    const active = selectTrainingProgram(original, 'specialization-6x', '2026-12-02T12:00:00.000Z');
    const missed = missedFullBodyPlans(active, new Date('2026-12-04T12:00:00.000Z'));
    expect(missed.map((plan) => plan.id)).toEqual(['specialization-wednesday', 'specialization-thursday']);
    expect(missed.some((plan) => plan.id.startsWith('plan-full-body-'))).toBe(false);
  });
});
