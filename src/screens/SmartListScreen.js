
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  StatusBar,
  TextInput,
  ScrollView,
  Image as RNImage,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as Location from 'expo-location';
import { useCity } from '../context/CityContext';
import { calcularDistancia } from '../utils/LocationHelper';
import { obterCache } from '../services/cacheService';
import api from '../services/api';
import SkeletonOverlay from '../components/SkeletonOverlay';
import useConnectivity from '../hooks/useConnectivity';
import OfflineBanner from '../components/OfflineBanner';

const FUNDO_URI = require('../../assets/fundo-selecao.jpg');

const CATEGORY_STYLES = {
  turismo: '#4CAF50',
  gastronomia: '#FF9800',
  hospedagem: '#8B9FE8',
  servicos: '#69B9D2',
};

const CATEGORY_BADGE_ICONS = {
  turismo: 'location',
  gastronomia: 'restaurant',
  hospedagem: 'bed',
  servicos: 'business',
};

const CATEGORIAS_LISTA = [
  { id: 'todos', label: 'Todos' },
  { id: 'turismo', label: 'Atrações' },
  { id: 'gastronomia', label: 'Gastronomia' },
  { id: 'hospedagem', label: 'Hospedagem' },
  { id: 'servicos', label: 'Serviços' },
];

const CATEGORIA_LABEL_CARD = {
  turismo: 'Atração',
  gastronomia: 'Gastronomia',
  hospedagem: 'Hospedagem',
  servicos: 'Serviço',
};

