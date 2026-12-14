import { StyleSheet, Text, View } from 'react-native';

import { cores, raio } from '../theme';
import { StatusConexao } from '../types';

const INFO: Record<StatusConexao, { texto: string; cor: string }> = {
  conectando: { texto: 'Conectando…', cor: cores.aviso },
  conectado: { texto: 'Ao vivo', cor: cores.ok },
  reconectando: { texto: 'Reconectando…', cor: cores.aviso },
  offline: { texto: 'Offline', cor: cores.alerta },
  erro: { texto: 'Erro', cor: cores.alerta },
};

/** Pílula com bolinha colorida mostrando o estado da conexão. */
export function StatusBadge({ status, demo }: { status: StatusConexao; demo?: boolean }) {
  const { texto, cor } = demo ? { texto: 'Demonstração', cor: cores.destaque } : INFO[status];
  return (
    <View style={[styles.badge, { borderColor: cor + '55', backgroundColor: cor + '14' }]}>
      <View style={[styles.ponto, { backgroundColor: cor }]} />
      <Text style={[styles.texto, { color: cor }]}>{texto}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderWidth: 1,
    borderRadius: raio.pilula,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  ponto: { width: 7, height: 7, borderRadius: 4 },
  texto: { fontSize: 12, fontWeight: '700' },
});
