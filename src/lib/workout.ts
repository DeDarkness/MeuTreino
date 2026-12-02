import type {
  ActiveWorkout,
  ActiveWorkoutExercise,
  ActiveWorkoutSet,
  AppState,
  Exercise,
  WorkoutHistory,
  WorkoutPlan,
  RecoveryItem,
  RecoverySelection,
} from '../types';
import { chooseRecoveryItems, hasWeeklyPlanRecord, isAutomaticMissFor, localWeekKey, MAX_SAVED_RECOVERY_ITEMS, savedRecoverySets, settleRecoveryItems } from './recovery';
import { activeProgramDays } from './specializationPlans';

export type ExerciseInput = Omit<Exercise, 'id'> & { id?: string };

export interface WorkoutPlanInput {
  id?: string;
  name: string;
  notes?: string;
  exercises: ExerciseInput[];
}

export type ActiveSetPatch = Partial<Pick<ActiveWorkoutSet, 'reps' | 'weight' | 'rir'>>;

/** Editing a completed set must not announce it as the next set after rest. */
export function getRestTarget(workout: ActiveWorkout) {
  const selected = workout.exercises[workout.currentExerciseIndex];
  const selectedSet = selected?.sets[workout.currentSetIndex];
  if (selected && !selected.skipped && selectedSet && !selectedSet.completed) return { exercise: selected, set: selectedSet };
  for (let offset = 0; offset < workout.exercises.length; offset += 1) {
    const exercise = workout.exercises[(workout.currentExerciseIndex + offset) % workout.exercises.length];
    const set = !exercise.skipped ? exercise.sets.find((candidate) => !candidate.completed) : undefined;
    if (set) return { exercise, set };
  }
  return null;
}

