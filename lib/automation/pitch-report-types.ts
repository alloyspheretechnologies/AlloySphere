import type { FitCheck } from './investor-fit';

export type DeckStatus = 'read' | 'not_shared' | 'not_pdf' | 'private' | 'too_large' | 'unavailable';

/** What the investor is told about the deck, so a report never looks more complete than it is. */
export const DECK_NOTES: Record<DeckStatus, string> = {
  read: 'Includes the pitch deck.',
  not_shared: 'No pitch deck has been shared with you, so this covers the profile and pitch note only.',
  not_pdf: 'The deck is not a PDF, so AI could not read it. This covers the profile and pitch note only.',
  private: 'Decks are not sent to AI yet. Open the deck in the data room; this covers the profile and pitch note only.',
  too_large: 'The deck is over 10 MB, so AI could not read it. This covers the profile and pitch note only.',
  unavailable: 'The deck could not be opened. This covers the profile and pitch note only.',
};

export interface PitchReport {
  summary: string;
  problem: string;
  solution: string;
  market: string;
  business_model: string;
  team: string;
  claims: { claim: string; source: 'deck' | 'profile' | 'pitch note' }[];
  strengths: string[];
  concerns: string[];
  missing: string[];
  questions: string[];
  fit: FitCheck[];
  verified: string[];
  deck: { status: DeckStatus; name: string | null };
  written_at: string;
}
