import { Volume2, VolumeX } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CategoriesView } from './components/CategoriesView.tsx';
import { DictionaryView } from './components/DictionaryView.tsx';
import {
  ActiveRoundView,
  DrawingView,
  HandoffView,
  WaitingOthersView,
} from './components/GamePlayViews.tsx';
import { GameOverView } from './components/GameOverView.tsx';
import { LegalDocsModal } from './components/LegalDocsModal.tsx';
import { LobbyView } from './components/LobbyView.tsx';
import { OfflineBanner } from './components/OfflineBanner.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { RankingView } from './components/RankingView.tsx';
import { RoundReviewView } from './components/RoundReviewView.tsx';
import { RulesView } from './components/RulesView.tsx';
import { TopBar } from './components/TopBar.tsx';
import { LEGAL_DOC_LINKS, LegalDocId } from './config/legalMeta.ts';
import {
  APP_DISPLAY_VERSION,
  APP_RELEASE_STAGE,
  APP_VERSION,
} from './config/version.ts';
import {
  DEFAULT_ACTIVE_CATEGORY_IDS,
  STANDARD_CATEGORIES,
} from './data/categories.ts';
import { BluetoothGameBridge } from './lib/bluetooth.ts';
import {
  addWordToDictionaryDb,
  applyDictionaryImport,
  buildDynamicIndex,
  deleteWordFromDictionaryDb,
  DictionaryEntry,
  DictionaryImportMode,
  DictionaryImportPreview,
  initializeDictionaryDb,
  restoreBuiltInWordsDb,
} from './lib/dictionaryDb.ts';
import { drawNextLetter } from './lib/letterPool.ts';
import { OnlineRoomClient } from './lib/onlineClient.ts';
import {
  BOT_NAMES,
  evaluateRound,
  generateBotAnswers,
} from './lib/scoring.ts';
import { soundEngine } from './lib/sound.ts';
import {
  clearLeaderboard,
  loadAutoSaveWords,
  loadCustomCategories,
  loadLeaderboard,
  loadLetterConfig,
  loadMuted,
  loadPlayerName,
  saveAutoSaveWords,
  saveCustomCategories,
  saveLeaderboardEntry,
  saveLetterConfig,
  saveMuted,
  savePlayerName,
} from './lib/storage.ts';
import {
  AnswersByCategory,
  AnswersByPlayer,
  AppTab,
  BluetoothSyncPacket,
  Category,
  GameConfig,
  GamePhase,
  LeaderboardEntry,
  LetterGroup,
  ManualOverrides,
  OnlineRoomSnapshot,
  Player,
  RoundSummary,
} from './types/game.ts';

const SAFE_SESSION_ID_RE = /^[a-zA-Z0-9_-]{1,48}$/;

