import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { cores, raio } from '../theme';
import { InfoNivel } from '../utils/classificacao';

/**
 * Faixa colorida com o estado atual da temperatura.
 * No estado crítico ela pisca para chamar atenção.
 */
export function StatusBanner({ info }: { info: InfoNivel | null }) {
  const pulso = useRef(new Animated.Value(1)).current;
  const critico = info?.nivel === 'critico';

  useEffect(() => {
    if (!critico) {
      pulso.setValue(1);
      return;
    }
    const animacao = Animated.loop(
      Animated.sequence([
        Animated.timing(pulso, { toValue: 0.5, duration: 650, useNativeDriver: true }),
        Animated.timing(pulso, { toValue: 1, duration: 650, useNativeDriver: true }),
      ]),
    );
    animacao.start();
    return () => animacao.stop();
  }, [critico, pulso]);

  const cor = info?.cor ?? cores.textoSuave;

  return (
    <View style={[styles.banner, { borderColor: cor + '66', backgroundColor: cor + '14' }]}>
      <Animated.View style={[styles.icone, { backgroundColor: cor + '26', opacity: critico ? pulso : 1 }]}>
        <MaterialCommunityIcons name={info?.icone ?? 'access-point'} size={22} color={cor} />
      </Animated.View>
      <View style={styles.textos}>
        <Text style={[styles.titulo, { color: info ? cor : cores.texto }]}>
          {info?.titulo ?? 'Aguardando o sensor'}
        </Text>
        <Text style={styles.mensagem}>
          {info?.mensagem ?? 'Inicie o ESP32 no Wokwi ou ative o modo demonstração em Ajustes.'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: raio.card,
    padding: 14,
  },
  icone: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  textos: { flex: 1 },
  titulo: { fontSize: 16, fontWeight: '800' },
  mensagem: { color: cores.texto, opacity: 0.8, fontSize: 13, marginTop: 2, lineHeight: 18 },
});
