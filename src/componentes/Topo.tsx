import { useRef, useState } from 'react';
import { useRolagem } from '../ganchos/useRolagem';
import './Topo.css';

const SECOES = [['servicos', 'Serviços'], ['equipe', 'Equipe'], ['plano', 'Plano'], ['como-chegar', 'Como chegar']] as const;
const SECOES_DO_MENU = [...SECOES.slice(0, 2), ['agenda', 'Agendar'] as const, ...SECOES.slice(2)];

const Logo = () => (
  <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="4.5" aria-hidden="true">
    <path d="M15 3 30.1 30M33 3 17.9 30" />
    <circle cx="34" cy="37" r="8" />
    <circle cx="14" cy="37" r="8" />
  </svg>
);

export function Topo() {
  const [transparente, setTransparente] = useState(true);
  const menu = useRef<HTMLDivElement>(null);

  // Ganha fundo antes de o nome raspado passar por trás dos links
  useRolagem(() => setTransparente(scrollY < innerHeight * (innerWidth < 760 ? 0.06 : 0.13)));

  return (
    <>
      <a className="botao pular" href="#conteudo">Pular para o conteúdo</a>
      <header className={transparente ? 'topo transparente' : 'topo'}>
        <a className="marca" href="#inicio"><Logo />Tesourinha</a>
        <nav aria-label="Principal">{SECOES.map(([id, nome]) => <a key={id} href={`#${id}`}>{nome}</a>)}</nav>
        <button type="button" className="link abrir-menu" popoverTarget="menu">Menu</button>
        <a className="botao" href="#agenda">Agendar</a>
      </header>
      <div id="menu" className="menu" popover="auto" ref={menu}>
        <button type="button" className="link" popoverTarget="menu" popoverTargetAction="hide">Fechar</button>
        <nav aria-label="Menu">
          {SECOES_DO_MENU.map(([id, nome]) => <a key={id} href={`#${id}`} onClick={() => menu.current?.hidePopover()}>{nome}</a>)}
        </nav>
      </div>
    </>
  );
}