function createSessionPlayerId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `p_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }
  return `p_${Math.random().toString(36).slice(2, 12)}`;
}

function getOrCreateSessionPlayerId(): string {
  if (typeof window === 'undefined') return 'local_player';
  try {
    const key = 'pm_session_player_id';
    const existing = window.sessionStorage.getItem(key);
    if (existing && SAFE_SESSION_ID_RE.test(existing)) return existing;
    const generated = createSessionPlayerId();
    window.sessionStorage.setItem(key, generated);
    return generated;
  } catch {
    return createSessionPlayerId();
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('play');
  const [openLegalDoc, setOpenLegalDoc] = useState<LegalDocId | null>(null);
  const legalTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [muted, setMuted] = useState<boolean>(() => {
    const initial = loadMuted();
    soundEngine.setMuted(initial);
    return initial;
  });

  const [customCategories, setCustomCategories] = useState<Category[]>(() =>
    loadCustomCategories()
  );
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() =>
    loadLeaderboard()
  );

  // IndexedDB dictionary state
  const [dictionaryEntries, setDictionaryEntries] = useState<DictionaryEntry[]>([]);
  const [dictionaryLoaded, setDictionaryLoaded] = useState(false);
  const [autoSaveWords, setAutoSaveWords] = useState<boolean>(() =>
    loadAutoSaveWords()
  );
  const [savedDictNotice, setSavedDictNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;
    initializeDictionaryDb().then((entries) => {
      if (!active) return;
      setDictionaryEntries(entries);
      setDictionaryLoaded(true);
    });
    return () => {
      active = false;
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const dynamicDictionaryIndex = useMemo(
    () => buildDynamicIndex(dictionaryEntries),
    [dictionaryEntries]
  );

  const showSavedNotice = useCallback((text: string) => {
    setSavedDictNotice(text);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => {
      setSavedDictNotice(null);
    }, 3000);
  }, []);

  const handleToggleAutoSave = useCallback((next: boolean) => {
    setAutoSaveWords(next);
    saveAutoSaveWords(next);
  }, []);

  const handleAddWordToDictionary = useCallback(
    async (categoryId: string, rawWord: string) => {
      const res = await addWordToDictionaryDb(categoryId, rawWord, 'user');
      if (res.entry && !res.alreadyExists) {
        const created = res.entry;
        setDictionaryEntries((prev) =>
          [...prev, created].sort((a, b) => a.word.localeCompare(b.word, 'pl-PL'))
        );
        showSavedNotice(`Dodano do słownika IndexedDB: „${created.word}”`);
      } else if (res.entry && res.alreadyExists) {
        showSavedNotice(`Słowo „${res.entry.word}” jest już w Twoim słowniku.`);
      }
      return { alreadyExists: res.alreadyExists };
    },
    [showSavedNotice]
  );

  const handleDeleteWordFromDictionary = useCallback(async (id: string) => {
    await deleteWordFromDictionaryDb(id);
    setDictionaryEntries((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const handleRestoreBuiltInWords = useCallback(async () => {
    const res = await restoreBuiltInWordsDb();
    setDictionaryEntries(res.entries);
    return res.addedCount;
  }, []);

  const handleApplyDictionaryImport = useCallback(
    async (preview: DictionaryImportPreview, mode: DictionaryImportMode) => {
      const res = await applyDictionaryImport(preview, mode, dictionaryEntries);
      setDictionaryEntries(res.entries);

      if (preview.newCategories.length > 0) {
        setCustomCategories((prev) => {
          const existingIds = new Set(prev.map((c) => c.id));
          const toAdd = preview.newCategories.filter((c) => !existingIds.has(c.id));
          if (toAdd.length === 0) return prev;
          const next = [...prev, ...toAdd];
          saveCustomCategories(next);
          return next;
        });
      }

      return { addedCount: res.addedCount, skippedCount: res.skippedCount };
    },
    [dictionaryEntries]
  );

  const [config, setConfig] = useState<GameConfig>(() => ({
    mode: 'solo',
    rounds: 5,
    timeLimitSeconds: 60,
    categoryIds: [...DEFAULT_ACTIVE_CATEGORY_IDS],
    letterConfig: loadLetterConfig(),
    playerName: loadPlayerName(),
    botCount: 2,
    botDifficulty: 'sredni',
    passAndPlayNames: ['Ania', 'Kuba'],
  }));

  // Local game state (Solo, Pass-and-Play, Bluetooth)
  const [phase, setPhase] = useState<GamePhase>('LOBBY');
  const [players, setPlayers] = useState<Player[]>([]);
  const [currentRound, setCurrentRound] = useState(0);
  const [usedLetters, setUsedLetters] = useState<string[]>([]);
  const [currentLetter, setCurrentLetter] = useState<string>('A');
  const [currentLetterGroup, setCurrentLetterGroup] =
    useState<LetterGroup>('samogloska');
  const [activeTurnIdx, setActiveTurnIdx] = useState(0);
  const [draftAnswers, setDraftAnswers] = useState<AnswersByCategory>({});
  const [answersByPlayer, setAnswersByPlayer] = useState<AnswersByPlayer>({});
  const [manualOverrides, setManualOverrides] = useState<ManualOverrides>({});
  const [roundHistory, setRoundHistory] = useState<
    Array<{
      roundNumber: number;
      letter: string;
      letterGroup: LetterGroup;
      pointsByPlayer: Record<string, number>;
    }>
  >([]);
  const [timeRemaining, setTimeRemaining] = useState(60);
  const [savedGameOver, setSavedGameOver] = useState(false);
  const [sessionUniqueCount, setSessionUniqueCount] = useState(0);
  const [sessionValidCount, setSessionValidCount] = useState(0);

  // Online room state (WebSocket)
  const [onlinePlayerId] = useState<string>(() => getOrCreateSessionPlayerId());
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoomSnapshot | null>(null);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [onlineConnecting, setOnlineConnecting] = useState(false);
  const [onlineDraftAnswers, setOnlineDraftAnswers] =
    useState<AnswersByCategory>({});
  const [onlineTimeRemaining, setOnlineTimeRemaining] = useState(60);
  const [onlineSavedGameOver, setOnlineSavedGameOver] = useState(false);
  const onlineClientRef = useRef<OnlineRoomClient | null>(null);
  const lastOnlineRoundRef = useRef<number>(0);

  // Bluetooth bridge state
  const btBridgeRef = useRef<BluetoothGameBridge | null>(null);
  const [btConnectedDevice, setBtConnectedDevice] = useState<string | null>(null);
  const [btStatusText, setBtStatusText] = useState<string | null>(null);
  const [btConnecting, setBtConnecting] = useState(false);
  const btRemotePlayerId = 'bt_peer';

  const lastTickRef = useRef<number>(-1);

  const allCategories = useMemo(
    () => [...STANDARD_CATEGORIES, ...customCategories],
    [customCategories]
  );

  const activeCategories = useMemo(() => {
    const selected = allCategories.filter((c) => config.categoryIds.includes(c.id));
    return selected.length > 0 ? selected : STANDARD_CATEGORIES.slice(0, 6);
  }, [allCategories, config.categoryIds]);

  const handleUpdateConfig = useCallback((next: GameConfig) => {
    setConfig(next);
    savePlayerName(next.playerName);
    saveLetterConfig(next.letterConfig);
  }, []);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    saveMuted(next);
  };

  // --- Custom categories CRUD ---
  const handleAddCustomCategory = (cat: Category) => {
    const next = [...customCategories, cat];
    setCustomCategories(next);
    saveCustomCategories(next);
    setConfig((prev) => ({
      ...prev,
      categoryIds: Array.from(new Set([...prev.categoryIds, cat.id])),
    }));
  };

  const handleUpdateCustomCategory = (cat: Category) => {
    const next = customCategories.map((c) => (c.id === cat.id ? cat : c));
    setCustomCategories(next);
    saveCustomCategories(next);
  };

  const handleDeleteCustomCategory = (id: string) => {
    const next = customCategories.filter((c) => c.id !== id);
    setCustomCategories(next);
    saveCustomCategories(next);
    setConfig((prev) => {
      const remaining = prev.categoryIds.filter((cid) => cid !== id);
      return {
        ...prev,
        categoryIds:
          remaining.length > 0 ? remaining : [...DEFAULT_ACTIVE_CATEGORY_IDS],
      };
    });
  };

  const handleToggleCategoryActive = (id: string) => {
    setConfig((prev) => {
      const exists = prev.categoryIds.includes(id);
      if (exists && prev.categoryIds.length <= 1) return prev;
      return {
        ...prev,
        categoryIds: exists
          ? prev.categoryIds.filter((cid) => cid !== id)
          : [...prev.categoryIds, id],
      };
    });
  };

  // --- Local game round helpers ---
  const startDrawingLocalRound = useCallback(
    (
      nextRoundNum: number,
      prevUsed: string[],
      prevGroup: LetterGroup | null
    ) => {
      const { letter, group } = drawNextLetter(
        config.letterConfig.enabledLetters,
        prevUsed,
        config.letterConfig.drawOrder,
        prevGroup
      );
      setCurrentRound(nextRoundNum);
      setCurrentLetter(letter);
      setCurrentLetterGroup(group);
      setUsedLetters([...prevUsed, letter]);
      setActiveTurnIdx(0);
      setDraftAnswers({});
      setAnswersByPlayer({});
      setManualOverrides({});
      setTimeRemaining(config.timeLimitSeconds);
      lastTickRef.current = -1;
      setPhase('DRAWING');

      if (config.mode === 'bluetooth' && btBridgeRef.current?.isConnected()) {
        btBridgeRef.current
          .sendPacket({
            type: 'START_ROUND',
            roundNumber: nextRoundNum,
            letter,
            letterGroup: group,
            timeLimitSeconds: config.timeLimitSeconds,
            timestamp: Date.now(),
          })
          .catch(() => {});
      }
    },
    [config.letterConfig, config.timeLimitSeconds, config.mode]
  );

  const handleStartLocalGame = useCallback(
    (overrideMode?: GameConfig['mode']) => {
      const effectiveMode = overrideMode ?? config.mode;
      let initialPlayers: Player[] = [];
      if (effectiveMode === 'solo') {
        const human: Player = {
          id: 'human',
          name: config.playerName.trim() || 'Gracz',
          isBot: false,
          score: 0,
        };
        const bots: Player[] = Array.from({ length: config.botCount }).map(
          (_, i) => ({
            id: `bot_${i}`,
            name: BOT_NAMES[i % BOT_NAMES.length],
            isBot: true,
            botDifficulty: config.botDifficulty,
            score: 0,
          })
        );
        initialPlayers = [human, ...bots];
      } else if (effectiveMode === 'pass-and-play') {
        initialPlayers = config.passAndPlayNames.map((name, i) => ({
          id: `local_${i}`,
          name: name.trim() || `Gracz ${i + 1}`,
          isBot: false,
          score: 0,
        }));
      } else if (effectiveMode === 'bluetooth') {
        initialPlayers = [
          {
            id: 'human',
            name: config.playerName.trim() || 'Ty',
            isBot: false,
            score: 0,
          },
          {
            id: btRemotePlayerId,
            name: btConnectedDevice || 'Gracz Bluetooth',
            isBot: false,
            score: 0,
          },
        ];
      }

      if (overrideMode) {
        setConfig((prev) => ({ ...prev, mode: overrideMode }));
      }
      setPlayers(initialPlayers);
      setRoundHistory([]);
      setUsedLetters([]);
      setSavedGameOver(false);
      setSessionUniqueCount(0);
      setSessionValidCount(0);
      setActiveTab('play');
      startDrawingLocalRound(1, [], null);
    },
    [config, btConnectedDevice, startDrawingLocalRound]
  );

  const handleFinishLocalDraw = useCallback(() => {
    if (config.mode === 'pass-and-play') {
      setPhase('HANDOFF');
    } else {
      setTimeRemaining(config.timeLimitSeconds);
      lastTickRef.current = -1;
      setPhase('PLAYING');
    }
  }, [config.mode, config.timeLimitSeconds]);

  const handleSubmitLocalAnswers = useCallback(() => {
    if (phase !== 'PLAYING') return;
    soundEngine.playChime();

    if (config.mode === 'solo') {
      const nextAnswers: AnswersByPlayer = { human: { ...draftAnswers } };
      players
        .filter((p) => p.isBot)
        .forEach((bot) => {
          nextAnswers[bot.id] = generateBotAnswers({
            letter: currentLetter,
            categories: activeCategories,
            difficulty: bot.botDifficulty ?? 'sredni',
            strictPolishDiacritics: config.letterConfig.strictPolishDiacritics,
            externalDictionary: dictionaryLoaded
              ? dynamicDictionaryIndex
              : undefined,
          });
        });
      setAnswersByPlayer(nextAnswers);
      setPhase('ROUND_REVIEW');
      return;
    }

    if (config.mode === 'pass-and-play') {
      const currentPlayer = players[activeTurnIdx];
      const merged: AnswersByPlayer = {
        ...answersByPlayer,
        [currentPlayer.id]: { ...draftAnswers },
      };
      setAnswersByPlayer(merged);
      setDraftAnswers({});

      if (activeTurnIdx + 1 < players.length) {
        setActiveTurnIdx(activeTurnIdx + 1);
        setPhase('HANDOFF');
      } else {
        setPhase('ROUND_REVIEW');
      }
      return;
    }

    if (config.mode === 'bluetooth') {
      setAnswersByPlayer((prev) => ({
        ...prev,
        human: { ...draftAnswers },
      }));
      if (btBridgeRef.current?.isConnected()) {
        btBridgeRef.current
          .sendPacket({
            type: 'SUBMIT_ANSWERS',
            roundNumber: currentRound,
            senderName: config.playerName,
            answers: { ...draftAnswers },
            timestamp: Date.now(),
          })
          .catch(() => {});
      }
      setPhase('ROUND_REVIEW');
    }
  }, [
    phase,
    config.mode,
    config.letterConfig.strictPolishDiacritics,
    config.playerName,
    draftAnswers,
    players,
    currentLetter,
    currentRound,
    activeCategories,
    activeTurnIdx,
    answersByPlayer,
    dictionaryLoaded,
    dynamicDictionaryIndex,
  ]);

  // Countdown timer for local games
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    if (timeRemaining <= 0) {
      handleSubmitLocalAnswers();
      return;
    }
    if (timeRemaining <= 10 && lastTickRef.current !== timeRemaining) {
      lastTickRef.current = timeRemaining;
      soundEngine.playTick(timeRemaining <= 3);
    }
    const timer = setTimeout(() => {
      setTimeRemaining((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [phase, timeRemaining, handleSubmitLocalAnswers]);

  const localRoundSummary: RoundSummary | null = useMemo(() => {
    if (phase !== 'ROUND_REVIEW') return null;
    return evaluateRound({
      roundNumber: currentRound,
      letter: currentLetter,
      letterGroup: currentLetterGroup,
      players,
      categories: activeCategories,
      answersByPlayer,
      manualOverrides,
      strictPolishDiacritics: config.letterConfig.strictPolishDiacritics,
      externalDictionary: dictionaryLoaded ? dynamicDictionaryIndex : undefined,
    });
  }, [
    phase,
    currentRound,
    currentLetter,
    currentLetterGroup,
    players,
    activeCategories,
    answersByPlayer,
    manualOverrides,
    config.letterConfig.strictPolishDiacritics,
    dictionaryLoaded,
    dynamicDictionaryIndex,
  ]);

  const handleResolveLocalDispute = (
    overrideKey: string,
    decision: 'accepted' | 'rejected'
  ) => {
    if (decision === 'accepted') soundEngine.playAccept();
    else soundEngine.playReject();
    setManualOverrides((prev) => ({ ...prev, [overrideKey]: decision }));

    if (decision === 'accepted' && autoSaveWords) {
      const parts = overrideKey.split('::');
      if (parts.length === 2 && parts[0] && parts[1]) {
        const [playerId, categoryId] = parts;
        const word = (answersByPlayer[playerId]?.[categoryId] ?? '').trim();
        if (word.length >= 2) {
          void handleAddWordToDictionary(categoryId, word);
        }
      }
    }

    if (config.mode === 'bluetooth' && btBridgeRef.current?.isConnected()) {
      btBridgeRef.current
        .sendPacket({
          type: 'DISPUTE_DECISION',
          overrideKey,
          decision,
          timestamp: Date.now(),
        })
        .catch(() => {});
    }
  };

  const handleNextLocalRound = () => {
    if (!localRoundSummary) return;
    const updatedPlayers = players.map((p) => ({
      ...p,
      score: p.score + (localRoundSummary.roundPointsByPlayer[p.id] ?? 0),
    }));
    const nextHistory = [
      ...roundHistory,
      {
        roundNumber: currentRound,
        letter: currentLetter,
        letterGroup: currentLetterGroup,
        pointsByPlayer: localRoundSummary.roundPointsByPlayer,
      },
    ];

    // Accumulate session word stats for primary human/winner
    const humanId = config.mode === 'pass-and-play' ? updatedPlayers[0]?.id : 'human';
    let addUnique = 0;
    let addValid = 0;
    localRoundSummary.categoryReviews.forEach((cr) => {
      const entry = cr.entries.find((e) => e.playerId === humanId);
      if (entry && entry.points > 0) {
        addValid += 1;
        if (!entry.isDuplicate) addUnique += 1;
      }
    });
    const nextUnique = sessionUniqueCount + addUnique;
    const nextValid = sessionValidCount + addValid;

    setPlayers(updatedPlayers);
    setRoundHistory(nextHistory);
    setSessionUniqueCount(nextUnique);
    setSessionValidCount(nextValid);

    if (currentRound >= config.rounds) {
      soundEngine.playChime();
      setPhase('GAME_OVER');

      // Save best entry locally
      const sorted = [...updatedPlayers].sort((a, b) => b.score - a.score);
      const topEntryPlayer =
        config.mode === 'pass-and-play'
          ? sorted[0]
          : updatedPlayers.find((p) => p.id === 'human') ?? sorted[0];

      if (topEntryPlayer) {
        const entry: LeaderboardEntry = {
          id: `lb_${Date.now().toString(36)}`,
          playerName: topEntryPlayer.name,
          mode: config.mode,
          score: topEntryPlayer.score,
          rounds: config.rounds,
          avgPerRound: topEntryPlayer.score / Math.max(1, config.rounds),
          uniqueWords: nextUnique,
          validWords: nextValid,
          totalCategories: config.rounds * activeCategories.length,
          won: sorted[0]?.id === topEntryPlayer.id,
          createdAt: new Date().toISOString(),
        };
        setLeaderboard(saveLeaderboardEntry(entry));
        setSavedGameOver(true);
      }
    } else {
      startDrawingLocalRound(currentRound + 1, usedLetters, currentLetterGroup);
    }
  };

  // --- Online WebSocket room handlers ---
  const ensureOnlineClient = useCallback(() => {
    if (!onlineClientRef.current) {
      onlineClientRef.current = new OnlineRoomClient(
        onlinePlayerId,
        (room, err) => {
          setOnlineConnecting(false);
          if (err) {
            setOnlineError(err);
            return;
          }
          setOnlineError(null);
          setOnlineRoom(room);
        }
      );
    }
    return onlineClientRef.current;
  }, [onlinePlayerId]);

  useEffect(() => {
    return () => {
      onlineClientRef.current?.disconnect();
      btBridgeRef.current?.disconnect();
    };
  }, []);

  // Reset online draft answers on new round
  useEffect(() => {
    if (!onlineRoom) return;
    if (onlineRoom.currentRound !== lastOnlineRoundRef.current) {
      lastOnlineRoundRef.current = onlineRoom.currentRound;
      setOnlineDraftAnswers({});
      if (onlineRoom.phase === 'DRAWING') {
        setOnlineSavedGameOver(false);
      }
    }
  }, [onlineRoom]);

  // Synchronized online countdown based on server roundEndsAt
  useEffect(() => {
    if (!onlineRoom || onlineRoom.phase !== 'PLAYING' || !onlineRoom.roundEndsAt) {
      return;
    }
    const updateClock = () => {
      const secs = Math.max(
        0,
        Math.ceil(((onlineRoom.roundEndsAt ?? 0) - Date.now()) / 1000)
      );
      setOnlineTimeRemaining(secs);
      if (secs <= 10 && secs > 0 && lastTickRef.current !== secs) {
        lastTickRef.current = secs;
        soundEngine.playTick(secs <= 3);
      }
    };
    updateClock();
    const interval = setInterval(updateClock, 250);
    return () => clearInterval(interval);
  }, [onlineRoom]);

  // Auto-save online game score locally when reaching GAME_OVER
  useEffect(() => {
    if (
      !onlineRoom ||
      onlineRoom.phase !== 'GAME_OVER' ||
      onlineSavedGameOver
    ) {
      return;
    }
    const me = onlineRoom.players.find((p) => p.id === onlinePlayerId);
    const sorted = [...onlineRoom.players].sort((a, b) => b.score - a.score);
    if (me) {
      const entry: LeaderboardEntry = {
        id: `lb_on_${Date.now().toString(36)}`,
        playerName: me.name,
        mode: 'online',
        score: me.score,
        rounds: onlineRoom.rounds,
        avgPerRound: me.score / Math.max(1, onlineRoom.rounds),
        uniqueWords: 0,
        validWords: 0,
        totalCategories: onlineRoom.rounds * onlineRoom.categories.length,
        won: sorted[0]?.id === me.id,
        createdAt: new Date().toISOString(),
      };
      setLeaderboard(saveLeaderboardEntry(entry));
      setOnlineSavedGameOver(true);
      soundEngine.playChime();
    }
  }, [onlineRoom, onlinePlayerId, onlineSavedGameOver]);

  const handleCreateOnlineRoom = async () => {
    setOnlineConnecting(true);
    setOnlineError(null);
    try {
      await ensureOnlineClient().createRoom({
        playerName: config.playerName.trim() || 'Gracz',
        rounds: config.rounds,
        timeLimitSeconds: config.timeLimitSeconds,
        categories: activeCategories,
        letterConfig: config.letterConfig,
      });
    } catch (err) {
      setOnlineConnecting(false);
      setOnlineError(
        err instanceof Error ? err.message : 'Nie udało się utworzyć pokoju.'
      );
    }
  };

  const handleJoinOnlineRoom = async (code: string) => {
    setOnlineConnecting(true);
    setOnlineError(null);
    try {
      await ensureOnlineClient().joinRoom(
        code,
        config.playerName.trim() || 'Gracz'
      );
    } catch (err) {
      setOnlineConnecting(false);
      setOnlineError(
        err instanceof Error ? err.message : 'Nie udało się dołączyć do pokoju.'
      );
    }
  };

  const handleLeaveOnlineRoom = () => {
    onlineClientRef.current?.disconnect();
    onlineClientRef.current = null;
    setOnlineRoom(null);
    setOnlineError(null);
  };

  const handleSyncOnlineConfig = () => {
    ensureOnlineClient().updateConfig({
      rounds: config.rounds,
      timeLimitSeconds: config.timeLimitSeconds,
      categories: activeCategories,
      letterConfig: config.letterConfig,
    });
  };

  const onlineRoundSummary: RoundSummary | null = useMemo(() => {
    if (
      !onlineRoom ||
      onlineRoom.phase !== 'ROUND_REVIEW' ||
      !onlineRoom.currentLetter ||
      !onlineRoom.currentLetterGroup
    ) {
      return null;
    }
    return evaluateRound({
      roundNumber: onlineRoom.currentRound,
      letter: onlineRoom.currentLetter,
      letterGroup: onlineRoom.currentLetterGroup,
      players: onlineRoom.players,
      categories: onlineRoom.categories,
      answersByPlayer: onlineRoom.answersByPlayer,
      manualOverrides: onlineRoom.manualOverrides,
      strictPolishDiacritics: onlineRoom.letterConfig.strictPolishDiacritics,
    });
  }, [onlineRoom]);

  // --- Bluetooth handlers ---
  const handleConnectBluetooth = async () => {
    if (!btBridgeRef.current) {
      btBridgeRef.current = new BluetoothGameBridge();
      btBridgeRef.current.setListeners(
        (packet: BluetoothSyncPacket) => {
          if (packet.type === 'START_ROUND' && packet.letter && packet.letterGroup) {
            setCurrentRound(packet.roundNumber ?? 1);
            setCurrentLetter(packet.letter);
            setCurrentLetterGroup(packet.letterGroup);
            setTimeRemaining(packet.timeLimitSeconds ?? config.timeLimitSeconds);
            setPhase('PLAYING');
          } else if (packet.type === 'SUBMIT_ANSWERS' && packet.answers) {
            setAnswersByPlayer((prev) => ({
              ...prev,
              [btRemotePlayerId]: packet.answers!,
            }));
          } else if (
            packet.type === 'DISPUTE_DECISION' &&
            packet.overrideKey &&
            packet.decision
          ) {
            setManualOverrides((prev) => ({
              ...prev,
              [packet.overrideKey!]: packet.decision!,
            }));
          }
        },
        () => {
          setBtConnectedDevice(null);
          setBtStatusText('Rozłączono połączenie Bluetooth.');
        }
      );
    }

    setBtConnecting(true);
    setBtStatusText('Otwieranie okna wyboru urządzenia Bluetooth...');
    try {
      const name = await btBridgeRef.current.connect();
      setBtConnectedDevice(name);
      setBtStatusText(`Połączono z profilem GATT: ${name}`);
    } catch (err) {
      setBtStatusText(
        err instanceof Error
          ? err.message
          : 'Anulowano wybór lub urządzenie nie udostępnia usługi GATT.'
      );
    } finally {
      setBtConnecting(false);
    }
  };

  const handleDisconnectBluetooth = () => {
    btBridgeRef.current?.disconnect();
    setBtConnectedDevice(null);
    setBtStatusText('Rozłączono.');
  };

  // Determine whether we are currently inside an active match (online or local)
  const inOnlineMatch = Boolean(onlineRoom && onlineRoom.phase !== 'LOBBY');
  const inLocalMatch = phase !== 'LOBBY';
  const inActiveGame = inOnlineMatch || inLocalMatch;

  const handleQuickStart = () => {
    if (inActiveGame) {
      setActiveTab('play');
      return;
    }
    handleStartLocalGame('solo');
  };

  const isHostOnline = Boolean(
    onlineRoom && onlineRoom.hostId === onlinePlayerId
  );
  const myOnlineSubmitted = Boolean(
    onlineRoom && onlineRoom.submittedPlayerIds.includes(onlinePlayerId)
  );

  return (
    <div className="min-h-screen desk-backdrop flex flex-col">
      <TopBar
        activeTab={activeTab}
        inActiveGame={inActiveGame}
        onSelectTab={setActiveTab}
        onQuickStart={handleQuickStart}
      />

      <OfflineBanner />

      <main className="mx-auto w-full max-w-6xl flex-1 px-3 sm:px-6 lg:px-8 py-6 sm:py-9">
        <div className="graph-paper-sheet margin-ruled rounded-md border border-[rgba(48,36,22,0.16)] px-5 py-7 sm:px-10 sm:py-10 md:pl-16">
          {activeTab === 'categories' && (
            <CategoriesView
              customCategories={customCategories}
              activeCategoryIds={config.categoryIds}
              onAddCustom={handleAddCustomCategory}
              onUpdateCustom={handleUpdateCustomCategory}
              onDeleteCustom={handleDeleteCustomCategory}
              onToggleActive={handleToggleCategoryActive}
            />
          )}

          {activeTab === 'dictionary' && (
            <DictionaryView
              entries={dictionaryEntries}
              allCategories={allCategories}
              autoSaveWords={autoSaveWords}
              onToggleAutoSave={handleToggleAutoSave}
              onAddWord={handleAddWordToDictionary}
              onDeleteWord={handleDeleteWordFromDictionary}
              onRestoreBuiltIn={handleRestoreBuiltInWords}
              onApplyImport={handleApplyDictionaryImport}
            />
          )}

          {activeTab === 'ranking' && (
            <RankingView
              entries={leaderboard}
              onClear={() => setLeaderboard(clearLeaderboard())}
            />
          )}

          {activeTab === 'rules' && <RulesView />}

          {activeTab === 'play' && (
            <>
              {/* Aktywna gra online */}
              {inOnlineMatch && onlineRoom ? (
                <>
                  {onlineRoom.phase === 'DRAWING' &&
                    onlineRoom.currentLetter &&
                    onlineRoom.currentLetterGroup && (
                      <DrawingView
                        roundNumber={onlineRoom.currentRound}
                        totalRounds={onlineRoom.rounds}
                        finalLetter={onlineRoom.currentLetter}
                        letterGroup={onlineRoom.currentLetterGroup}
                        enabledLetters={onlineRoom.letterConfig.enabledLetters}
                      />
                    )}

                  {onlineRoom.phase === 'PLAYING' &&
                    onlineRoom.currentLetter &&
                    onlineRoom.currentLetterGroup &&
                    (!myOnlineSubmitted ? (
                      <ActiveRoundView
                        roundNumber={onlineRoom.currentRound}
                        totalRounds={onlineRoom.rounds}
                        letter={onlineRoom.currentLetter}
                        letterGroup={onlineRoom.currentLetterGroup}
                        playerName={
                          onlineRoom.players.find((p) => p.id === onlinePlayerId)
                            ?.name ?? config.playerName
                        }
                        categories={onlineRoom.categories}
                        timeRemainingSeconds={onlineTimeRemaining}
                        timeLimitSeconds={onlineRoom.timeLimitSeconds}
                        strictPolishDiacritics={
                          onlineRoom.letterConfig.strictPolishDiacritics
                        }
                        answers={onlineDraftAnswers}
                        onChangeAnswer={(catId, val) =>
                          setOnlineDraftAnswers((prev) => ({
                            ...prev,
                            [catId]: val,
                          }))
                        }
                        onSubmit={() => {
                          soundEngine.playChime();
                          ensureOnlineClient().submitAnswers(onlineDraftAnswers);
                        }}
                        isHost={isHostOnline}
                        onForceEnd={() => ensureOnlineClient().forceEndRound()}
                        submittedCountLabel={`Wysłano: ${onlineRoom.submittedPlayerIds.length}/${onlineRoom.players.length}`}
                      />
                    ) : (
                      <WaitingOthersView
                        players={onlineRoom.players}
                        submittedIds={onlineRoom.submittedPlayerIds}
                        timeRemainingSeconds={onlineTimeRemaining}
                        isHost={isHostOnline}
                        onForceEnd={() => ensureOnlineClient().forceEndRound()}
                      />
                    ))}

                  {onlineRoom.phase === 'ROUND_REVIEW' && onlineRoundSummary && (
                    <RoundReviewView
                      summary={onlineRoundSummary}
                      players={onlineRoom.players}
                      totalRounds={onlineRoom.rounds}
                      isLastRound={onlineRoom.currentRound >= onlineRoom.rounds}
                      canResolveDisputes={true}
                      canAdvance={isHostOnline}
                      disputeVotes={onlineRoom.disputeVotes}
                      scoresIncludeCurrentRound={true}
                      autoSaveWords={autoSaveWords}
                      savedNotice={savedDictNotice}
                      onToggleAutoSave={handleToggleAutoSave}
                      onSaveWordToDictionary={(catId, word) => {
                        void handleAddWordToDictionary(catId, word);
                      }}
                      onResolve={(key, decision) => {
                        if (decision === 'accepted') soundEngine.playAccept();
                        else soundEngine.playReject();
                        if (decision === 'accepted' && autoSaveWords) {
                          const parts = key.split('::');
                          if (parts.length === 2 && parts[0] && parts[1]) {
                            const [playerId, categoryId] = parts;
                            const word = (
                              onlineRoom.answersByPlayer[playerId]?.[categoryId] ??
                              ''
                            ).trim();
                            if (word.length >= 2) {
                              void handleAddWordToDictionary(categoryId, word);
                            }
                          }
                        }
                        ensureOnlineClient().resolveDispute(key, decision);
                      }}
                      onNext={() => ensureOnlineClient().nextRound()}
                    />
                  )}

                  {onlineRoom.phase === 'GAME_OVER' && (
                    <GameOverView
                      players={onlineRoom.players}
                      roundHistory={onlineRoom.roundHistory}
                      savedToRanking={onlineSavedGameOver}
                      onPlayAgain={() => {
                        if (isHostOnline) {
                          ensureOnlineClient().rematch();
                        } else {
                          handleLeaveOnlineRoom();
                        }
                      }}
                      onBackToLobby={handleLeaveOnlineRoom}
                      onViewRanking={() => {
                        handleLeaveOnlineRoom();
                        setActiveTab('ranking');
                      }}
                    />
                  )}
                </>
              ) : (
                /* Gry lokalne (Solo, Pass-and-Play, Bluetooth) */
                <>
                  {phase === 'LOBBY' && (
                    <LobbyView
                      config={config}
                      allCategories={allCategories}
                      onChangeConfig={handleUpdateConfig}
                      onStartLocalGame={() => handleStartLocalGame()}
                      onGoToCategories={() => setActiveTab('categories')}
                      onlineRoom={onlineRoom}
                      onlinePlayerId={onlinePlayerId}
                      onlineError={onlineError}
                      onlineConnecting={onlineConnecting}
                      onCreateOnlineRoom={handleCreateOnlineRoom}
                      onJoinOnlineRoom={handleJoinOnlineRoom}
                      onLeaveOnlineRoom={handleLeaveOnlineRoom}
                      onStartOnlineGame={() => ensureOnlineClient().startGame()}
                      onSyncOnlineConfig={handleSyncOnlineConfig}
                      btConnectedDevice={btConnectedDevice}
                      btStatusText={btStatusText}
                      btConnecting={btConnecting}
                      onConnectBluetooth={handleConnectBluetooth}
                      onDisconnectBluetooth={handleDisconnectBluetooth}
                      onStartBluetoothSoloRound={() => handleStartLocalGame('bluetooth')}
                    />
                  )}

                  {phase === 'DRAWING' && (
                    <DrawingView
                      roundNumber={currentRound}
                      totalRounds={config.rounds}
                      finalLetter={currentLetter}
                      letterGroup={currentLetterGroup}
                      enabledLetters={config.letterConfig.enabledLetters}
                      onFinishReveal={handleFinishLocalDraw}
                    />
                  )}

                  {phase === 'HANDOFF' && players[activeTurnIdx] && (
                    <HandoffView
                      nextPlayerName={players[activeTurnIdx].name}
                      roundNumber={currentRound}
                      letter={currentLetter}
                      letterGroup={currentLetterGroup}
                      timeLimitSeconds={config.timeLimitSeconds}
                      onReady={() => {
                        setTimeRemaining(config.timeLimitSeconds);
                        lastTickRef.current = -1;
                        setPhase('PLAYING');
                      }}
                    />
                  )}

                  {phase === 'PLAYING' && (
                    <ActiveRoundView
                      roundNumber={currentRound}
                      totalRounds={config.rounds}
                      letter={currentLetter}
                      letterGroup={currentLetterGroup}
                      playerName={
                        config.mode === 'pass-and-play'
                          ? players[activeTurnIdx]?.name ?? 'Gracz'
                          : players[0]?.name ?? config.playerName
                      }
                      categories={activeCategories}
                      timeRemainingSeconds={timeRemaining}
                      timeLimitSeconds={config.timeLimitSeconds}
                      strictPolishDiacritics={
                        config.letterConfig.strictPolishDiacritics
                      }
                      answers={draftAnswers}
                      onChangeAnswer={(catId, val) =>
                        setDraftAnswers((prev) => ({ ...prev, [catId]: val }))
                      }
                      onSubmit={handleSubmitLocalAnswers}
                    />
                  )}

                  {phase === 'ROUND_REVIEW' && localRoundSummary && (
                    <RoundReviewView
                      summary={localRoundSummary}
                      players={players}
                      totalRounds={config.rounds}
                      isLastRound={currentRound >= config.rounds}
                      canResolveDisputes={true}
                      canAdvance={true}
                      autoSaveWords={autoSaveWords}
                      savedNotice={savedDictNotice}
                      onToggleAutoSave={handleToggleAutoSave}
                      onSaveWordToDictionary={(catId, word) => {
                        void handleAddWordToDictionary(catId, word);
                      }}
                      onResolve={handleResolveLocalDispute}
                      onNext={handleNextLocalRound}
                    />
                  )}

                  {phase === 'GAME_OVER' && (
                    <GameOverView
                      players={players}
                      roundHistory={roundHistory}
                      savedToRanking={savedGameOver}
                      onPlayAgain={() => handleStartLocalGame()}
                      onBackToLobby={() => setPhase('LOBBY')}
                      onViewRanking={() => {
                        setPhase('LOBBY');
                        setActiveTab('ranking');
                      }}
                    />
                  )}
                </>
              )}
            </>
          )}
        </div>
      </main>

      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 pb-6 text-xs text-[#4C4438]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span>Państwa Miasta</span>
          <span
            className="font-mono tabular-nums text-[#58606D]"
            title={`Wersja ${APP_VERSION} (${APP_RELEASE_STAGE})`}
          >
            {APP_DISPLAY_VERSION}
          </span>
          <span aria-hidden="true">·</span>
          <span>Działa offline (IndexedDB)</span>
          <PWAInstallButton />
          <span aria-hidden="true" className="hidden sm:inline">·</span>
          <nav aria-label="Dokumenty prawne" className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {(['privacy', 'terms', 'license'] as LegalDocId[]).map((docId) => (
              <button
                key={docId}
                type="button"
                onClick={(e) => {
                  legalTriggerRef.current = e.currentTarget;
                  setOpenLegalDoc(docId);
                }}
                className="underline-offset-2 hover:text-[#1E4D8C] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E4D8C]"
              >
                {LEGAL_DOC_LINKS[docId].label}
              </button>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-4">
          {inActiveGame && (
            <button
              type="button"
              onClick={() => {
                if (inOnlineMatch) {
                  handleLeaveOnlineRoom();
                } else {
                  setPhase('LOBBY');
                }
                setActiveTab('play');
              }}
              className="font-medium underline underline-offset-2 hover:text-[#23272E]"
            >
              Zakończ partię i wróć do ustawień
            </button>
          )}
          <button
            type="button"
            onClick={toggleMute}
            className="inline-flex items-center gap-1.5 font-medium hover:text-[#23272E]"
          >
            {muted ? (
              <>
                <VolumeX className="h-3.5 w-3.5" />
                Dźwięk wył.
              </>
            ) : (
              <>
                <Volume2 className="h-3.5 w-3.5" />
                Dźwięk wł.
              </>
            )}
          </button>
        </div>
      </footer>

      {openLegalDoc && (
        <LegalDocsModal
          activeDoc={openLegalDoc}
          onSelectDoc={setOpenLegalDoc}
          onClose={() => {
            setOpenLegalDoc(null);
            const trigger = legalTriggerRef.current;
            legalTriggerRef.current = null;
            window.setTimeout(() => trigger?.focus(), 0);
          }}
        />
      )}
    </div>
  );
}
