import { ReactNode, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { ScreenScaffold } from '../components/efeitos/ScreenScaffold';
import { Card } from '../components/ui/Card';
import { Segmentado } from '../components/ui/Segmentado';
import { Stepper } from '../components/ui/Stepper';
import { MQTT_BROKER } from '../config/padroes';
import { useAjustes } from '../context/AjustesContext';
import { cores, raio } from '../theme';
import { Fonte } from '../types';

const OPCOES_FONTE: { valor: Fonte; rotulo: string }[] = [
  { valor: 'ao-vivo', rotulo: 'Ao vivo' },
  { valor: 'demo-normal', rotulo: 'Normal' },
  { valor: 'demo-calor', rotulo: 'Calor' },
  { valor: 'demo-frio', rotulo: 'Frio' },
];

const EXPLICACAO_FONTE: Record<Fonte, string> = {
  'ao-vivo': 'Mostrando os dados reais do ESP32 (Wokwi), recebidos pelo MQTT.',
  'demo-normal': 'Demonstração: temperatura estável em torno de 22 °C.',
  'demo-calor': 'Demonstração: a temperatura sobe até ~35 °C e passa do crítico.',
  'demo-frio': 'Demonstração: a temperatura cai até ~13 °C.',
};

export function AjustesScreen() {
  const { ajustes, atualizar, restaurarPadrao } = useAjustes();
  const { faixas, umidade } = ajustes;

  // Os campos de texto só salvam ao terminar de digitar
  const [topico, setTopico] = useState(ajustes.topico);
  const [nome, setNome] = useState(ajustes.nomeAmbiente);
  useEffect(() => setTopico(ajustes.topico), [ajustes.topico]);
  useEffect(() => setNome(ajustes.nomeAmbiente), [ajustes.nomeAmbiente]);

  return (
    <ScreenScaffold subtitulo="Configurações" titulo="Ajustes" corFundo={cores.destaque}>

      <Card titulo="Fonte dos dados">
        <Segmentado opcoes={OPCOES_FONTE} valor={ajustes.fonte} onChange={(fonte) => atualizar({ fonte })} />
        <Text style={[styles.ajuda, ajustes.fonte !== 'ao-vivo' && { color: cores.destaque }]}>
          {EXPLICACAO_FONTE[ajustes.fonte]}
        </Text>
      </Card>

      <Card titulo="Faixas de temperatura">
        <Stepper
          rotulo="Ideal a partir de"
          descricao="Abaixo disso é frio"
          valor={faixas.idealMin}
          unidade="°C"
          min={5}
          max={faixas.idealMax - 1}
          cor={cores.frio}
          onChange={(v) => atualizar({ faixas: { ...faixas, idealMin: v } })}
        />
        <Divisor />
        <Stepper
          rotulo="Ideal até"
          descricao="Acima disso é atenção"
          valor={faixas.idealMax}
          unidade="°C"
          min={faixas.idealMin + 1}
          max={faixas.critica}
          cor={cores.ok}
          onChange={(v) => atualizar({ faixas: { ...faixas, idealMax: v } })}
        />
        <Divisor />
        <Stepper
          rotulo="Crítico acima de"
          descricao="Alerta vermelho e vibração"
          valor={faixas.critica}
          unidade="°C"
          min={faixas.idealMax}
          max={50}
          cor={cores.alerta}
          onChange={(v) => atualizar({ faixas: { ...faixas, critica: v } })}
        />
        <Text style={styles.nota}>
          💡 No modo Ao vivo, as faixas são enviadas automaticamente ao ESP32 pelo MQTT (os LEDs do Wokwi passam a usar estes valores).
        </Text>
      </Card>

      <Card titulo="Umidade confortável">
        <Stepper
          rotulo="Mínima"
          valor={umidade.min}
          unidade="%"
          min={10}
          max={umidade.max - 5}
          passo={5}
          onChange={(v) => atualizar({ umidade: { ...umidade, min: v } })}
        />
        <Divisor />
        <Stepper
          rotulo="Máxima"
          valor={umidade.max}
          unidade="%"
          min={umidade.min + 5}
          max={95}
          passo={5}
          onChange={(v) => atualizar({ umidade: { ...umidade, max: v } })}
        />
      </Card>

      <Card titulo="Alertas">
        <View style={styles.linhaSwitch}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rotulo}>Vibrar no nível crítico</Text>
            <Text style={styles.ajudaPequena}>O celular vibra quando a temperatura passa do crítico.</Text>
          </View>
          <Switch
            value={ajustes.vibrar}
            onValueChange={(vibrar) => atualizar({ vibrar })}
            trackColor={{ true: cores.ok, false: cores.cardClaro }}
            thumbColor="#fff"
          />
        </View>
      </Card>

      <Card titulo="Conexão MQTT">
        <Campo rotulo="Nome do ambiente">
          <TextInput
            style={styles.input}
            value={nome}
            onChangeText={setNome}
            onEndEditing={() => atualizar({ nomeAmbiente: nome.trim() || 'Sala' })}
            onBlur={() => atualizar({ nomeAmbiente: nome.trim() || 'Sala' })}
            placeholder="Ex.: Sala, Quarto, Estufa"
            placeholderTextColor={cores.textoFraco}
          />
        </Campo>
        <Campo rotulo="Tópico (igual ao do ESP32)">
          <TextInput
            style={[styles.input, styles.inputMono]}
            value={topico}
            onChangeText={setTopico}
            onEndEditing={() => topico.trim() && atualizar({ topico: topico.trim() })}
            onBlur={() => topico.trim() && atualizar({ topico: topico.trim() })}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </Campo>
        <View style={styles.infoBroker}>
          <MaterialCommunityIcons name="server-network" size={16} color={cores.textoSuave} />
          <Text style={styles.ajudaPequena}>
            Broker: {MQTT_BROKER.hostname}:{MQTT_BROKER.port} (WebSocket seguro)
          </Text>
        </View>
      </Card>

      <Card titulo="Sobre o projeto">
        <Text style={styles.sobre}>
          Um <Text style={styles.negrito}>ESP32</Text> lê o sensor <Text style={styles.negrito}>DHT22</Text> e envia
          temperatura e umidade pela internet usando <Text style={styles.negrito}>MQTT</Text>. O broker repassa as
          mensagens para este app, que mostra tudo em tempo real e avisa quando passa do limite.
        </Text>
        <View style={styles.fluxo}>
          {['ESP32', 'Broker', 'App'].map((etapa, i) => (
            <View key={etapa} style={styles.fluxoItem}>
              <View style={styles.fluxoCaixa}>
                <Text style={styles.fluxoTexto}>{etapa}</Text>
              </View>
              {i < 2 && <MaterialCommunityIcons name="arrow-right" size={16} color={cores.textoFraco} />}
            </View>
          ))}
        </View>
      </Card>

      <Pressable style={({ pressed }) => [styles.restaurar, pressed && { opacity: 0.7 }]} onPress={restaurarPadrao}>
        <MaterialCommunityIcons name="restore" size={18} color={cores.textoSuave} />
        <Text style={styles.restaurarTexto}>Restaurar ajustes padrão</Text>
      </Pressable>
    </ScreenScaffold>
  );
}

