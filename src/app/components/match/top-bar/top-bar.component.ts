import { Component, computed, input } from '@angular/core';
import { ConnectionState } from '../../../models/game-contract';
import { LogoComponent } from '../../shared/logo/logo.component';

@Component({
  selector: 'app-top-bar',
  imports: [LogoComponent],
  templateUrl: './top-bar.component.html',
  styleUrl: './top-bar.component.scss',
})
export class TopBarComponent {
  readonly matchId = input.required<string>();
  readonly elapsedSeconds = input(0);
  readonly connection = input<ConnectionState | null>(null);
  readonly latencyMs = input<number | null>(null);

  protected readonly online = computed(() => this.connection() !== 'RECONNECTING' && this.connection() !== 'LOST');

  protected readonly clock = computed(() => {
    const total = this.elapsedSeconds();
    const minutes = String(Math.floor(total / 60)).padStart(2, '0');
    const seconds = String(total % 60).padStart(2, '0');
    return `${minutes}:${seconds}`;
  });

  protected readonly connectionLabel = computed(() => {
    switch (this.connection()) {
      case 'RECONNECTING':
        return 'Reconectando…';
      case 'LOST':
        return 'Sem conexão';
      default:
        return this.latencyMs() === null ? 'Conectado' : `Conectado · ${this.latencyMs()} ms`;
    }
  });
}
