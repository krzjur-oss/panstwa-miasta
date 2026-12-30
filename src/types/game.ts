export type GameMode = 'solo' | 'pass-and-play' | 'online' | 'bluetooth';

export type BotDifficulty = 'latwy' | 'sredni' | 'trudny';

export type AppTab = 'play' | 'categories' | 'dictionary' | 'ranking' | 'rules';

export type GamePhase =
  | 'LOBBY'
  | 'DRAWING'
  | 'HANDOFF'
  | 'PLAYING'
  | 'WAITING_OTHERS'
  | 'ROUND_REVIEW'
  | 'GAME_OVER';

export type LetterGroup = 'samogloska' | 'spolgloska';

export type DrawOrderMode = 'mixed' | 'alternating' | 'vowels-only' | 'consonants-only';

export type VerificationStatus =
  | 'auto-valid'
  | 'auto-invalid-letter'
  | 'auto-empty'
  | 'needs-review'
  | 'manual-accepted'
  | 'manual-rejected';

export interface Category {
  id: string;
  name: string;
  isStandard: boolean;
  isDefaultActive?: boolean;
  description?: string;
  sampleWords?: string[];
}

export interface LetterPoolConfig {
  enabledLetters: string[];
  drawOrder: DrawOrderMode;
  strictPolishDiacritics: boolean;
}

export interface Player {
  id: string;
  name: string;
  isBot?: boolean;
  botDifficulty?: BotDifficulty;
  isHost?: boolean;
  connected?: boolean;
  score: number;
}

export type AnswersByCategory = Record<string, string>;

export type AnswersByPlayer = Record<string, AnswersByCategory>;

/** Key format: `${playerId}::${categoryId}` */
export type ManualOverrides = Record<string, 'accepted' | 'rejected'>;

export interface EvaluatedEntry {
  playerId: string;
  categoryId: string;
  rawWord: string;
  normalizedWord: string;
  status: VerificationStatus;
  points: number;
  reason: string;
  isSoleValid: boolean;
  isDuplicate: boolean;
  inDictionary: boolean;
}

export interface CategoryReview {
  category: Category;
  entries: EvaluatedEntry[];
}

export interface RoundSummary {
  roundNumber: number;
  letter: string;
  letterGroup: LetterGroup;
  answersByPlayer: AnswersByPlayer;
  manualOverrides: ManualOverrides;
  categoryReviews: CategoryReview[];
  roundPointsByPlayer: Record<string, number>;
  pendingReviewCount: number;
}

export interface GameConfig {
  mode: GameMode;
  rounds: number;
  timeLimitSeconds: number;
  categoryIds: string[];
  letterConfig: LetterPoolConfig;
  playerName: string;
  botCount: number;
  botDifficulty: BotDifficulty;
  passAndPlayNames: string[];
}

export interface LeaderboardEntry {
  id: string;
  playerName: string;
  mode: GameMode;
  score: number;
  rounds: number;
  avgPerRound: number;
  uniqueWords: number;
  validWords: number;
  totalCategories: number;
  won: boolean;
  createdAt: string;
}

export interface OnlineRoomSnapshot {
  code: string;
  phase: 'LOBBY' | 'DRAWING' | 'PLAYING' | 'ROUND_REVIEW' | 'GAME_OVER';
  hostId: string;
  players: Player[];
  rounds: number;
  currentRound: number;
  timeLimitSeconds: number;
  categories: Category[];
  letterConfig: LetterPoolConfig;
  usedLetters: string[];
  currentLetter: string | null;
  currentLetterGroup: LetterGroup | null;
  roundEndsAt: number | null;
  submittedPlayerIds: string[];
  answersByPlayer: AnswersByPlayer;
  manualOverrides: ManualOverrides;
  roundHistory: Array<{
    roundNumber: number;
    letter: string;
    letterGroup: LetterGroup;
    pointsByPlayer: Record<string, number>;
  }>;
  disputeVotes: Record<string, Record<string, 'accepted' | 'rejected'>>;
}

export interface BluetoothSyncPacket {
  type: 'START_ROUND' | 'SUBMIT_ANSWERS' | 'DISPUTE_DECISION' | 'GAME_END';
  roundNumber?: number;
  letter?: string;
  letterGroup?: LetterGroup;
  timeLimitSeconds?: number;
  senderName?: string;
  answers?: AnswersByCategory;
  overrideKey?: string;
  decision?: 'accepted' | 'rejected';
  timestamp: number;
}
