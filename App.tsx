import { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabBar, Aba } from './src/components/TabBar';
import { AjustesProvider, useAjustes } from './src/context/AjustesContext';
import { SensorProvider, useSensor } from './src/context/SensorContext';
import { AjustesScreen } from './src/screens/AjustesScreen';
import { ControleScreen } from './src/screens/ControleScreen';
import { HistoricoScreen } from './src/screens/HistoricoScreen';
import { PainelScreen } from './src/screens/PainelScreen';
import { cores } from './src/theme';
import { nivelDaTemperatura } from './src/utils/classificacao';

export default function App() {
  return (
    <SafeAreaProvider>
      <AjustesProvider>
        <SensorProvider>
          <StatusBar style="light" />
          <Conteudo />
        </SensorProvider>
      </AjustesProvider>
    </SafeAreaProvider>
  );
}

function Conteudo() {
  const [aba, setAba] = useState<Aba>('painel');
  const insets = useSafeAreaInsets();
  const { ultima } = useSensor();
  const { ajustes } = useAjustes();
  const critico = ultima !== null && nivelDaTemperatura(ultima.temperatura, ajustes.faixas) === 'critico';

  return (
    <View style={styles.tela}>
      <SafeAreaView style={styles.area} edges={['top', 'left', 'right']}>
        {aba === 'painel' && <PainelScreen irParaHistorico={() => setAba('historico')} />}
        {aba === 'historico' && <HistoricoScreen />}
        {aba === 'controle' && <ControleScreen />}
        {aba === 'ajustes' && <AjustesScreen />}
      </SafeAreaView>
      <TabBar aba={aba} onChange={setAba} alerta={critico && aba !== 'painel'} margemInferior={insets.bottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  area: { flex: 1 },
});
