import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useCatalogo } from '../catalogo/contexto';
import { ehProprio } from '../catalogo/proprio';
import { proximosDias } from './calendario';
import { ContextoDaAgenda, type Carga, type Escolha } from './contexto';
import { CodigoDesconhecido, HorarioOcupado, RecusaDaAgenda, type FonteAgenda } from './fonte';
import { guardarReservas, lerReservas } from './guardadas';
import { blocos, vagasDoDia } from './horarios';
import type { Dia, Reserva } from './tipos';

const DIAS_A_MOSTRAR = 6;

interface Props {
  fonte: FonteAgenda;
  hoje: Dia;
  children: ReactNode;
}

export function AgendaProvider({ fonte, hoje, children }: Props) {
  const dias = useMemo(() => proximosDias(hoje, DIAS_A_MOSTRAR), [hoje]);
  const [carga, setCarga] = useState<Carga>({ estado: 'carregando' });
  const [tentativa, setTentativa] = useState(0);
  const { catalogo } = useCatalogo();
  const [escolha, setEscolha] = useState<Escolha>({ servico: catalogo.ativos.servicos[0].id, barbeiro: null, dia: dias[0], inicio: null });
  const [confirmada, setConfirmada] = useState<Reserva | null>(null);
  const [reservas, setReservas] = useState<Reserva[]>(() => (fonte.duravel ? lerReservas(hoje) : []));
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  // Barbeiro próprio novo ou apagado muda quem aparece na agenda: carrega de novo
  const proprios = catalogo.ativos.barbeiros.filter((b) => ehProprio(b.id)).map((b) => b.id).join();
  useEffect(() => {
    let atual = true;
    fonte.carregar(dias).then(
      (ocupacao) => { if (atual) setCarga({ estado: 'pronta', ocupacao }); },
      () => { if (atual) setCarga({ estado: 'erro' }); },
    );
    return () => { atual = false; };
  }, [fonte, dias, tentativa, proprios]);

  useEffect(() => {
    if (fonte.duravel) guardarReservas(reservas);
  }, [fonte, reservas]);

  const servico = catalogo.ativos.servicos.find((s) => s.id === escolha.servico) ?? catalogo.ativos.servicos[0];
  const permitidos = catalogo.quemFaz(servico.id);
  const quemFaz = catalogo.ativos.barbeiros.filter((b) => permitidos.includes(b.id));
  const barbeiro = escolha.barbeiro !== null && permitidos.includes(escolha.barbeiro) ? escolha.barbeiro : null;
  const tamanho = blocos(servico.minutos);
  const vagas = carga.estado === 'pronta' ? vagasDoDia(carga.ocupacao[escolha.dia], barbeiro, tamanho, permitidos) : [];
  const vaga = escolha.inicio === null ? undefined : vagas.find((v) => v.inicio === escolha.inicio);

  /** Busca a agenda sem tirar da tela a que já está lá. */
  async function atualizar() {
    try {
      setCarga({ estado: 'pronta', ocupacao: await fonte.carregar(dias) });
    } catch {
      // A agenda antiga continua na tela; quem protege contra marcação dupla é a fonte.
    }
  }

  function escolher(mudanca: Partial<Escolha>) {
    setConfirmada(null);
    setAviso(null);
    setEscolha((antes) => {
      const nova = { ...antes, ...('dia' in mudanca ? { inicio: null } : {}), ...mudanca };
      // Trocar para um serviço que o barbeiro escolhido não faz volta para "qualquer um"
      if ('servico' in mudanca && !('barbeiro' in mudanca) && nova.barbeiro !== null && !catalogo.quemFaz(nova.servico).includes(nova.barbeiro)) nova.barbeiro = null;
      return nova;
    });
  }

  function tentarDeNovo() {
    setCarga({ estado: 'carregando' });
    setTentativa((n) => n + 1);
  }

  async function marcar() {
    if (!vaga || enviando) return;
    setEnviando(true);
    setAviso(null);
    try {
      const reserva = await fonte.reservar({ servico: servico.id, barbeiro: vaga.barbeiro, dia: escolha.dia, inicio: vaga.inicio, tamanho });
      setReservas((antes) => [...antes, reserva]);
      setConfirmada(reserva);
      setEscolha((antes) => ({ ...antes, inicio: null }));
      await atualizar();
    } catch (erro) {
      setAviso(erro instanceof RecusaDaAgenda ? erro.message : 'Não deu para marcar. Confira sua internet e tente de novo.');
      if (erro instanceof HorarioOcupado) {
        setEscolha((antes) => ({ ...antes, inicio: null }));
        await atualizar();
      }
    } finally {
      setEnviando(false);
    }
  }

  function esquecer(codigo: string) {
    setReservas((antes) => antes.filter((r) => r.codigo !== codigo));
    setConfirmada((antes) => (antes?.codigo === codigo ? null : antes));
  }

  async function desmarcar(codigo: string) {
    if (enviando) return;
    setEnviando(true);
    setAviso(null);
    try {
      await fonte.cancelar(codigo);
      esquecer(codigo);
      await atualizar();
    } catch (erro) {
      setAviso(erro instanceof RecusaDaAgenda ? erro.message : 'Não deu para desmarcar. Tente de novo.');
      if (erro instanceof CodigoDesconhecido) esquecer(codigo);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <ContextoDaAgenda value={{ dias, carga, escolha: { ...escolha, barbeiro }, servico, quemFaz, vagas, vaga, confirmada, reservas, enviando, aviso, escolher, tentarDeNovo, marcar, desmarcar }}>
      {children}
    </ContextoDaAgenda>
  );
}
