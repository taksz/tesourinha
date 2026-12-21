# tesourinha

<p align="left">
  <img src="https://img.shields.io/badge/React_19-TypeScript-3178C6?style=flat&logo=react&logoColor=white" alt="React 19 com TypeScript" />
  <img src="https://img.shields.io/badge/Vite-build-646CFF?style=flat&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/WebGL2-abertura-990000?style=flat&logo=webgl&logoColor=white" alt="WebGL2" />
  <img src="https://img.shields.io/badge/FastAPI-API-009688?style=flat&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/SQLite-SQL_puro-003B57?style=flat&logo=sqlite&logoColor=white" alt="SQLite" />
  <img src="https://img.shields.io/badge/testes-Vitest_e_pytest-0A9EDC?style=flat&logo=pytest&logoColor=white" alt="Vitest e pytest" />
  <img src="https://img.shields.io/badge/licen%C3%A7a-MIT-green?style=flat" alt="Licença MIT" />
  <a href="https://github.com/taksz/tesourinha/actions/workflows/publicar.yml"><img src="https://github.com/taksz/tesourinha/actions/workflows/publicar.yml/badge.svg" alt="Status dos testes e da publicação" /></a>
</p>

Site de uma **barbearia fictícia na Asa Norte, em Brasília**, com agenda própria e um **painel com os números do negócio**: faturamento, ocupação das cadeiras, horários de pico e faltas. A barbearia, os barbeiros, os preços e todo o movimento são inventados; o projeto existe para mostrar front-end, uma API com regras de verdade e análise de dados em SQL no mesmo lugar.

**Demonstração ao vivo:** [site](https://taksz.github.io/tesourinha/) · [painel](https://taksz.github.io/tesourinha/painel/) · [documentação da API](https://tesourinha-api.onrender.com/docs)

> A API fica no plano grátis do Render, que desliga quando ninguém usa. A primeira visita pode levar até um minuto para a agenda abrir; a página avisa enquanto isso.

<p align="center">
  <img src="imgs/abertura.jpg" alt="Abertura do site: o nome Tesourinha raspado em um campo de cabelo escuro, com o título Seu corte tem hora na Asa Norte" width="100%" />
</p>
<p align="center">
  <img src="imgs/painel.jpg" alt="Painel com o faturamento das últimas 4 semanas, indicadores e o gráfico de faturamento por dia" width="49%" />
  <img src="imgs/agenda.jpg" alt="Agenda do site com serviços, barbeiros, dias, horários livres e o comprovante com o código da reserva" width="49%" />
</p>

## O que tem

**Site**
- Abertura em WebGL2: milhares de fios de cabelo desenhados em tempo real, com o nome da barbearia raspado. O ponteiro é uma luz que passa pelos fios, e o cabelo recua conforme a página rola.
- Agenda que mostra só os horários em que o serviço inteiro cabe, por turno, com o próximo dia livre quando o dia está cheio. Ao marcar, o comprovante é "cortado" e entrega um código para desmarcar.
- Serviços com foto que troca em peças, equipe com uma lanterna que segue o ponteiro, calculadora do plano mensal que diz quando ele **não** vale a pena, e um mapa noturno em que um carro faz a tesourinha até a barbearia.
- Respeita o pedido do sistema por menos animação, com um botão no rodapé para trocar.

**Painel** (`/painel/`)
- Faturamento de 1, 4 ou 8 semanas, comparado com o período anterior de mesmo tamanho.
- Ocupação das cadeiras, ticket médio, atendimentos e faltas, com quanto as faltas custaram.
- Faturamento por dia com média móvel de 6 dias, legível com o teclado e também em tabela.
- Mapa de calor por dia da semana e hora, com a conclusão no título ("Sábado às 17h é quando mais enche").
- Faltas por hora: o painel só aponta um horário quando a diferença para a média é clara e há atendimentos suficientes.
- Agenda do dia, com bloqueio de horários. O bloqueio some do site na hora.

**API**
- `GET /api/agenda`, `POST /api/reservas`, `POST /api/cancelamentos`, `GET /api/painel`, `GET /api/painel/dia` e bloqueios. Documentação interativa em `/docs`.

## Decisões que valem contar

- **Quem impede a marcação dupla é o banco.** Cada reserva ocupa blocos de 30 minutos em uma tabela com chave única por barbeiro, dia e bloco. Há teste com oito pedidos simultâneos para o mesmo horário: só um passa.
- **Repetir o pedido não marca duas vezes.** O site manda uma chave por pedido; se a rede cair depois de a API gravar, a nova tentativa devolve a reserva já feita.
- **Preço e duração vêm da API**, nunca do navegador. Um teste confere que o catálogo do site e o da API são iguais.
- **As contas do painel são feitas em SQL**: agregações com `FILTER`, média móvel com `WINDOW` e dias sem movimento preenchidos com uma tabela de dias em `VALUES`. O período termina ontem, porque o dia de hoje ainda não fechou, e a média dos primeiros dias olha para antes do período.
- **Histórico simulado, mas com padrão.** 17 semanas geradas com semente fixa: sábado, fim de tarde e dezembro enchem; falta-se mais no primeiro horário e na segunda-feira. O mesmo dia sai sempre igual, então o painel é reproduzível mesmo com o disco do Render sendo apagado.
- **Segurança revisada.** Limite de pedidos por visitante (agrupando IPv6 por /64), corpo de até 2 KB, CORS só para o site, código de cancelamento com cerca de um bilhão de combinações e sem dado pessoal em lugar nenhum.

## Como funciona

```text
GitHub Pages                         Render (plano grátis)
site + painel  ── fetch JSON ──▶   FastAPI ── sqlite3 ──▶ tesourinha.db
React + Vite                         │                     reservas, blocos_ocupados,
                                     └── na subida e a cada dia novo:   bloqueios, dias_simulados
                                         simula o movimento e fecha o que já passou
```

Sem a variável `VITE_API_URL`, o site usa uma agenda simulada no próprio navegador, com a mesma interface (`src/agenda/fonte.ts`).

## Como rodar

Precisa de Node 22 e Python 3.12.

```bash
# API, na porta 8010
cd api
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 8010

# Site e painel, em outro terminal, na porta 5180
npm install
npm run dev -- --port 5180
```

Abra `http://localhost:5180` (site) e `http://localhost:5180/painel/` (painel). O arquivo `.env.development` já aponta o site para a API local.

## Testes

```bash
npm test          # 75 testes do site (Vitest e Testing Library)
npm run lint      # ESLint
cd api && python -m pytest -q   # 82 testes da API
```

O GitHub Actions roda tudo a cada push e publica o site e o painel no Pages.

## Estrutura

```text
src/
  agenda/       regras da agenda, calendário, fontes (API e simulada)
  componentes/  seções do site
  efeitos/      cabelo (WebGL2), parede de azulejos e mapa (canvas)
  painel/       página do painel, gráficos e contas
api/
  app/          FastAPI: agenda.py (banco), painel.py (SQL), demo.py (simulação), protecao.py
  tests/
painel/index.html   segunda página do Vite
render.yaml         publicação da API no Render
```

## Licença

[MIT](LICENSE). Fotos do [Unsplash](https://unsplash.com/license), usadas como ilustração; as pessoas nas fotos não têm relação com a barbearia fictícia.
