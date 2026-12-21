import barba from '../fotos/barba.webp';
import corteBarba from '../fotos/corte-barba.webp';
import degrade from '../fotos/degrade.webp';
import raspar from '../fotos/raspar.webp';
import social from '../fotos/social.webp';
import toalha from '../fotos/toalha.webp';

export interface Servico {
  id: string;
  nome: string;
  minutos: number;
  preco: number;
  texto: string;
  foto: string;
  alt: string;
}

export const SERVICOS: readonly [Servico, ...Servico[]] = [
  { id: 'degrade', nome: 'Degradê', minutos: 60, preco: 70, foto: degrade, alt: 'Barbeiro tatuado passa a máquina na nuca de um cliente', texto: 'Do três ao zero na máquina, com o topo acertado na tesoura.' },
  { id: 'social', nome: 'Corte social', minutos: 30, preco: 50, foto: social, alt: 'Tesoura e pente acertam o topo do cabelo', texto: 'Tesoura em cima, lateral discreta e nuca limpa.' },
  { id: 'corte-barba', nome: 'Corte e barba', minutos: 90, preco: 105, foto: corteBarba, alt: 'Barbeiro atende um cliente sob uma luminária', texto: 'O corte que você escolher e a barba com toalha quente.' },
  { id: 'barba', nome: 'Barba na navalha', minutos: 30, preco: 45, foto: barba, alt: 'Cliente deitado na cadeira enquanto a barba é feita', texto: 'Contorno na navalha, volume na tesoura e toalha quente.' },
  { id: 'raspar', nome: 'Raspar na máquina', minutos: 30, preco: 35, foto: raspar, alt: 'Máquina passa na lateral de um cabelo escuro', texto: 'Um pente só na cabeça toda, com acabamento na testa e na nuca.' },
  { id: 'toalha', nome: 'Toalha quente', minutos: 30, preco: 40, foto: toalha, alt: 'Mãos massageiam o rosto de um cliente deitado', texto: 'Toalha quente, limpeza do rosto e massagem na cadeira deitada.' },
];

export const servicoPorId = (id: string): Servico => SERVICOS.find((s) => s.id === id) ?? SERVICOS[0];
