import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabBar, Aba } from './src/components/TabBar';
import { AjustesProvider, useFaixasAtivas } from './src/context/AjustesContext';
import { ApiProvider } from './src/context/ApiContext';
import { ClimaProvider } from './src/context/ClimaContext';
import { SensorProvider, useSensor } from './src/context/SensorContext';
import { AjustesScreen } from './src/screens/AjustesScreen';
import { BoasVindasScreen } from './src/screens/BoasVindasScreen';
import { ControleScreen } from './src/screens/ControleScreen';
import { HistoricoScreen } from './src/screens/HistoricoScreen';
import { MundoScreen } from './src/screens/MundoScreen';
import { PainelScreen } from './src/screens/PainelScreen';
import { cores } from './src/theme';
import { nivelDaTemperatura } from './src/utils/classificacao';

export const CHAVE_BOAS_VINDAS = 'boasvindas:v1';

export default function App() {
  return (
    <SafeAreaProvider>
      <AjustesProvider>
        <SensorProvider>
          <ApiProvider>
            <ClimaProvider>
              <StatusBar style="light" />
              <Conteudo />
            </ClimaProvider>
          </ApiProvider>
        </SensorProvider>
      </AjustesProvider>
    </SafeAreaProvider>
  );
}

function Conteudo() {
  const [aba, setAba] = useState<Aba>('painel');
  // null = ainda verificando; true = mostrar boas-vindas
  const [boasVindas, setBoasVindas] = useState<boolean | null>(null);
  const insets = useSafeAreaInsets();
  const { resumoComodos, ultima } = useSensor();
  const { faixas } = useFaixasAtivas();

  useEffect(() => {
    AsyncStorage.getItem(CHAVE_BOAS_VINDAS)
      .then((v) => setBoasVindas(v !== 'ok'))
      .catch(() => setBoasVindas(false));
  }, []);

  const concluirBoasVindas = () => {
    AsyncStorage.setItem(CHAVE_BOAS_VINDAS, 'ok').catch(() => {});
    setBoasVindas(false);
  };

  // Bolinha vermelha na aba Painel se QUALQUER cômodo estiver crítico
  const critico =
    (ultima !== null && nivelDaTemperatura(ultima.temperatura, faixas) === 'critico') ||
    resumoComodos.some((r) => r.ultima && nivelDaTemperatura(r.ultima.temperatura, faixas) === 'critico');

  if (boasVindas === null) return <View style={styles.tela} />;

  if (boasVindas) {
    return (
      <View style={styles.tela}>
        <SafeAreaView style={styles.area}>
          <BoasVindasScreen onConcluir={concluirBoasVindas} />
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={styles.tela}>
      <SafeAreaView style={styles.area} edges={['top', 'left', 'right']}>
        {aba === 'painel' && <PainelScreen irParaHistorico={() => setAba('historico')} irParaMundo={() => setAba('mundo')} />}
        {aba === 'mundo' && <MundoScreen />}
        {aba === 'historico' && <HistoricoScreen />}
        {aba === 'controle' && <ControleScreen />}
        {aba === 'ajustes' && <AjustesScreen onVerBoasVindas={() => setBoasVindas(true)} />}
      </SafeAreaView>
      <TabBar aba={aba} onChange={setAba} alerta={critico && aba !== 'painel'} margemInferior={insets.bottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  area: { flex: 1 },
});
