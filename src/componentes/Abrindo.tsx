import { useEffect, useState } from 'react';
import './Abrindo.css';

/** A hospedagem gratuita desliga a API quando ninguém usa; a primeira visita espera ela ligar. */
const DEMORA_NORMAL = 4000;

export function Abrindo({ oQue }: { oQue: 'a agenda' | 'o painel' }) {
  const [demorou, setDemorou] = useState(false);
  useEffect(() => {
    const espera = setTimeout(() => setDemorou(true), DEMORA_NORMAL);
    return () => clearTimeout(espera);
  }, []);
  return (
    <div className="recado" role="status">
      <p>{demorou ? 'O servidor estava desligado e está abrindo. Pode levar até um minuto.' : `Abrindo ${oQue}`}</p>
      <div className="poste" aria-hidden="true" />
    </div>
  );
}
