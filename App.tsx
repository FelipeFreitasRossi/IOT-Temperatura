import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { HistoryChart } from './src/components/HistoryChart';
import { SensorCard } from './src/components/SensorCard';
import { StatusBadge } from './src/components/StatusBadge';
import { ALERTA_TEMPERATURA } from './src/config/mqtt';
import { useSensorMqtt } from './src/hooks/useSensorMqtt';
import { cores } from './src/theme';

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.tela}>
        <StatusBar style="light" />
        <Painel />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function Painel() {
  const { status, erro, ultima, historico, stats, topico } = useSensorMqtt();
  const emAlerta = ultima !== null && ultima.temperatura > ALERTA_TEMPERATURA;

  return (
    <ScrollView contentContainerStyle={styles.conteudo}>
      <Text style={styles.titulo}>🌡️ IOT Temperatura</Text>
      <Text style={styles.subtitulo}>ESP32 + DHT22 via MQTT</Text>

      <StatusBadge status={status} />
      {erro && <Text style={styles.erro}>{erro}</Text>}

      {emAlerta && (
        <View style={styles.alerta}>
          <Text style={styles.alertaTexto}>⚠️ Temperatura acima de {ALERTA_TEMPERATURA} °C</Text>
        </View>
      )}

      <View style={styles.linha}>
        <SensorCard
          titulo="Temperatura"
          valor={ultima?.temperatura ?? null}
          unidade="°C"
          cor={cores.temperatura}
          min={stats.tempMin}
          max={stats.tempMax}
          alerta={emAlerta}
        />
        <SensorCard
          titulo="Umidade"
          valor={ultima?.umidade ?? null}
          unidade="%"
          cor={cores.umidade}
          min={stats.umidMin}
          max={stats.umidMax}
        />
      </View>

      <HistoryChart dados={historico} />

      <View style={styles.rodape}>
        <Text style={styles.rodapeTexto}>
          Última leitura: {ultima ? new Date(ultima.recebidaEm).toLocaleTimeString('pt-BR') : '--'}
        </Text>
        <Text style={styles.rodapeTexto}>{stats.total} leituras recebidas</Text>
        <Text style={styles.rodapeTexto} selectable>Tópico: {topico}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: 20, gap: 16 },
  titulo: { color: cores.texto, fontSize: 24, fontWeight: '700' },
  subtitulo: { color: cores.textoSuave, fontSize: 14, marginTop: -12 },
  erro: { color: cores.alerta, fontSize: 12 },
  alerta: {
    backgroundColor: '#f8514922',
    borderColor: cores.alerta,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  alertaTexto: { color: cores.alerta, fontWeight: '600' },
  linha: { flexDirection: 'row', gap: 12 },
  rodape: { gap: 4 },
  rodapeTexto: { color: cores.textoSuave, fontSize: 12 },
});
