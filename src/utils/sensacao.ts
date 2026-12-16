/**
 * Sensação térmica pelo "índice de calor" (fórmula de Rothfusz, usada pelo serviço de
 * meteorologia dos EUA). Leva em conta que umidade alta dificulta o suor e a pessoa
 * sente mais calor do que o termômetro mostra.
 *
 * Abaixo de ~27 °C o efeito da umidade é pequeno, então devolve a própria temperatura.
 */
export function sensacaoTermica(temperaturaC: number, umidade: number): number {
  if (temperaturaC < 27 || umidade < 40) return temperaturaC;

  const T = temperaturaC * 1.8 + 32; // °F
  const R = umidade;
  let hi =
    -42.379 +
    2.04901523 * T +
    10.14333127 * R -
    0.22475541 * T * R -
    0.00683783 * T * T -
    0.05481717 * R * R +
    0.00122874 * T * T * R +
    0.00085282 * T * R * R -
    0.00000199 * T * T * R * R;

  // Ajustes da fórmula para casos extremos
  if (R < 13 && T >= 80 && T <= 112) hi -= ((13 - R) / 4) * Math.sqrt((17 - Math.abs(T - 95)) / 17);
  if (R > 85 && T >= 80 && T <= 87) hi += ((R - 85) / 10) * ((87 - T) / 5);

  return (hi - 32) / 1.8; // volta para °C
}

export function descreverSensacao(sensacao: number): string {
  if (sensacao >= 41) return 'Perigo';
  if (sensacao >= 32) return 'Muito quente';
  if (sensacao >= 27) return 'Quente';
  if (sensacao >= 18) return 'Agradável';
  return 'Frio';
}
