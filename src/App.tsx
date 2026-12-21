import { AgendaProvider } from './agenda/AgendaProvider';
import { hojeEmBrasilia } from './agenda/calendario';
import { criarFonteSimulada } from './agenda/fonte';
import { criarFonteHttp } from './agenda/fonteHttp';
import { Abertura } from './componentes/Abertura';
import { Agenda } from './componentes/Agenda';
import { ComoChegar } from './componentes/ComoChegar';
import { Depoimentos } from './componentes/Depoimentos';
import { Duvidas } from './componentes/Duvidas';
import { Equipe } from './componentes/Equipe';
import { Plano } from './componentes/Plano';
import { Rodape } from './componentes/Rodape';
import { Salao } from './componentes/Salao';
import { Servicos } from './componentes/Servicos';
import { Topo } from './componentes/Topo';
import { BARBEIROS } from './dados/barbeiros';
import { MovimentoProvider } from './ganchos/MovimentoProvider';

// Sem endereço de API configurado, o site funciona com uma agenda simulada no navegador.
const api = import.meta.env.VITE_API_URL;
const fonte = api ? criarFonteHttp(api) : criarFonteSimulada({ barbeiros: BARBEIROS.map((b) => b.id) });
const hoje = hojeEmBrasilia();

export const App = () => (
  <MovimentoProvider>
    <AgendaProvider fonte={fonte} hoje={hoje}>
      <Topo />
      <main id="conteudo" tabIndex={-1}>
        <Abertura />
        <Salao />
        <Servicos />
        <Equipe />
        <Agenda />
        <Depoimentos />
        <Plano />
        <ComoChegar />
        <Duvidas />
      </main>
      <Rodape />
    </AgendaProvider>
  </MovimentoProvider>
);
