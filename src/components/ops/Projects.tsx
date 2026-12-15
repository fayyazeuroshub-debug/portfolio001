'use client';

import { useMemo, useState } from 'react';
import type { Task, TaskStatus } from '@/data/seed';
import { uid } from '@/lib/store';
import { useTasks, today } from './state';
import { ModuleHeader, Pill, Search, Select, Toolbar, useHighlight } from './ui';

const COLS: TaskStatus[] = ['Backlog', 'In progress', 'Review', 'Done'];

export function Projects({ focus }: { focus?: string }) {
  const [tasks, setTasks] = useTasks();
  const [q, setQ] = useState('');
  const [project, setProject] = useState('All');
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<TaskStatus | null>(null);
  const [draft, setDraft] = useState({ title: '', project: 'Daily bidding', priority: 'Medium' as Task['priority'], due: today() });
  useHighlight(focus);

  const projects = useMemo(() => ['All', ...Array.from(new Set(tasks.map((t) => t.project)))], [tasks]);
  const visible = tasks.filter((t) => (project === 'All' || t.project === project) && t.title.toLowerCase().includes(q.toLowerCase()));
  const moveTo = (id: string, status: TaskStatus) => setTasks((a) => a.map((t) => (t.id === id ? { ...t, status } : t)));
  const shift = (t: Task, d: 1 | -1) => {
    const i = COLS.indexOf(t.status) + d;
    if (i >= 0 && i < COLS.length) moveTo(t.id, COLS[i]);
  };
  const done = tasks.filter((t) => t.status === 'Done').length;

  return (
    <div>
      <ModuleHeader n="06" title="Project & task management" desc="Kanban board for bidding, onboarding and reporting work. Drag cards between columns, or use the arrow buttons on touch and keyboard." tag="simulated" />

      <div className="mb-4 flex items-center gap-3">
        <div className="h-2 flex-1 rounded-full bg-[var(--grid)]">
          <div className="h-2 rounded-full bg-olive transition-all" style={{ width: `${tasks.length ? (done / tasks.length) * 100 : 0}%` }} />
        </div>
        <span className="text-xs tabular-nums text-muted">
          {done}/{tasks.length} done
        </span>
      </div>

      <Toolbar>
        <Search value={q} onChange={setQ} placeholder="Search tasks" />
        <Select label="Project" value={project} onChange={setProject} options={projects} />
      </Toolbar>

      <form
        className="mb-5 flex flex-wrap gap-2 rounded-xl border border-dashed border-[var(--line)] p-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.title.trim()) return;
          setTasks((a) => [...a, { id: uid(), title: draft.title.trim(), project: draft.project || 'General', priority: draft.priority, due: draft.due, status: 'Backlog', owner: 'MF' }]);
          setDraft({ ...draft, title: '' });
        }}
      >
        <input className="field min-w-[200px] flex-[2]" placeholder="New task title" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} aria-label="New task title" />
        <input className="field min-w-[140px] flex-1" placeholder="Project" value={draft.project} onChange={(e) => setDraft({ ...draft, project: e.target.value })} aria-label="Project" />
        <select className="field w-28" value={draft.priority} onChange={(e) => setDraft({ ...draft, priority: e.target.value as Task['priority'] })} aria-label="Priority">
          {['High', 'Medium', 'Low'].map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <input type="date" className="field w-40" value={draft.due} onChange={(e) => setDraft({ ...draft, due: e.target.value })} aria-label="Due date" />
        <button type="submit" className="btn-dark py-2" disabled={!draft.title.trim()}>
          Add task
        </button>
      </form>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {COLS.map((col) => (
          <section
            key={col}
            aria-label={col}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(col);
            }}
            onDragLeave={() => setOver((o) => (o === col ? null : o))}
            onDrop={(e) => {
              e.preventDefault();
              if (drag) moveTo(drag, col);
              setDrag(null);
              setOver(null);
            }}
            className={`min-h-[220px] rounded-2xl p-3 transition ${over === col ? 'bg-gold/15 ring-2 ring-gold/50' : 'bg-ivory/70'}`}
          >
            <h4 className="mb-3 flex items-center justify-between px-1 text-xs font-semibold uppercase tracking-wider text-ink">
              {col}
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] text-muted">{visible.filter((t) => t.status === col).length}</span>
            </h4>
            <ul className="space-y-2">
              {visible
                .filter((t) => t.status === col)
                .map((t) => {
                  const overdue = t.status !== 'Done' && t.due < today();
                  return (
                    <li
                      key={t.id}
                      data-rec={t.id}
                      draggable
                      onDragStart={() => setDrag(t.id)}
                      onDragEnd={() => setDrag(null)}
                      className={`cursor-grab rounded-xl border border-[var(--line)] bg-white p-3 shadow-sm transition active:cursor-grabbing ${drag === t.id ? 'opacity-40' : ''}`}
                    >
                      <p className={`text-sm text-ink ${t.status === 'Done' ? 'line-through opacity-60' : ''}`}>{t.title}</p>
                      <p className="mt-1 text-[11px] text-muted">{t.project}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Pill tone={t.priority === 'High' ? 'gold' : 'neutral'}>{t.priority}</Pill>
                        <Pill tone={overdue ? 'bad' : 'neutral'}>{overdue ? 'Overdue · ' : 'Due '}{t.due}</Pill>
                      </div>
                      <div className="mt-2 flex justify-between">
                        <div className="flex gap-1">
                          <button type="button" aria-label={`Move ${t.title} left`} disabled={col === COLS[0]} className="btn-sm border border-[var(--line)] px-2 py-0.5 disabled:opacity-30" onClick={() => shift(t, -1)}>
                            ←
                          </button>
                          <button type="button" aria-label={`Move ${t.title} right`} disabled={col === COLS[3]} className="btn-sm border border-[var(--line)] px-2 py-0.5 disabled:opacity-30" onClick={() => shift(t, 1)}>
                            →
                          </button>
                        </div>
                        <button type="button" aria-label={`Delete ${t.title}`} className="btn-sm text-muted hover:text-[#8a3a20]" onClick={() => setTasks((a) => a.filter((x) => x.id !== t.id))}>
                          ✕
                        </button>
                      </div>
                    </li>
                  );
                })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
