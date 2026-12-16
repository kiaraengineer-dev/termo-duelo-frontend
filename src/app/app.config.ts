import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withHashLocation } from '@angular/router';
import { routes } from './app.routes';
import { GameApi } from './services/game-api';
import { GrpcGameApi } from './services/grpc-game-api.service';
import { MatchStore } from './services/match.store';
import { SessionStore } from './services/session.store';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withHashLocation()),
    { provide: GameApi, useClass: GrpcGameApi },
    provideAppInitializer(() => {
      inject(SessionStore);
      inject(MatchStore);
    }),
  ],
};
