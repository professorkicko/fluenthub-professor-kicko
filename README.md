# FluentHub — Professor Kicko

[![CI](https://github.com/professorkicko/fluenthub-professor-kicko/actions/workflows/ci.yml/badge.svg)](https://github.com/professorkicko/fluenthub-professor-kicko/actions/workflows/ci.yml)
[![Deploy to GitHub Pages](https://github.com/professorkicko/fluenthub-professor-kicko/actions/workflows/deploy.yml/badge.svg)](https://github.com/professorkicko/fluenthub-professor-kicko/actions/workflows/deploy.yml)

Plataforma web de ensino de inglês do **Professor Kicko**, organizada em trilhas do **A2 ao B2**, com pronúncia em áudio (Web Speech API), transcrição fonética IPA, exercícios comentados, flashcards de recordação ativa e acompanhamento de progresso salvo localmente.

## Funcionalidades

- **Landing editorial**: apresentação do método FluentHub e acesso rápido às primeiras aulas e ao diagnóstico.
- **Trilhas & Aulas Interativas**: 6 aulas estruturadas (`A2`, `B1` e `B2`) com filtro por nível, áudio em velocidade normal (`1.0x`) ou lenta (`0.75x`), nota do Professor Kicko e checkpoint prático.
- **Centro de Prática**:
  - **Quiz comentado**: 8 questões com correção imediata, áudio da resposta e explicação detalhada.
  - **Flashcards (Active Recall)**: 10 cartões com pronúncia, exemplos reais e filtro para focar nos itens ainda não dominados.
- **Meu Progresso**: estimativa de prontidão CEFR, XP acumulado, aulas concluídas, flashcards dominados e controle de consistência semanal (7 dias) persistidos em `localStorage`.

## Stack

- **React 19 + TypeScript + Vite**
- **Tailwind CSS v4**
- **Lucide React** (ícones)
- **Vitest + React Testing Library** (testes automatizados)
- **ESLint + Prettier** (qualidade e padronização de código)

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

# Executar toda a suíte de verificação (lint + typecheck + format + testes + build)
npm run check
```

## Publicação (GitHub Pages)

O site é publicado automaticamente em:
`https://professorkicko.github.io/fluenthub-professor-kicko/`
