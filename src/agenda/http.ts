import { CodigoDesconhecido, HorarioOcupado, RecusaDaAgenda } from './fonte';

// A primeira chamada pode encontrar a API desligada e ter de esperar ela ligar
const PRAZO = 90_000;

/** Transforma a resposta de erro da API em recusa conhecida ou em falha comum. */
async function lerErro(resposta: Response): Promise<Error> {
  const corpo: unknown = await resposta.json().catch(() => null);
  const detalhe = (corpo as { detail?: { erro?: unknown; mensagem?: unknown } } | null)?.detail;
  if (detalhe?.erro === 'horario_ocupado') return new HorarioOcupado();
  if (detalhe?.erro === 'codigo_desconhecido') return new CodigoDesconhecido();
  if (typeof detalhe?.mensagem === 'string') return new RecusaDaAgenda(detalhe.mensagem);
  return new Error(`A API respondeu ${resposta.status}`);
}

/** Função que fala com a API: GET, ou POST quando `enviar` é passado (nulo para POST sem corpo). */
export function criarPedidor(endereco: string, buscar: typeof fetch = (...pedido) => fetch(...pedido)) {
  return async function pedir(caminho: string, enviar?: unknown): Promise<Response> {
    const envio = enviar === undefined ? {} : enviar === null ? { method: 'POST' } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(enviar) };
    const resposta = await buscar(`${endereco}/api/${caminho}`, { signal: AbortSignal.timeout(PRAZO), ...envio });
    if (!resposta.ok) throw await lerErro(resposta);
    return resposta;
  };
}
