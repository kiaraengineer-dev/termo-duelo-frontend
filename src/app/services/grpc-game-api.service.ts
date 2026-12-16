import { inject, Injectable } from '@angular/core';
import { Subject } from 'rxjs';
import { ElectronGrpc, IpcError, IpcResult, LoginStreamEvent } from '../models/electron-api';
import {
  EndReason,
  GameApiError,
  GuessResult,
  JoinParams,
  LetterStatus,
  MatchEvent,
  Winner,
} from '../models/game-contract';
import * as proto from '../models/proto';
import { toPattern } from '../utils/letter-status';
import { GameApi } from './game-api';
import { ProtocolLogService } from './protocol-log.service';

const LETTER_STATUS: Record<string, LetterStatus | undefined> = {
  exato: 'CORRECT',
  quase: 'EXISTS',
  errado: 'ABSENT',
};

const MATCH_END: Record<proto.MatchResult, { winner: Winner; reason: EndReason }> = {
  VITORIA: { winner: 'YOU', reason: 'GUESSED' },
  DERROTA: { winner: 'OPPONENT', reason: 'GUESSED' },
  EMPATE: { winner: 'DRAW', reason: 'ATTEMPTS_OVER' },
  MATCH_RESULT_UNSPECIFIED: { winner: 'NONE', reason: 'ATTEMPTS_OVER' },
};

// GameApi real: fala com o servidor Java pelo Electron (IPC -> gRPC).
// Só traduz as mensagens do .proto para o modelo que a tela usa; quem decide tudo é o servidor.
@Injectable()
export class GrpcGameApi extends GameApi {
  private readonly protocol = inject(ProtocolLogService);
  private readonly events = new Subject<MatchEvent>();
  readonly events$ = this.events.asObservable();

  private server: JoinParams | null = null;
  private userId: number | null = null;
  private gameId: number | null = null;
  private pendingJoin: { resolve(): void; reject(error: Error): void } | null = null;

  constructor() {
    super();
    window.electronAPI?.grpc.onLoginStream((event) => this.onLoginStream(event));
  }

  async connect(params: JoinParams): Promise<void> {
    const grpc = electronGrpc();

    await this.unwrap(grpc.connect(`${params.host}:${params.port}`));

    this.protocol.record('out', 'Cadastro', `nome="${params.nickname}"`);
    const response = await this.unwrap(grpc.cadastro({ nome: params.nickname }));
    this.protocol.record('in', 'CadastroResponse', `nome=${response.nome}`);

    this.server = params;
    this.userId = response.nome;
    this.gameId = null;
    this.events.next({ type: 'CONNECTION', state: 'ONLINE' });
  }

  // rpc Login: entra na fila e abre o stream. Termina quando chega o PlayerJoined.
  async joinQueue(): Promise<void> {
    if (this.userId === null && this.server) {
      // A sessão caiu (servidor reiniciou, por exemplo): conecta e cadastra de novo.
      await this.connect(this.server);
    }

    const userId = this.requireUser();
    const joined = new Promise<void>((resolve, reject) => (this.pendingJoin = { resolve, reject }));

    try {
      this.protocol.record('out', 'Login', `userId=${userId}`);
      await this.unwrap(electronGrpc().login({ userId }));
    } catch (error) {
      this.pendingJoin = null;
      throw error;
    }

    return joined;
  }

  async leaveQueue(): Promise<void> {
    throw new GameApiError('UNSUPPORTED', 'O servidor ainda não permite sair da fila');
  }

  // rpc EnviarPalpite
  async sendGuess(word: string): Promise<GuessResult> {
    const request: proto.EnviarPalpiteRequest = {
      game_id: this.requireGame(),
      user_id: this.requireUser(),
      palpite: word,
    };
    this.protocol.record(
      'out',
      'EnviarPalpite',
      `game_id=${request.game_id} user_id=${request.user_id} palpite=${word}`,
    );
    const result = await this.unwrap(electronGrpc().enviarPalpite(request));
    const statuses = result.values.map((value) => LETTER_STATUS[value] ?? 'ABSENT');
    this.protocol.record(
      'in',
      'GuessResult',
      `attempts=${result.attempts} acertos=${result.acertos} padrao=${toPattern(statuses)}`,
    );

    return {
      seq: result.attempts,
      word,
      statuses,
      hits: result.acertos,
      won: result.is_winner,
    };
  }