export function createWorkoutId(prefix: string): string {
  const uuid = globalThis.crypto?.randomUUID?.();
  if (uuid) return `${prefix}-${uuid}`;
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function saveWorkoutPlan(
  state: AppState,
  input: WorkoutPlanInput,
  now = new Date().toISOString(),
): { state: AppState; plan: WorkoutPlan } {
  const name = input.name.trim();
  if (!name) throw new Error('Informe o nome do treino.');
  if (input.exercises.length === 0) throw new Error('Adicione pelo menos um exercício.');

  const current = input.id ? state.plans.find((plan) => plan.id === input.id) : undefined;
  const plan: WorkoutPlan = {
    id: current?.id ?? createWorkoutId('plan'),
    name,
    exercises: input.exercises.map((exercise) => {
      const exerciseName = exercise.name.trim();
      if (!exerciseName) throw new Error('Todo exercício precisa de um nome.');
      return {
        ...exercise,
        id: exercise.id ?? createWorkoutId('exercise'),
        name: exerciseName,
      };
    }),
    createdAt: current?.createdAt ?? now,
    updatedAt: now,
    ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
  };

  const plans = current
    ? state.plans.map((item) => item.id === current.id ? plan : item)
    : [...state.plans, plan];
  return { state: { ...state, plans, updatedAt: now }, plan };
}

export function duplicateWorkoutPlan(
  state: AppState,
  planId: string,
  now = new Date().toISOString(),
): { state: AppState; plan: WorkoutPlan } {
  const source = state.plans.find((plan) => plan.id === planId);
  if (!source) throw new Error('Treino não encontrado.');

  const plan: WorkoutPlan = {
    ...source,
    id: createWorkoutId('plan'),
    name: `${source.name} (cópia)`,
    exercises: source.exercises.map((exercise) => ({
      ...exercise,
      id: createWorkoutId('exercise'),
    })),
    createdAt: now,
    updatedAt: now,
  };
  return {
    state: { ...state, plans: [...state.plans, plan], updatedAt: now },
    plan,
  };
}

function lastRecordedSets(state: AppState, exercise: Exercise) {
  const recorded = new Map<number, WorkoutHistory['exercises'][number]['sets'][number]>();
  const normalizedName = exercise.name.trim().toLocaleLowerCase('pt-BR');
  const workouts = [...state.history]
    .sort((left, right) => Date.parse(right.finishedAt) - Date.parse(left.finishedAt));

  for (const workout of workouts) {
    const match = workout.exercises.find((candidate) =>
      candidate.exerciseId === exercise.id ||
      candidate.exerciseName.trim().toLocaleLowerCase('pt-BR') === normalizedName);
    if (!match) continue;
    for (const set of match.sets) {
      if (!recorded.has(set.setNumber)) recorded.set(set.setNumber, set);
    }
    if (recorded.size >= exercise.targetSets) break;
  }

  return recorded;
}

export function startWorkoutFromPlan(
  state: AppState,
  planId: string,
  now = new Date().toISOString(),
): { state: AppState; workout: ActiveWorkout } {
  if (state.activeWorkout) throw new Error('Já existe uma sessão em andamento.');
  const plan = state.plans.find((item) => item.id === planId);
  if (!plan) throw new Error('Treino não encontrado.');

  const workout: ActiveWorkout = {
    id: createWorkoutId('workout'),
    planId: plan.id,
    planName: plan.name,
    trainingMode: 'complete',
    startedAt: now,
    updatedAt: now,
    currentExerciseIndex: 0,
    currentSetIndex: 0,
    restStartedAt: null,
    restEndsAt: null,
    restDurationSeconds: null,
    exercises: plan.exercises.map((exercise) => {
      const previousSets = lastRecordedSets(state, exercise);
      return {
        exerciseId: exercise.id,
        exerciseName: exercise.name,
        ...(exercise.minReps !== undefined ? { minReps: exercise.minReps } : {}),
        ...(exercise.targetRirMin !== undefined ? { targetRirMin: exercise.targetRirMin } : {}),
        ...(exercise.targetRirMax !== undefined ? { targetRirMax: exercise.targetRirMax } : {}),
        ...(exercise.muscleGroup !== undefined ? { muscleGroup: exercise.muscleGroup } : {}),
        ...(exercise.loadIncrementKg !== undefined ? { loadIncrementKg: exercise.loadIncrementKg } : {}),
        restSeconds: exercise.restSeconds,
        ...(exercise.notes ? { notes: exercise.notes } : {}),
        ...(exercise.supersetGroup ? { supersetGroup: exercise.supersetGroup } : {}),
        sets: Array.from({ length: exercise.targetSets }, (_, index) => {
          const setNumber = index + 1;
          const previous = previousSets.get(setNumber);
          return {
            id: createWorkoutId('set'),
            setNumber,
            targetReps: exercise.targetReps,
            reps: previous?.reps ?? exercise.targetReps,
            weight: previous?.weight ?? null,
            completed: false,
            completedAt: null,
            rir: null,
          };
        }),
      };
    }),
  };
  return { state: { ...state, activeWorkout: workout, updatedAt: now }, workout };
}

export function updateActiveSet(
  state: AppState,
  exerciseId: string,
  setId: string,
  patch: ActiveSetPatch,
  now = new Date().toISOString(),
): AppState {
  if (!state.activeWorkout) throw new Error('Nenhum treino está em andamento.');
  if (patch.reps !== undefined && (!Number.isInteger(patch.reps) || patch.reps < 0)) {
    throw new Error('Repetições devem ser um inteiro não negativo.');
  }
  if (patch.weight !== undefined && patch.weight !== null &&
      (!Number.isFinite(patch.weight) || patch.weight < 0)) {
    throw new Error('A carga deve ser um número não negativo.');
  }
  if (patch.rir !== undefined && patch.rir !== null &&
      (!Number.isInteger(patch.rir) || patch.rir < 0 || patch.rir > 4)) {
    throw new Error('O RIR deve estar entre 0 e 4.');
  }

  let found = false;
  const exercises = state.activeWorkout.exercises.map((exercise) => {
    if (exercise.exerciseId !== exerciseId) return exercise;
    return {
      ...exercise,
      sets: exercise.sets.map((set) => {
        if (set.id !== setId) return set;
        found = true;
        return { ...set, ...patch };
      }),
    };
  });
  if (!found) throw new Error('Série não encontrada.');

  return {
    ...state,
    activeWorkout: { ...state.activeWorkout, exercises, updatedAt: now },
    updatedAt: now,
  };
}

export function selectActiveSet(
  state: AppState,
  exerciseId: string,
  setId: string,
  now = new Date().toISOString(),
): AppState {
  const workout = state.activeWorkout;
  if (!workout) throw new Error('Nenhum treino está em andamento.');
  const exerciseIndex = workout.exercises.findIndex((exercise) => exercise.exerciseId === exerciseId);
  const setIndex = exerciseIndex >= 0
    ? workout.exercises[exerciseIndex].sets.findIndex((set) => set.id === setId)
    : -1;
  if (exerciseIndex < 0 || setIndex < 0) throw new Error('Série não encontrada.');

  return {
    ...state,
    activeWorkout: {
      ...workout,
      currentExerciseIndex: exerciseIndex,
      currentSetIndex: setIndex,
      updatedAt: now,
    },
    updatedAt: now,
  };
}

function findNextPending(workout: ActiveWorkout, afterExercise: number, afterSet: number) {
  const currentExercise = workout.exercises[afterExercise];
  const group = currentExercise?.supersetGroup;
  if (group && !currentExercise.skipped) {
    const groupedTasks = Array.from(
      { length: Math.max(...workout.exercises.filter((exercise) => exercise.supersetGroup === group && !exercise.skipped).map((exercise) => exercise.sets.length), 0) },
      (_, round) => workout.exercises.flatMap((exercise, exerciseIndex) =>
        exercise.supersetGroup === group && !exercise.skipped && exercise.sets[round]
          ? [{ exerciseIndex, setIndex: round }]
          : []),
    ).flat();
    const currentTask = groupedTasks.findIndex((task) => task.exerciseIndex === afterExercise && task.setIndex === afterSet);
    for (let offset = 1; offset <= groupedTasks.length; offset += 1) {
      const candidate = groupedTasks[(Math.max(currentTask, -1) + offset) % groupedTasks.length];
      if (candidate && !workout.exercises[candidate.exerciseIndex].sets[candidate.setIndex].completed) return candidate;
    }
  }

  for (let exerciseIndex = afterExercise; exerciseIndex < workout.exercises.length; exerciseIndex += 1) {
    if (workout.exercises[exerciseIndex].skipped) continue;
    const startSet = exerciseIndex === afterExercise ? afterSet + 1 : 0;
    for (let setIndex = startSet; setIndex < workout.exercises[exerciseIndex].sets.length; setIndex += 1) {
      if (!workout.exercises[exerciseIndex].sets[setIndex].completed) {
        return { exerciseIndex, setIndex };
      }
    }
  }
  for (let exerciseIndex = 0; exerciseIndex <= afterExercise; exerciseIndex += 1) {
    if (workout.exercises[exerciseIndex].skipped) continue;
    const endSet = exerciseIndex === afterExercise ? afterSet : workout.exercises[exerciseIndex].sets.length;
    for (let setIndex = 0; setIndex < endSet; setIndex += 1) {
      if (!workout.exercises[exerciseIndex].sets[setIndex].completed) {
        return { exerciseIndex, setIndex };
      }
    }
  }
  return null;
}

function findFirstPendingFrom(workout: ActiveWorkout, startExercise: number) {
  for (let offset = 0; offset < workout.exercises.length; offset += 1) {
    const exerciseIndex = (startExercise + offset) % workout.exercises.length;
    const exercise = workout.exercises[exerciseIndex];
    if (exercise.skipped) continue;
    const setIndex = exercise.sets.findIndex((set) => !set.completed);
    if (setIndex >= 0) return { exerciseIndex, setIndex };
  }
  return null;
}

export function completeActiveSet(
  state: AppState,
  exerciseId: string,
  setId: string,
  nowDate = new Date(),
): AppState {
  const workout = state.activeWorkout;
  if (!workout) throw new Error('Nenhum treino está em andamento.');
  const exerciseIndex = workout.exercises.findIndex((exercise) => exercise.exerciseId === exerciseId);
  const setIndex = exerciseIndex >= 0
    ? workout.exercises[exerciseIndex].sets.findIndex((set) => set.id === setId)
    : -1;
  if (exerciseIndex < 0 || setIndex < 0) throw new Error('Série não encontrada.');

  if (workout.exercises[exerciseIndex].sets[setIndex].completed) return state;
  if (workout.exercises[exerciseIndex].skipped) throw new Error('Reative o exercício antes de concluir a série.');

  if (workout.exercises[exerciseIndex].sets[setIndex].reps < 1) throw new Error('Informe pelo menos uma repetição antes de concluir a série, ou pule o exercício.');
  const now = nowDate.toISOString();
  const exercises = workout.exercises.map((exercise, index) => index !== exerciseIndex
    ? exercise
    : {
        ...exercise,
        sets: exercise.sets.map((set, indexInExercise) => indexInExercise !== setIndex
          ? set
          : { ...set, completed: true, completedAt: now }),
      });
  const updatedWorkout: ActiveWorkout = { ...workout, exercises, updatedAt: now };
  const next = findNextPending(updatedWorkout, exerciseIndex, setIndex);
  const completedExercise = updatedWorkout.exercises[exerciseIndex];
  const nextExercise = next ? updatedWorkout.exercises[next.exerciseIndex] : null;
  const continuesSupersetRound = Boolean(
    completedExercise.supersetGroup
    && completedExercise.supersetGroup === nextExercise?.supersetGroup
    && next?.setIndex === setIndex,
  );
  const restSeconds = continuesSupersetRound ? 0 : completedExercise.restSeconds;

  return {
    ...state,
    activeWorkout: {
      ...updatedWorkout,
      currentExerciseIndex: next?.exerciseIndex ?? exerciseIndex,
      currentSetIndex: next?.setIndex ?? setIndex,
      restStartedAt: next && restSeconds > 0 ? now : null,
      restEndsAt: next && restSeconds > 0
        ? new Date(nowDate.getTime() + restSeconds * 1000).toISOString()
        : null,
      restDurationSeconds: next && restSeconds > 0 ? restSeconds : null,
    },
    updatedAt: now,
  };
}

export function logActiveSet(state: AppState, exerciseId: string, setId: string, patch: ActiveSetPatch, now = new Date()) {
  const set = state.activeWorkout?.exercises.find((exercise) => exercise.exerciseId === exerciseId)?.sets.find((item) => item.id === setId);
  if (set?.completed) return state;
  return completeActiveSet(updateActiveSet(state, exerciseId, setId, patch, now.toISOString()), exerciseId, setId, now);
}

export function uncompleteActiveSet(
  state: AppState,
  exerciseId: string,
  setId: string,
  now = new Date().toISOString(),
): AppState {
  const workout = state.activeWorkout;
  if (!workout) throw new Error('Nenhum treino está em andamento.');
  const exerciseIndex = workout.exercises.findIndex((exercise) => exercise.exerciseId === exerciseId);
  const setIndex = exerciseIndex >= 0
    ? workout.exercises[exerciseIndex].sets.findIndex((set) => set.id === setId)
    : -1;
  if (exerciseIndex < 0 || setIndex < 0) throw new Error('Série não encontrada.');

  const exercises = workout.exercises.map((exercise, index) => index !== exerciseIndex
    ? exercise
    : {
        ...exercise,
        skipped: false,
        sets: exercise.sets.map((set, indexInExercise) => indexInExercise === setIndex
          ? { ...set, completed: false, completedAt: null }
          : set),
      });
  return {
    ...state,
    activeWorkout: {
      ...workout,
      exercises,
      currentExerciseIndex: exerciseIndex,
      currentSetIndex: setIndex,
      updatedAt: now,
    },
    updatedAt: now,
  };
}

export function moveActiveExercise(
  state: AppState,
  exerciseId: string,
  direction: -1 | 1,
  now = new Date().toISOString(),
): AppState {
  const workout = state.activeWorkout;
  if (!workout) throw new Error('Nenhum treino está em andamento.');
  const source = workout.exercises.findIndex((exercise) => exercise.exerciseId === exerciseId);
  const destination = source + direction;
  if (source < 0) throw new Error('Exercício não encontrado.');
  if (destination < 0 || destination >= workout.exercises.length) return state;
  const currentExerciseId = workout.exercises[workout.currentExerciseIndex].exerciseId;
  const currentSetId = workout.exercises[workout.currentExerciseIndex].sets[workout.currentSetIndex].id;
  const exercises = [...workout.exercises];
  [exercises[source], exercises[destination]] = [exercises[destination], exercises[source]];
  const currentExerciseIndex = exercises.findIndex((exercise) => exercise.exerciseId === currentExerciseId);
  const currentSetIndex = exercises[currentExerciseIndex].sets.findIndex((set) => set.id === currentSetId);
  return {
    ...state,
    activeWorkout: { ...workout, exercises, currentExerciseIndex, currentSetIndex, updatedAt: now },
    updatedAt: now,
  };
}

export function deferActiveExercise(
  state: AppState,
  exerciseId: string,
  now = new Date().toISOString(),
): AppState {
  const workout = state.activeWorkout;
  if (!workout) throw new Error('Nenhum treino está em andamento.');
  const source = workout.exercises.findIndex((exercise) => exercise.exerciseId === exerciseId);
  if (source < 0) throw new Error('Exercício não encontrado.');
  if (source === workout.exercises.length - 1) return state;
  const exercises = [...workout.exercises];
  const [deferred] = exercises.splice(source, 1);
  exercises.push(deferred);
  const reordered = { ...workout, exercises };
  const next = findFirstPendingFrom(reordered, source);
  return {
    ...state,
    activeWorkout: {
      ...reordered,
      currentExerciseIndex: next?.exerciseIndex ?? exercises.length - 1,
      currentSetIndex: next?.setIndex ?? 0,
      updatedAt: now,
    },
    updatedAt: now,
  };
}

export function toggleSkipActiveExercise(
  state: AppState,
  exerciseId: string,
  now = new Date().toISOString(),
): AppState {
  const workout = state.activeWorkout;
  if (!workout) throw new Error('Nenhum treino está em andamento.');
  const exerciseIndex = workout.exercises.findIndex((exercise) => exercise.exerciseId === exerciseId);
  if (exerciseIndex < 0) throw new Error('Exercício não encontrado.');
  const exercise = workout.exercises[exerciseIndex];
  const skipping = !exercise.skipped;
  if (skipping && exercise.sets.some((set) => set.completed)) {
    throw new Error('Use “Fazer depois” em exercícios que já têm séries concluídas.');
  }
  const exercises = workout.exercises.map((item, index) => index === exerciseIndex ? { ...item, skipped: skipping } : item);
  const updated = { ...workout, exercises };
  const next = skipping ? findNextPending(updated, exerciseIndex, -1) : null;
  return {
    ...state,
    activeWorkout: {
      ...updated,
      currentExerciseIndex: next?.exerciseIndex ?? workout.currentExerciseIndex,
      currentSetIndex: next?.setIndex ?? workout.currentSetIndex,
      updatedAt: now,
    },
    updatedAt: now,
  };
}

export function updateActiveWorkoutNotes(
  state: AppState,
  notes: string,
  now = new Date().toISOString(),
): AppState {
  if (!state.activeWorkout) throw new Error('Nenhum treino está em andamento.');
  return {
    ...state,
    activeWorkout: { ...state.activeWorkout, notes: notes.slice(0, 1000), updatedAt: now },
    updatedAt: now,
  };
}

export function addRestTime(state: AppState, seconds = 15, nowDate = new Date()): AppState {
  const workout = state.activeWorkout;
  if (!workout?.restEndsAt) return state;
  if (!Number.isInteger(seconds) || seconds <= 0) throw new Error('O acréscimo deve ser positivo.');
  const now = nowDate.toISOString();
  const currentEnd = Date.parse(workout.restEndsAt);
  const base = Number.isFinite(currentEnd) ? Math.max(currentEnd, nowDate.getTime()) : nowDate.getTime();
  return {
    ...state,
    activeWorkout: {
      ...workout,
      restEndsAt: new Date(base + seconds * 1000).toISOString(),
      restDurationSeconds: (workout.restDurationSeconds ?? 0) + seconds,
      updatedAt: now,
    },
    updatedAt: now,
  };
}

export function clearExpiredRest(state: AppState, workoutId: string, deadline: string, now = Date.now()): AppState {
  const workout = state.activeWorkout;
  if (workout?.id !== workoutId || workout.restEndsAt !== deadline || !(Date.parse(deadline) <= now)) return state;
  return skipRest(state, new Date(now).toISOString());
}

export function skipRest(state: AppState, now = new Date().toISOString()): AppState {
  if (!state.activeWorkout) return state;
  return {
    ...state,
    activeWorkout: {
      ...state.activeWorkout,
      restStartedAt: null,
      restEndsAt: null,
      restDurationSeconds: null,
      updatedAt: now,
    },
    updatedAt: now,
  };
}

export interface WorkoutFinishResult {
  history: WorkoutHistory;
  recovery: { week: string; sets: number } | null;
}

export function finishActiveWorkout(
  state: AppState,
  nowDate = new Date(),
): { state: AppState } & WorkoutFinishResult {
  const workout = state.activeWorkout;
  if (!workout) throw new Error('Nenhum treino está em andamento.');
  const finishedAt = nowDate.toISOString();
  const startedAtMs = Date.parse(workout.startedAt);
  const history: WorkoutHistory = {
    id: createWorkoutId('history'),
    planId: workout.planId,
    planName: workout.planName,
    ...(workout.trainingMode ? { trainingMode: workout.trainingMode } : {}),
    ...(workout.recoveryWeekStart ? {
      recoveryWeekStart: workout.recoveryWeekStart,
      recoverySourcePlanIds: [...new Set((state.recoveryItems ?? []).filter((item) => workout.recoveryItemIds?.includes(item.id)).flatMap((item) => item.sourcePlanId ? [item.sourcePlanId] : []))],
    } : {}),
    startedAt: workout.startedAt,
    finishedAt,
    durationSeconds: Number.isFinite(startedAtMs)
      ? Math.max(0, Math.round((nowDate.getTime() - startedAtMs) / 1000))
      : 0,
    plannedSetCount: workout.exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0),
    exercises: workout.exercises
      .map((exercise) => ({
        exerciseId: exercise.sourceExerciseId ?? exercise.exerciseId,
        exerciseName: exercise.exerciseName,
        restSeconds: exercise.restSeconds,
        ...(exercise.muscleGroup ? { muscleGroup: exercise.muscleGroup } : {}),
        sets: exercise.sets
          .filter((set) => set.completed)
          .map((set) => ({
            id: set.id,
            setNumber: set.setNumber,
            reps: set.reps,
            weight: set.weight,
            completedAt: set.completedAt ?? finishedAt,
            ...(set.rir !== undefined ? { rir: set.rir } : {}),
          })),
      }))
      .filter((exercise) => exercise.sets.length > 0),
    ...(workout.notes?.trim() ? { notes: workout.notes.trim() } : {}),
  };
  if (workout.recoveryItemIds) {
    const grouped = new Map<string, WorkoutHistory['exercises'][number]>();
    for (const exercise of history.exercises) {
      const key = `${exercise.exerciseId}::${exercise.exerciseName}::${exercise.muscleGroup ?? ''}`;
      const previous = grouped.get(key);
      if (previous) {
        previous.sets.push(...exercise.sets);
        if (previous.restSeconds !== exercise.restSeconds) delete previous.restSeconds;
      }
      else grouped.set(key, exercise);
    }
    // Preserve original set numbers so the next normal session can restore loads by set.
    history.exercises = [...grouped.values()];
  }
  // Recovery items stay reserved in the queue until this whole state is durably saved.
  const week = workout.recoveryWeekStart ?? localWeekKey(new Date(workout.startedAt));
  const queue = state.recoveryItems ?? [];
  const recoveryItems = workout.recoveryItemIds
    ? settleRecoveryItems(state, workout)
    : queue.some((item) => isAutomaticMissFor(item, workout.planId, week))
      ? settleLateFullBody(queue, history, week)
      : [...queue, ...pendingItemsFromWorkout(workout, finishedAt)];
  if (recoveryItems.length > MAX_SAVED_RECOVERY_ITEMS) throw new Error('A fila está cheia. Seu treino continua aberto: no Início, descarte pendências antigas não reservadas e tente encerrar novamente.');
  const currentWeek = localWeekKey(nowDate);
  const ledger = (state.queuedMissedPlans ?? []).filter((key) => key.startsWith(`${currentWeek}::`) || key.startsWith(`${week}::`));
  if (!workout.recoveryItemIds && workout.planId) ledger.push(`${week}::${workout.planId}`);
  const pendingSets = savedRecoverySets(recoveryItems.filter((item) => item.weekStart === week));
  return {
    state: {
      ...state,
      activeWorkout: null,
      recoveryItems,
      queuedMissedPlans: [...new Set(ledger)],
      history: history.exercises.length ? [history, ...state.history] : state.history,
      updatedAt: finishedAt,
    },
    history,
    recovery: pendingSets ? { week, sets: pendingSets } : null,
  };
}

