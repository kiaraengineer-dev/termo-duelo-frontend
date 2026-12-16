import {
  CadastroRequest,
  CadastroResponse,
  EnviarPalpiteRequest,
  GameResponse,
  GuessResult,
  LoginRequest,
} from './proto';

// O que electron/preload.ts expõe em window.electronAPI.
// Cada função do "grpc" é um canal IPC que o processo principal repassa ao servidor.

export interface IpcError {
  code: string; // código de status do gRPC, ex.: 'UNAVAILABLE'
  message: string;
}

export type IpcResult<T> = { ok: true; value: T } | { ok: false; error: IpcError };

export type LoginStreamEvent =
  | { kind: 'message'; message: GameResponse }
  | { kind: 'error'; error: IpcError };

export interface ElectronGrpc {
  connect(address: string): Promise<IpcResult<void>>;
  cadastro(request: CadastroRequest): Promise<IpcResult<CadastroResponse>>;
  login(request: LoginRequest): Promise<IpcResult<void>>;
  enviarPalpite(request: EnviarPalpiteRequest): Promise<IpcResult<GuessResult>>;
  onLoginStream(listener: (event: LoginStreamEvent) => void): () => void;
}

export interface ElectronApi {
  platform: string;
  grpc: ElectronGrpc;
}

declare global {
  interface Window {
    electronAPI?: ElectronApi;
  }
}
