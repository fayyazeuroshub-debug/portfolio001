'use client';

import { useState } from 'react';
import { skillGroups } from '@/data/profile';
import { DataTag, ModuleHeader } from './ui';
import { WorkflowBuilder } from './WorkflowBuilder';

const ai = skillGroups.find((g) => g.title === 'AI & Automation')!.items;
const USE: Record<string, string> = {
  ChatGPT: 'Research & drafting',
  'Grammarly AI': 'Proofing',
  Jasper: 'Copywriting',
  'Copy.ai': 'Copy variants',
  'Notion AI': 'Notes & summaries',
  'Canva AI': 'Visual content',
  Pictory: 'Video from text',
  InVideo: 'Video editing',
  'Microsoft Copilot': 'Office workflows',
  'Google Gemini': 'Research',
  Quillbot: 'Paraphrasing',
  'ElevenLabs (Expert)': 'Voice generation',
};

export function AIResearch() {
  const [job, setJob] = useState({ problem: '', deliverable: '', timeline: '2 weeks', proof: '' });
  const [out, setOut] = useState('');
  const [copied, setCopied] = useState(false);

  const generate = () => {
    const p = job.problem.trim() || 'your project goal';
    const d = job.deliverable.trim() || 'the deliverable';
    setOut(
      [
        `Opening — Restate the problem: “You need ${p}.” Show you read the post with one specific detail.`,
        `Approach — Three steps to deliver ${d}: discovery questions, a first draft for review, then refinement.`,
        `Proof — ${job.proof.trim() || 'One relevant portfolio sample matched to this job'}.`,
        `Timeline — ${job.timeline}, with a check-in at each milestone.`,
        'Next step — Offer a short call or a quick Loom walkthrough; ask one clarifying question.',
      ].join('\n'),
    );
    setCopied(false);
  };

  return (
    <div>
      <ModuleHeader
        n="08"
        title="AI research & technology"
        desc="The AI and automation tools listed on my CV, a problem-first proposal outline lab, and a workflow builder that simulates an AI-assisted bidding pipeline."
        tag="mixed"
      />

      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-semibold text-ink">AI & automation toolkit</p>
        <DataTag tag="cv" />
      </div>
      <ul className="mb-8 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {ai.map((t) => (
          <li key={t} className="rounded-xl border border-[var(--line)] bg-white/60 p-3">
            <p className="text-sm font-medium text-ink">{t.replace(' (Expert)', '')}</p>
            <p className="text-[11px] text-muted">{t.includes('Expert') ? 'Expert level (CV)' : USE[t]}</p>
          </li>
        ))}
      </ul>

      <WorkflowBuilder />

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <form
          className="rounded-2xl border border-[var(--line)] bg-ivory/80 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            generate();
          }}
        >
          <div className="flex items-center justify-between">
            <p className="font-display text-xl text-ink">Proposal outline lab</p>
            <DataTag tag="simulated" />
          </div>
          <p className="mt-1 text-xs text-muted">A rules-based template of the problem-first structure. It runs in your browser and makes no AI API call.</p>
          <label className="mt-3 block text-xs text-muted">
            Client’s problem
            <input className="field mt-1" value={job.problem} onChange={(e) => setJob({ ...job, problem: e.target.value })} placeholder="e.g. a faster Shopify store before Black Friday" />
          </label>
          <label className="mt-2 block text-xs text-muted">
            Deliverable
            <input className="field mt-1" value={job.deliverable} onChange={(e) => setJob({ ...job, deliverable: e.target.value })} placeholder="e.g. a theme audit and speed fixes" />
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <label className="text-xs text-muted">
              Timeline
              <select className="field mt-1" value={job.timeline} onChange={(e) => setJob({ ...job, timeline: e.target.value })}>
                {['3 days', '1 week', '2 weeks', '1 month'].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-muted">
              Proof point
              <input className="field mt-1" value={job.proof} onChange={(e) => setJob({ ...job, proof: e.target.value })} placeholder="Relevant sample" />
            </label>
          </div>
          <button type="submit" className="btn-dark mt-4 w-full">
            Generate outline
          </button>
        </form>
        <div className="rounded-2xl border border-[var(--line)] bg-white/60 p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-ink">Outline</p>
            <button
              type="button"
              className="btn-sm border border-[var(--line)] disabled:opacity-30"
              disabled={!out}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(out);
                  setCopied(true);
                } catch {
                  setCopied(false);
                }
              }}
            >
              {copied ? 'Copied ✓' : 'Copy'}
            </button>
          </div>
          {out ? (
            <ol className="mt-3 space-y-2">
              {out.split('\n').map((l, i) => (
                <li key={i} className="flex gap-3 text-sm leading-relaxed text-ink/85">
                  <span className="font-mono text-xs text-gold-deep">0{i + 1}</span>
                  {l}
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-6 text-sm text-muted">Fill in the brief and press “Generate outline”.</p>
          )}
        </div>
      </div>
    </div>
  );
}
