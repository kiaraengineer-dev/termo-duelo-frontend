import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { join } from 'node:path';

// Cópia do .proto do backend. Para atualizar: npm run proto:sync
const PROTO_PATH = join(__dirname, '..', 'proto', 'termo_duelo.proto');
const TIMEOUT_MS = 5000;

const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true, // campos com os mesmos nomes do .proto (game_id, is_winner...)
  enums: String, // enums chegam como texto ('VITORIA') em vez de número
  defaults: true, // campos que o servidor não preencheu chegam com o valor padrão (0, '', [])
  oneofs: true, // GameResponse ganha o campo "response" dizendo qual opção do oneof veio
});

const { termoduelo } = grpc.loadPackageDefinition(packageDefinition) as unknown as {
  termoduelo: { TermoDuelo: grpc.ServiceClientConstructor };
};

type UnaryCallback = (error: grpc.ServiceError | null, response: unknown) => void;

// Os métodos que o stub ganha a partir do "service TermoDuelo" do .proto.
interface TermoDueloStub extends grpc.Client {
  Cadastro(request: unknown, options: grpc.CallOptions, callback: UnaryCallback): grpc.ClientUnaryCall;
  Login(request: unknown): grpc.ClientReadableStream<unknown>;
  EnviarPalpite(request: unknown, options: grpc.CallOptions, callback: UnaryCallback): grpc.ClientUnaryCall;
}

export interface IpcError {
  code: string;
  message: string;
}

export interface LoginListener {
  message(message: unknown): void;
  error(error: IpcError): void;
}

// Cliente gRPC do Termo Duelo. Vive no processo principal do Electron (Node),
// porque o renderer (navegador) não consegue falar gRPC/HTTP2 direto.
export class GrpcClient {
  private stub?: TermoDueloStub;
  private loginCall?: grpc.ClientReadableStream<unknown>;

  async connect(address: string): Promise<void> {
    this.close();

    const stub = new termoduelo.TermoDuelo(
      address,
      grpc.credentials.createInsecure(),
    ) as unknown as TermoDueloStub;

    try {
      await new Promise<void>((resolve, reject) =>
        stub.waitForReady(Date.now() + TIMEOUT_MS, (error) => (error ? reject(error) : resolve())),
      );
    } catch {
      stub.close();
      throw Object.assign(new Error(`Nenhum servidor respondeu em ${address}`), {
        code: grpc.status.UNAVAILABLE,
      });
    }

    this.stub = stub;
  }

  // rpc Cadastro (CadastroRequest) returns (CadastroResponse)
  cadastro(request: unknown): Promise<unknown> {
    return this.unary('Cadastro', request);
  }

  // rpc EnviarPalpite (EnviarPalpiteRequest) returns (GuessResult)
  enviarPalpite(request: unknown): Promise<unknown> {
    return this.unary('EnviarPalpite', request);
  }

  // rpc Login (LoginRequest) returns (stream GameResponse)
  // Fica aberto: cada GameResponse que o servidor empurrar chega em listener.message.
  login(request: unknown, listener: LoginListener): void {
    const stub = this.connectedStub();
    this.cancelLogin();

    const call = stub.Login(request);
    this.loginCall = call;

    call.on('data', (message: unknown) => listener.message(message));
    call.on('error', (error: grpc.ServiceError) => {
      // Erro de um stream que nós mesmos cancelamos (novo Login ou close) não interessa.
      if (call === this.loginCall) {
        this.loginCall = undefined;
        listener.error(toIpcError(error));
      }
    });
    call.on('end', () => {
      if (call === this.loginCall) {
        this.loginCall = undefined;
      }
    });
  }

  close(): void {
    this.cancelLogin();
    this.stub?.close();
    this.stub = undefined;
  }

  private unary(method: 'Cadastro' | 'EnviarPalpite', request: unknown): Promise<unknown> {
    const stub = this.connectedStub();

    return new Promise((resolve, reject) => {
      stub[method](request, { deadline: Date.now() + TIMEOUT_MS }, (error, response) =>
        error ? reject(error) : resolve(response),
      );
    });
  }

  private cancelLogin(): void {
    const call = this.loginCall;
    this.loginCall = undefined;
    call?.cancel();
  }

  private connectedStub(): TermoDueloStub {
    if (!this.stub) {
      throw Object.assign(new Error('Ainda não conectado ao servidor'), {
        code: grpc.status.FAILED_PRECONDITION,
      });
    }
    return this.stub;
  }
}

// Converte um erro do gRPC em dado simples, que atravessa o IPC sem perder o código.
export function toIpcError(error: unknown): IpcError {
  const { code, details, message } = error as Partial<grpc.ServiceError>;

  return {
    code: typeof code === 'number' ? grpc.status[code] : 'UNKNOWN',
    message: details || message || 'Erro desconhecido',
  };
}
