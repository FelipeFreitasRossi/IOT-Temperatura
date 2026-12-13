import { StyleSheet, Text, View } from 'react-native';

import { cores } from '../theme';
import { StatusConexao } from '../types';

const INFO: Record<StatusConexao, { texto: string; cor: string }> = {
  conectando: { texto: 'Conectando…', cor: cores.aviso },
  conectado: { texto: 'Conectado', cor: cores.ok },
  reconectando: { texto: 'Reconectando…', cor: cores.aviso },
  offline: { texto: 'Offline', cor: cores.alerta },
  erro: { texto: 'Erro de conexão', cor: cores.alerta },
};

export function StatusBadge({ status }: { status: StatusConexao }) {
  const { texto, cor } = INFO[status];
  return (
    <View style={styles.badge}>
      <View style={[styles.ponto, { backgroundColor: cor }]} />
      <Text style={styles.texto}>{texto}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: cores.card,
    borderColor: cores.borda,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 12,
    alignSelf: 'flex-start',
  },
  ponto: { width: 10, height: 10, borderRadius: 5 },
  texto: { color: cores.textoSuave, fontSize: 13 },
});
