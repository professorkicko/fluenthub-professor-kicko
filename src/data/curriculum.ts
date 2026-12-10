import type { FlashcardItem, Lesson, QuizQuestion } from '../types/learning'

export const LESSONS: Lesson[] = [
  {
    id: 'a2-rotina-natural',
    number: '01',
    title: 'Rotina sem tradução literal',
    subtitle: 'Troque frases engessadas por expressões que nativos usam todo dia.',
    level: 'A2',
    durationMinutes: 12,
    xp: 60,
    category: 'Conversação diária',
    overview:
      'Quem traduz palavra por palavra do português acaba soando formal demais em situações simples. Nesta aula, você domina quatro blocos prontos para falar de atrasos, refeições rápidas, fim de expediente e descanso.',
    professorNote:
      'Não estude verbo por verbo isoladamente. Memorize o bloco inteiro ("I’m running late") com a situação mental de estar saindo atrasado de casa — assim a frase vem sem precisar traduzir.',
    expressions: [
      {
        id: 'exp-running-late',
        english: "I'm running late.",
        ipa: '/aɪm ˈrʌn.ɪŋ leɪt/',
        portuguese: 'Estou atrasado(a) / Estou em cima da hora.',
        example: "Sorry, I'm running late — traffic is crazy today.",
        note: 'Muito mais natural do que "I am delayed" no dia a dia.',
      },
      {
        id: 'exp-grab-bite',
        english: "Let's grab a quick bite.",
        ipa: '/lets ɡræb ə kwɪk baɪt/',
        portuguese: 'Vamos comer algo rápido.',
        example: "We have twenty minutes before the train. Let's grab a quick bite.",
        note: 'Use "grab" para ações rápidas e informais: grab coffee, grab lunch.',
      },
      {
        id: 'exp-call-it-a-day',
        english: "Let's call it a day.",
        ipa: '/lets kɔːl ɪt ə deɪ/',
        portuguese: 'Vamos encerrar por hoje.',
        example: "We've finished all the slides. Let's call it a day!",
        note: 'Ótima tanto no trabalho quanto ao terminar uma sessão de estudos.',
      },
      {
        id: 'exp-catch-up-sleep',
        english: 'I need to catch up on sleep.',
        ipa: '/aɪ niːd tə kætʃ ʌp ɒn sliːp/',
        portuguese: 'Preciso colocar o sono em dia.',
        example: 'This week was intense. I really need to catch up on sleep this weekend.',
        note: 'Também funciona para trabalho ou séries: "catch up on emails".',
      },
    ],
    checkpoint: {
      question:
        'Você está indo para um café com um amigo e percebe que vai chegar 10 minutos depois do combinado. Qual mensagem soa mais natural?',
      options: [
        'I am with ten minutes of delay.',
        "Hey! I'm running about ten minutes late.",
        'I am walking slowly to the cafe.',
        'I will call it a day in ten minutes.',
      ],
      correctIndex: 1,
      explanation:
        '"Running late" é o bloco natural em inglês para avisar atraso. Evite traduzir literalmente "estou com atraso".',
    },
  },
  {
    id: 'a2-aeroporto-viagem',
    number: '02',
    title: 'Aeroporto e viagem com calma',
    subtitle: 'Comunique-se no embarque, conexões e hotel sem travar.',
    level: 'A2',
    durationMinutes: 14,
    xp: 70,
    category: 'Viagem prática',
    overview:
      'Em aeroportos internacionais, as falas acontecem rápido e com ruído ambiente. Reconhecer as frases-chave reduz a ansiedade e permite responder com segurança mesmo quando há mudança de portão ou conexão curta.',
    professorNote:
      'Quando não entender o que um atendente falou rápido, nunca diga apenas "what?". Use "Could you repeat that a bit slower, please?" — educado, claro e abre portas em qualquer lugar.',
    expressions: [
      {
        id: 'exp-boarding-pass',
        english: 'Could I have a window seat, please?',
        ipa: '/kʊd aɪ hæv ə ˈwɪn.doʊ siːt pliːz/',
        portuguese: 'Eu poderia ficar com um assento na janela, por favor?',
        example: 'Hi! Checking in for flight 402. Could I have a window seat, please?',
        note: 'Para corredor, troque "window seat" por "aisle seat" (/aɪl siːt/ — o "s" é mudo!).',
      },
      {
        id: 'exp-tight-connection',
        english: 'I have a tight connection.',
        ipa: '/aɪ hæv ə taɪt kəˈnek.ʃən/',
        portuguese: 'Tenho uma conexão bem apertada.',
        example: 'Excuse me, I have a tight connection to Lisbon. Which gate is it?',
        note: 'Ajuda comissários e agentes a priorizar sua orientação.',
      },
      {
        id: 'exp-drop-bags',
        english: 'Can I drop my bags off early?',
        ipa: '/kæn aɪ drɒp maɪ bæɡz ɒf ˈɜːr.li/',
        portuguese: 'Posso deixar minhas malas antes do check-in?',
        example: 'Our room is ready at 3 PM, right? Can I drop my bags off early?',
        note: 'Perfeita ao chegar cedo no hotel antes do horário oficial de entrada.',
      },
      {
        id: 'exp-gate-changed',
        english: 'Has the boarding gate changed?',
        ipa: '/hæz ðə ˈbɔːr.dɪŋ ɡeɪt tʃeɪndʒd/',
        portuguese: 'O portão de embarque mudou?',
        example: 'Sorry to bother you — has the boarding gate changed for Miami?',
        note: 'Ouvir "boarding" sempre indica início ou chamada de embarque.',
      },
    ],
    checkpoint: {
      question: 'Como pronunciar corretamente e pedir um assento no corredor do avião?',
      options: [
        'Could I have a corridor chair?',
        'Could I have an aisle seat, please?',
        'Give me the hall seat now.',
        'I want a street chair, please.',
      ],
      correctIndex: 1,
      explanation:
        'Em aviação, corredor é sempre "aisle" (pronunciado /aɪl/, igual a "I’ll"). "Could I have..." é a forma mais educada de pedir.',
    },
  },
  {
    id: 'b1-falsos-cognatos',
    number: '03',
    title: 'Falsos cognatos que derrubam brasileiros',
    subtitle: 'Pare de confundir palavras parecidas com o português em momentos decisivos.',
    level: 'B1',
    durationMinutes: 15,
    xp: 80,
    category: 'Precisão e vocabulário',
    overview:
      'Palavras como "actually", "pretend", "push" e "attend" parecem familiares aos nossos olhos, mas carregam significados bem diferentes em inglês. Dominá-las evita mal-entendidos em conversas reais e reuniões.',
    professorNote:
      'Sempre que encontrar um falso cognato, associe-o imediatamente ao par correto em inglês. Por exemplo: "actually = na verdade" e "currently = atualmente".',
    expressions: [
      {
        id: 'exp-actually',
        english: 'Actually, I live in Curitiba now.',
        ipa: '/ˈæk.tʃu.ə.li aɪ lɪv ɪn kʊ.rɪˈtiː.bə naʊ/',
        portuguese: 'Na verdade, eu moro em Curitiba agora.',
        example: 'People think I work in São Paulo, but actually I live in Curitiba now.',
        note: 'Para dizer "atualmente", use "currently" ou "nowadays".',
      },
      {
        id: 'exp-pretend',
        english: "Don't pretend you didn't see it.",
        ipa: '/doʊnt prɪˈtend juː ˈdɪd.ənt siː ɪt/',
        portuguese: 'Não finja que você não viu.',
        example: "I know you're awake — don't pretend to be asleep!",
        note: 'Para "pretender" (ter intenção), use "intend" ou "plan to".',
      },
      {
        id: 'exp-attend',
        english: 'I will attend the conference next week.',
        ipa: '/aɪ wɪl əˈtend ðə ˈkɒn.fər.əns nekst wiːk/',
        portuguese: 'Vou participar / comparecer à conferência na próxima semana.',
        example: 'Over 200 teachers will attend the workshop online.',
        note: 'Para "atender" o telefone ou um cliente, use "answer" ou "assist".',
      },
      {
        id: 'exp-eventually',
        english: 'Everything worked out eventually.',
        ipa: '/ˈev.ri.θɪŋ wɜːrkt aʊt ɪˈven.tʃu.ə.li/',
        portuguese: 'No final das contas / eventualmente acabou dando tudo certo.',
        example: 'It took three months, but she eventually landed the job.',
        note: 'Para "ocasionalmente" / "de vez em quando", use "occasionally".',
      },
    ],
    checkpoint: {
      question:
        'Como dizer corretamente "Eu pretendo participar da reunião amanhã" sem cair em falsos cognatos?',
      options: [
        'I pretend to assist the meeting tomorrow.',
        'I plan to attend the meeting tomorrow.',
        'Actually I pretend to enter the meeting.',
        'I eventually assist the meeting tomorrow.',
      ],
      correctIndex: 1,
      explanation:
        '"Plan to" (ou "intend to") expressa intenção, e "attend" significa participar/comparecer a um evento ou reunião.',
    },
  },
  {
    id: 'b1-connected-speech',
    number: '04',
    title: 'Connected Speech: entendendo nativos',
    subtitle:
      'Descubra por que filmes e podcasts parecem rápidos demais — e como destravar o ouvido.',
    level: 'B1',
    durationMinutes: 16,
    xp: 90,
    category: 'Listening e pronúncia',
    overview:
      'Nativos raramente falam palavra por palavra com pausas. Eles conectam consoantes a vogais, reduzem sílabas fracas e fundem expressões comuns. Treinar esse padrão transforma seu listening em poucas semanas.',
    professorNote:
      'Você não precisa falar super rápido para ser fluente, mas precisa reconhecer as reduções quando ouvir. Pratique em voz alta primeiro em 0.75x e depois em 1.0x.',
    expressions: [
      {
        id: 'exp-gonna',
        english: 'What are you going to do? → Whaddaya gonna do?',
        ipa: '/ˈwʌd.ə.jə ˈɡʌn.ə duː/',
        portuguese: 'O que você vai fazer?',
        example: "It's raining heavily — what are you going to do tonight?",
        note: '"Going to" reduz para "gonna" antes de verbos na fala espontânea.',
      },
      {
        id: 'exp-kind-of',
        english: "It's kind of tricky at first.",
        ipa: '/ɪts ˈkaɪn.də ˈtrɪk.i æt fɜːrst/',
        portuguese: 'É meio complicado no começo.',
        example: 'English rhythm is kind of tricky at first, then it clicks.',
        note: 'Na fala rápida, "kind of" soa quase como "kinda".',
      },
      {
        id: 'exp-did-you',
        english: 'Did you get my message?',
        ipa: '/ˈdɪdʒ.ə ɡet maɪ ˈmes.ɪdʒ/',
        portuguese: 'Você recebeu minha mensagem?',
        example: 'Hey, did you get my message about the lesson time?',
        note: 'O som /d/ + /j/ de "did you" se funde naturalmente em /dʒ/ ("didja").',
      },
      {
        id: 'exp-check-it-out',
        english: 'Check it out!',
        ipa: '/tʃe.kɪ.ˈtaʊt/',
        portuguese: 'Dá uma olhada nisso!',
        example: 'I posted a new pronunciation guide — check it out!',
        note: 'As três palavras se ligam como se fossem uma só: "che-ki-tout".',
      },
    ],
    checkpoint: {
      question:
        'Quando um nativo fala rápido "Did you see that?", por que o início costuma soar parecido com "Didja"?',
      options: [
        'Porque é um erro gramatical de internet.',
        'Porque o encontro do /d/ final de "did" com o /j/ de "you" sofre assimilação para /dʒ/.',
        'Porque a palavra "you" desaparece completamente na escrita formal.',
        'Porque o verbo está no futuro simples.',
      ],
      correctIndex: 1,
      explanation:
        'Esse fenômeno chama-se assimilação (connected speech): /d/ + /j/ vira /dʒ/, exatamente como em "would you" e "could you".',
    },
  },
  {
    id: 'b2-reunioes-trabalho',
    number: '05',
    title: 'Inglês para reuniões e liderança',
    subtitle:
      'Conduza alinhamentos, sinalize riscos e feche próximos passos com clareza executiva.',
    level: 'B2',
    durationMinutes: 18,
    xp: 100,
    category: 'Inglês profissional',
    overview:
      'Em reuniões internacionais, clareza vale muito mais do que vocabulário rebuscado. Aqui você aprende estruturas curtas e assertivas para abrir a pauta, alinhar expectativas e retomar pontos sem perder o fio.',
    professorNote:
      'Antes de uma reunião em inglês, anote 3 frases-âncora no caderno. Ter a frase de abertura e a de fechamento prontas tira 80% do nervosismo.',
    expressions: [
      {
        id: 'exp-same-page',
        english: "Let's make sure we're on the same page.",
        ipa: '/lets meɪk ʃʊr wɪr ɒn ðə seɪm peɪdʒ/',
        portuguese: 'Vamos garantir que estamos todos alinhados.',
        example: "Before we wrap up, let's make sure we're on the same page on deadlines.",
        note: 'Excelente para resumir decisões ao final da call.',
      },
      {
        id: 'exp-circle-back',
        english: "Let's circle back to this after the demo.",
        ipa: '/lets ˈsɜːr.kəl bæk tə ðɪs ˈæf.tər ðə ˈdem.oʊ/',
        portuguese: 'Vamos voltar nesse ponto depois da demonstração.',
        example: "That's a great question — let's circle back to it once we review the numbers.",
        note: 'Mantém a reunião no ritmo sem ignorar a dúvida do colega.',
      },
      {
        id: 'exp-flag-risk',
        english: 'I want to flag a potential risk early.',
        ipa: '/aɪ wɒnt tə flæɡ ə pəˈten.ʃəl rɪsk ˈɜːr.li/',
        portuguese: 'Quero sinalizar um possível risco desde já.',
        example:
          'I want to flag a potential risk early: the API migration may take two extra days.',
        note: 'Transmite maturidade profissional sem soar alarmista.',
      },
      {
        id: 'exp-walk-through',
        english: 'Let me walk you through the main takeaways.',
        ipa: '/let miː wɔːk juː θruː ðə meɪn ˈteɪk.ə.weɪz/',
        portuguese: 'Deixa eu te guiar pelos principais pontos.',
        example: 'Let me walk you through the main takeaways from our user interviews.',
        note: '"Walk someone through" é o padrão para apresentar slides ou relatórios.',
      },
    ],
    checkpoint: {
      question:
        'Durante uma reunião, surge um assunto importante, mas fora da pauta atual. Qual resposta mantém o foco com elegância?',
      options: [
        'Stop talking about this now.',
        "Good point — let's circle back to that right after we finalize today's agenda.",
        'I pretend to see this tomorrow.',
        'We are running late on the page.',
      ],
      correctIndex: 1,
      explanation:
        '"Let’s circle back to..." reconhece a contribuição e estaciona o tópico para o momento certo, mantendo o ritmo profissional.',
    },
  },
  {
    id: 'b2-entrevistas-storytelling',
    number: '06',
    title: 'Entrevistas internacionais com método STAR',
    subtitle: 'Conte resultados concretos sem travar no tempo verbal nem perder objetividade.',
    level: 'B2',
    durationMinutes: 20,
    xp: 110,
    category: 'Carreira global',
    overview:
      'Recrutadores globais avaliam clareza de raciocínio e impacto mensurável. O método STAR (Situation, Task, Action, Result) organiza sua fala em inglês em 90 segundos limpos e memoráveis.',
    professorNote:
      'Troque "we did" por "I led / I designed / I streamlined" na etapa de Action. Entrevistadores querem saber qual foi a SUA contribuição específica dentro do time.',
    expressions: [
      {
        id: 'exp-spearheaded',
        english: 'I took ownership of the onboarding redesign.',
        ipa: '/aɪ tʊk ˈoʊ.nər.ʃɪp əv ði ˈɒn.bɔːr.dɪŋ ˌriː.dɪˈzaɪn/',
        portuguese: 'Eu assumi a liderança / responsabilidade pela reformulação do onboarding.',
        example: 'When drop-off spiked, I took ownership of the onboarding redesign.',
        note: '"Take ownership of" é altamente valorizado em culturas de produto e engenharia.',
      },
      {
        id: 'exp-resulted-in',
        english: 'As a result, response time dropped by 35%.',
        ipa: '/æz ə rɪˈzʌlt rɪˈspɒns taɪm drɒpt baɪ ˈθɜːr.ti faɪv pərˈsent/',
        portuguese: 'Como resultado, o tempo de resposta caiu 35%.',
        example: 'We automated weekly reports. As a result, response time dropped by 35%.',
        note: 'Sempre feche a história com um número ou efeito verificável.',
      },
      {
        id: 'exp-tradeoff',
        english: 'We had to balance speed against long-term quality.',
        ipa: '/wiː hæd tə ˈbæl.əns spiːd əˈɡenst ˈlɒŋ.tɜːrm ˈkwɒl.ə.ti/',
        portuguese: 'Tivemos que equilibrar velocidade com qualidade no longo prazo.',
        example: 'With a tight launch date, we had to balance speed against long-term quality.',
        note: 'Mostra visão estratégica ao falar de decisões difíceis.',
      },
      {
        id: 'exp-key-learning',
        english: 'My biggest takeaway from that project was...',
        ipa: '/maɪ ˈbɪɡ.ɪst ˈteɪk.ə.weɪ frɒm ðæt ˈprɒdʒ.ekt wɒz/',
        portuguese: 'O meu maior aprendizado daquele projeto foi...',
        example:
          'My biggest takeaway from that project was validating assumptions with users earlier.',
        note: 'Excelente fechamento para perguntas sobre erros ou desafios.',
      },
    ],
    checkpoint: {
      question:
        'Na etapa Result do método STAR em uma entrevista em inglês, qual frase transmite impacto mais claro?',
      options: [
        'It was very good and everyone liked it a lot.',
        'As a result, we cut onboarding time by 40% and doubled weekly active learners.',
        'Then we finished and called it a day.',
        'Actually, the team eventually made things nice.',
      ],
      correctIndex: 1,
      explanation:
        'Fechar com "As a result..." + métricas objetivas (40%, doubled) torna sua resposta concreta e fácil de lembrar.',
    },
  },
]

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'q1',
    level: 'A2',
    topic: 'Expressões do dia a dia',
    prompt:
      'Você terminou todas as tarefas do dia e quer sugerir encerrar o expediente. Qual frase usar?',
    spokenText: "Let's call it a day.",
    options: [
      "Let's close the day now.",
      "Let's call it a day.",
      "Let's push the day off.",
      "Let's pretend the day ended.",
    ],
    correctIndex: 1,
    explanation:
      '"Let’s call it a day" é a expressão idiomática padrão para encerrar as atividades do dia.',
  },
  {
    id: 'q2',
    level: 'B1',
    topic: 'Falsos cognatos',
    prompt: 'Qual opção traduz corretamente "Atualmente eu trabalho remoto"?',
    spokenText: 'I currently work remotely.',
    options: [
      'Actually, I work remotely.',
      'Eventually, I work remotely.',
      'I currently work remotely.',
      'I pretend to work remotely.',
    ],
    correctIndex: 2,
    explanation:
      '"Actually" significa "na verdade". Para "atualmente", o termo correto é "currently".',
  },
  {
    id: 'q3',
    level: 'A2',
    topic: 'Viagem e aeroporto',
    prompt: 'Ao fazer check-in no voo, você quer pedir um assento no corredor. O que dizer?',
    spokenText: 'Could I have an aisle seat, please?',
    options: [
      'Could I have an aisle seat, please?',
      'Could I have a hall chair, please?',
      'Give me the corridor place.',
      'Can I catch up on a seat?',
    ],
    correctIndex: 0,
    explanation:
      '"Aisle seat" (pronúncia /aɪl siːt/) é o termo exato para assento de corredor em aviões.',
  },
  {
    id: 'q4',
    level: 'B1',
    topic: 'Connected Speech',
    prompt:
      'Em uma conversa natural, você ouve "Che-ki-tout!" com entusiasmo. Qual frase foi dita?',
    spokenText: 'Check it out!',
    options: ['Take it all!', 'Check it out!', 'Shake it up!', 'Shut it down!'],
    correctIndex: 1,
    explanation:
      'Pela ligação de sons (linking), "check + it + out" soa contínuo como "che-ki-tout".',
  },
  {
    id: 'q5',
    level: 'B2',
    topic: 'Inglês para reuniões',
    prompt:
      'Você quer garantir que todo o time entendeu o mesmo prazo antes de encerrar a reunião.',
    spokenText: "Let's make sure we're on the same page.",
    options: [
      "Let's stay in the same paper.",
      "Let's make sure we're on the same page.",
      "Let's attend the same page.",
      "Let's drop off the page early.",
    ],
    correctIndex: 1,
    explanation:
      '"Be on the same page" significa estar completamente alinhado sobre um plano ou decisão.',
  },
  {
    id: 'q6',
    level: 'B1',
    topic: 'Falsos cognatos',
    prompt: 'Qual é o sentido real da frase: "She attended three workshops in London"?',
    spokenText: 'She attended three workshops in London.',
    options: [
      'Ela atendeu três clientes em Londres.',
      'Ela participou de três workshops em Londres.',
      'Ela fingiu ir a três workshops em Londres.',
      'Ela adiou três workshops em Londres.',
    ],
    correctIndex: 1,
    explanation:
      '"Attend" significa comparecer/participar de aulas, palestras, reuniões ou eventos.',
  },
  {
    id: 'q7',
    level: 'B2',
    topic: 'Entrevistas e carreira',
    prompt: 'Qual expressão melhor comunica "Eu assumi a responsabilidade pelo projeto"?',
    spokenText: 'I took ownership of the project.',
    options: [
      'I took ownership of the project.',
      'I grabbed a quick bite of the project.',
      'I caught up on the project.',
      'I circled back to the project.',
    ],
    correctIndex: 0,
    explanation:
      '"Take ownership of" demonstra protagonismo e responsabilidade direta pelo resultado.',
  },
  {
    id: 'q8',
    level: 'B2',
    topic: 'Liderança em calls',
    prompt:
      'Você vai apresentar os principais pontos de um relatório compartilhando sua tela. Como abrir?',
    spokenText: 'Let me walk you through the main takeaways.',
    options: [
      'Let me walk you through the main takeaways.',
      'Let me run late through the main takeaways.',
      'Let me push you through the takeaways.',
      'Let me intend the main takeaways.',
    ],
    correctIndex: 0,
    explanation:
      '"Walk someone through" é a expressão natural para guiar pessoas passo a passo por um documento ou apresentação.',
  },
]

