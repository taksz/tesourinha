/** Fotos da demonstração, guardadas no IndexedDB deste navegador (o localStorage não comporta imagens). */

const BANCO = 'tesourinha';
const LOJA = 'fotos';

let aberto: Promise<IDBDatabase> | null = null;

function abrir(): Promise<IDBDatabase> {
  aberto ??= new Promise((pronto, falha) => {
    if (typeof indexedDB === 'undefined') return falha(new Error('Sem IndexedDB'));
    const pedido = indexedDB.open(BANCO, 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore(LOJA);
    pedido.onsuccess = () => pronto(pedido.result);
    pedido.onerror = () => falha(pedido.error ?? new Error('IndexedDB recusou'));
  });
  aberto.catch(() => { aberto = null; });
  return aberto;
}

async function mexer<T>(modo: IDBTransactionMode, acao: (loja: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const banco = await abrir();
  return new Promise((pronto, falha) => {
    const transacao = banco.transaction(LOJA, modo);
    const pedido = acao(transacao.objectStore(LOJA));
    transacao.oncomplete = () => pronto(pedido.result);
    transacao.onerror = () => falha(transacao.error ?? new Error('IndexedDB recusou'));
    transacao.onabort = () => falha(transacao.error ?? new Error('Sem espaço para a foto'));
  });
}

export async function guardarFoto(foto: Blob): Promise<string> {
  const id = `f-${crypto.randomUUID()}`;
  await mexer('readwrite', (loja) => loja.put(foto, id));
  return id;
}

export async function lerFotos(ids: readonly string[]): Promise<Map<string, Blob>> {
  const achadas = new Map<string, Blob>();
  for (const id of ids) {
    const foto = await mexer<unknown>('readonly', (loja) => loja.get(id));
    if (foto instanceof Blob) achadas.set(id, foto);
  }
  return achadas;
}

export async function apagarFotos(ids: readonly string[]): Promise<void> {
  for (const id of ids) await mexer('readwrite', (loja) => loja.delete(id));
}

export async function limparFotos(): Promise<void> {
  await mexer('readwrite', (loja) => loja.clear());
}
