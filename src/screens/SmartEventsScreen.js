
import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  StatusBar,
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Image as RNImage,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';

import { useCity } from '../context/CityContext';
import api from '../services/api';
import useConnectivity from '../hooks/useConnectivity';
import OfflineBanner from '../components/OfflineBanner';

const FUNDO_URI = require('../../assets/fundo-selecao.jpg');

const TIME_ZONE = 'America/Sao_Paulo';

const IMAGEM_EVENTO_PADRAO =
  'https://images.unsplash.com/photo-1492684223066-81342ee5ff30';

const FILTROS = [
  { id: 'todos', label: 'Todos', icon: 'calendar-outline' },
  { id: 'hoje', label: 'Hoje', icon: 'today-outline' },
  { id: 'fim-de-semana', label: 'Fim de semana', icon: 'calendar-outline' },
  { id: 'mes', label: 'Este mês', icon: 'calendar-number-outline' },
];

const eventoEstaEmDestaque = (evento) => {
  const propriedades = [
    evento?.featured,
    evento?.emVitrine,
    evento?.destaque,
    evento?.emDestaque,
    evento?.isFeatured,
    evento?.is_featured,
    evento?.em_destaque,
  ];

  return propriedades.some((valor) => {
    if (valor === true || valor === 1) return true;

    if (typeof valor === 'string') {
      return ['true', '1', 'sim', 'yes'].includes(
        valor.trim().toLowerCase()
      );
    }

    return false;
  });
};

