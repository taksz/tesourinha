import { RecusaDaAgenda, type FonteAgenda } from './fonte';
import { criarPedidor } from './http';
import type { Ocupacao, Pedido, Reserva } from './tipos';

export function criarFonteHttp(endereco: string, buscar?: typeof fetch): FonteAgenda {
  const pedir = criarPedidor(endereco, buscar);
  // Chave de cada pedido sem resposta. Se a rede cair depois de a API gravar, repetir com a
  // mesma chave devolve a reserva já feita, em vez de "horário ocupado".
  const chaves = new Map<string, string>();

  return {
    duravel: true,
    async carregar() {
      return (await (await pedir('agenda')).json()) as Ocupacao;
    },
    async reservar({ servico, barbeiro, dia, inicio }: Pedido) {
      const pedido = { servico, barbeiro, dia, inicio }, assunto = JSON.stringify(pedido);
      const chave = chaves.get(assunto) ?? crypto.randomUUID();
      chaves.set(assunto, chave);
      try {
        const reserva = (await (await pedir('reservas', { ...pedido, chave })).json()) as Reserva;
        chaves.delete(assunto);
        return reserva;
      } catch (erro) {
        if (erro instanceof RecusaDaAgenda) chaves.delete(assunto);
        throw erro;
      }
    },
    async cancelar(codigo) {
      await pedir('cancelamentos', { codigo });
    },
  };
}