/** A late regular session pays down its automatic absence, without duplicating the queue. */
function settleLateFullBody(queue: RecoveryItem[], history: WorkoutHistory, week: string): RecoveryItem[] {
  const completed = new Map(history.exercises.map((exercise) => [exercise.exerciseId, new Set(exercise.sets.map((set) => set.setNumber))]));
  return queue.flatMap((item) => {
    if (!isAutomaticMissFor(item, history.planId, week)) return [item];
    const sets = item.exercise.sets.filter((set) => !completed.get(item.exercise.exerciseId)?.has(set.setNumber));
    return sets.length ? [{ ...item, exercise: { ...item.exercise, sets } }] : [];
  });
}

function pendingItemsFromWorkout(workout: ActiveWorkout, savedAt: string): RecoveryItem[] {
  return workout.exercises.flatMap((exercise) => {
    const sets = exercise.sets.filter((set) => !set.completed).map((set) => ({ ...set, completed: false, completedAt: null }));
    if (!sets.length) return [];
    return [{ id: createWorkoutId('pending'), sourceWorkoutId: workout.id,
      ...(workout.planId ? { sourcePlanId: workout.planId } : {}),
      sourcePlanName: workout.planName, weekStart: localWeekKey(new Date(workout.startedAt)), savedAt,
      exercise: { ...exercise, skipped: false, sets },
    }];
  });
}