  sendTyping(): void {
    // O servidor ainda não tem "oponente digitando".
  }

  sendReaction(): void {
    // O servidor ainda não tem reações.
  }

  async forfeit(): Promise<void> {
    throw new GameApiError('UNSUPPORTED', 'O servidor ainda não permite desistir');
  }

  private onLoginStream(event: LoginStreamEvent): void {
    if (event.kind === 'message') {
      this.onServerMessage(event.message);
      return;
    }

    // O stream caiu: a sessão no servidor não vale mais.
    this.protocol.record('in', 'erro no stream', event.error.code);
    this.userId = null;
    this.gameId = null;

    if (this.pendingJoin) {
      this.pendingJoin.reject(toGameApiError(event.error));
      this.pendingJoin = null;
    } else {
      this.events.next({ type: 'CONNECTION', state: 'LOST' });
    }
  }

  // Cada GameResponse do stream do Login vira um MatchEvent.
  private onServerMessage(message: proto.GameResponse): void {
    switch (message.response) {
      case 'player_joined':
        this.protocol.record('in', 'PlayerJoined', `message=${message.player_joined.message}`);
        this.pendingJoin?.resolve();
        this.pendingJoin = null;
        break;

      case 'game_started': {
        const { game_id, opponentName } = message.game_started;
        const matchId = String(game_id);
        this.protocol.record('in', 'GameStarted', `game_id=${game_id} opponentName=${opponentName}`);
        this.gameId = game_id;
        this.events.next({ type: 'MATCH_FOUND', matchId, opponentNickname: opponentName });
        this.events.next({ type: 'MATCH_STARTED', matchId, roundSeconds: 0 });
        break;
      }

      case 'opponent_guess': {
        const { attempts, acertos } = message.opponent_guess;
        this.protocol.record('in', 'opponent_guess', `attempts=${attempts} acertos=${acertos}`);
        this.events.next({ type: 'OPPONENT_PROGRESS', seq: attempts, hits: acertos });
        break;
      }

      case 'game_finished': {
        const { result, secret_word } = message.game_finished;
        this.protocol.record('in', 'GameFinished', `result=${result} secret_word=${secret_word}`);
        this.gameId = null;
        this.events.next({ type: 'MATCH_ENDED', ...MATCH_END[result], secretWord: secret_word });
        break;
      }
    }
  }

  // Abre a resposta do IPC; se o servidor devolveu erro, registra e lança.
  private async unwrap<T>(pending: Promise<IpcResult<T>>): Promise<T> {
    const result = await pending;
    if (!result.ok) {
      this.protocol.record('in', 'erro', result.error.code);
      throw toGameApiError(result.error);
    }
    return result.value;
  }

  private requireUser(): number {
    if (this.userId === null) {
      throw new GameApiError('NOT_CONNECTED', 'Conecte-se ao servidor primeiro');
    }
    return this.userId;
  }

  private requireGame(): number {
    if (this.gameId === null) {
      throw new GameApiError('NOT_IN_MATCH', 'Nenhuma partida em andamento');
    }
    return this.gameId;
  }
}

function electronGrpc(): ElectronGrpc {
  const grpc = window.electronAPI?.grpc;
  if (!grpc) {
    throw new GameApiError(
      'NO_ELECTRON',
      'Abra o jogo pelo Electron (npm run electron:dev) para conectar ao servidor',
    );
  }
  return grpc;
}

function toGameApiError({ code, message }: IpcError): GameApiError {
  switch (code) {
    case 'UNAVAILABLE':
      return new GameApiError(
        code,
        'Sem resposta do servidor. Confira o endereço, a porta e se ele está rodando.',
      );
    case 'DEADLINE_EXCEEDED':
      return new GameApiError(code, 'O servidor demorou demais para responder');
    default:
      return new GameApiError(code, `Erro no servidor (${code})${message ? `: ${message}` : ''}`);
  }
}
