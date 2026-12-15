
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  RefreshControl,
  TextInput,
  ScrollView,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { ImageBackground } from 'expo-image';
import * as Location from 'expo-location';
import { calcularDistancia } from '../utils/LocationHelper';
import { useThemeColors } from '../utils/ThemeContext';
import { salvarCache, obterCache } from '../utils/CacheHelper';
import api from '../services/api';
import TravelCard from '../components/TravelCard';
import TravelCardSkeleton from '../components/TravelCardSkeleton';

const CACHE_KEY = 'eventos_v2';
const TIME_ZONE = 'America/Sao_Paulo';

const formatarDataHoraEvento = (iso) => {
  if (!iso) return '';

  const data = new Date(iso);

  if (Number.isNaN(data.getTime())) return '';

  const dataFormatada = new Intl.DateTimeFormat('pt-BR', {
    timeZone: TIME_ZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(data);

  const horaFormatada = new Intl.DateTimeFormat('pt-BR', {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(data);

  return `${dataFormatada} ${horaFormatada}`;
};



const formatarHorarioEvento = (evento) => {
  const recorrencia = evento.recorrencia || 'nenhuma';

  let programacao = evento.programacao;

  if (typeof programacao === 'string') {
    try {
      programacao = JSON.parse(programacao);
    } catch {
      programacao = [];
    }
  }

  if (recorrencia === 'nenhuma') {
    const periodos = Array.isArray(programacao)
      ? programacao
          .filter((periodo) => periodo?.inicio && periodo?.fim)
          .sort(
            (a, b) =>
              new Date(a.inicio).getTime() -
              new Date(b.inicio).getTime()
          )
      : [];

    // Usa os limites gerais do evento como referência.
    // Isso evita mostrar somente o primeiro dia caso a listagem
    // não tenha recebido todos os períodos da programação.
    const inicioEvento =
      evento.dataInicio || periodos[0]?.inicio;

    const fimEvento =
      evento.dataFim ||
      periodos[periodos.length - 1]?.fim;

    if (inicioEvento && fimEvento) {
      const inicio = new Date(inicioEvento);
      const fim = new Date(fimEvento);

      if (
        Number.isNaN(inicio.getTime()) ||
        Number.isNaN(fim.getTime())
      ) {
        return evento.recorrenciaDescricao || 'Consulte a programação';
      }

      const formatar = (data, opcoes) =>
        new Intl.DateTimeFormat('pt-BR', {
          timeZone: TIME_ZONE,
          ...opcoes,
        }).format(data);

      const diaInicio = formatar(inicio, { day: '2-digit' });
      const diaFim = formatar(fim, { day: '2-digit' });

      const mesInicio = formatar(inicio, { month: 'long' });
      const mesFim = formatar(fim, { month: 'long' });

      const anoInicio = formatar(inicio, { year: 'numeric' });
      const anoFim = formatar(fim, { year: 'numeric' });

      const horaInicio = formatar(inicio, {
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      });

      const horaFim = formatar(fim, {
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      });

      let periodoData;

      if (diaInicio === diaFim && mesInicio === mesFim && anoInicio === anoFim) {
        periodoData = `${diaInicio} de ${mesInicio} de ${anoInicio}`;
      } else if (mesInicio === mesFim && anoInicio === anoFim) {
        periodoData = `${diaInicio} a ${diaFim} de ${mesInicio} de ${anoInicio}`;
      } else {
        periodoData = `${diaInicio} de ${mesInicio} de ${anoInicio} a ${diaFim} de ${mesFim} de ${anoFim}`;
      }

      return `${periodoData} · ${horaInicio} às ${horaFim}`;
    }
  }

  return evento.recorrenciaDescricao || 'Consulte a programação';
};


export default function EventosScreen({ navigation }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [apenasAcontecendoAgora, setApenasAcontecendoAgora] = useState(false);
  const [apenasDestaques, setApenasDestaques] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [userLocation, setUserLocation] = useState(null);

  const { t } = useTranslation();
  const { colors, isDark } = useThemeColors();

  const obterLocalizacao = async () => {
    try {
      const { status } =
        await Location.requestForegroundPermissionsAsync();

      if (status !== 'granted') return;

      const location = await Location.getCurrentPositionAsync({});

      setUserLocation({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });
    } catch (error) {
      console.log('Erro ao obter localização:', error);
    }
  };

  const fetchItems = async () => {
    try {
      const data = await api.get('/eventos');
      console.log(
  '========== DADOS DO EVENTO NA LISTAGEM ==========',
  JSON.stringify(
    (Array.isArray(data) ? data : []).map((ev) => ({
      id: ev.id,
      titulo: ev.titulo,
      recorrencia: ev.recorrencia,
      dataInicio: ev.dataInicio,
      dataFim: ev.dataFim,
      programacao: ev.programacao,
    })),
    null,
    2
  )
);

      const normalizados = (Array.isArray(data) ? data : []).map((ev) => ({
        ...ev,
        nome: ev.titulo || 'Evento sem título',
        endereco: ev.endereco || ev.local || 'Local não informado',
        horario: formatarHorarioEvento(ev),
        telefone: ev.telefone || '',
        whatsapp: ev.whatsapp || '',
        tipo: 'Evento',
      }));

      setItems(normalizados);
      setIsOffline(false);

      await salvarCache(CACHE_KEY, normalizados);
    } catch (error) {
      console.log(
        'Sem conexão. Buscando eventos do cache local...'
      );

      const dadosEmCache = await obterCache(CACHE_KEY);

      if (dadosEmCache && dadosEmCache.length > 0) {
        setItems(dadosEmCache);
        setIsOffline(true);
      } else {
        Alert.alert(
          'Atenção',
          'Não foi possível carregar os eventos e não há dados offline salvos.'
        );
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchItems();
    obterLocalizacao();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    obterLocalizacao();
    fetchItems();
  };

  let processados = items.filter((item) =>
    (item.nome || '')
      .toLowerCase()
      .includes(searchQuery.toLowerCase()) ||
    (item.local || '')
      .toLowerCase()
      .includes(searchQuery.toLowerCase())
  );

  if (apenasAcontecendoAgora) {
    processados = processados.filter(
      (item) => item.acontecendoAgora === true
    );
  }

  if (apenasDestaques) {
    processados = processados.filter(
      (item) => item.destaque === true
    );
  }

  if (userLocation) {
    processados = processados.map((item) => {
      const lat = parseFloat(item.latitude);
      const lng = parseFloat(item.longitude);

      const distancia =
        !isNaN(lat) && !isNaN(lng)
          ? calcularDistancia(
              userLocation.latitude,
              userLocation.longitude,
              lat,
              lng
            )
          : null;

      return {
        ...item,
        distanciaNum: distancia
          ? parseFloat(distancia)
          : 9999,
      };
    });
  }

  if (loading) {
    return (
      <View
        style={[
          styles.loadingContainer,
          { backgroundColor: colors.background },
        ]}
      >
        <TravelCardSkeleton />
        <TravelCardSkeleton />
        <TravelCardSkeleton />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.mainWrapper,
        { backgroundColor: colors.background },
      ]}
    >
      <StatusBar
        translucent
        backgroundColor="transparent"
        barStyle="light-content"
      />

      <ScrollView
        style={{
          flex: 1,
          backgroundColor: colors.background,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#fff"
          />
        }
      >
        <ImageBackground
          source={{
            uri: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?q=80&w=800&auto=format&fit=crop',
          }}
          style={styles.topHeroBanner}
        >
          <View style={styles.heroOverlayDark}>
            <View style={styles.searchContainerFloating}>
              <Ionicons
                name="search"
                size={18}
                color="#666"
                style={{ marginRight: 8 }}
              />

              <TextInput
                style={styles.searchInputFloating}
                placeholder={t(
                  'searchEvents',
                  'Pesquisar eventos...'
                )}
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholderTextColor="#888"
              />

              <Ionicons
                name="calendar-outline"
                size={18}
                color="#666"
              />
            </View>

            <View style={styles.heroTextContainer}>
              <Text style={styles.heroTitleText}>
                Agenda &{'\n'}Eventos Locais
              </Text>

              <Text style={styles.heroSubText}>
                Descubra o que está acontecendo em nossa cidade!
              </Text>
            </View>
          </View>
        </ImageBackground>

        <View
          style={[
            styles.sheetContentContainer,
            { backgroundColor: colors.background },
          ]}
        >
          <View
            pointerEvents="none"
            style={styles.sheetGlow}
          />

          {isOffline && (
            <View style={styles.offlineBanner}>
              <Ionicons
                name="cloud-offline-outline"
                size={16}
                color="#fff"
                style={{ marginRight: 6 }}
              />

              <Text style={styles.offlineText}>
                Modo Offline: exibindo informações salvas.
              </Text>
            </View>
          )}

          <View style={styles.filterWrapper}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterContainer}
            >
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: colors.chipBackground,
                    borderColor: colors.chipBorder,
                  },
                  apenasAcontecendoAgora &&
                    styles.filterChipActive,
                ]}
                onPress={() =>
                  setApenasAcontecendoAgora(
                    !apenasAcontecendoAgora
                  )
                }
              >
                <Ionicons
                  name="flash"
                  size={14}
                  color={
                    apenasAcontecendoAgora
                      ? '#fff'
                      : colors.textSecondary
                  }
                  style={{ marginRight: 4 }}
                />

                <Text
                  style={[
                    styles.filterChipText,
                    { color: colors.chipText },
                    apenasAcontecendoAgora &&
                      styles.filterChipTextActive,
                  ]}
                >
                  Acontecendo Agora
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: colors.chipBackground,
                    borderColor: colors.chipBorder,
                  },
                  apenasDestaques && styles.filterChipActive,
                ]}
                onPress={() =>
                  setApenasDestaques(!apenasDestaques)
                }
              >
                <Ionicons
                  name="star"
                  size={14}
                  color={
                    apenasDestaques
                      ? '#fff'
                      : colors.textSecondary
                  }
                  style={{ marginRight: 4 }}
                />

                <Text
                  style={[
                    styles.filterChipText,
                    { color: colors.chipText },
                    apenasDestaques &&
                      styles.filterChipTextActive,
                  ]}
                >
                  Destaques
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>

          <View style={styles.sectionHeaderRow}>
            <Text
              style={[
                styles.sectionTitle,
                { color: colors.textPrimary },
              ]}
            >
              {searchQuery !== ''
                ? 'Resultados da Pesquisa'
                : 'Próximos Eventos'}
            </Text>
          </View>

          {processados.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons
                name="calendar-outline"
                size={48}
                color={colors.textSecondary}
                style={{ marginBottom: 10 }}
              />

              <Text
                style={[
                  styles.emptyText,
                  { color: colors.textSecondary },
                ]}
              >
                {t('noEvents', 'Nenhum evento encontrado.')}
              </Text>
            </View>
          ) : (
            processados.map((item) => {
              const imagemCap =
                item.imagem ||
                item.imagens?.[0] ||
                'https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?q=80&w=800&auto=format&fit=crop';

              return (
                <TravelCard
                  key={item.id.toString()}
                  item={item}
                  isDark={isDark}
                  isFavorito={false}
                  userLocation={userLocation}
                  badgeType="Evento"
                  statusBadge={{
                    aberto: item.acontecendoAgora,
                  }}
                  onPress={() =>
                    navigation.navigate('Detalhes', {
                      id: item.id,
                      nome: item.nome,
                      titulo: item.titulo,
                      descricao: item.descricao,
                      endereco: item.endereco,
                      horario: item.horario,
                      recorrenciaDescricao:
                        item.recorrenciaDescricao,
                      recorrencia: item.recorrencia,
                      programacao: item.programacao,
                      sempreAberto: false,
                      imagem: imagemCap,
                      imagens: item.imagens || [imagemCap],
                      tipo: 'Evento',
                      latitude: item.latitude,
                      longitude: item.longitude,
                      linkExterno: item.linkExterno,
                      telefone: item.telefone,
                      whatsapp: item.whatsapp,
                      gratuito: item.gratuito,
                      preco: item.preco,
                      dataInicio: item.dataInicio,
                      dataFim: item.dataFim,
                      proximaOcorrencia:
                        item.proximaOcorrencia,
                    })
                  }
                  onToggleFavorito={() => {}}
                />
              );
            })
          )}

          <View style={{ height: 100 }} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  mainWrapper: {
    flex: 1,
  },

  loadingContainer: {
    flex: 1,
    paddingTop: 60,
    paddingHorizontal: 18,
  },

  topHeroBanner: {
    width: '100%',
    height: 270,
    justifyContent: 'flex-start',
  },

  heroOverlayDark: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    paddingTop: 50,
    paddingHorizontal: 20,
    alignItems: 'center',
    height: '100%',
  },

  searchContainerFloating: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginTop: 6,
    width: '88%',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },

  searchInputFloating: {
    flex: 1,
    fontSize: 14,
    color: '#333',
    padding: 0,
  },

  heroTextContainer: {
    marginTop: 24,
    width: '100%',
  },

  heroTitleText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
    lineHeight: 30,
  },

  heroSubText: {
    fontSize: 13,
    color: '#e0e0e0',
    marginTop: 6,
  },

  sheetContentContainer: {
    flex: 1,
    marginTop: -28,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingHorizontal: 18,
    paddingTop: 24,
    borderTopWidth: 0,
    elevation: 8,
    shadowColor: '#ffffff',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
  },

  sheetGlow: {
    position: 'absolute',
    top: -7,
    left: 5,
    right: 5,
    height: 24,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.015)',
    shadowColor: '#ffffff',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.28,
    shadowRadius: 9,
    elevation: 3,
    zIndex: 1,
  },

  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#d9534f',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 12,
  },

  offlineText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },

  filterWrapper: {
    height: 42,
    marginBottom: 16,
  },

  filterContainer: {
    alignItems: 'center',
  },

  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    borderWidth: 1,
  },

  filterChipActive: {
    backgroundColor: '#0066cc',
    borderColor: '#0066cc',
  },

  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
  },

  filterChipTextActive: {
    color: '#fff',
  },

  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    marginTop: 4,
  },

  sectionTitle: {
    fontSize: 17,
    fontWeight: 'bold',
  },

  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },

  emptyText: {
    fontSize: 15,
    textAlign: 'center',
  },
});
