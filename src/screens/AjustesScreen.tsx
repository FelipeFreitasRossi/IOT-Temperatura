import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { ScreenScaffold } from '../components/efeitos/ScreenScaffold';
import { Card } from '../components/ui/Card';
import { Ajuda, Divisor, LinhaSwitch } from '../components/ui/Formulario';
import { Segmentado } from '../components/ui/Segmentado';
import { Stepper } from '../components/ui/Stepper';
import { useAjustes } from '../context/AjustesContext';
import { cores, raio } from '../theme';
import { Fonte } from '../types';
import { AgendamentosSection } from './ajustes/AgendamentosSection';
import { BrokerSection } from './ajustes/BrokerSection';
import { ComodosSection } from './ajustes/ComodosSection';
import { ServidorSection } from './ajustes/ServidorSection';

const OPCOES_FONTE: { valor: Fonte; rotulo: string }[] = [
  { valor: 'ao-vivo', rotulo: 'Ao vivo' },
  { valor: 'demo-normal', rotulo: 'Normal' },
  { valor: 'demo-calor', rotulo: 'Calor' },
  { valor: 'demo-frio', rotulo: 'Frio' },
];

const EXPLICACAO_FONTE: Record<Fonte, string> = {
  'ao-vivo': 'Mostrando os dados reais dos ESP32 (Wokwi), recebidos pelo MQTT.',
  'demo-normal': 'Demonstração: temperatura estável em torno de 22 °C.',
  'demo-calor': 'Demonstração: a temperatura sobe até ~35 °C e passa do crítico.',
  'demo-frio': 'Demonstração: a temperatura cai até ~13 °C.',
};

export function AjustesScreen({ onVerBoasVindas }: { onVerBoasVindas?: () => void }) {
  const { ajustes, atualizar, restaurarPadrao } = useAjustes();
  const { faixas, umidade } = ajustes;

  return (
    <ScreenScaffold subtitulo="Configurações" titulo="Ajustes" corFundo={cores.destaque}>
      <Card titulo="Fonte dos dados">
        <Segmentado opcoes={OPCOES_FONTE} valor={ajustes.fonte} onChange={(fonte) => atualizar({ fonte })} />
        <Ajuda cor={ajustes.fonte !== 'ao-vivo' ? cores.destaque : undefined}>{EXPLICACAO_FONTE[ajustes.fonte]}</Ajuda>
      </Card>

      <ComodosSection />

      <Card titulo="Faixas de temperatura (normais)">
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
        <Ajuda>💡 No modo Ao vivo, as faixas vigentes são enviadas automaticamente aos ESP32 pelo MQTT.</Ajuda>
      </Card>

      <AgendamentosSection />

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
        <LinhaSwitch
          titulo="Vibrar no nível crítico"
          descricao="O celular vibra quando algum cômodo passa do crítico (com o app aberto)."
          valor={ajustes.vibrar}
          onChange={(vibrar) => atualizar({ vibrar })}
        />
        <Ajuda>Para receber alertas com o app fechado, conecte o servidor abaixo e entre na sua conta.</Ajuda>
      </Card>

      <BrokerSection key={JSON.stringify(ajustes.broker)} />

      <ServidorSection />

      <Card titulo="Sobre o projeto">
        <Text style={styles.sobre}>
          Cada <Text style={styles.negrito}>ESP32</Text> lê um sensor <Text style={styles.negrito}>DHT22</Text> e envia
          temperatura e umidade usando <Text style={styles.negrito}>MQTT</Text>. O app mostra tudo em tempo real, controla o
          ventilador e envia comandos. O <Text style={styles.negrito}>backend</Text> guarda o histórico e manda notificações.
        </Text>
        <View style={styles.fluxo}>
          {['ESP32', 'Broker', 'App', 'Backend'].map((etapa, i) => (
            <View key={etapa} style={styles.fluxoItem}>
              <View style={styles.fluxoCaixa}>
                <Text style={styles.fluxoTexto}>{etapa}</Text>
              </View>
              {i < 3 && <MaterialCommunityIcons name="swap-horizontal" size={14} color={cores.textoFraco} />}
            </View>
          ))}
        </View>
      </Card>

      {onVerBoasVindas ? (
        <Pressable style={({ pressed }) => [styles.restaurar, pressed && { opacity: 0.7 }]} onPress={onVerBoasVindas}>
          <MaterialCommunityIcons name="hand-wave-outline" size={18} color={cores.textoSuave} />
          <Text style={styles.restaurarTexto}>Ver boas-vindas de novo</Text>
        </Pressable>
      ) : null}

      <Pressable style={({ pressed }) => [styles.restaurar, pressed && { opacity: 0.7 }]} onPress={restaurarPadrao}>
        <MaterialCommunityIcons name="restore" size={18} color={cores.textoSuave} />
        <Text style={styles.restaurarTexto}>Restaurar ajustes padrão</Text>
      </Pressable>
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  sobre: { color: cores.texto, fontSize: 14, lineHeight: 21, opacity: 0.9 },
  negrito: { fontWeight: '800', color: cores.texto },
  fluxo: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 14, flexWrap: 'wrap' },
  fluxoItem: { flexDirection: 'row', alignItems: 'center', gap: 4, marginRight: 4 },
  fluxoCaixa: {
    borderWidth: 1,
    borderColor: cores.borda,
    backgroundColor: cores.cardClaro,
    borderRadius: raio.pequeno,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  fluxoTexto: { color: cores.texto, fontSize: 12, fontWeight: '700' },
  restaurar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    marginBottom: 10,
  },
  restaurarTexto: { color: cores.textoSuave, fontSize: 14, fontWeight: '600' },
});
