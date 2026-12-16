# TermoDuelo

TermoDuelo é um jogo de palavras competitivo para dois jogadores, inspirado no jogo Termo. Os participantes disputam para descobrir uma palavra secreta, e vence quem acertar primeiro.

O projeto foi desenvolvido em dupla para a disciplina de **Sistemas Distribuídos** e apresentado no evento **DevOpsDays Salvador 2026**.

## Demonstração

O jogo permite que dois participantes se conectem a um servidor central, entrem em uma fila de espera e disputem uma partida em tempo real.

## Arquitetura

O sistema utiliza uma arquitetura cliente-servidor, dividida em dois componentes:

- **Cliente:** aplicativo desktop desenvolvido com Angular e Electron, executado na máquina de cada jogador.
- **Servidor:** desenvolvido em Java, responsável pelo gerenciamento dos jogadores, das partidas e da lógica do jogo.

A comunicação entre cliente e servidor é realizada por meio de **gRPC**, utilizando Protocol Buffers para a definição dos serviços e das mensagens.

O servidor utiliza a porta `50051` para receber as conexões dos clientes.

## Tecnologias

**Frontend**
- Angular
- TypeScript
- Electron
- Node.js
- gRPC
- Protocol Buffers

**Backend**
- Java 17
- Maven
- gRPC
- Protocol Buffers

## Repositórios

- [TermoDuelo Frontend](https://github.com/kiaraengineer-dev/termo-duelo-frontend)
- [TermoDuelo Backend](https://github.com/kiaraengineer-dev/termo-duelo-backend)

## Pré-requisitos

Antes de executar o projeto, instale:

- Node.js e npm
- Java JDK 17 ou superior
- Apache Maven

## Como executar

### 1. Clonar os repositórios

Clone o frontend e o backend em diretórios separados:

```bash
git clone https://github.com/kiaraengineer-dev/termo-duelo-frontend.git

git clone https://github.com/kiaraengineer-dev/termo-duelo-backend.git
```

### 2. Iniciar o servidor (Backend)

Acesse a pasta do backend:

```bash
cd termo-duelo-backend
```

Compile e empacote o projeto:

```bash
mvn clean package
```

Inicie o servidor gRPC:

```bash
mvn exec:java "-Dexec.mainClass=com.termoduelo.servidor.Main" "-Dexec.classpathScope=runtime"
```

O servidor ficará disponível na porta `50051`.

Mantenha o terminal aberto enquanto os jogadores estiverem conectados.

### 3. Iniciar o cliente (Frontend)

Em outro terminal, acesse a pasta do frontend:

```bash
cd termo-duelo-frontend
```

Instale as dependências:

```bash
npm install
```

Inicie a aplicação desktop:

```bash
npm run electron:dev
```

Aguarde a abertura da janela do TermoDuelo.

### 4. Conectar os jogadores

Na tela inicial do jogo, informe:

- **Endereço do servidor:** IP da máquina onde o backend está sendo executado.
- **Porta:** `50051`.
- **Apelido:** nome que identificará o jogador durante a partida.

Clique em **Entrar na fila**.

O segundo jogador deve informar o mesmo endereço IP e a mesma porta, utilizando outro apelido.

> Para conexões entre computadores diferentes, ambos precisam conseguir acessar a máquina que hospeda o servidor. Verifique também as configurações de firewall e rede.

## Estrutura do projeto

```text
termo-duelo-frontend/
├── electron/
│   ├── grpc-client.ts
│   ├── grpc-ipc.ts
│   ├── main.ts
│   └── preload.ts
├── proto/
│   └── termo_duelo.proto
├── public/
├── src/
├── package.json
└── README.md
```

## Colaboradores

- Kiara Toster Santos França
- Gabriel Barauna Ferreira

Projeto acadêmico desenvolvido em dupla para a disciplina de Sistemas Distribuídos.
