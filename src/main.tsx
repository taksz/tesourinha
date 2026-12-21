import '@fontsource-variable/jost/wght.css';
import './estilos/global.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';

const raiz = document.getElementById('root');
if (!raiz) throw new Error('Falta o elemento #root');
createRoot(raiz).render(<StrictMode><App /></StrictMode>);
