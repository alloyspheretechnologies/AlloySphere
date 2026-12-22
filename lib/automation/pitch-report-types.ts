import { z } from 'zod';
import type { FitCheck } from './investor-fit';
import { uuidLike } from './types';

/**
 * 'private', 'too_large' and 'unavailable' only appear on reports from before
 * investors connected their own AI.
 */
export type DeckStatus = 'read' | 'not_read' | 'not_shared' | 'not_pdf' | 'private' | 'too_large' | 'unavailable';

const PROFILE_ONLY = 'This covers the profile and pitch note only.';
/** What the investor is told about the deck, so a report never looks more complete than it is. */
export const DECK_NOTES: Record<DeckStatus, string> = {
  read: 'Your AI opened the pitch deck.',
  not_read: `Your AI did not open the pitch deck. ${PROFILE_ONLY}`,
  not_shared: `No pitch deck has been shared with you. ${PROFILE_ONLY}`,
  not_pdf: `The deck is not a PDF, so AI could not read it. ${PROFILE_ONLY}`,
  private: `The deck was not sent to AI. ${PROFILE_ONLY}`,
  too_large: `The deck is over 10 MB, so AI could not read it. ${PROFILE_ONLY}`,
  unavailable: `The deck could not be opened. ${PROFILE_ONLY}`,
};

const line = z.string().trim().max(600);
const list = (items: number, chars: number) => z.array(z.string().trim().min(1).max(chars)).max(items).default([]);

/** What the investor's AI sends to save_pitch_report. Fit, checked facts and deck status are added by AlloySphere. */
export const pitchReportInput = z.object({
  pitch_id: uuidLike,
  summary: line.min(20).describe('Two or three plain sentences: what they build, for whom, and what they are asking for.'),
  problem: line.default('Not stated'),
  solution: line.default('Not stated'),
  market: line.default('Not stated'),
  business_model: line.default('Not stated'),
  team: line.default('Not stated'),
  claims: z
    .array(z.object({ claim: z.string().trim().min(1).max(300), source: z.enum(['deck', 'profile', 'pitch note']) }))
    .max(10)
    .default([])
    .describe('Numbers and achievements the founder states, one per item. Copy numbers exactly.'),
  strengths: list(6, 300),
  concerns: list(6, 300),
  missing: list(8, 200).describe('Facts an investor needs that are not in the material.'),
  questions: list(8, 300).describe('Questions to ask the founder on a first call.'),
});

export interface PitchReport extends Omit<z.output<typeof pitchReportInput>, 'pitch_id'> {
  fit: FitCheck[];
  verified: string[];
  deck: { status: DeckStatus; name: string | null };
  /** The AI app that wrote it. Missing on reports AlloySphere's own AI wrote. */
  written_by?: string;
  written_at: string;
}
