import { describe, expect, it } from 'vitest';
import { createSeedState, validateAppState } from './database';
import { createVTaperPlans } from './starterPlans';
import { createSpecializationPlans, installSpecializationPlans, selectTrainingProgram, SPECIALIZATION_DAYS } from './specializationPlans';
import { missedFullBodyPlans } from './workout';
import { weeklyInsights } from './weeklyInsights';

const at = '2026-11-30T12:00:00.000Z';

describe('Especialização 6x', () => {
  it('divide superiores e inferiores com 48 h entre sessões do mesmo grupo', () => {
    const plans = createSpecializationPlans(at);
    expect(plans.map((plan) => plan.exercises.reduce((sum, item) => sum + item.targetSets, 0))).toEqual([25, 13, 23, 12, 24, 12]);
    expect(plans.reduce((sum, plan) => sum + plan.exercises.length, 0)).toBe(46);
    expect(plans[4].exercises.map((item) => item.name)).toContain('Crossover na polia alta');
    expect(plans[4].exercises.map((item) => item.name)).toContain('Crucifixo inverso na máquina reverse peck deck');
    expect(plans[3].exercises.map((item) => item.name)).toContain('Levantamento terra romeno com barra');
    expect(plans[0].exercises.find((item) => item.name === 'Remada curvada com barra pronada')?.id).toBe('recesso-4-1');
    expect(plans[4].exercises.find((item) => item.name === 'Crossover na polia alta')?.id).toBe('recesso-3-4');
    expect(new Set(plans.flatMap((plan) => plan.exercises.map((item) => item.id))).size).toBe(46);
    const daysByMuscle = new Map<string, number[]>();
    plans.forEach((plan, day) => plan.exercises.forEach((item) => {
      const group = item.muscleGroup === 'deltoide_posterior' ? 'ombros' : item.muscleGroup!;
      const days = daysByMuscle.get(group) ?? [];
      if (!days.includes(day)) days.push(day);
      daysByMuscle.set(group, days);
    }));
    for (const days of daysByMuscle.values()) {
      expect(days.every((day, index) => days.length === 1 || (days[(index + 1) % days.length] + 7 - day) % 7 >= 2)).toBe(true);
    }
    expect(plans.flatMap((plan) => plan.exercises).reduce((sum, item) => sum + item.targetSets, 0)).toBe(109);
    expect(plans.flatMap((plan) => plan.exercises).filter((item) => item.notes?.includes('Omitir nas primeiras 2 semanas')).length).toBe(5);
    const adaptationSets = plans.flatMap((plan) => plan.exercises).reduce((sum, item) => {
      if (item.notes?.includes('Omitir nas primeiras 2 semanas')) return sum;
      return sum + item.targetSets - (item.muscleGroup === 'panturrilhas' || item.name === 'Crunch abdominal ajoelhado na polia alta' ? 1 : 0);
    }, 0);
    expect(adaptationSets).toBe(95);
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
    expect(weeklyInsights(active.plans, [], new Date(at), active.preferences.activeTrainingProgram).plannedSets).toBe(109);
    expect(weeklyInsights(original.plans, [], new Date(at)).plannedSets).toBe(66);
    const back = selectTrainingProgram(active, 'full-body', '2026-12-03T12:00:00.000Z');
    expect(back.plans).toBe(original.plans);
    expect(back.preferences.activeTrainingProgram).toBe('full-body');
  });

  it('arquiva a ficha 6x anterior e preserva histórico e edições pessoais', () => {
    const old = installSpecializationPlans(createSeedState(at), at);
    old.specializationPlanVersion = 2;
    old.plans.find((plan) => plan.id === 'specialization-monday')!.exercises[0].notes = 'Carga pessoal';
    const history = old.history;
    const upgraded = installSpecializationPlans(old, '2026-12-03T12:00:00.000Z');
    expect(upgraded.plans.find((plan) => plan.id === 'specialization-monday')?.exercises).toHaveLength(11);
    expect(upgraded.plans.find((plan) => plan.name.endsWith('(versão anterior)'))?.exercises[0].notes).toBe('Carga pessoal');
    expect(upgraded.history).toBe(history);
    expect(() => validateAppState(upgraded)).not.toThrow();
  });

  it('cria pendências somente para a ficha ativa e após sua ativação', () => {
    const original = installSpecializationPlans(createSeedState(at), at);
    const active = selectTrainingProgram(original, 'specialization-6x', '2026-12-02T12:00:00.000Z');
    const missed = missedFullBodyPlans(active, new Date('2026-12-04T12:00:00.000Z'));
    expect(missed.map((plan) => plan.id)).toEqual(['specialization-wednesday', 'specialization-thursday']);
    expect(missed.some((plan) => plan.id.startsWith('plan-full-body-'))).toBe(false);
  });
});
