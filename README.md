# FluentHub — Professor Kicko

[![CI](https://github.com/professorkicko/fluenthub-professor-kicko/actions/workflows/ci.yml/badge.svg)](https://github.com/professorkicko/fluenthub-professor-kicko/actions/workflows/ci.yml)
[![Deploy to GitHub Pages](https://github.com/professorkicko/fluenthub-professor-kicko/actions/workflows/deploy.yml/badge.svg)](https://github.com/professorkicko/fluenthub-professor-kicko/actions/workflows/deploy.yml)

Plataforma web de ensino de inglês do **Professor Kicko**, organizada em trilhas do **A2 ao B2**, com pronúncia em áudio (Web Speech API), transcrição fonética IPA, exercícios comentados, flashcards de recordação ativa e acompanhamento de progresso salvo localmente.

## Funcionalidades

- **Landing editorial**: apresentação do método FluentHub e acesso rápido às primeiras aulas e ao diagnóstico.
- **Trilhas & Aulas Interativas**:
  - **Biblioteca Didática Oficial (125 aulas desenvolvidas · 11 trilhas · 397 arquivos originais)**: importada diretamente do **Google Drive** via OAuth 2.0 (`scripts/import-gdrive-library.mjs`), preservando 100% das ilustrações, diagramações e PDFs/HTMLs originais. Separa automaticamente **Material da Aula**, **Gramática**, **Vocabulário**, **Livros de Apoio** e, na área exclusiva do professor, **Guias do Professor (60 min)**, **Gabaritos** e **4 Planos Pedagógicos**. Diferencia claramente aulas já desenvolvidas, aulas em revisão e aulas apenas programadas, com progresso individual (`+30 XP`) e áudio estritamente em inglês (`en-US` / `en-GB`).
  - **Estúdio Guiado**: 6 aulas aprofundadas (`A2`, `B1` e `B2`) com filtro por nível, áudio (`1.0x` / `0.75x`), fonética IPA, nota do Professor Kicko e checkpoint prático.
  - **Biblioteca Pedagógica Completa (435 aulas · 17 trilhas · 6 linhas de ensino)**: todo o catálogo planejado do Professor Kicko do **A1 ao C1** (Curso Gravado 120 aulas, Gastronomia, Farmácia & Universitário, Conversação Real Life, Músicos, Construção/EUA, Eventos/Roadie, Viagens, Kids Science Detectives, Mentoria B1/B2, Inglês na Prática e Curiosidades), com códigos individuais (`BAS-01`, `GAS-10B`, etc.), busca, pronúncia em inglês, marcação de conclusão (`+30 XP`) e agendamento direto por aula.
- **Centro de Prática**:
  - **Quiz comentado**: 8 questões com correção imediata, áudio da resposta e explicação detalhada.
  - **Flashcards (Active Recall)**: 10 cartões com pronúncia, exemplos reais e filtro para focar nos itens ainda não dominados.
- **Login individual de Alunos e Professor (login + senha · pronto para Supabase)**:
  - **Acesso individual dos 11 alunos**: cada aluno entra com seu **login e senha individuais**, acessa **exclusivamente a própria trilha e seus próprios PDFs/HTMLs** (sem acesso às aulas de outros alunos, gabaritos ou ao acervo geral) e salva XP/progresso isolado por perfil.
  - **Acesso total exclusivo do Professor**: somente o login do Professor (`professorkicko` + senha configurável) libera a **Biblioteca Didática Completa (125 aulas + 178 arquivos exclusivos do professor)**, o **Acervo Completo (435 aulas)** e o painel **Alunos & Turmas** para editar logins/senhas, copiar convites, atribuir trilhas e importar novos alunos do ChatGPT.
  - **Pronto para nuvem**: inclui [`supabase/schema.sql`](supabase/schema.sql) com tabelas e políticas RLS para ativar autenticação em nuvem no servidor e sincronização entre dispositivos.
- **Sala de Aula Virtual ao Vivo (Vídeo & Áudio estilo Google Meet)**:
  - Abertura de sala ao vivo **por aluno individual** ou **por turma**, com vídeo e áudio integrados via WebRTC (câmera, microfone, chat e compartilhamento de tela) ou link externo (Google Meet / Zoom).
  - **Quadro da Aula ao Vivo** ao lado do vídeo com anotações salvas por sala, aba de **PDFs da trilha** e acesso rápido às aulas/áudio em inglês.
  - Isolamento estrito: cada aluno acessa somente sua própria sala individual e as turmas em que está matriculado; o professor gerencia todas as salas e cria novas turmas.
- **Materiais Gráficos das Aulas & Envio por WhatsApp**:
  - 397 arquivos oficiais importados + upload de novos PDFs, HTMLs, imagens e slides (via `IndexedDB`) ou vínculo de links do **Google Drive / Canva** por aluno, trilha ou código de aula (`GAS-02A`, `KDS-01`).
  - Filtros por formato, categoria (`Aula`, `Gramática`, `Vocabulário`, `Livros`, `Guias Professor`, `Gabaritos`, `Planejamento`) e aluno, botão **Enviar no WhatsApp** em 1 clique + visualização online e download.
- **Agendamento integrado**: botão **Agendar aula** (no topo, hero, rodapé e nos cartões de alunos) que abre um modal para escolher objetivo, nível e horário e finaliza direto no WhatsApp ou link externo de agenda (Calendly/Cal.com/Google Agenda).
- **Painel do Professor — Alunos & Turmas (com login e senha)**:
  - Abertura de **novos alunos** e **novas turmas** com configuração completa das **condições** (frequência, duração, vagas, reposição, regras, status da turma, trilha e link de sala ao vivo).
  - Carregamento de dados de alunos por **arquivo (JSON, CSV, Markdown ou TXT)**, colagem do **ChatGPT** (com prompt pronto) e **backup/restauração JSON**.
  - Controle de acesso em 1 clique para **Trancar** (pausar matrícula), **Bloquear** (suspender acesso imediatamente) ou **Reativar** qualquer aluno, com bloqueio efetivo no login e motivo exibido ao aluno.
- **Meu Progresso**: estimativa de prontidão CEFR, XP acumulado, aulas concluídas, flashcards dominados e controle de consistência semanal (7 dias) persistidos em `localStorage`.

## Stack

- **React 19 + TypeScript + Vite**
- **Tailwind CSS v4**
- **Lucide React** (ícones)
- **Vitest + React Testing Library** (testes automatizados)
- **ESLint + Prettier** (qualidade e padronização de código)

## Importação Automática do Google Drive (OAuth 2.0)

O script [`scripts/import-gdrive-library.mjs`](scripts/import-gdrive-library.mjs) conecta à **Google Drive API v3** (`alt=media`) usando OAuth 2.0 (`GOOGLE_DRIVE_ACCESS_TOKEN` ou `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` + `GOOGLE_REFRESH_TOKEN`, ou fallback `gdrive` CLI), baixa e extrai os 4 pacotes ZIP preservando integralmente a hierarquia e as ilustrações originais em `public/library/` e regenera `src/data/importedLibrary.ts` de forma **100% idempotente** (sem duplicar aulas nem apagar progresso dos alunos).

```bash
# Reimportar / atualizar a biblioteca a partir do Google Drive (OAuth 2.0)
npm run import:library
```

## Automação no GitHub

| Automação           | Arquivo                                                        | O que faz                                                                             |
| ------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| **CI**              | [`.github/workflows/ci.yml`](.github/workflows/ci.yml)         | Roda ESLint, Typecheck (`tsc`), Prettier, Vitest e build em todo push e Pull Request. |
| **Deploy contínuo** | [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) | Publica automaticamente no **GitHub Pages** a cada push na branch `main`.             |
| **Dependabot**      | [`.github/dependabot.yml`](.github/dependabot.yml)             | Abre PRs semanais para atualizar dependências `npm` e `github-actions`.               |

## Comandos locais

```bash
# Instalar dependências
npm install

# Rodar em desenvolvimento
npm run dev

# Reimportar biblioteca oficial do Google Drive
npm run import:library

# Executar toda a suíte de verificação (lint + typecheck + format + testes + build)
npm run check
```

## Publicação (GitHub Pages)

O site é publicado automaticamente em:
`https://professorkicko.github.io/fluenthub-professor-kicko/`
