import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { cores } from '../theme';

/** Título grande no topo de cada tela. */
export function ScreenHeader({ titulo, subtitulo, direita }: { titulo: string; subtitulo?: string; direita?: ReactNode }) {
  return (
    <View style={styles.cabecalho}>
      <View style={{ flex: 1 }}>
        {subtitulo && <Text style={styles.subtitulo}>{subtitulo}</Text>}
        <Text style={styles.titulo}>{titulo}</Text>
      </View>
      {direita}
    </View>
  );
}

const styles = StyleSheet.create({
  cabecalho: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 4, marginTop: 6 },
  subtitulo: { color: cores.textoSuave, fontSize: 13, fontWeight: '600' },
  titulo: { color: cores.texto, fontSize: 28, fontWeight: '800', letterSpacing: -0.5, marginTop: 2 },
});
