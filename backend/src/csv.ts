import type { LinhaLeitura } from './banco.js';

/**
 * Gera um CSV que abre certinho no Excel em português:
 * separador ";" e vírgula decimal, com BOM para os acentos.
 */
export function gerarCsv(linhas: LinhaLeitura[]): string {
  const num = (v: number) => v.toFixed(1).replace('.', ',');
  const cabecalho = 'data_hora;temperatura_c;umidade_pct;simulado;ventilador';
  const corpo = linhas.map((l) => {
    const data = new Date(l.em);
    const dataHora = `${data.toLocaleDateString('pt-BR')} ${data.toLocaleTimeString('pt-BR')}`;
    const ventilador = l.ventilador === null ? '' : l.ventilador ? 'ligado' : 'desligado';
    return `${dataHora};${num(l.temperatura)};${num(l.umidade)};${l.simulado ? 'sim' : 'nao'};${ventilador}`;
  });
  return '﻿' + [cabecalho, ...corpo].join('\r\n') + '\r\n';
}
