import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { cores, raio } from '../../theme';

interface Props {
  rotulo: string;
  descricao?: string;
  valor: number;
  unidade: string;
  min: number;
  max: number;
  passo?: number;
  cor?: string;
  /** Como mostrar o valor (ex.: 22.5 → "22:30"). */
  formatar?: (valor: number) => string;
  onChange: (valor: number) => void;
}

/** Linha de ajuste com botões − e + (ex.: "Crítico acima de 30 °C"). */
export function Stepper({
  rotulo,
  descricao,
  valor,
  unidade,
  min,
  max,
  passo = 1,
  cor = cores.texto,
  formatar,
  onChange,
}: Props) {
  const mudar = (delta: number) => {
    const novo = Math.round(Math.min(max, Math.max(min, valor + delta)) * 100) / 100;
    if (novo !== valor) {
      Haptics.selectionAsync().catch(() => {});
      onChange(novo);
    }
  };

  return (
    <View style={styles.linha}>
      <View style={styles.textos}>
        <Text style={styles.rotulo}>{rotulo}</Text>
        {descricao && <Text style={styles.descricao}>{descricao}</Text>}
      </View>
      <View style={styles.controle}>
        <Botao icone="minus" desativado={valor <= min} onPress={() => mudar(-passo)} />
        <Text style={[styles.valor, { color: cor }]}>
          {formatar ? formatar(valor) : String(valor).replace('.', ',')}
          {formatar ? null : <Text style={styles.unidade}>{unidade}</Text>}
        </Text>
        <Botao icone="plus" desativado={valor >= max} onPress={() => mudar(passo)} />
      </View>
    </View>
  );
}

function Botao({ icone, desativado, onPress }: { icone: 'minus' | 'plus'; desativado: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={desativado}
      style={({ pressed }) => [styles.botao, pressed && { opacity: 0.6 }, desativado && { opacity: 0.3 }]}
      accessibilityRole="button"
      accessibilityLabel={icone === 'plus' ? 'Aumentar' : 'Diminuir'}
    >
      <MaterialCommunityIcons name={icone} size={18} color={cores.texto} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 12 },
  textos: { flex: 1 },
  rotulo: { color: cores.texto, fontSize: 15, fontWeight: '600' },
  descricao: { color: cores.textoSuave, fontSize: 12, marginTop: 2 },
  controle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  botao: {
    width: 34,
    height: 34,
    borderRadius: raio.pequeno,
    backgroundColor: cores.cardClaro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  valor: { minWidth: 56, textAlign: 'center', fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] },
  unidade: { fontSize: 12, fontWeight: '600', color: cores.textoSuave },
});
