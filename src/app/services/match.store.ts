import { computed, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PlayerTone } from '../models/board';
import { FeedItem } from '../models/feed-item';
import { GuessResult, MatchEnded, MatchEvent, OpponentProgress } from '../models/game-contract';
import { MAX_ATTEMPTS, WORD_LENGTH } from '../models/game-rules';
import { opponentRows, playerRows, progressOf } from '../utils/board';
import { keyStatuses } from '../utils/letter-status';
import { countLabel, errorMessage } from '../utils/text';
import { GameApi } from './game-api';

const FEED_SIZE = 3;

export interface MatchInfo {
  id: string;
  opponent: string;
}

@Injectable({ providedIn: 'root' })
export class MatchStore {
  private readonly api = inject(GameApi);
  private nextFeedId = 0;
  private clock: ReturnType<typeof setInterval> | null = null;

  readonly match = signal<MatchInfo | null>(null);
  readonly started = signal(false);
  readonly elapsedSeconds = signal(0);
  readonly guesses = signal<GuessResult[]>([]);
  readonly input = signal('');
  readonly submitting = signal(false);
  readonly message = signal<string | null>(null);
  readonly opponentGuesses = signal<OpponentProgress[]>([]);
  readonly opponentTyping = signal(0);
  readonly feed = signal<FeedItem[]>([]);
  readonly result = signal<MatchEnded | null>(null);

  readonly playing = computed(() => this.started() && !this.result());
  readonly canType = computed(
    () => this.playing() && !this.submitting() && this.guesses().length < MAX_ATTEMPTS,
  );

  readonly playerRows = computed(() => playerRows(this.guesses(), this.input()));
  readonly opponentRows = computed(() => opponentRows(this.opponentGuesses()));
  readonly playerHits = computed(() => progressOf(this.guesses().map((guess) => guess.hits)));
  readonly opponentHits = computed(() => progressOf(this.opponentGuesses().map((guess) => guess.hits)));
  readonly playerAttempt = computed(() => Math.min(this.guesses().length + 1, MAX_ATTEMPTS));
  readonly opponentAttempt = computed(() => Math.min(this.opponentGuesses().length + 1, MAX_ATTEMPTS));
  readonly keyStatuses = computed(() => keyStatuses(this.guesses()));

  constructor() {
    this.api.events$.pipe(takeUntilDestroyed()).subscribe((event) => this.handle(event));
  }

  type(letter: string): void {
    if (!this.canType() || this.input().length >= WORD_LENGTH) {
      return;
    }
    this.input.update((input) => input + letter);
    this.onInputChanged();
  }

  erase(): void {
    if (!this.canType() || this.input().length === 0) {
      return;
    }
    this.input.update((input) => input.slice(0, -1));
    this.onInputChanged();
  }

  async submit(): Promise<void> {
    if (!this.canType()) {
      return;
    }

    const word = this.input();
    if (word.length < WORD_LENGTH) {
      this.message.set(`A palavra precisa ter ${WORD_LENGTH} letras`);
      return;
    }

    this.submitting.set(true);

    try {
      const result = await this.api.sendGuess(word);
      this.guesses.update((guesses) => [...guesses, result]);
      this.input.set('');
      this.addFeed(
        'player',
        `Você enviou o palpite ${result.seq}`,
        `${result.word} · ${countLabel(result.hits, 'posição', 'posições')}`,
      );
    } catch (error) {
      this.message.set(errorMessage(error));
    } finally {
      this.submitting.set(false);
    }
  }

  react(text: string): void {
    if (!this.playing()) {
      return;
    }
    this.api.sendReaction(text);
    this.addFeed('player', 'Você reagiu', text);
  }

  async forfeit(): Promise<void> {
    try {
      await this.api.forfeit();
    } catch (error) {
      this.message.set(errorMessage(error));
    }
  }

  leave(): void {
    this.reset();
    this.match.set(null);
  }

  private onInputChanged(): void {
    const letters = this.input().length;
    this.message.set(null);
    this.api.sendTyping(letters);
  }

  private handle(event: MatchEvent): void {
    if (event.type === 'MATCH_FOUND') {
      this.reset();
      this.match.set({ id: event.matchId, opponent: event.opponentNickname });
      return;
    }

    if (!this.match()) {
      return;
    }

    switch (event.type) {
      case 'MATCH_STARTED':
        this.started.set(true);
        this.startClock();
        break;
      case 'OPPONENT_TYPING':
        this.opponentTyping.set(event.letters);
        break;
      case 'OPPONENT_PROGRESS':
        this.opponentGuesses.update((guesses) => [...guesses, { seq: event.seq, hits: event.hits }]);
        this.opponentTyping.set(0);
        this.addFeed(
          'opponent',
          `Oponente enviou o palpite ${event.seq}`,
          countLabel(event.hits, 'posição certa', 'posições certas'),
        );
        break;
      case 'REACTION':
        this.addFeed('opponent', 'Oponente reagiu', event.text);
        break;
      case 'MATCH_ENDED':
        this.result.set(event);
        this.opponentTyping.set(0);
        this.stopClock();
        break;
    }
  }

  // Cronômetro só visual: conta o tempo de partida na tela. O servidor não tem tempo de rodada.
  private startClock(): void {
    this.stopClock();
    this.elapsedSeconds.set(0);
    this.clock = setInterval(() => this.elapsedSeconds.update((seconds) => seconds + 1), 1000);
  }

  private stopClock(): void {
    if (this.clock !== null) {
      clearInterval(this.clock);
      this.clock = null;
    }
  }

  private addFeed(tone: PlayerTone, title: string, detail: string): void {
    const item: FeedItem = { id: this.nextFeedId++, tone, title, detail };
    this.feed.update((feed) => [item, ...feed].slice(0, FEED_SIZE));
  }

  private reset(): void {
    this.stopClock();
    this.started.set(false);
    this.elapsedSeconds.set(0);
    this.guesses.set([]);
    this.input.set('');
    this.submitting.set(false);
    this.message.set(null);
    this.opponentGuesses.set([]);
    this.opponentTyping.set(0);
    this.feed.set([]);
    this.result.set(null);
  }
}
