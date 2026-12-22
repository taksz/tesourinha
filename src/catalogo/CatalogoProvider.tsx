import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ErroDoCadastro, fotosEmUso, lerMudancas, montarCatalogo, VAZIO, type Mudancas } from './catalogo';
import { CHAVE_DO_CATALOGO, ContextoDoCatalogo, type EstadoDoCatalogo } from './contexto';
import { apagarFotos, guardarFoto, lerFotos, limparFotos } from './fotos';
import { reduzirFoto } from './imagem';

function lerGuardado(): Mudancas {
  try {
    return lerMudancas(localStorage.getItem(CHAVE_DO_CATALOGO));
  } catch {
    return VAZIO;
  }
}

/** Um dado guardado que quebre a montagem não pode derrubar o site inteiro: cai no original. */
function montarComSeguranca(mudancas: Mudancas, enderecos: ReadonlyMap<string, string>) {
  try {
    return montarCatalogo(mudancas, (id) => enderecos.get(id));
  } catch {
    return montarCatalogo(VAZIO, () => undefined);
  }
}

export function CatalogoProvider({ children }: { children: ReactNode }) {
  const [mudancas, setMudancas] = useState(lerGuardado);
  const [enderecos, setEnderecos] = useState<ReadonlyMap<string, string>>(() => new Map());
  const atual = useRef(mudancas);
  const vistos = useRef(new Map<string, string>());

  // O site e o painel abertos em abas diferentes ficam iguais
  useEffect(() => {
    function aoGuardar(evento: StorageEvent) {
      if (evento.key !== CHAVE_DO_CATALOGO && evento.key !== null) return;
      atual.current = lerGuardado();
      setMudancas(atual.current);
    }
    window.addEventListener('storage', aoGuardar);
    return () => window.removeEventListener('storage', aoGuardar);
  }, []);

  // Busca no IndexedDB as fotos que o catálogo cita e ainda não estão na memória
  useEffect(() => {
    const faltam = [...fotosEmUso(mudancas)].filter((id) => !vistos.current.has(id));
    if (faltam.length === 0) return;
    let vale = true;
    lerFotos(faltam).then((achadas) => {
      if (!vale || achadas.size === 0) return;
      for (const [id, foto] of achadas) if (!vistos.current.has(id)) vistos.current.set(id, URL.createObjectURL(foto));
      setEnderecos(new Map(vistos.current));
    }, () => undefined);
    return () => { vale = false; };
  }, [mudancas]);

  useEffect(() => {
    const enderecosAbertos = vistos.current;
    return () => { for (const url of enderecosAbertos.values()) URL.revokeObjectURL(url); };
  }, []);

  const valor = useMemo<EstadoDoCatalogo>(() => {
    function guardar(novas: Mudancas) {
      try {
        localStorage.setItem(CHAVE_DO_CATALOGO, JSON.stringify(novas));
      } catch {
        throw new ErroDoCadastro('O navegador não deixou guardar. Libere espaço ou saia da janela anônima.');
      }
      atual.current = novas;
      setMudancas(novas);
    }

    function esquecer(ids: readonly string[]) {
      for (const id of ids) {
        const url = vistos.current.get(id);
        if (url) URL.revokeObjectURL(url);
        vistos.current.delete(id);
      }
      setEnderecos(new Map(vistos.current));
    }

    return {
      catalogo: montarComSeguranca(mudancas, enderecos),
      mudancas,
      mudar: (mudanca) => guardar(mudanca(atual.current)),
      async guardarFoto(arquivo) {
        const foto = await reduzirFoto(arquivo);
        let id: string;
        try {
          id = await guardarFoto(foto);
        } catch {
          throw new ErroDoCadastro('O navegador não deixou guardar a foto. Libere espaço ou saia da janela anônima.');
        }
        vistos.current.set(id, URL.createObjectURL(foto));
        setEnderecos(new Map(vistos.current));
        return id;
      },
      descartarFotos(ids) {
        if (ids.length === 0) return;
        esquecer(ids);
        apagarFotos(ids).catch(() => undefined);
      },
      async restaurar() {
        // Grava primeiro: se o navegador recusar, as fotos continuam no lugar
        guardar(VAZIO);
        esquecer([...vistos.current.keys()]);
        await limparFotos().catch(() => undefined);
      },
    };
  }, [mudancas, enderecos]);

  return <ContextoDoCatalogo value={valor}>{children}</ContextoDoCatalogo>;
}
