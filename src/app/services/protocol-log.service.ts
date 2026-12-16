import { Injectable, signal } from '@angular/core';
import { ProtocolDirection, ProtocolEntry } from '../models/protocol-entry';

const MAX_ENTRIES = 6;

// Últimas mensagens trocadas com o servidor, com os nomes do .proto.
// Quem registra é a GrpcGameApi, o único lugar que vê as mensagens do gRPC.
@Injectable({ providedIn: 'root' })
export class ProtocolLogService {
  private nextId = 0;

  readonly entries = signal<ProtocolEntry[]>([]);

  record(direction: ProtocolDirection, kind: string, details = ''): void {
    const entry: ProtocolEntry = { id: this.nextId++, direction, kind, details };
    this.entries.update((entries) => [entry, ...entries].slice(0, MAX_ENTRIES));
  }
}