function Divisor() {
  return <View style={styles.divisor} />;
}

function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <View style={styles.campo}>
      <Text style={styles.campoRotulo}>{rotulo}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  ajuda: { color: cores.textoSuave, fontSize: 13, marginTop: 10, lineHeight: 18 },
  ajudaPequena: { color: cores.textoSuave, fontSize: 12, marginTop: 2, lineHeight: 17 },
  nota: { color: cores.textoSuave, fontSize: 12, marginTop: 10, lineHeight: 17 },
  divisor: { height: 1, backgroundColor: cores.borda },
  linhaSwitch: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rotulo: { color: cores.texto, fontSize: 15, fontWeight: '600' },
  campo: { marginBottom: 12 },
  campoRotulo: { color: cores.textoSuave, fontSize: 12, fontWeight: '600', marginBottom: 6 },
  input: {
    backgroundColor: cores.fundo,
    borderColor: cores.borda,
    borderWidth: 1,
    borderRadius: raio.pequeno,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: cores.texto,
    fontSize: 14,
  },
  inputMono: { fontFamily: 'monospace', fontSize: 13 },
  infoBroker: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sobre: { color: cores.texto, fontSize: 14, lineHeight: 21, opacity: 0.9 },
  negrito: { fontWeight: '800', color: cores.texto },
  fluxo: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 14 },
  fluxoItem: { flexDirection: 'row', alignItems: 'center', gap: 6, marginRight: 6 },
  fluxoCaixa: {
    borderWidth: 1,
    borderColor: cores.borda,
    backgroundColor: cores.cardClaro,
    borderRadius: raio.pequeno,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  fluxoTexto: { color: cores.texto, fontSize: 12, fontWeight: '700' },
  restaurar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, marginBottom: 10 },
  restaurarTexto: { color: cores.textoSuave, fontSize: 14, fontWeight: '600' },
});
