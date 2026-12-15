'use client';

import { usePersisted } from '@/lib/store';
import {
  seedClients,
  seedFollowUps,
  seedInvites,
  seedProfiles,
  seedProposals,
  seedTasks,
  seedWorkflow,
  type CareerRecord,
  type Client,
  type FollowUp,
  type Invite,
  type ProfileOp,
  type Proposal,
  type Task,
  type Workflow,
} from '@/data/seed';
import { verifiedPeriodRecord } from '@/data/report';

export const useProposals = () => usePersisted<Proposal[]>('proposals', seedProposals);
export const useInvites = () => usePersisted<Invite[]>('invites', seedInvites);
export const useClients = () => usePersisted<Client[]>('clients', seedClients);
export const useProfiles = () => usePersisted<ProfileOp[]>('profiles', seedProfiles);
export const useTasks = () => usePersisted<Task[]>('tasks', seedTasks);
export const useFollowUps = () => usePersisted<FollowUp[]>('followups', seedFollowUps);
export const useWorkflow = () => usePersisted<Workflow>('workflow', seedWorkflow);
const seedCareer: CareerRecord[] = [verifiedPeriodRecord];
export const useCareer = () => usePersisted<CareerRecord[]>('career', seedCareer);

export type OutboxMsg = { id: string; name: string; email: string; topic: string; message: string; at: string };
const seedOutbox: OutboxMsg[] = [];
export const useOutbox = () => usePersisted<OutboxMsg[]>('messages', seedOutbox);

export const today = () => new Date().toISOString().slice(0, 10);
