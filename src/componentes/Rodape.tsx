import { useMovimento } from '../ganchos/movimento';
import './Rodape.css';

export function Rodape() {
  const { ligado, alternar } = useMovimento();
  return (
    <footer>
      <span>Projeto de portfólio de Arthur. Barbearia, endereço, preços, equipe e agenda são fictícios. Fotos ilustrativas do Unsplash.</span>
      <a className="link" href={`${import.meta.env.BASE_URL}painel/`}>Ver o painel da barbearia</a>
      <button type="button" className="link" onClick={alternar}>{ligado ? 'Desligar animações' : 'Ligar animações'}</button>
    </footer>
  );
}