export default function SmartListScreen({ navigation }) {
  const { cidadeAtual, isOffline } = useCity();

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showSkeleton, setShowSkeleton] = useState(true);
  const [userLocation, setUserLocation] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filtroAtivo, setFiltroAtivo] = useState('todos');
  const [refreshing, setRefreshing] = useState(false);

  const cacheRef = useRef({ cidade: null, data: null });
  const { isConnected } = useConnectivity();

  useEffect(() => {
    const carregar = async () => {
      if (!cidadeAtual?.slug) return;

      if (
        cacheRef.current.cidade === cidadeAtual.slug &&
        cacheRef.current.data
      ) {
        setData(cacheRef.current.data);
        setLoading(false);
        setShowSkeleton(false);
        return;
      }

      setLoading(true);
      setShowSkeleton(true);

      try {
        const { status } =
          await Location.requestForegroundPermissionsAsync();

        let loc = null;

        if (status === 'granted') {
          loc = await Location.getCurrentPositionAsync({});

          setUserLocation({
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
          });
        }

        const cacheKey = `cidade_${cidadeAtual.slug}`;
        const dadosCache = await obterCache(cacheKey);

        let turismoData = [];
        let restaurantesData = [];
        let acomodacoesData = [];
        let servicosData = [];

        if (dadosCache) {
          console.log(`📴 [Lista] Usando cache para: ${cidadeAtual.slug}`);

          turismoData = dadosCache.pontosTuristicos || [];
          restaurantesData = dadosCache.restaurantes || [];
          acomodacoesData = dadosCache.acomodacoes || [];
          servicosData = dadosCache.servicos || [];
        } else {
          console.log(
            `🌐 [Lista] Cache vazio, buscando online: ${cidadeAtual.slug}`
          );

          const [
            turismo,
            restaurantes,
            acomodacoes,
            servicos,
          ] = await Promise.allSettled([
            api.get('/pontos-turisticos', cidadeAtual.slug),
            api.get('/restaurantes', cidadeAtual.slug),
            api.get('/acomodacoes', cidadeAtual.slug),
            api.get('/servicos', cidadeAtual.slug),
          ]);

          turismoData =
            turismo.status === 'fulfilled' ? turismo.value : [];

          restaurantesData =
            restaurantes.status === 'fulfilled'
              ? restaurantes.value
              : [];

          acomodacoesData =
            acomodacoes.status === 'fulfilled'
              ? acomodacoes.value
              : [];

          servicosData =
            servicos.status === 'fulfilled' ? servicos.value : [];
        }

        const lista = [];

        const adicionar = (items, categoriaKey) => {
          if (Array.isArray(items)) {
            items.forEach((item) => {
              const lat = parseFloat(item.latitude);
              const lng = parseFloat(item.longitude);

              let dist = null;

              if (loc && !isNaN(lat) && !isNaN(lng)) {
                const d = calcularDistancia(
                  loc.coords.latitude,
                  loc.coords.longitude,
                  lat,
                  lng
                );

                dist = d ? parseFloat(d) : null;
              }

              lista.push({
                ...item,
                categoriaKey,
                lat,
                lng,
                dist,
              });
            });
          }
        };

        adicionar(turismoData, 'turismo');
        adicionar(restaurantesData, 'gastronomia');
        adicionar(acomodacoesData, 'hospedagem');
        adicionar(servicosData, 'servicos');

        if (loc) {
          lista.sort((a, b) => (a.dist ?? 999) - (b.dist ?? 999));
        }

        setData(lista);

        cacheRef.current = {
          cidade: cidadeAtual.slug,
          data: lista,
        };
      } catch (error) {
        console.error('Erro ao carregar lista:', error);
      } finally {
        setLoading(false);
        setTimeout(() => setShowSkeleton(false), 300);
      }
    };

    carregar();
  }, [cidadeAtual?.slug]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);

    try {
      const { status } =
        await Location.requestForegroundPermissionsAsync();

      let loc = null;

      if (status === 'granted') {
        loc = await Location.getCurrentPositionAsync({});

        setUserLocation({
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
        });
      }

      const [
        turismo,
        restaurantes,
        acomodacoes,
        servicos,
      ] = await Promise.allSettled([
        api.get('/pontos-turisticos', cidadeAtual.slug),
        api.get('/restaurantes', cidadeAtual.slug),
        api.get('/acomodacoes', cidadeAtual.slug),
        api.get('/servicos', cidadeAtual.slug),
      ]);

      const turismoData =
        turismo.status === 'fulfilled' ? turismo.value : [];

      const restaurantesData =
        restaurantes.status === 'fulfilled'
          ? restaurantes.value
          : [];

      const acomodacoesData =
        acomodacoes.status === 'fulfilled'
          ? acomodacoes.value
          : [];

      const servicosData =
        servicos.status === 'fulfilled' ? servicos.value : [];

      const lista = [];

      const adicionar = (items, categoriaKey) => {
        if (Array.isArray(items)) {
          items.forEach((item) => {
            const lat = parseFloat(item.latitude);
            const lng = parseFloat(item.longitude);

            let dist = null;

            if (loc && !isNaN(lat) && !isNaN(lng)) {
              const d = calcularDistancia(
                loc.coords.latitude,
                loc.coords.longitude,
                lat,
                lng
              );

              dist = d ? parseFloat(d) : null;
            }

            lista.push({
              ...item,
              categoriaKey,
              lat,
              lng,
              dist,
            });
          });
        }
      };

      adicionar(turismoData, 'turismo');
      adicionar(restaurantesData, 'gastronomia');
      adicionar(acomodacoesData, 'hospedagem');
      adicionar(servicosData, 'servicos');

      if (loc) {
        lista.sort((a, b) => (a.dist ?? 999) - (b.dist ?? 999));
      }

      setData(lista);

      cacheRef.current = {
        cidade: cidadeAtual.slug,
        data: lista,
      };
    } catch (error) {
      console.error('Erro ao recarregar lista:', error);
    } finally {
      setRefreshing(false);
    }
  }, [cidadeAtual]);

  
