import '@fontsource-variable/jost/wght.css';
import '../estilos/global.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { CatalogoProvider } from '../catalogo/CatalogoProvider';
import { MovimentoProvider } from '../ganchos/MovimentoProvider';
import { criarFonteDoPainel } from './dados';
import { Oficina } from './oficina/Oficina';
import { Painel } from './Painel';
import './Moldura.css';

const api = import.meta.env.VITE_API_URL;
const inicio = import.meta.env.BASE_URL;

const raiz = document.getElementById('root');
if (!raiz) throw new Error('Falta o elemento #root');
createRoot(raiz).render(
  <StrictMode>
    <MovimentoProvider>
    <CatalogoProvider>
      <header className="topo-painel">
        <a className="marca" href={inicio}>
          <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="4.5" aria-hidden="true"><path d="M15 3 30.1 30M33 3 17.9 30" /><circle cx="34" cy="37" r="8" /><circle cx="14" cy="37" r="8" /></svg>
          Tesourinha <span>Painel</span>
        </a>
        <a className="botao" href={inicio}>Ver o site</a>
      </header>
      {api ? <Painel fonte={criarFonteDoPainel(api)}><Oficina /></Painel> : (
        <main className="painel" id="conteudo">
          <div className="recado"><p>O painel lê os números da API da agenda, e este endereço não tem uma configurada.</p></div>
          <Oficina />
        </main>
      )}
      <footer className="rodape-painel">
        <span>Projeto de portfólio de Arthur. A barbearia e os números são fictícios.</span>
        {api && <a className="link" href={`${api}/docs`}>Documentação da API</a>}
      </footer>
    </CatalogoProvider>
    </MovimentoProvider>
  </StrictMode>,
);
