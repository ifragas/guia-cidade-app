
import React, {
  useState,
  useMemo,
  useEffect,
  useCallback,
} from 'react';

import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  StatusBar,
  ActivityIndicator,
  TextInput,
  Image as RNImage,
  RefreshControl,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';

import { useCity } from '../context/CityContext';
import SkeletonOverlay from '../components/SkeletonOverlay';
import api from '../services/api';

const BLUE_DEEP = '#071B42';
const BLUE_PRIMARY = '#0B2D6B';
const GREEN = '#4CAF50';
const ORANGE = '#FF9800';

const ICON_MAP = {
  camera: 'camera',
  foto: 'camera',
  tree: 'leaf',
  natureza: 'leaf',
  restaurant: 'restaurant',
  comida: 'restaurant',
  mountain: 'triangle',
  montanha: 'triangle',
  museum: 'business',
  museu: 'business',
  cultura: 'business',
  beach: 'water',
  praia: 'water',
  default: 'location',
};

export default function CitySelectionScreen() {
  const {
    cidadesDisponiveis,
    selecionarCidade,
    loading,
  } = useCity();

  const [selecionando, setSelecionando] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [showSkeleton, setShowSkeleton] = useState(true);
  const [logoLoaded, setLogoLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!loading && logoLoaded) {
      const timer = setTimeout(() => {
        setShowSkeleton(false);
      }, 300);

      return () => clearTimeout(timer);
    }
  }, [loading, logoLoaded]);

  useEffect(() => {
    if (loading) {
      setShowSkeleton(true);
      setLogoLoaded(false);
    }
  }, [loading]);

  const handleSelecionar = async (cidade) => {
    if (selecionando !== null) return;

    setSelecionando(cidade.slug);

    try {
      await selecionarCidade(cidade);
    } catch (error) {
      console.error('Erro ao selecionar cidade:', error);
      setSelecionando(null);
    }
  };

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);

    try {
      const response = await api.get('/cidades');

      if (Array.isArray(response) && response.length > 0) {
        console.log('Cidades recarregadas:', response.length);
      }
    } catch (error) {
      console.error('Erro ao recarregar cidades:', error);
    } finally {
      setRefreshing(false);
    }
  }, []);

  const cidadesFiltradas = useMemo(() => {
    if (!searchQuery.trim()) {
      return cidadesDisponiveis;
    }

    const q = searchQuery.trim().toLowerCase();

    return cidadesDisponiveis.filter((cidade) => {
      const nome = (cidade.nome || '').toLowerCase();
      const estado = (cidade.estado || '').toLowerCase();

      return nome.includes(q) || estado.includes(q);
    });
  }, [cidadesDisponiveis, searchQuery]);

  const renderCidade = ({ item }) => {
    const isSelecionando = selecionando === item.slug;

    const icone =
      ICON_MAP[(item.categoriaIcone || '').toLowerCase()] ||
      ICON_MAP.default;

    const corBadge =
      item.categoriaCor ||
      item.corPrimaria ||
      '#0284C7';

    const imagemUri =
      item.heroImageUrl ||
      item.splashImageUrl ||
      item.imagemSplash;

    return (
      <TouchableOpacity
        style={styles.cardOuter}
        onPress={() => handleSelecionar(item)}
        disabled={selecionando !== null}
        activeOpacity={0.82}
      >
        <LinearGradient
          colors={[
            'rgba(11, 45, 107, 0.88)',
            'rgba(7, 27, 66, 0.90)',
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.cityCard}
        >
          {imagemUri ? (
            <Image
              source={{ uri: imagemUri }}
              style={styles.cardImage}
              contentFit="cover"
              transition={200}
            />
          ) : (
            <View style={[styles.cardImage, styles.cardImagePlaceholder]}>
              <Ionicons
                name="image-outline"
                size={22}
                color="rgba(255,255,255,0.65)"
              />
            </View>
          )}

          <View style={styles.cardTextContainer}>
            <Text style={styles.cardName} numberOfLines={1}>
              {item.nome}
            </Text>

            <Text style={styles.cardSubtitle} numberOfLines={1}>
              {item.categoriaLabel ||
                item.estado ||
                'Descubra este destino'}
            </Text>
          </View>

          <View style={styles.rightAction}>
            {isSelecionando ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Ionicons
                name="chevron-forward"
                size={20}
                color="rgba(255,255,255,0.9)"
              />
            )}
          </View>

          <View
            style={[
              styles.categoryBadge,
              { backgroundColor: corBadge },
            ]}
          >
            <Ionicons
              name={icone}
              size={13}
              color="#fff"
            />
          </View>
        </LinearGradient>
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

      <SkeletonOverlay
        visible={showSkeleton}
        type="cities"
      />

      <RNImage
        source={require('../../assets/fundo-selecao.jpg')}
        style={styles.backgroundImage}
        resizeMode="cover"
        onLoad={() => setLogoLoaded(true)}
      />

      <LinearGradient
        colors={[
          'rgba(7, 27, 66, 0.48)',
          'rgba(7, 27, 66, 0.62)',
          'rgba(7, 27, 66, 0.88)',
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={styles.overlayGradient}
        pointerEvents="none"
      />

      <SafeAreaView style={styles.safeArea}>
        {/* CABEÇALHO */}
        <View style={styles.topBar}>
          <View style={styles.brandContainer}>
            <View style={styles.brandTextWrapper}>
              <Text style={styles.brandText}>
                <Text style={styles.brandSmart}>SMART</Text>
                <Text style={styles.brandTurismo}>TURISMO</Text>
              </Text>

              <Text style={styles.brandSubtitle}>
                O seu guia inteligente
              </Text>
            </View>

            <View style={styles.brandIcon}>
              <Ionicons
                name="navigate"
                size={22}
                color="#fff"
              />
            </View>
          </View>
        </View>

        {/* APRESENTAÇÃO */}
        <View style={styles.introContainer}>
          <Text style={styles.eyebrow}>
            EXPLORE NOVOS DESTINOS
          </Text>

          <Text style={styles.greeting}>
            Para onde vamos?
          </Text>

          <Text style={styles.introDescription}>
            Escolha uma cidade e descubra tudo o que ela tem
            para oferecer.
          </Text>
        </View>

        {/* BUSCA */}
        <View style={styles.searchContainer}>
          <Ionicons
            name="search"
            size={19}
            color="rgba(255,255,255,0.85)"
          />

          <TextInput
            style={styles.searchInput}
            placeholder="Buscar por cidade ou estado..."
            placeholderTextColor="rgba(255,255,255,0.65)"
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
            autoCapitalize="words"
          />

          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              style={styles.clearSearch}
            >
              <Ionicons
                name="close-circle"
                size={19}
                color="rgba(255,255,255,0.8)"
              />
            </TouchableOpacity>
          )}
        </View>

        {/* LISTA DE CIDADES */}
        <FlatList
          style={styles.list}
          data={cidadesFiltradas}
          keyExtractor={(item, index) =>
            String(item.slug || item.id || index)
          }
          renderItem={renderCidade}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor="#fff"
              colors={[GREEN]}
            />
          }
          ListHeaderComponent={
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>
                  Cidades disponíveis
                </Text>

                <Text style={styles.sectionSubtitle}>
                  Encontre seu próximo destino
                </Text>
              </View>

              <View style={styles.cityCount}>
                <Text style={styles.cityCountText}>
                  {cidadesFiltradas.length}
                </Text>
              </View>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptySearch}>
              <View style={styles.emptyIcon}>
                <Ionicons
                  name="location-outline"
                  size={30}
                  color="rgba(255,255,255,0.8)"
                />
              </View>

              <Text style={styles.emptySearchTitle}>
                Nenhuma cidade encontrada
              </Text>

              <Text style={styles.emptySearchText}>
                Tente pesquisar por outro nome ou estado.
              </Text>

              {searchQuery.length > 0 && (
                <TouchableOpacity
                  onPress={() => setSearchQuery('')}
                  style={styles.clearSearchButton}
                >
                  <Text style={styles.clearSearchButtonText}>
                    Limpar busca
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          }
        />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BLUE_DEEP,
  },

  backgroundImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    zIndex: 0,
  },

  overlayGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1,
  },

  safeArea: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 18,
    zIndex: 10,
  },

  // CABEÇALHO

  topBar: {
    paddingTop: 18,
    paddingBottom: 22,
  },

  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  brandTextWrapper: {
    justifyContent: 'center',
  },

  brandText: {
    fontSize: 23,
    fontWeight: '900',
    letterSpacing: -0.8,
  },

  brandSmart: {
    color: '#FFFFFF',
  },

  brandTurismo: {
    color: GREEN,
  },

  brandSubtitle: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 10,
    fontWeight: '500',
    letterSpacing: 0.4,
    marginTop: 2,
  },

  brandIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.13)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // APRESENTAÇÃO

  introContainer: {
    marginBottom: 19,
  },

  eyebrow: {
    color: ORANGE,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 7,
  },

  greeting: {
    fontSize: 28,
    fontWeight: '900',
    color: '#fff',
    letterSpacing: -0.7,
    textShadowColor: 'rgba(0,0,0,0.25)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },

  introDescription: {
    fontSize: 13.5,
    lineHeight: 20,
    color: 'rgba(255,255,255,0.82)',
    marginTop: 6,
    maxWidth: 310,
  },

  // BUSCA

  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    borderRadius: 15,
    paddingHorizontal: 15,
    height: 48,
    marginBottom: 22,
  },

  searchInput: {
    flex: 1,
    color: '#fff',
    fontSize: 14,
    padding: 0,
  },

  clearSearch: {
    padding: 3,
  },

  // LISTA

  list: {
    flex: 1,
  },

  listContent: {
    paddingBottom: 30,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },

  sectionTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: -0.3,
  },

  sectionSubtitle: {
    fontSize: 12.5,
    color: 'rgba(255,255,255,0.72)',
    marginTop: 3,
    fontWeight: '500',
  },

  cityCount: {
    minWidth: 32,
    height: 30,
    paddingHorizontal: 9,
    borderRadius: 10,
    backgroundColor: 'rgba(76,175,80,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(76,175,80,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  cityCountText: {
    color: '#A5E6A8',
    fontSize: 13,
    fontWeight: '800',
  },

  // CARDS

  cardOuter: {
    marginBottom: 11,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 7,
    elevation: 4,
  },

  cityCard: {
    height: 94,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 16,
    padding: 10,
    paddingRight: 42,
    overflow: 'hidden',
  },

  cardImage: {
    width: 72,
    height: 72,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },

  cardImagePlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  cardTextContainer: {
    flex: 1,
    marginLeft: 13,
    marginRight: 5,
    justifyContent: 'center',
  },

  cardName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#fff',
    marginBottom: 4,
    letterSpacing: -0.2,
  },

  cardSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.78)',
    fontWeight: '500',
  },

  rightAction: {
    position: 'absolute',
    right: 12,
    top: 12,
  },

  categoryBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 31,
    height: 27,
    borderTopLeftRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ESTADO VAZIO

  emptySearch: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 25,
    paddingVertical: 42,
  },

  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 15,
  },

  emptySearchTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },

  emptySearchText: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 7,
    lineHeight: 19,
  },

  clearSearchButton: {
    marginTop: 17,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: 'rgba(76,175,80,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(76,175,80,0.45)',
  },

  clearSearchButtonText: {
    color: '#A5E6A8',
    fontSize: 12,
    fontWeight: '800',
  },
});