export function startRecoveryWorkout(state: AppState, selections: RecoverySelection[], now = new Date().toISOString()): { state: AppState; workout: ActiveWorkout } {
  const chosen = chooseRecoveryItems(state, selections);
  const exercises: ActiveWorkoutExercise[] = chosen.map(({ item, sets }) => ({
    ...item.exercise,
    sourceExerciseId: item.exercise.exerciseId,
    exerciseId: createWorkoutId('recovery-exercise'),
    skipped: false,
    supersetGroup: undefined,
    sets: sets.map((set) => ({ ...set, id: createWorkoutId('set'), recoveryItemId: item.id, recoverySetId: set.id, completed: false, completedAt: null })),
  }));
  const workout: ActiveWorkout = {
    id: createWorkoutId('recovery'), planId: null, planName: 'Dia D · Reposição',
    startedAt: now, updatedAt: now, currentExerciseIndex: 0, currentSetIndex: 0,
    restStartedAt: null, restEndsAt: null, restDurationSeconds: null,
    recoveryItemIds: chosen.map(({ item }) => item.id), recoveryWeekStart: chosen[0].item.weekStart, exercises,
  };
  return { state: { ...state, activeWorkout: workout, updatedAt: now }, workout };
}

export function queueMissedWorkoutPlan(state: AppState, planId: string, now = new Date().toISOString()): AppState {
  if (state.activeWorkout) throw new Error('Encerre a sessão atual antes de registrar uma ficha não realizada.');
  const week = localWeekKey(new Date(now));
  const key = `${week}::${planId}`;
  if (hasWeeklyPlanRecord(state, planId, week)) {
    throw new Error('Esta ficha já foi registrada ou tem pendências nesta semana.');
  }
  const pending = pendingItemsFromWorkout(startWorkoutFromPlan(state, planId, now).workout, now);
  if ((state.recoveryItems?.length ?? 0) + pending.length > MAX_SAVED_RECOVERY_ITEMS) throw new Error('Revise pendências antigas antes de adicionar esta ficha.');
  return { ...state, recoveryItems: [...(state.recoveryItems ?? []), ...pending],
    queuedMissedPlans: [...new Set([...(state.queuedMissedPlans ?? []).filter((entry) => entry.startsWith(`${week}::`)), key])], updatedAt: now,
  };
}

