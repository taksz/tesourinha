import type { ComponentProps } from 'react';

interface Props extends ComponentProps<'button'> {
  ativa: boolean;
}

/** Botão de escolha: um por grupo fica ativo. */
export const Ficha = ({ ativa, className = '', ...resto }: Props) => <button type="button" className={`ficha ${className}`} aria-pressed={ativa} {...resto} />;
