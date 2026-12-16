import { ipcMain, WebContents } from 'electron';
import { GrpcClient, IpcError, toIpcError } from './grpc-client';

// Canais IPC que o preload expõe ao Angular. Cada um espelha um rpc do .proto;
// aqui só se repassa a chamada ao cliente gRPC, sem regra de jogo.
//
//   grpc:connect        abre o canal com host:porta
//   grpc:cadastro       rpc Cadastro
//   grpc:login          rpc Login (abre o stream)
//   grpc:enviarPalpite  rpc EnviarPalpite
//   grpc:login-stream   main -> renderer: cada GameResponse do stream, ou o erro dele

export type IpcResult = { ok: true; value: unknown } | { ok: false; error: IpcError };

export type LoginStreamEvent =
  | { kind: 'message'; message: unknown }
  | { kind: 'error'; error: IpcError };

const client = new GrpcClient();

export function registerGrpcIpc(): void {
  ipcMain.handle('grpc:connect', (_event, address: string) => toResult(() => client.connect(address)));

  ipcMain.handle('grpc:cadastro', (_event, request: unknown) => toResult(() => client.cadastro(request)));

  ipcMain.handle('grpc:enviarPalpite', (_event, request: unknown) =>
    toResult(() => client.enviarPalpite(request)),
  );

  ipcMain.handle('grpc:login', (event, request: unknown) =>
    toResult(() =>
      client.login(request, {
        message: (message) => sendLoginStream(event.sender, { kind: 'message', message }),
        error: (error) => sendLoginStream(event.sender, { kind: 'error', error }),
      }),
    ),
  );
}

export function closeGrpc(): void {
  client.close();
}

// O erro volta como dado ({ ok: false }) porque, se a exceção atravessasse o IPC,
// o Electron trocaria a mensagem por um texto genérico e o código do gRPC se perderia.
async function toResult(action: () => unknown): Promise<IpcResult> {
  try {
    return { ok: true, value: await action() };
  } catch (error) {
    return { ok: false, error: toIpcError(error) };
  }
}

function sendLoginStream(target: WebContents, event: LoginStreamEvent): void {
  if (!target.isDestroyed()) {
    target.send('grpc:login-stream', event);
  }
}