export function missedFullBodyPlans(state: AppState, now: Date): WorkoutPlan[] {
  if (state.activeWorkout) return [];
  const week = localWeekKey(now);
  const monday = new Date(`${week}T00:00:00`);
  return activeProgramDays(state.preferences.activeTrainingProgram).flatMap(({ planId, offset }) => {
    const plan = state.plans.find((candidate) => candidate.id === planId);
    const deadline = new Date(monday);
    deadline.setDate(deadline.getDate() + offset + 1);
    return plan?.exercises.length && now >= deadline && Date.parse(plan.createdAt) < deadline.getTime()
      && (!state.preferences.activeProgramSince || Date.parse(state.preferences.activeProgramSince) < deadline.getTime())
      && !hasWeeklyPlanRecord(state, planId, week) ? [plan] : [];
  });
}

/** Reconcile the current week only. History and prior weeks are never synthesized. */
export function queueAutomaticFullBodyMisses(state: AppState, now = new Date()): AppState {
  const plans = missedFullBodyPlans(state, now);
  if (!plans.length) return state;
  const iso = now.toISOString();
  const week = localWeekKey(now);
  const queue = [...(state.recoveryItems ?? [])];
  const ledger = (state.queuedMissedPlans ?? []).filter((key) => key.startsWith(`${week}::`));
  let added = false;
  for (const plan of plans) {
    if (queue.length + plan.exercises.length > MAX_SAVED_RECOVERY_ITEMS) continue;
    const pending = pendingItemsFromWorkout(startWorkoutFromPlan(state, plan.id, iso).workout, iso);
    queue.push(...pending.map((item): RecoveryItem => ({ ...item, automaticMiss: true })));
    ledger.push(`${week}::${plan.id}`);
    added = true;
  }
  return added ? { ...state, recoveryItems: queue, queuedMissedPlans: ledger, updatedAt: iso } : state;
}