const listaFiltrada = useMemo(() => {
  const q = searchQuery.toLowerCase().trim();

  return data.filter((item) => {
    const matchCat =
      filtroAtivo === 'todos' ||
      item.categoriaKey === filtroAtivo;

    const nome = (item.nome || '').toLowerCase();
    const titulo = (item.titulo || '').toLowerCase();

    const matchSearch =
      !q ||
      nome.includes(q) ||
      titulo.includes(q);

    return matchCat && matchSearch;
  });
}, [data, filtroAtivo, searchQuery]);
  

  const formatarDistancia = (dist) => {
    if (dist == null) return null;

    return dist < 1
      ? `${Math.round(dist * 1000)}m`
      : `${dist.toFixed(1)}km`;
  };

  const abrirDetalhes = (item) => {
    navigation.navigate('Detalhes', {
      id: item.id,
      nome: item.nome || item.titulo,
      titulo: item.titulo,
      descricao: item.descricao,
      endereco: item.endereco,
      imagem: item.imagem || item.imagens?.[0],
      imagens: item.imagens,
      tipo: CATEGORIA_LABEL_CARD[item.categoriaKey] || 'Atração',
      latitude: item.lat,
      longitude: item.lng,
      whatsapp: item.whatsapp,
      telefone: item.telefone,
      horarios: item.horarios,
      sempreAberto: item.sempreAberto,
      linkExterno: item.linkExterno,
      dataInicio: item.dataInicio,
      dataFim: item.dataFim,
      proximaOcorrencia: item.proximaOcorrencia,
      gratuito: item.gratuito,
      preco: item.preco,
      recorrenciaDescricao: item.recorrenciaDescricao,
      funcionamento24h: item.funcionamento24h,
      tipoServico: item.tipoServico,
      redesSociais: item.redesSociais,
    });
  };

  // CARD COMPACTO
  const renderCard = ({ item }) => {
    const dist = formatarDistancia(item.dist);
    const label =
      CATEGORIA_LABEL_CARD[item.categoriaKey] || 'Atração';

    const cor =
      CATEGORY_STYLES[item.categoriaKey] || '#4CAF50';

    const icone =
      CATEGORY_BADGE_ICONS[item.categoriaKey] || 'location';

    const imgUri = item.imagem || item.imagens?.[0];

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => abrirDetalhes(item)}
        activeOpacity={0.88}
      >
        <View style={styles.cardImageContainer}>
          <Image
            source={{
              uri:
                imgUri ||
                'https://images.unsplash.com/photo-1432821596592-e2c18b78144f',
            }}
            style={styles.cardImage}
            contentFit="cover"
            transition={250}
          />

          <LinearGradient
            colors={[
              'rgba(7, 27, 66, 0.02)',
              'rgba(7, 27, 66, 0.18)',
            ]}
            style={styles.imageOverlay}
            pointerEvents="none"
          />
        </View>

        <View style={styles.cardContent}>
          <View style={styles.cardCategoryRow}>
            <View
              style={[
                styles.categoryDot,
                { backgroundColor: cor },
              ]}
            />

            <Text style={styles.cardCategory}>
              {label}
            </Text>
          </View>

          <Text
            style={styles.cardTitle}
            numberOfLines={2}
          >
            {item.nome || item.titulo || 'Local'}
          </Text>

          <View style={styles.cardSubtitleRow}>
            {dist ? (
              <>
                <Ionicons
                  name="navigate-outline"
                  size={13}
                  color="#C2D7F0"
                />

                <Text style={styles.cardSubtitle}>
                  {dist}
                </Text>
              </>
            ) : (
              <Text style={styles.cardSubtitle}>
                Conheça este local
              </Text>
            )}
          </View>
        </View>

        <View style={styles.cardAction}>
          <Ionicons
            name="chevron-forward"
            size={19}
            color="#FFFFFF"
          />
        </View>

        <View
          style={[
            styles.categoryBadge,
            { backgroundColor: cor },
          ]}
        >
          <Ionicons
            name={icone}
            size={16}
            color="#FFFFFF"
          />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="light-content"
        translucent
        backgroundColor="transparent"
      />

      {/* FUNDO */}
      <RNImage
        source={FUNDO_URI}
        style={styles.backgroundImage}
        resizeMode="cover"
      />

      <LinearGradient
        colors={[
          'rgba(5, 22, 54, 0.56)',
          'rgba(11, 45, 107, 0.30)',
          'rgba(5, 22, 54, 0.82)',
        ]}
        locations={[0, 0.48, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={styles.overlayGradient}
        pointerEvents="none"
      />

      <SkeletonOverlay
        visible={showSkeleton}
        type="list"
      />

      <SafeAreaView style={styles.safeArea}>
        {/* CABEÇALHO SEM LOGO */}
        <View style={styles.topBar}>
          <View style={styles.topBarBrand}>
            <View style={styles.brandIndicator} />

            <Text style={styles.topBarLabel}>
              SMART<Text style={styles.topBarLabelHighlight}>TURISMO</Text>
            </Text>
          </View>

          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => navigation.navigate('SmartHome')}
            activeOpacity={0.75}
          >
            <Ionicons
              name="map-outline"
              size={23}
              color="#FFFFFF"
            />
          </TouchableOpacity>
        </View>

        {/* TÍTULO */}
        <View style={styles.headingContainer}>
          <View style={styles.headingEyebrow}>
            <View style={styles.headingLine} />

            <Text style={styles.headingEyebrowText}>
              DESCUBRA O DESTINO
            </Text>
          </View>

          <Text style={styles.title}>
            Explorar{' '}
            <Text style={styles.titleHighlight}>
              {cidadeAtual?.nome}
            </Text>
          </Text>

          <Text style={styles.headingDescription}>
            Encontre lugares especiais e experiências
            para aproveitar sua viagem.
          </Text>
        </View>

        {/* PESQUISA */}
        <View style={styles.searchContainer}>
          <View style={styles.searchIconContainer}>
            <Ionicons
              name="search"
              size={21}
              color="#E8EEF6"
            />
          </View>

          <TextInput
            style={styles.searchInput}
            placeholder="Buscar pontos, restaurantes..."
            placeholderTextColor="rgba(232,238,246,0.62)"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />

          {searchQuery.length > 0 ? (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              style={styles.clearButton}
            >
              <Ionicons
                name="close-circle"
                size={21}
                color="#DCE9F8"
              />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* CATEGORIAS */}
        <View style={styles.filtersContainer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
            style={styles.chipsScroll}
          >
            {CATEGORIAS_LISTA.map((cat) => {
              const isActive = filtroAtivo === cat.id;

              return (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.chip,
                    isActive && styles.chipActive,
                  ]}
                  onPress={() => setFiltroAtivo(cat.id)}
                  activeOpacity={0.82}
                >
                  {isActive && (
                    <Ionicons
                      name="checkmark"
                      size={15}
                      color="#0B2D6B"
                      style={styles.chipIcon}
                    />
                  )}

                  <Text
                    style={[
                      styles.chipText,
                      isActive && styles.chipTextActive,
                    ]}
                  >
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* CABEÇALHO DA LISTA */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleContainer}>
            <Text style={styles.sectionTitle}>
              Perto de você
            </Text>

            <Text style={styles.sectionSubtitle}>
              Lugares para descobrir
            </Text>
          </View>

          <View style={styles.resultCounter}>
            <Text style={styles.resultCounterNumber}>
              {listaFiltrada.length}
            </Text>

            <Text style={styles.resultCounterLabel}>
              {listaFiltrada.length === 1
                ? 'LOCAL'
                : 'LOCAIS'}
            </Text>
          </View>
        </View>

        {/* LISTAGEM */}
        <FlatList
          data={listaFiltrada}
          keyExtractor={(item, index) =>
            `${item.categoriaKey}-${item.id}-${index}`
          }
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          style={styles.flatList}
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
                  name="compass-outline"
                  size={42}
                  color="#FF9800"
                />
              </View>

              <Text style={styles.emptyTitle}>
                Nenhum local encontrado
              </Text>

              <Text style={styles.emptyText}>
                {isConnected
                  ? 'Experimente pesquisar outro nome ou categoria.'
                  : 'Sem conexão e sem dados em cache.'}
              </Text>
            </View>
          }
          renderItem={renderCard}
        />
      </SafeAreaView>

      <OfflineBanner visible={!isConnected} />
    </View>
  );
}

// ======================================================
// ESTILOS — SMARTTURISMO GLASS EXPERIENCE COMPACT
// ======================================================

const styles = StyleSheet.create({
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
    paddingHorizontal: 20,
  },

  // CABEÇALHO COMPACTO
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 2,
    paddingBottom: 2,
    minHeight: 43,
  },

  topBarBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  brandIndicator: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#4CAF50',
  },

  topBarLabel: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1.2,
  },

  topBarLabelHighlight: {
    color: '#4CAF50',
  },

  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: 'rgba(232, 238, 246, 0.13)',
    borderWidth: 1,
    borderColor: 'rgba(232, 238, 246, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },

  // TÍTULO
  headingContainer: {
    marginTop: 5,
    marginBottom: 15,
  },

  headingEyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    gap: 9,
  },

  headingLine: {
    width: 23,
    height: 3,
    borderRadius: 3,
    backgroundColor: '#FF9800',
  },

  headingEyebrowText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 2,
    color: '#FFB547',
  },

  title: {
    fontSize: 27,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.8,
    lineHeight: 34,
    textShadowColor: 'rgba(0,0,0,0.25)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 5,
  },

  titleHighlight: {
    color: '#FFFFFF',
  },

  headingDescription: {
    fontSize: 12,
    color: '#D2E1F2',
    marginTop: 4,
    lineHeight: 17,
    fontWeight: '500',
    maxWidth: 290,
  },

  // PESQUISA
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 51,
    backgroundColor: 'rgba(232, 238, 246, 0.17)',
    borderWidth: 1.2,
    borderColor: 'rgba(232, 238, 246, 0.42)',
    borderRadius: 17,
    paddingHorizontal: 12,
    marginBottom: 13,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },

  searchIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(232, 238, 246, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 7,
  },

  searchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '500',
    paddingVertical: 8,
  },

  clearButton: {
    padding: 5,
  },

  // FILTROS
  filtersContainer: {
    marginBottom: 15,
  },

  chipsScroll: {
    flexGrow: 0,
    flexShrink: 0,
    height: 39,
  },

  chipsRow: {
    gap: 8,
    paddingHorizontal: 2,
    alignItems: 'center',
  },

  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 15,
    height: 36,
    borderRadius: 20,
    backgroundColor: 'rgba(232, 238, 246, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(232, 238, 246, 0.30)',
    flexShrink: 0,
  },

  chipActive: {
    backgroundColor: '#FF9800',
    borderColor: '#FFB547',
    shadowColor: '#FF9800',
    shadowOpacity: 0.28,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },

  chipIcon: {
    marginRight: 5,
  },

  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#E8EEF6',
  },

  chipTextActive: {
    color: '#0B2D6B',
  },

  // SEÇÃO
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 11,
    flexShrink: 0,
  },

  sectionTitleContainer: {
    flex: 1,
  },

  sectionTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.4,
  },

  sectionSubtitle: {
    fontSize: 11,
    color: '#C5D8EE',
    marginTop: 2,
    fontWeight: '500',
  },

  resultCounter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: 'rgba(232, 238, 246, 0.13)',
    borderWidth: 1,
    borderColor: 'rgba(232, 238, 246, 0.25)',
  },

  resultCounterNumber: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFB547',
  },

  resultCounterLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#E8EEF6',
    letterSpacing: 0.7,
  },

  // LISTA
  flatList: {
    flex: 1,
    flexGrow: 1,
    flexShrink: 1,
  },

  listContent: {
    paddingTop: 2,
    paddingBottom: 120,
  },

  // CARD COMPACTO
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(232, 238, 246, 0.15)',
    borderWidth: 1.1,
    borderColor: 'rgba(232, 238, 246, 0.36)',
    borderRadius: 19,
    padding: 9,
    paddingRight: 39,
    height: 94,
    marginBottom: 10,
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 11,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },

  cardImageContainer: {
    width: 72,
    height: 72,
    borderRadius: 15,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(232, 238, 246, 0.48)',
    backgroundColor: 'rgba(232, 238, 246, 0.12)',
  },

  cardImage: {
    width: '100%',
    height: '100%',
  },

  imageOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },

  cardContent: {
    flex: 1,
    marginLeft: 11,
    marginRight: 3,
    justifyContent: 'center',
  },

  cardCategoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    gap: 5,
  },

  categoryDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },

  cardCategory: {
    fontSize: 9,
    fontWeight: '800',
    color: '#D7E6F7',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },

  cardTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFFFFF',
    marginBottom: 5,
    lineHeight: 18,
    letterSpacing: -0.2,
  },

  cardSubtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },

  cardSubtitle: {
    fontSize: 11,
    color: '#D0E0F2',
    fontWeight: '600',
  },

  cardAction: {
    position: 'absolute',
    right: 8,
    top: '50%',
    marginTop: -15,
    width: 29,
    height: 29,
    borderRadius: 10,
    backgroundColor: 'rgba(232, 238, 246, 0.13)',
    borderWidth: 1,
    borderColor: 'rgba(232, 238, 246, 0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  categoryBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 31,
    height: 27,
    borderTopLeftRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ESTADO VAZIO
  emptyState: {
    alignItems: 'center',
    paddingHorizontal: 25,
    paddingVertical: 45,
  },

  emptyIconContainer: {
    width: 72,
    height: 72,
    borderRadius: 23,
    backgroundColor: 'rgba(232, 238, 246, 0.13)',
    borderWidth: 1,
    borderColor: 'rgba(232, 238, 246, 0.30)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 15,
  },

  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
    marginBottom: 7,
    textAlign: 'center',
  },

  emptyText: {
    color: '#C5D8EE',
    fontSize: 12,
    lineHeight: 19,
    textAlign: 'center',
  },
});