export const FLASHCARDS: FlashcardItem[] = [
  {
    id: 'fc-1',
    level: 'A2',
    front: "I'm running late.",
    ipa: '/aɪm ˈrʌn.ɪŋ leɪt/',
    back: 'Estou atrasado(a).',
    example: "Sorry! I'm running ten minutes late because of the rain.",
    contextTag: 'Rotina',
  },
  {
    id: 'fc-2',
    level: 'A2',
    front: "Let's grab a quick bite.",
    ipa: '/lets ɡræb ə kwɪk baɪt/',
    back: 'Vamos comer algo rápido.',
    example: "Before the movie starts, let's grab a quick bite.",
    contextTag: 'Social',
  },
  {
    id: 'fc-3',
    level: 'A2',
    front: 'Could I have an aisle seat?',
    ipa: '/kʊd aɪ hæv ən aɪl siːt/',
    back: 'Poderia me dar um assento no corredor?',
    example: 'Could I have an aisle seat near the front, please?',
    contextTag: 'Viagem',
  },
  {
    id: 'fc-4',
    level: 'B1',
    front: 'Actually vs. Currently',
    ipa: '/ˈæk.tʃu.ə.li/ · /ˈkɜːr.ənt.li/',
    back: 'Actually = na verdade · Currently = atualmente.',
    example: 'I currently teach online, though actually I started in classrooms.',
    contextTag: 'Falso cognato',
  },
  {
    id: 'fc-5',
    level: 'B1',
    front: 'To attend a meeting',
    ipa: '/tuː əˈtend ə ˈmiː.tɪŋ/',
    back: 'Participar / comparecer a uma reunião.',
    example: 'Will you be able to attend the product review on Thursday?',
    contextTag: 'Falso cognato',
  },
  {
    id: 'fc-6',
    level: 'B1',
    front: "It's kind of tricky.",
    ipa: '/ɪts ˈkaɪn.də ˈtrɪk.i/',
    back: 'É meio complicado / chatinho de pegar.',
    example: "Pronouncing 'th' is kind of tricky at first, then becomes automatic.",
    contextTag: 'Connected Speech',
  },
  {
    id: 'fc-7',
    level: 'B2',
    front: "Let's circle back to this.",
    ipa: '/lets ˈsɜːr.kəl bæk tə ðɪs/',
    back: 'Vamos voltar nesse assunto mais tarde.',
    example: "Great point — let's circle back to budget after the roadmap.",
    contextTag: 'Reuniões',
  },
  {
    id: 'fc-8',
    level: 'B2',
    front: 'To be on the same page',
    ipa: '/tə biː ɒn ðə seɪm peɪdʒ/',
    back: 'Estar alinhado(a) / falando a mesma língua.',
    example: 'Just to make sure we are on the same page, launch is set for Monday.',
    contextTag: 'Reuniões',
  },
  {
    id: 'fc-9',
    level: 'B2',
    front: 'To flag a risk early',
    ipa: '/tə flæɡ ə rɪsk ˈɜːr.li/',
    back: 'Sinalizar um risco com antecedência.',
    example: 'Thanks for flagging that dependency early so we could adjust.',
    contextTag: 'Liderança',
  },
  {
    id: 'fc-10',
    level: 'B2',
    front: 'To take ownership of',
    ipa: '/tə teɪk ˈoʊ.nər.ʃɪp əv/',
    back: 'Assumir a responsabilidade / protagonismo por algo.',
    example: 'I took ownership of the client migration and delivered ahead of schedule.',
    contextTag: 'Entrevistas',
  },
]

export const WEEK_DAYS = [
  { id: 'seg', label: 'Seg' },
  { id: 'ter', label: 'Ter' },
  { id: 'qua', label: 'Qua' },
  { id: 'qui', label: 'Qui' },
  { id: 'sex', label: 'Sex' },
  { id: 'sab', label: 'Sáb' },
  { id: 'dom', label: 'Dom' },
] as const
