/** Fixed choices shared by new drafts (types.ts) and edits (edits.ts). Pure module. */
import { z } from 'zod';

export const UPDATE_TYPES = [
  { value: 'general_update', label: 'General update' },
  { value: 'milestone', label: 'Milestone' },
  { value: 'product_launch', label: 'Product launch' },
  { value: 'funding_update', label: 'Funding' },
  { value: 'team_update', label: 'Team' },
] as const;

export const COMMITMENTS = [
  { value: 'full_time', label: 'Full time' },
  { value: 'part_time', label: 'Part time' },
  { value: 'internship', label: 'Internship' },
  { value: 'contract', label: 'Contract' },
  { value: 'equity_only', label: 'Equity only' },
] as const;

export const ROLE_STATUSES = [
  { value: 'open', label: 'Open' },
  { value: 'paused', label: 'Paused' },
  { value: 'closed', label: 'Closed' },
] as const;

export const values = <T extends readonly { value: string }[]>(list: T) =>
  list.map((o) => o.value) as [T[number]['value'], ...T[number]['value'][]];

// Any UUID-shaped id (zod's .uuid() rejects some valid Postgres ids).
export const uuidLike = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, 'must be an id');
