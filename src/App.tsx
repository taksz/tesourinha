import { AgendaProvider } from './agenda/AgendaProvider';
import { hojeEmBrasilia } from './agenda/calendario';
import { criarFonteSimulada } from './agenda/fonte';
import { criarFonteHttp } from './agenda/fonteHttp';
import { criarFonteMista } from './agenda/fonteMista';
import { CatalogoProvider } from './catalogo/CatalogoProvider';
import { barbeirosPropriosGuardados } from './catalogo/contexto';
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
const base = api ? criarFonteHttp(api) : criarFonteSimulada({ barbeiros: BARBEIROS.map((b) => b.id) });
// O que o visitante cadastra no painel entra na agenda só neste navegador
const fonte = criarFonteMista({ base, barbeirosProprios: barbeirosPropriosGuardados });
const hoje = hojeEmBrasilia();

export const App = () => (
  <MovimentoProvider>
    <CatalogoProvider>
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
    </CatalogoProvider>
  </MovimentoProvider>
);