export default function SmartEventsScreen({ navigation }) {
  const { cidadeAtual } = useCity();
  const { isConnected } = useConnectivity();

  const [eventos, setEventos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filtroAtivo, setFiltroAtivo] = useState('todos');

  useEffect(() => {
    carregarEventos();
  }, [cidadeAtual?.slug]);

  const carregarEventos = async () => {
    if (!cidadeAtual?.slug) {
      setEventos([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const response = await api.get('/eventos', cidadeAtual.slug);

      const lista = Array.isArray(response)
        ? response
        : Array.isArray(response?.eventos)
          ? response.eventos
          : Array.isArray(response?.data)
            ? response.data
            : Array.isArray(response?.data?.eventos)
              ? response.data.eventos
              : [];

      setEventos(lista);
    } catch (error) {
      console.error('Erro ao carregar eventos:', error);
      setEventos([]);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await carregarEventos();
    setRefreshing(false);
  };

  // FILTRAGEM POR DATA
  const eventosFiltrados = useMemo(() => {
    const agora = new Date();

    const hoje = new Date(
      agora.getFullYear(),
      agora.getMonth(),
      agora.getDate()
    );

    const fimDeHoje = new Date(hoje.getTime() + 86400000);
    const diaSemana = hoje.getDay();

    const inicioMes = new Date(
      agora.getFullYear(),
      agora.getMonth(),
      1
    );

    const fimMes = new Date(
      agora.getFullYear(),
      agora.getMonth() + 1,
      0,
      23,
      59,
      59
    );

    return eventos.filter((evento) => {
      const dataInicio = new Date(evento.dataInicio);

      if (Number.isNaN(dataInicio.getTime())) {
        return false;
      }

      switch (filtroAtivo) {
        case 'hoje':
          return dataInicio >= hoje && dataInicio < fimDeHoje;

        case 'fim-de-semana': {
          if (diaSemana === 6) {
            const segunda = new Date(hoje);
            segunda.setDate(hoje.getDate() + 2);

            return dataInicio >= hoje && dataInicio < segunda;
          }

          if (diaSemana === 0) {
            const sabado = new Date(hoje);
            sabado.setDate(hoje.getDate() - 1);

            const segunda = new Date(hoje);
            segunda.setDate(hoje.getDate() + 1);

            return dataInicio >= sabado && dataInicio < segunda;
          }

          const diasParaSabado = (6 - diaSemana + 7) % 7;

          const inicioFimDeSemana = new Date(hoje);
          inicioFimDeSemana.setDate(
            hoje.getDate() + diasParaSabado
          );

          const fimFimDeSemana = new Date(inicioFimDeSemana);
          fimFimDeSemana.setDate(
            inicioFimDeSemana.getDate() + 2
          );

          return (
            dataInicio >= inicioFimDeSemana &&
            dataInicio < fimFimDeSemana
          );
        }

        case 'mes':
          return dataInicio >= inicioMes && dataInicio <= fimMes;

        default:
          return true;
      }
    });
  }, [eventos, filtroAtivo]);

  // EVENTOS EM DESTAQUE
  const eventosDestaque = useMemo(() => {
    return eventosFiltrados
      .filter(eventoEstaEmDestaque)
      .sort(
        (a, b) =>
          new Date(a.dataInicio) - new Date(b.dataInicio)
      );
  }, [eventosFiltrados]);

  // TODOS OS EVENTOS, INCLUINDO OS DESTAQUES
  const todosEventos = useMemo(() => {
    return [...eventosFiltrados].sort(
      (a, b) =>
        new Date(a.dataInicio) - new Date(b.dataInicio)
    );
  }, [eventosFiltrados]);

  // FORMATAÇÃO DA DATA NO FUSO HORÁRIO DE SÃO PAULO
  const formatarData = (data) => {
    const dia = new Intl.DateTimeFormat('pt-BR', {
      timeZone: TIME_ZONE,
      day: 'numeric',
    }).format(data);

    const mes = new Intl.DateTimeFormat('pt-BR', {
      timeZone: TIME_ZONE,
      month: 'long',
    }).format(data);

    const ano = new Intl.DateTimeFormat('pt-BR', {
      timeZone: TIME_ZONE,
      year: 'numeric',
    }).format(data);

    return {
      dia,
      mes,
      ano,
    };
  };

  // FORMATAÇÃO DO HORÁRIO
  const formatarHora = (data) => {
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: TIME_ZONE,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(data);
  };

  // FORMATA A DATA COMPLETA DO EVENTO, CONSIDERANDO SUA PROGRAMAÇÃO
  const formatarDataHora = (evento) => {
    let programacao = evento?.programacao;

    if (typeof programacao === 'string') {
      try {
        programacao = JSON.parse(programacao);
      } catch (error) {
        programacao = [];
      }
    }

    const periodos = Array.isArray(programacao)
      ? programacao
          .filter((periodo) => {
            return (
              periodo?.inicio &&
              periodo?.fim &&
              !Number.isNaN(new Date(periodo.inicio).getTime()) &&
              !Number.isNaN(new Date(periodo.fim).getTime())
            );
          })
          .sort(
            (a, b) =>
              new Date(a.inicio).getTime() -
              new Date(b.inicio).getTime()
          )
      : [];

    const dataInicio =
      periodos.length > 0
        ? periodos[0].inicio
        : evento?.dataInicio;

    const dataFim =
      periodos.length > 0
        ? periodos[periodos.length - 1].fim
        : evento?.dataFim;

    const inicio = new Date(dataInicio);
    const fim = dataFim ? new Date(dataFim) : null;

    if (Number.isNaN(inicio.getTime())) {
      return 'Data a confirmar';
    }

    const dataInicial = formatarData(inicio);

    let textoData = `${dataInicial.dia} de ${dataInicial.mes}`;

    if (fim && !Number.isNaN(fim.getTime())) {
      const dataFinal = formatarData(fim);

      const mesmoDia =
        dataInicial.dia === dataFinal.dia &&
        dataInicial.mes === dataFinal.mes &&
        dataInicial.ano === dataFinal.ano;

      const mesmoMesEAno =
        dataInicial.mes === dataFinal.mes &&
        dataInicial.ano === dataFinal.ano;

      const mesmoAno =
        dataInicial.ano === dataFinal.ano;

      if (!mesmoDia) {
        if (mesmoMesEAno) {
          textoData =
            `${dataInicial.dia} a ${dataFinal.dia} de ${dataFinal.mes}`;
        } else if (mesmoAno) {
          textoData =
            `${dataInicial.dia} de ${dataInicial.mes} a ${dataFinal.dia} de ${dataFinal.mes}`;
        } else {
          textoData =
            `${dataInicial.dia} de ${dataInicial.mes} de ${dataInicial.ano} a ${dataFinal.dia} de ${dataFinal.mes} de ${dataFinal.ano}`;
        }
      }
    }

    const horaInicio = formatarHora(inicio);

    if (fim && !Number.isNaN(fim.getTime())) {
      const horaFim = formatarHora(fim);

      return `${textoData} · ${horaInicio} às ${horaFim}`;
    }

    return `${textoData} · ${horaInicio}`;
  };

  const getStatusBadge = (dataInicio, dataFim) => {
    const agora = new Date();
    const inicio = new Date(dataInicio);
    const fim = dataFim ? new Date(dataFim) : null;

    if (Number.isNaN(inicio.getTime())) return null;

    if (
      fim &&
      !Number.isNaN(fim.getTime()) &&
      agora >= inicio &&
      agora <= fim
    ) {
      return {
        label: 'Acontecendo agora',
        color: '#4CAF50',
        icon: 'radio-button-on',
      };
    }

    if (inicio.toDateString() === agora.toDateString()) {
      return {
        label: 'Hoje',
        color: '#FF9800',
        icon: 'time',
      };
    }

    return null;
  };

  const obterImagemEvento = (evento) => {
    return (
      evento.imagem ||
      evento.imagens?.[0] ||
      IMAGEM_EVENTO_PADRAO
    );
  };

  const abrirDetalhes = (evento) => {
    navigation.navigate('Detalhes', {
      id: evento.id ?? evento._id,
      nome: evento.nome || evento.titulo,
      titulo: evento.titulo,
      descricao: evento.descricao,
      endereco: evento.endereco,
      imagem: evento.imagem || evento.imagens?.[0],
      imagens: evento.imagens,
      tipo: 'Evento',
      latitude: parseFloat(evento.latitude),
      longitude: parseFloat(evento.longitude),
      dataInicio: evento.dataInicio,
      dataFim: evento.dataFim,
      programacao: evento.programacao,
      gratuito: evento.gratuito,
      preco: evento.preco,
    });
  };

  // SEÇÃO COMPACTA DE DESTAQUES
  const renderVitrine = () => {
    if (eventosDestaque.length === 0) return null;

    return (
      <View style={styles.vitrineSection}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}>
            <Ionicons name="star" size={16} color="#FF9800" />
          </View>

          <View style={styles.sectionHeaderText}>
            <Text style={styles.sectionTitle}>
              Eventos em destaque
            </Text>

            <Text style={styles.sectionSubtitle}>
              Selecionados para você
            </Text>
          </View>

          <Text style={styles.sectionCount}>
            {eventosDestaque.length}
          </Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.vitrineScroll}
        >
          {eventosDestaque.map((evento, index) => {
            const status = getStatusBadge(
              evento.dataInicio,
              evento.dataFim
            );

            return (
              <TouchableOpacity
                key={`destaque-${evento.id ?? evento._id ?? index}`}
                style={styles.vitrineCard}
                onPress={() => abrirDetalhes(evento)}
                activeOpacity={0.85}
              >
                <Image
                  source={{ uri: obterImagemEvento(evento) }}
                  style={styles.vitrineImage}
                  contentFit="cover"
                  transition={200}
                />

                <View style={styles.vitrineInfo}>
                  <Text
                    style={styles.vitrineTitle}
                    numberOfLines={2}
                  >
                    {evento.nome || evento.titulo}
                  </Text>

                  <View style={styles.vitrineDateRow}>
                    <Ionicons
                      name="calendar-outline"
                      size={12}
                      color="#FFB547"
                    />

                    <Text
                      style={styles.vitrineDate}
                      numberOfLines={1}
                    >
                      {formatarDataHora(evento)}
                    </Text>
                  </View>

                  {status && (
                    <View
                      style={[
                        styles.vitrineStatus,
                        { backgroundColor: status.color },
                      ]}
                    >
                      <Text style={styles.vitrineStatusText}>
                        {status.label}
                      </Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    );
  };

  // CARD DA LISTA GERAL
  const renderEvento = ({ item }) => {
    const status = getStatusBadge(
      item.dataInicio,
      item.dataFim
    );

    return (
      <TouchableOpacity
        style={styles.eventCard}
        onPress={() => abrirDetalhes(item)}
        activeOpacity={0.85}
      >
        <Image
          source={{ uri: obterImagemEvento(item) }}
          style={styles.eventImage}
          contentFit="cover"
          transition={200}
        />

        <View style={styles.eventContent}>
          <Text
            style={styles.eventTitle}
            numberOfLines={2}
          >
            {item.nome || item.titulo}
          </Text>

          <View style={styles.eventDateRow}>
            <Ionicons
              name="calendar-outline"
              size={13}
              color="#FFB547"
            />

            <Text
              style={styles.eventDate}
              numberOfLines={1}
            >
              {formatarDataHora(item)}
            </Text>
          </View>

          {item.endereco && (
            <View style={styles.eventLocationRow}>
              <Ionicons
                name="location-outline"
                size={12}
                color="#AFC9EA"
              />

              <Text
                style={styles.eventLocation}
                numberOfLines={1}
              >
                {item.endereco}
              </Text>
            </View>
          )}
        </View>

        {status && (
          <View
            style={[
              styles.eventStatusBadge,
              { backgroundColor: status.color },
            ]}
          >
            <Ionicons
              name={status.icon}
              size={9}
              color="#FFFFFF"
            />

            <Text style={styles.eventStatusText}>
              {status.label}
            </Text>
          </View>
        )}

        <View style={styles.chevronContainer}>
          <Ionicons
            name="chevron-forward"
            size={17}
            color="#FFFFFF"
          />
        </View>
      </TouchableOpacity>
    );
  };

  // CABEÇALHO DA LISTA
  const renderListaHeader = () => (
    <View>
      {renderVitrine()}

      <View style={styles.allEventsHeader}>
        <View>
          <Text style={styles.allEventsTitle}>
            Todos os eventos
          </Text>

          <Text style={styles.allEventsSubtitle}>
            {todosEventos.length}{' '}
            {todosEventos.length === 1
              ? 'evento disponível'
              : 'eventos disponíveis'}
          </Text>
        </View>

        <View style={styles.allEventsIcon}>
          <Ionicons
            name="calendar-outline"
            size={18}
            color="#FFB547"
          />
        </View>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="light-content"
        translucent
        backgroundColor="transparent"
      />

      <RNImage
        source={FUNDO_URI}
        style={styles.backgroundImage}
        resizeMode="cover"
      />

      <LinearGradient
        colors={[
          'rgba(7, 27, 66, 0.52)',
          'rgba(11, 45, 107, 0.30)',
          'rgba(4, 20, 51, 0.78)',
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={styles.overlayGradient}
        pointerEvents="none"
      />

      <SafeAreaView style={styles.safeArea}>
        {/* MARCA SMARTTURISMO */}
        <View style={styles.brandHeader}>
          <View style={styles.brandName}>
            <Text style={styles.brandSmart}>SMART</Text>
            <Text style={styles.brandTurismo}>TURISMO</Text>
          </View>

          <View style={styles.brandIcon}>
            <Ionicons
              name="calendar"
              size={20}
              color="#FFFFFF"
            />
          </View>
        </View>

        {/* TÍTULO DA PÁGINA */}
        <View style={styles.pageHeader}>
          <Text style={styles.eyebrow}>
            DESCUBRA OS EVENTOS
          </Text>

          <Text style={styles.pageTitle}>
            Eventos em {cidadeAtual?.nome}
          </Text>

          <Text style={styles.pageSubtitle}>
            {eventosFiltrados.length}{' '}
            {eventosFiltrados.length === 1
              ? 'evento encontrado'
              : 'eventos encontrados'}
            {!isConnected && ' • Offline'}
          </Text>
        </View>

        {/* FILTROS */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtersRow}
          style={styles.filtersScroll}
        >
          {FILTROS.map((filtro) => {
            const isActive = filtroAtivo === filtro.id;

            return (
              <TouchableOpacity
                key={filtro.id}
                style={[
                  styles.filterChip,
                  isActive && styles.filterChipActive,
                ]}
                onPress={() => setFiltroAtivo(filtro.id)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={filtro.icon}
                  size={15}
                  color={isActive ? '#0B2D6B' : '#DCE9F8'}
                  style={{ marginRight: 6 }}
                />

                <Text
                  style={[
                    styles.filterText,
                    isActive && styles.filterTextActive,
                  ]}
                >
                  {filtro.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* CARREGAMENTO */}
        {loading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator
              size="large"
              color="#FF9800"
            />

            <Text style={styles.loadingText}>
              Carregando eventos...
            </Text>
          </View>
        )}

        {/* LISTA COMPLETA */}
        {!loading && (
          <FlatList
            data={todosEventos}
            keyExtractor={(item, index) =>
              `evento-${item.id ?? item._id ?? index}`
            }
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            ListHeaderComponent={renderListaHeader}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                tintColor="#FFFFFF"
                colors={['#FF9800']}
              />
            }
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <View style={styles.emptyIconContainer}>
                  <Ionicons
                    name="calendar-outline"
                    size={35}
                    color="#FFB547"
                  />
                </View>

                <Text style={styles.emptyTitle}>
                  Nenhum evento encontrado
                </Text>

                <Text style={styles.emptyText}>
                  {isConnected
                    ? 'Nenhum evento encontrado para este período.'
                    : 'Sem conexão e sem eventos disponíveis.'}
                </Text>
              </View>
            }
            renderItem={renderEvento}
          />
        )}
      </SafeAreaView>

      <OfflineBanner visible={!isConnected} />
    </View>
  );
}

const styles = StyleSheet.create({
  // ESTRUTURA
  container: {
    flex: 1,
    backgroundColor: '#0B2D6B',
  },

  backgroundImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },

  overlayGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },

  safeArea: {
    flex: 1,
    paddingHorizontal: 18,
  },

  // MARCA
  brandHeader: {
    paddingTop: 7,
    paddingBottom: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  brandName: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  brandSmart: {
    fontSize: 19,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.8,
  },

  brandTurismo: {
    fontSize: 19,
    fontWeight: '900',
    color: '#4CAF50',
    letterSpacing: 0.8,
  },

  brandIcon: {
    width: 37,
    height: 37,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(232, 238, 246, 0.13)',
    borderWidth: 1,
    borderColor: 'rgba(232, 238, 246, 0.25)',
  },

  // CABEÇALHO
  pageHeader: {
    paddingTop: 3,
    paddingBottom: 13,
  },

  eyebrow: {
    color: '#FF9800',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.6,
    marginBottom: 5,
  },

  pageTitle: {
    fontSize: 25,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.6,
    textShadowColor: 'rgba(0,0,0,0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 5,
  },

  pageSubtitle: {
    fontSize: 12,
    color: '#DCE9F8',
    marginTop: 5,
    fontWeight: '500',
  },

  // FILTROS
  filtersScroll: {
    flexGrow: 0,
    flexShrink: 0,
    height: 41,
    marginBottom: 13,
  },

  filtersRow: {
    gap: 8,
    paddingHorizontal: 1,
    alignItems: 'center',
  },

  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 22,
    backgroundColor: 'rgba(232, 238, 246, 0.13)',
    borderWidth: 1,
    borderColor: 'rgba(232, 238, 246, 0.28)',
    flexShrink: 0,
  },

  filterChipActive: {
    backgroundColor: '#FF9800',
    borderColor: '#FFB547',
    shadowColor: '#FF9800',
    shadowOpacity: 0.25,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },

  filterText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#E8EEF6',
  },

  filterTextActive: {
    color: '#0B2D6B',
  },

  // LOADING
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  loadingText: {
    color: '#E8EEF6',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 12,
  },

  // LISTA
  listContent: {
    paddingTop: 2,
    paddingBottom: 120,
    flexGrow: 1,
  },

  // DESTAQUES
  vitrineSection: {
    marginBottom: 18,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },

  sectionIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 152, 0, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 152, 0, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 9,
  },

  sectionHeaderText: {
    flex: 1,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },

  sectionSubtitle: {
    fontSize: 10,
    color: '#C4D7EF',
    marginTop: 2,
    fontWeight: '500',
  },

  sectionCount: {
    color: '#FFB547',
    fontSize: 12,
    fontWeight: '800',
  },

  vitrineScroll: {
    gap: 10,
    paddingHorizontal: 1,
    paddingBottom: 3,
  },

  vitrineCard: {
    width: 215,
    height: 91,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderRadius: 15,
    overflow: 'hidden',
    backgroundColor: 'rgba(232, 238, 246, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 152, 0, 0.38)',
  },

  vitrineImage: {
    width: 68,
    height: 68,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },

  vitrineInfo: {
    flex: 1,
    marginLeft: 9,
    justifyContent: 'center',
  },

  vitrineTitle: {
    color: '#FFFFFF',
    fontSize: 12,
    lineHeight: 15,
    fontWeight: '800',
    marginBottom: 6,
  },

  vitrineDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },

  vitrineDate: {
    flex: 1,
    color: '#E8EEF6',
    fontSize: 9,
    fontWeight: '600',
  },

  vitrineStatus: {
    alignSelf: 'flex-start',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 4,
  },

  vitrineStatusText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '800',
  },

  // TODOS OS EVENTOS
  allEventsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 11,
    paddingTop: 1,
  },

  allEventsTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },

  allEventsSubtitle: {
    fontSize: 10,
    color: '#C4D7EF',
    marginTop: 2,
    fontWeight: '500',
  },

  allEventsIcon: {
    width: 33,
    height: 33,
    borderRadius: 11,
    backgroundColor: 'rgba(255, 152, 0, 0.13)',
    borderWidth: 1,
    borderColor: 'rgba(255, 152, 0, 0.30)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // CARDS DA LISTA
  eventCard: {
    height: 94,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(232, 238, 246, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(232, 238, 246, 0.30)',
    borderRadius: 17,
    paddingHorizontal: 9,
    marginBottom: 10,
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.17,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },

  eventImage: {
    width: 72,
    height: 72,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(232, 238, 246, 0.35)',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },

  eventContent: {
    flex: 1,
    marginLeft: 10,
    marginRight: 25,
    justifyContent: 'center',
  },

  eventTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 6,
    lineHeight: 17,
    letterSpacing: -0.1,
  },

  eventDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },

  eventDate: {
    fontSize: 10,
    color: '#E8EEF6',
    fontWeight: '600',
    flexShrink: 1,
  },

  eventLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },

  eventLocation: {
    fontSize: 10,
    color: '#C4D7EF',
    flexShrink: 1,
    fontWeight: '500',
  },

  eventStatusBadge: {
    position: 'absolute',
    top: 5,
    right: 33,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },

  eventStatusText: {
    fontSize: 8,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  chevronContainer: {
    position: 'absolute',
    right: 7,
    top: '50%',
    marginTop: -13,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(232, 238, 246, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(232, 238, 246, 0.20)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ESTADO VAZIO
  emptyState: {
    alignItems: 'center',
    paddingHorizontal: 25,
    paddingVertical: 45,
  },

  emptyIconContainer: {
    width: 70,
    height: 70,
    borderRadius: 23,
    backgroundColor: 'rgba(232, 238, 246, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(232, 238, 246, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 15,
  },

  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 8,
    textAlign: 'center',
  },

  emptyText: {
    color: '#C4D7EF',
    marginTop: 3,
    fontSize: 12,
    lineHeight: 19,
    textAlign: 'center',
  },
});
