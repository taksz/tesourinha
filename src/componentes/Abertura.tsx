import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { diaCurto } from '../agenda/calendario';
import { useAgenda } from '../agenda/contexto';
import { blocos, formatarHora, primeiraVaga } from '../agenda/horarios';
import { useCatalogo } from '../catalogo/contexto';
import { criarCabelo, type Cabelo } from '../efeitos/cabelo';
import { useMovimento } from '../ganchos/movimento';
import { useRolagem } from '../ganchos/useRolagem';
import './Abertura.css';

// As mesmas cores de --noite e --louca, de 0 a 1
const NOITE = [0.059, 0.063, 0.071] as const;
const LOUCA = [0.933, 0.945, 0.945] as const;

/** Parte da abertura que já saiu da tela, de 0 a 1. */
const quantoRolou = (tela: HTMLCanvasElement | null) => scrollY / (tela?.clientHeight || innerHeight);

export function Abertura() {
  const { ligado } = useMovimento();
  const tela = useRef<HTMLCanvasElement>(null);
  const cabelo = useRef<Cabelo | null>(null);
  const ponteiro = useRef<{ x: number; y: number } | null>(null);
  const [semWebGL, setSemWebGL] = useState(false);

  useRolagem(() => {
    const parte = quantoRolou(tela.current);
    if (parte < 1) cabelo.current?.rolar(parte);
  });

  useEffect(() => {
    let montado = true;
    // O nome é desenhado com a fonte do site, então ela precisa chegar antes
    document.fonts.load("700 100px 'Jost Variable'", 'Tesourinha').catch(() => undefined).then(() => {
      if (!montado || !tela.current) return;
      try {
        cabelo.current = criarCabelo(tela.current, { noite: NOITE, louca: LOUCA, animar: ligado });
        cabelo.current?.rolar(quantoRolou(tela.current));
      } catch (erro) {
        console.error('A abertura em WebGL não iniciou:', erro);
      }
      setSemWebGL(cabelo.current === null);
    });
    return () => {
      montado = false;
      cabelo.current?.destruir();
      cabelo.current = null;
    };
  }, [ligado]);

  function iluminar(evento: PointerEvent) {
    if (evento.pointerType !== 'mouse' || !tela.current) return;
    const area = tela.current.getBoundingClientRect(), x = evento.clientX - area.left, y = evento.clientY - area.top;
    if (ponteiro.current) cabelo.current?.iluminar(x, y, x - ponteiro.current.x, y - ponteiro.current.y);
    ponteiro.current = { x, y };
  }

  return (
    <section className={semWebGL ? 'abertura sem-webgl' : 'abertura'} id="inicio" onPointerMove={iluminar} onPointerLeave={() => { ponteiro.current = null; }}>
      <canvas ref={tela} aria-hidden="true" />
      <div className="base">
        <h1>Seu corte tem hora na Asa Norte</h1>
        <div className="acao">
          <a className="botao" href="#agenda">Escolher horário</a>
          <ProximoLivre />
        </div>
      </div>
    </section>
  );
}

function ProximoLivre() {
  const { carga, dias } = useAgenda();
  const { catalogo } = useCatalogo();
  const primeiro = catalogo.ativos.servicos[0];
  const vaga = carga.estado === 'pronta' ? primeiraVaga(carga.ocupacao, dias, null, blocos(primeiro.minutos), catalogo.quemFaz(primeiro.id)) : null;
  return <span className="num">{vaga ? `Próximo livre: ${diaCurto(vaga.dia)}, ${formatarHora(vaga.inicio)}, com ${catalogo.nomeDoBarbeiro(vaga.barbeiro)}` : '\u00a0'}</span>;
}
