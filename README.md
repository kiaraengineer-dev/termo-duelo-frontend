# Termo Duelo

Termo Duelo é um jogo de palavras competitivo para dois jogadores, inspirado no jogo Termo tradicional. Os participantes disputam para descobrir a palavra secreta, e vence quem acertar primeiro.

O projeto foi desenvolvido em dupla para a disciplina de Sistemas Distribuídos e apresentado no evento DevOpsDays Salvador 2026.

## Arquitetura

O sistema é dividido em duas partes:

- **Servidor:** desenvolvido em Java, responsável por manter o estado da partida e gerenciar a lógica do jogo.
- **Cliente:** aplicativo desktop desenvolvido com Angular e Electron, executado na máquina de cada jogador.

A comunicação entre cliente e servidor utiliza **gRPC**, permitindo que os jogadores se conectem ao servidor pelo endereço IP da máquina em que ele está sendo executado, utilizando a porta `50051`.

## Tecnologias

**Cliente**
- Angular
- TypeScript
- Electron
- gRPC
- Protocol Buffers

**Servidor**
- Java 17
- Maven
- gRPC
- Protocol Buffers

## Estrutura do projeto

- `frontend/`: aplicação cliente, interface e integração com Electron.
- `backend/`: servidor e lógica do jogo.
- `frontend/proto/` e `backend/src/main/proto/`: arquivos de definição do protocolo gRPC.

## Execução

As instruções de instalação e execução do servidor e dos clientes serão documentadas nesta seção.

## Colaboradores

- Kiara Toster Santos França
- Gabriel Barauna Ferreira

Projeto acadêmico desenvolvido em dupla.