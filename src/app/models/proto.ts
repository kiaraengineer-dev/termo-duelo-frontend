// Mensagens de proto/termo_duelo.proto escritas em TypeScript.
// Os nomes dos campos são exatamente os do .proto, porque o Electron carrega o .proto
// com keepCase: true. Se o .proto mudar (npm run proto:sync), atualize aqui também.

export interface CadastroRequest {
  nome: string;
}

export interface CadastroResponse {
  nome: number; // o backend devolve aqui o id do jogador
}

export interface LoginRequest {
  userId: number;
}

export interface EnviarPalpiteRequest {
  game_id: number;
  user_id: number;
  palpite: string;
}

export interface GuessResult {
  user_id: number;
  values: string[]; // uma por letra: 'exato' | 'quase' | 'errado'
  attempts: number;
  is_winner: boolean;
  acertos: number;
}

export interface PlayerJoined {
  message: string;
}

export interface GameStarted {
  game_id: number;
  opponentName: string;
  wordSize: number;
}

export type MatchResult = 'MATCH_RESULT_UNSPECIFIED' | 'VITORIA' | 'DERROTA' | 'EMPATE';

export interface GameFinished {
  result: MatchResult;
  secret_word: string;
}

// oneof response: o campo "response" diz qual das opções veio preenchida.
export type GameResponse =
  | { response: 'player_joined'; player_joined: PlayerJoined }
  | { response: 'game_started'; game_started: GameStarted }
  | { response: 'opponent_guess'; opponent_guess: GuessResult }
  | { response: 'game_finished'; game_finished: GameFinished };
