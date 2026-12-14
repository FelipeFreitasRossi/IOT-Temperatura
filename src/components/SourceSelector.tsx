import { Pressable, StyleSheet, Text, View } from 'react-native';

import { cores } from '../theme';
import { Fonte } from '../types';

const OPCOES: { fonte: Fonte; rotulo: string }[] = [
  { fonte: 'ao-vivo', rotulo: '📡 Ao vivo' },
  { fonte: 'demo-normal', rotulo: '🌤️ Normal' },
  { fonte: 'demo-calor', rotulo: '🔥 Calor' },
  { fonte: 'demo-frio', rotulo: '❄️ Frio' },
];

interface Props {
  fonte: Fonte;
  onChange: (fonte: Fonte) => void;
}

/** Botões para escolher entre os dados reais (ESP32) e os cenários de demonstração. */
export function SourceSelector({ fonte, onChange }: Props) {
  return (
    <View>
      <Text style={styles.titulo}>Fonte dos dados</Text>
      <View style={styles.grupo}>
        {OPCOES.map((o) => {
          const ativo = o.fonte === fonte;
          return (
            <Pressable
              key={o.fonte}
              onPress={() => onChange(o.fonte)}
              style={[styles.botao, ativo && styles.botaoAtivo]}
              accessibilityRole="button"
              accessibilityState={{ selected: ativo }}
            >
              <Text style={[styles.texto, ativo && styles.textoAtivo]}>{o.rotulo}</Text>
            </Pressable>
          );
        })}
      </View>
      {fonte !== 'ao-vivo' && (
        <Text style={styles.aviso}>Modo demonstração: os dados são gerados pelo app, não pelo ESP32.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  titulo: { color: cores.textoSuave, fontSize: 12, fontWeight: '600', marginBottom: 8, letterSpacing: 0.5 },
  grupo: {
    flexDirection: 'row',
    backgroundColor: cores.card,
    borderColor: cores.borda,
    borderWidth: 1,
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  botao: { flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: 'center' },
  botaoAtivo: { backgroundColor: cores.cardClaro, borderWidth: 1, borderColor: cores.borda },
  texto: { color: cores.textoSuave, fontSize: 12, fontWeight: '600' },
  textoAtivo: { color: cores.texto },
  aviso: { color: cores.aviso, fontSize: 11, marginTop: 6 },
});
