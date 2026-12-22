/** Tudo o que o visitante cadastra ganha este prefixo: a API não conhece esses itens. */
const PREFIXO = 'p-';

export const ehProprio = (id: string) => id.startsWith(PREFIXO);

export const novoId = () => `${PREFIXO}${crypto.randomUUID().slice(0, 8)}`;
