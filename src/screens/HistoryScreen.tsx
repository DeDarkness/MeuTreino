import {
  Award,
  CalendarDays,
  ChevronDown,
  Clock3,
  Dumbbell,
  LineChart,
  Repeat2,
  RotateCcw,
  Sparkles,
  Trash2,
  TrendingUp,
  Trophy,
  Zap,
  Search,
  ListChecks,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { formatDate, formatDuration, formatWeight } from '../lib/format';
import { buildExerciseProgress, getLoadSuggestion, type ExerciseProgress } from '../lib/progress';
import { searchText } from '../lib/weeklyInsights';
import { localWeekKey, recoveryWeekLabel } from '../lib/recovery';
import { HistoryPdfActions } from '../components/HistoryPdfActions';
import { HistoryComparison } from '../components/HistoryComparison';
import { fullBodyDay } from '../lib/historyComparison';
import { FULL_BODY_DAYS } from '../lib/starterPlans';
import { TrainingTimeline } from '../components/TrainingTimeline';
import { TrainingCycle } from '../components/TrainingCycle';
import type { AppState, WeightUnit, WorkoutHistory, WorkoutPlan } from '../types';
import './history-export.css';

type HistoryScreenProps = {
  history: WorkoutHistory[];
  plans: WorkoutPlan[];
  activeTrainingProgram?: AppState['preferences']['activeTrainingProgram'];
  weightUnit: WeightUnit;
  onDelete: (id: string) => void;
  calendarWeek?: string;
  cycle?: AppState['trainingCycle'];
  onCycleChange?: (cycle: AppState['trainingCycle']) => Promise<void>;
};

export function HistoryScreen({ history, plans, activeTrainingProgram, weightUnit, onDelete, calendarWeek = localWeekKey(), cycle, onCycleChange }: HistoryScreenProps) {
  const [view, setView] = useState<'progress' | 'history'>('history');
  const [selectedExerciseKey, setSelectedExerciseKey] = useState('');
  const progress = useMemo(() => buildExerciseProgress(history), [history]);
  const selectedProgress = progress.find((item) => item.key === selectedExerciseKey) ?? progress[0] ?? null;
  const suggestions = useMemo(
    () => plans.filter((plan) => !plan.id.startsWith('plan-arquivo-')).flatMap((plan) => plan.exercises.map((exercise) => {
      const suggestion = getLoadSuggestion(history, exercise, weightUnit);
      return suggestion ? { planName: plan.name, exercise, suggestion } : null;
    })).filter((item): item is NonNullable<typeof item> => item !== null),
    [history, plans, weightUnit],
  );
  const totalSets = history.reduce(
    (total, item) => total + item.exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0),
    0,
  );
  const totalReps = history.reduce(
    (total, item) => total + item.exercises.reduce(
      (sum, exercise) => sum + exercise.sets.reduce((reps, set) => reps + set.reps, 0),
      0,
    ),
    0,
  );
  const totalSeconds = history.reduce((total, item) => total + item.durationSeconds, 0);

  return (
    <section className="screen evolution-screen" aria-labelledby="history-title">
      <header className="screen-heading">
        <div>
          <p className="eyebrow">Seus resultados</p>
          <h1 id="history-title"><TrendingUp className="evolution-heading-icon" aria-hidden="true" /> Evolução</h1>
          <p>Acompanhe sua força e saiba quando aumentar a carga.</p>
        </div>
      </header>

      <div className="evolution-tabs" role="tablist" aria-label="Evolução e histórico">
        <button
          className={view === 'progress' ? 'is-active' : ''}
          type="button"
          role="tab"
          aria-selected={view === 'progress'}
          onClick={() => setView('progress')}
        >
          <LineChart aria-hidden="true" size={18} /> Evolução
        </button>
        <button
          className={view === 'history' ? 'is-active' : ''}
          type="button"
          role="tab"
          aria-selected={view === 'history'}
          onClick={() => setView('history')}
        >
          <CalendarDays aria-hidden="true" size={18} /> Histórico
        </button>
      </div>

      {view === 'progress' ? <>
        <TrainingTimeline history={history} plans={plans} week={calendarWeek} unit={weightUnit} activeTrainingProgram={activeTrainingProgram} />
        {onCycleChange ? <TrainingCycle key={cycle?.startWeek ?? calendarWeek} cycle={cycle} week={calendarWeek} onChange={onCycleChange} /> : null}
      </> : null}
      {history.length ? (
        view === 'progress' ? (
          <>
            <div className="summary-grid">
              <Summary icon={<Dumbbell />} value={String(history.length)} label="registros" />
              <Summary icon={<Clock3 />} value={formatDuration(totalSeconds)} label="tempo total" />
              <Summary icon={<Repeat2 />} value={String(totalSets)} label="séries" />
              <Summary icon={<RotateCcw />} value={String(totalReps)} label="repetições" />
            </div>

            <TrainingCalendar history={history} />

            {selectedProgress ? (
              <ExerciseEvolution
                progress={progress}
                selected={selectedProgress}
                weightUnit={weightUnit}
                onSelect={setSelectedExerciseKey}
              />
            ) : null}

            <section className="load-suggestions" aria-labelledby="load-suggestions-title">
              <div className="section-label-row">
                <div><Sparkles aria-hidden="true" /><span>PROGRESSÃO INTELIGENTE</span></div>
              </div>
              <div className="load-suggestions__heading">
                <div>
                  <h2 id="load-suggestions-title">Próximas cargas</h2>
                  <p>Repetições, RIR e incremento conferidos. A decisão de aplicar a sugestão continua sua.</p>
                </div>
              </div>
              {suggestions.length ? (
                <div className="load-suggestion-list">
                  {suggestions.map(({ planName, exercise, suggestion }) => (
                    <article key={`${planName}-${exercise.id}`}>
                      <div className="load-suggestion-icon"><Zap aria-hidden="true" /></div>
                      <div className="load-suggestion-copy">
                        <strong>{exercise.name}</strong>
                        <span>{planName} · meta atingida: {suggestion.targetReps} reps</span>
                      </div>
                      <div className="load-suggestion-weight">
                        <small>PRÓXIMO</small>
                        <strong>{formatWeight(suggestion.suggestedWeight, weightUnit)}</strong>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="progression-empty">
                  <Award aria-hidden="true" />
                  <div><strong>Progrida com critério</strong><span>Registre o RIR de todas as séries. As sugestões exigem o topo da faixa, reserva adequada e um incremento de até 5%.</span></div>
                </div>
              )}
            </section>
          </>
        ) : (
          <HistoryList history={history} weightUnit={weightUnit} onDelete={onDelete} />
        )
      ) : (
        <article className="empty-card history-empty">
          <div className="empty-icon"><TrendingUp /></div>
          <h2>Sua evolução começa aqui</h2>
          <p>Conclua seu primeiro treino para liberar gráficos, recordes e sugestões de carga.</p>
        </article>
      )}
    </section>
  );
}

function ExerciseEvolution({
  progress,
  selected,
  weightUnit,
  onSelect,
}: {
  progress: ExerciseProgress[];
  selected: ExerciseProgress;
  weightUnit: WeightUnit;
  onSelect: (key: string) => void;
}) {
  const latest = selected.sessions[selected.sessions.length - 1];
  const previousSessions = selected.sessions.slice(0, -1);
  const previousMaxWeight = maximum(previousSessions.map((session) => session.maxWeight));
  const previousMaxReps = maximum(previousSessions.map((session) => session.maxReps));
  const hasNewRecord = selected.sessions.length > 1 && (
    (latest.maxWeight !== null && (previousMaxWeight === null || latest.maxWeight > previousMaxWeight))
    || (previousMaxReps !== null && latest.maxReps > previousMaxReps)
  );

  return (
    <section className="exercise-evolution" aria-labelledby="exercise-evolution-title">
      <div className="section-label-row">
        <div><LineChart aria-hidden="true" /><span>POR EXERCÍCIO</span></div>
      </div>
      <label htmlFor="evolution-exercise">Escolha o exercício</label>
      <div className="evolution-select-wrap">
        <Dumbbell aria-hidden="true" size={19} />
        <select id="evolution-exercise" value={selected.key} onChange={(event) => onSelect(event.target.value)}>
          {progress.map((item) => <option value={item.key} key={item.key}>{item.exerciseName}</option>)}
        </select>
        <ChevronDown aria-hidden="true" size={18} />
      </div>

      <article className="evolution-chart-card">
        <div className="evolution-chart-heading">
          <div>
            <span>{selected.sessions.some((session) => session.maxWeight !== null) ? 'CARGA MÁXIMA' : 'REPETIÇÕES MÁXIMAS'}</span>
            <h2 id="exercise-evolution-title">{selected.exerciseName}</h2>
          </div>
          {hasNewRecord ? <div className="new-pr-badge"><Trophy aria-hidden="true" size={14} /> NOVO PR</div> : null}
        </div>
        <ProgressChart progress={selected} weightUnit={weightUnit} />
      </article>

      <div className="record-grid">
        <Record icon={<Trophy />} label="Maior carga" value={formatWeight(selected.maxWeight, weightUnit)} />
        <Record icon={<Repeat2 />} label="Mais repetições" value={`${selected.maxReps} reps`} />
        {latest.maxWeight != null ? <Record icon={<Repeat2 />} label={`Melhor em ${formatWeight(latest.maxWeight, weightUnit)}`} value={`${selected.bestRepsByWeight.get(latest.maxWeight)} reps`} /> : null}
        <Record icon={<Zap />} label="Força estimada" value={formatWeight(selected.bestEstimatedOneRepMax, weightUnit)} />
        <Record icon={<TrendingUp />} label="Melhor volume" value={formatWeight(selected.bestVolume || null, weightUnit)} />
        <Record icon={<CalendarDays />} label="Sessões com este exercício" value={String(selected.sessions.length)} />
      </div>
      <p className="elite-caption">Força estimada não é um teste de carga máxima. Calculada apenas em séries de 1 a 12 repetições; resultados de equipamentos diferentes não são diretamente comparáveis.</p>
    </section>
  );
}

function ProgressChart({ progress, weightUnit }: { progress: ExerciseProgress; weightUnit: WeightUnit }) {
  const sessions = progress.sessions.slice(-8);
  const weighted = sessions.some((session) => session.maxWeight !== null);
  const values = sessions.map((session) => {
    const value = weighted ? (session.maxWeight ?? 0) : session.maxReps;
    return weightUnit === 'lb' && weighted ? value * 2.2046226218 : value;
  });
  const maxValue = Math.max(...values, 1);
  const minValue = Math.min(...values, 0);
  const span = Math.max(1, maxValue - minValue);
  const width = 320;
  const height = 132;
  const horizontalPadding = 18;
  const verticalPadding = 21;
  const points = values.map((value, index) => {
    const x = sessions.length === 1
      ? width / 2
      : horizontalPadding + (index / (sessions.length - 1)) * (width - horizontalPadding * 2);
    const y = height - verticalPadding - ((value - minValue) / span) * (height - verticalPadding * 2);
    return { x, y, value };
  });
  const line = points.map(({ x, y }) => `${x},${y}`).join(' ');
  const area = points.length ? `${points[0].x},${height - verticalPadding} ${line} ${points[points.length - 1].x},${height - verticalPadding}` : '';
  const delta = values.length > 1 ? values[values.length - 1] - values[0] : 0;
  const suffix = weighted ? ` ${weightUnit}` : ' reps';

  return (
    <div className="progress-chart">
      <div className="progress-trend">
        <strong>{formatChartValue(values[values.length - 1])}{suffix}</strong>
        {values.length > 1 ? <span className={delta >= 0 ? 'is-positive' : 'is-negative'}>{delta >= 0 ? '+' : ''}{formatChartValue(delta)}{suffix}</span> : <span>Primeiro registro</span>}
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Evolução de ${progress.exerciseName}`}>
        {[0.25, 0.5, 0.75].map((ratio) => (
          <line className="chart-grid-line" x1="0" y1={height * ratio} x2={width} y2={height * ratio} key={ratio} />
        ))}
        {points.length > 1 ? <polygon className="chart-area" points={area} /> : null}
        {points.length > 1 ? <polyline className="chart-line" points={line} /> : null}
        {points.map(({ x, y, value }, index) => (
          <g key={sessions[index].workoutId}>
            <circle className="chart-point-halo" cx={x} cy={y} r="8" />
            <circle className="chart-point" cx={x} cy={y} r="4" />
            {(index === 0 || index === points.length - 1) ? <text x={x} y={Math.max(12, y - 11)} textAnchor="middle">{formatChartValue(value)}</text> : null}
          </g>
        ))}
      </svg>
      <div className="chart-dates">
        <span>{formatDate(sessions[0].finishedAt)}</span>
        <span>{sessions.length} {sessions.length === 1 ? 'sessão' : 'sessões'}</span>
        <span>{formatDate(sessions[sessions.length - 1].finishedAt)}</span>
      </div>
    </div>
  );
}

function TrainingCalendar({ history }: { history: WorkoutHistory[] }) {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const trained = new Map<string, number>();
  history.forEach((item) => {
    const key = localDateKey(new Date(item.finishedAt));
    trained.set(key, (trained.get(key) ?? 0) + 1);
  });
  const monthCount = Array.from(trained.entries()).reduce((total, [key, count]) => key.startsWith(`${year}-${String(month + 1).padStart(2, '0')}`) ? total + count : total, 0);
  const streak = weeklyStreak(history, today);
  const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(today);

  return (
    <section className="training-calendar" aria-labelledby="training-calendar-title">
      <div className="training-calendar__heading">
        <div><CalendarDays aria-hidden="true" /><div><span>FREQUÊNCIA</span><h2 id="training-calendar-title">{monthName.charAt(0).toUpperCase() + monthName.slice(1)}</h2></div></div>
        <div className="training-calendar__streak"><FlameIcon /><strong>{streak}</strong><span>{streak === 1 ? 'semana' : 'semanas'}</span></div>
      </div>
      <div className="training-calendar__weekdays" aria-hidden="true">{['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((day, index) => <span key={`${day}-${index}`}>{day}</span>)}</div>
      <div className="training-calendar__days">
        {Array.from({ length: firstDayOffset }, (_, index) => <span className="is-empty" key={`empty-${index}`} />)}
        {Array.from({ length: daysInMonth }, (_, index) => {
          const day = index + 1;
          const count = trained.get(localDateKey(new Date(year, month, day))) ?? 0;
          const isToday = day === today.getDate();
          return <span className={`${count ? 'is-trained' : ''}${isToday ? ' is-today' : ''}`} title={count ? `${count} treino${count > 1 ? 's' : ''}` : undefined} key={day}>{day}{count ? <i /> : null}</span>;
        })}
      </div>
      <p><strong>{monthCount}</strong> {monthCount === 1 ? 'treino neste mês' : 'treinos neste mês'} · sequência de <strong>{streak} {streak === 1 ? 'semana' : 'semanas'}</strong></p>
    </section>
  );
}

function HistoryList({ history, weightUnit, onDelete }: Omit<HistoryScreenProps, 'plans'>) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [period, setPeriod] = useState('all');
  const [workoutFilter, setWorkoutFilter] = useState('all');
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [includeCharts, setIncludeCharts] = useState(false);
  const sorted = useMemo(() => {
    const since = new Date();
    since.setDate(since.getDate() - Number(period === 'all' ? 0 : period));
    const text = searchText(query);
    return history.filter((item) => {
      if (period !== 'all' && Date.parse(item.finishedAt) < since.getTime()) return false;
      if (workoutFilter === 'recovery' && !item.recoveryWeekStart) return false;
      if (workoutFilter !== 'all' && workoutFilter !== 'recovery') {
        const day = fullBodyDay(item);
        if (!day || (workoutFilter !== 'full-body' && day.workout !== workoutFilter)) return false;
      }
      return !text || searchText(`${item.planName} ${item.notes ?? ''} ${item.exercises.map((exercise) => exercise.exerciseName).join(' ')}`).includes(text);
    }).sort((a, b) => Date.parse(b.finishedAt) - Date.parse(a.finishedAt));
  }, [history, period, query, workoutFilter]);
  const selected = history.filter((item) => selectedIds.has(item.id));
  const outside = selected.length - sorted.filter((item) => selectedIds.has(item.id)).length;
  const toggle = (id: string, checked: boolean) => setSelectedIds((previous) => {
    const next = new Set(previous);
    if (checked) next.add(id); else next.delete(id);
    return next;
  });

  return (
    <div className="history-list">
      <label className="elite-search"><Search size={18} aria-hidden="true" /><input type="search" aria-label="Buscar no histórico" placeholder="Treino, exercício ou anotação…" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <label className="elite-period">Ficha<select value={workoutFilter} onChange={(event) => setWorkoutFilter(event.target.value)}>
        <option value="all">Todas as fichas</option>
        <option value="full-body">Full Body A/B/C</option>
        {FULL_BODY_DAYS.map((day) => <option key={day.planId} value={day.workout}>Full Body {day.workout}</option>)}
        <option value="recovery">Dia D · Reposições</option>
      </select></label>
      <label className="elite-period">Período<select value={period} onChange={(event) => setPeriod(event.target.value)}><option value="all">Todo o histórico</option><option value="30">Últimos 30 dias</option><option value="90">Últimos 90 dias</option></select></label>
      <p className="elite-caption">{sorted.length} {sorted.length === 1 ? 'sessão encontrada' : 'sessões encontradas'}</p>
      {!selecting && sorted.length > 1 ? <HistoryComparison sessions={sorted} unit={weightUnit} /> : null}
      <button className="button button-secondary button-wide" type="button" aria-expanded={selecting} aria-controls={selecting ? 'history-export' : undefined} onClick={() => {
        setSelecting(!selecting);
        setSelectedIds(new Set());
      }}><ListChecks size={18} /> {selecting ? 'Sair da seleção' : 'Selecionar treinos para PDF'}</button>
      {selecting ? <section className="history-selection" id="history-export" aria-label="Exportar treinos selecionados">
        <p className="elite-caption" aria-live="polite">{selected.length} {selected.length === 1 ? 'treino selecionado' : 'treinos selecionados'}{outside ? ` · ${outside} fora do filtro atual` : ''}</p>
        <div className="history-export-buttons">
          <button className="button button-secondary" type="button" disabled={!sorted.some((item) => !selectedIds.has(item.id))} onClick={() => setSelectedIds((previous) => new Set([...previous, ...sorted.map((item) => item.id)]))}>Selecionar resultados</button>
          <button className="button button-secondary" type="button" disabled={!selected.length} onClick={() => setSelectedIds(new Set())}>Limpar seleção</button>
        </div>
        <HistoryPdfActions key={JSON.stringify([weightUnit, selected.map((item) => item.id)])} sessions={selected} weightUnit={weightUnit} includeCharts={includeCharts} onChartsChange={setIncludeCharts} />
      </section> : null}
      {!sorted.length ? <div className="elite-empty-search">Nenhum registro corresponde aos filtros atuais.</div> : null}
      {sorted.map((item) => {
        const open = item.id === expandedId;
        const itemSets = item.exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0);
        return (
          <article className={`history-card ${open ? 'is-open' : ''}${selecting && selectedIds.has(item.id) ? ' history-card--selected' : ''}`} key={item.id}>
            <div className="history-card-selection-row">
            {selecting ? <label className="history-card-check"><input type="checkbox" checked={selectedIds.has(item.id)} aria-label={`Selecionar ${item.planName} de ${formatDate(item.finishedAt, true)}`} onChange={(event) => toggle(item.id, event.target.checked)} /></label> : null}
            <button className="history-card-summary" type="button" onClick={() => setExpandedId(open ? null : item.id)} aria-expanded={open}>
              <div className="history-date-badge"><CalendarDays size={21} /></div>
              <div className="history-card-copy">
                <strong>{item.planName}</strong>
                <span>{formatDate(item.finishedAt, true)} · {formatDuration(item.durationSeconds)}</span>
                <small>{item.exercises.length} {item.exercises.length === 1 ? 'exercício' : 'exercícios'} · {item.plannedSetCount ? `${itemSets}/${item.plannedSetCount} séries` : `${itemSets} ${itemSets === 1 ? 'série' : 'séries'}`}</small>
                {item.recoveryWeekStart ? <small>Reposição · origem: {recoveryWeekLabel(item.recoveryWeekStart)}</small> : null}
              </div>
              <ChevronDown className="chevron" size={20} />
            </button>
            </div>
            {open ? (
              <div className="history-details">
                {item.notes ? <p className="history-session-note">“{item.notes}”</p> : null}
                {item.exercises.map((exercise) => (
                  <div className="history-exercise" key={`${item.id}-${exercise.exerciseId}`}>
                    <strong>{exercise.exerciseName}</strong>
                    {exercise.restSeconds !== undefined ? <small>Descanso da ficha · {exercise.restSeconds} s</small> : null}
                    <div className="history-set-table">
                      {exercise.sets.map((set) => (
                        <div key={set.id}>
                          <span>Série {set.setNumber}</span>
                          <span>{formatWeight(set.weight, weightUnit)}</span>
                          <span>{set.reps} reps{set.rir === null || set.rir === undefined ? '' : ` · RIR ${set.rir === 4 ? '4+' : set.rir}`}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
                {!selecting ? <button
                  className="text-button danger"
                  type="button"
                  onClick={() => {
                    if (window.confirm('Excluir este registro do histórico deste iPhone?')) onDelete(item.id);
                  }}
                >
                  <Trash2 size={17} /> Excluir registro
                </button> : null}
              </div>
            ) : null}
          </article>
        );
      })}
      {selecting && selected.length > 0 ? <a className="button button-secondary button-wide history-export-jump" href="#history-export">Voltar à seleção e ao PDF</a> : null}
    </div>
  );
}

function Record({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <article className="record-card">
      <div>{icon}</div>
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

function Summary({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <article className="summary-card">
      <div>{icon}</div>
      <strong>{value}</strong>
      <span>{label}</span>
    </article>
  );
}

function maximum(values: Array<number | null>) {
  const available = values.filter((value): value is number => value !== null);
  return available.length ? Math.max(...available) : null;
}

function formatChartValue(value: number) {
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(value);
}

function localDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function weeklyStreak(history: WorkoutHistory[], today: Date) {
  const trainedWeeks = new Set(history.map((item) => weekKey(new Date(item.finishedAt))));
  const monday = startOfWeek(today);
  if (!trainedWeeks.has(localDateKey(monday))) monday.setDate(monday.getDate() - 7);
  let streak = 0;
  while (trainedWeeks.has(localDateKey(monday))) {
    streak += 1;
    monday.setDate(monday.getDate() - 7);
  }
  return streak;
}

function weekKey(date: Date) {
  return localDateKey(startOfWeek(date));
}

function startOfWeek(date: Date) {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  result.setDate(result.getDate() - ((result.getDay() + 6) % 7));
  return result;
}

function FlameIcon() {
  return <Zap aria-hidden="true" size={16} />;
}
