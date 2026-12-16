import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { useSensor } from '../context/SensorContext';
import { cores, raio } from '../theme';
import { ModoVentilador } from '../types';
import { formatarNumero } from '../utils/estatisticas';
import { Card } from './ui/Card';
import { Ajuda, Botao } from './ui/Formulario';
import { Segmentado } from './ui/Segmentado';
import { Stepper } from './ui/Stepper';

/** Ícone de ventilador que gira enquanto está ligado. */
export function VentiladorAnimado({ ligado, tamanho = 30, cor }: { ligado: boolean; tamanho?: number; cor: string }) {
  const [giro] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!ligado) {
      giro.stopAnimation();
      return;
    }
    giro.setValue(0);
    const loop = Animated.loop(
      Animated.timing(giro, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [ligado, giro]);
  const rotate = giro.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (
    <Animated.View style={{ transform: [{ rotate }] }}>
      <MaterialCommunityIcons name={ligado ? 'fan' : 'fan-off'} size={tamanho} color={cor} />
    </Animated.View>
  );
}

const OPCOES: { valor: ModoVentilador; rotulo: string }[] = [
  { valor: 'auto', rotulo: 'Automático' },
  { valor: 'ligado', rotulo: 'Ligado' },
  { valor: 'desligado', rotulo: 'Desligado' },
];

/**
 * Controle do ventilador (relé no ESP32):
 * - Automático: funciona como termostato (liga acima do ponto + margem, desliga abaixo do ponto − margem)
 * - Ligado / Desligado: comando manual
 */
export function VentiladorCard() {
  const { esp32, ultima, podeEnviar, enviarComando, emDemonstracao } = useSensor();
  const vent = esp32?.ventilador;
  const ligado = vent?.ligado ?? ultima?.ventilador ?? false;

  const cor = ligado ? cores.umidade : cores.textoSuave;

  return (
    <Card titulo="Ventilador">
      <View style={styles.estado}>
        <View style={[styles.icone, { backgroundColor: cor + '22' }]}>
          <VentiladorAnimado ligado={ligado && !emDemonstracao} cor={cor} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.titulo}>{emDemonstracao ? 'Indisponível na demonstração' : ligado ? 'Ligado' : 'Desligado'}</Text>
          <Text style={styles.sub}>
            {!vent
              ? 'Aguardando o ESP32 informar o estado'
              : vent.modo === 'auto'
                ? `Automático: liga acima de ${formatarNumero(vent.setpoint + vent.histerese)} °C, desliga abaixo de ${formatarNumero(vent.setpoint - vent.histerese)} °C`
                : `Modo manual (${vent.modo})`}
          </Text>
        </View>
      </View>

      <Segmentado opcoes={OPCOES} valor={vent?.modo ?? 'auto'} onChange={(modo) => enviarComando({ acao: 'ventilador', modo })} />

      <Termostato
        key={`${vent?.setpoint}-${vent?.histerese}`}
        inicial={{ setpoint: vent?.setpoint ?? 26, histerese: vent?.histerese ?? 1 }}
        recebidoDoEsp32={!!vent}
        podeEnviar={podeEnviar}
        enviar={(setpoint, histerese) => enviarComando({ acao: 'termostato', setpoint, histerese })}
      />
      <Ajuda>
        No Wokwi, o relé e o LED azul representam o ventilador. Com a temperatura controlada pelo celular, o ventilador ligado
        “esfria” o ambiente simulado, então dá para ver o termostato trabalhando.
      </Ajuda>
    </Card>
  );
}

/** Ponto e margem do termostato. Recriado (via key) quando o ESP32 informa valores novos. */
function Termostato({
  inicial,
  recebidoDoEsp32,
  podeEnviar,
  enviar,
}: {
  inicial: { setpoint: number; histerese: number };
  recebidoDoEsp32: boolean;
  podeEnviar: boolean;
  enviar: (setpoint: number, histerese: number) => void;
}) {
  const [setpoint, setSetpoint] = useState(inicial.setpoint);
  const [histerese, setHisterese] = useState(inicial.histerese);
  const mudou = !recebidoDoEsp32 || setpoint !== inicial.setpoint || histerese !== inicial.histerese;
  return (
    <View style={{ marginTop: 8 }}>
      <Stepper
        rotulo="Ponto do termostato"
        descricao="Temperatura que o modo automático tenta manter"
        valor={setpoint}
        unidade="°C"
        min={15}
        max={40}
        passo={0.5}
        onChange={setSetpoint}
      />
      <Stepper
        rotulo="Margem (histerese)"
        descricao="Evita liga-desliga sem parar"
        valor={histerese}
        unidade="°C"
        min={0.5}
        max={5}
        passo={0.5}
        onChange={setHisterese}
      />
      <Botao
        titulo="Enviar termostato"
        icone="thermostat"
        variante="primario"
        cor={cores.umidade}
        desativado={!podeEnviar || !mudou}
        onPress={() => enviar(setpoint, histerese)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  estado: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  icone: { width: 52, height: 52, borderRadius: raio.pequeno + 4, alignItems: 'center', justifyContent: 'center' },
  titulo: { color: cores.texto, fontSize: 17, fontWeight: '800' },
  sub: { color: cores.textoSuave, fontSize: 12, marginTop: 2, lineHeight: 17 },
});
