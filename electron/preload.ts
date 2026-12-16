import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron';

// O preload roda em sandbox e não pode importar arquivos locais,
// por isso os nomes dos canais estão escritos aqui (ver grpc-ipc.ts).
contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  grpc: {
    connect: (address: string) => ipcRenderer.invoke('grpc:connect', address),
    cadastro: (request: unknown) => ipcRenderer.invoke('grpc:cadastro', request),
    login: (request: unknown) => ipcRenderer.invoke('grpc:login', request),
    enviarPalpite: (request: unknown) => ipcRenderer.invoke('grpc:enviarPalpite', request),
    onLoginStream: (listener: (event: unknown) => void) => {
      const handler = (_event: IpcRendererEvent, event: unknown) => listener(event);
      ipcRenderer.on('grpc:login-stream', handler);
      return () => ipcRenderer.removeListener('grpc:login-stream', handler);
    },
  },
});
