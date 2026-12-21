import davi from '../fotos/davi.webp';
import nando from '../fotos/nando.webp';
import rafa from '../fotos/rafa.webp';

export interface Barbeiro {
  id: string;
  nome: string;
  especialidade: string;
  foto: string;
  alt: string;
}

export const BARBEIROS: readonly Barbeiro[] = [
  { id: 'davi', nome: 'Davi', especialidade: 'Degradê e desenho na máquina', foto: davi, alt: 'Barbeiro de boné, concentrado, com a máquina na mão' },
  { id: 'nando', nome: 'Nando', especialidade: 'Tesoura e corte social', foto: nando, alt: 'Barbeiro de máscara trabalha no cabelo de um cliente no escuro' },
  { id: 'rafa', nome: 'Rafa', especialidade: 'Barba e navalha', foto: rafa, alt: 'Braço tatuado passa a navalha na barba de um cliente deitado' },
];

export const nomeDoBarbeiro = (id: string) => BARBEIROS.find((b) => b.id === id)?.nome ?? id;
