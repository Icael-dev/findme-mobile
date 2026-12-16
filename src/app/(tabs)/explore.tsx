import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';
import { Item, ItemCategory, ItemType } from '@/types';
import { SearchInput } from '@/components/ui/SearchInput';
import { ItemCard } from '@/components/ui/ItemCard';
import { ItemCardSkeletonGrid, ListRowSkeleton } from '@/components/ui/Skeleton';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button, CustomModal } from '@/components/ui';
import { useItems } from '@/context/ItemsContext';
import { useTheme } from '@/context/ThemeContext';
import { showAppModal } from '@/context/ModalContext';
import { triggerHaptic } from '@/utils/haptics';
import { RealMapView } from '@/components/ui/RealMapView';
import { DEFAULT_LOCATION } from '@/services/location';
import { api } from '@/services/api';

const STATUS_FILTERS: { id: 'all' | ItemType; label: string }[] = [
  { id: 'all', label: 'Tous' },
  { id: 'perdu', label: 'Perdus' },
  { id: 'trouve', label: 'Trouvés' },
  { id: 'resolu', label: 'Restitués' },
];

type SortOption = 'recent' | 'closest' | 'title';

export default function ExploreScreen() {
  const { items, isLoadingData, refreshData } = useItems();
  const { colors } = useTheme();
  // 100% Dynamic Categories State from PostgreSQL BDD
  const [categories, setCategories] = useState<Array<{ id: string; label: string }>>([
    { id: 'all', label: 'Tout' },
  ]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<'all' | ItemType>('all');
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const [activeItem, setActiveItem] = useState<Item | null>(items[0] || null);
  const [refreshing, setRefreshing] = useState(false);

  // Category Modal State
  const [showCategoryModal, setShowCategoryModal] = useState<boolean>(false);
  const [showNewCatInput, setShowNewCatInput] = useState<boolean>(false);
  const [newCategoryName, setNewCategoryName] = useState<string>('');

  useEffect(() => {
    loadCategoriesFromBackend();
  }, []);

  const loadCategoriesFromBackend = async () => {
    try {
      const remoteCats = await api.categories.getAll();
      if (remoteCats && remoteCats.length > 0) {
        const mapped = remoteCats.map((c: any) => ({
          id: c.slug || c.id.toString(),
          label: c.name,
        }));
        setCategories([{ id: 'all', label: 'Tout' }, ...mapped]);
      }
    } catch (e) {
      // ignore
    }
  };

  const handleSelectCategoryFromModal = (catId: string) => {
    triggerHaptic('selection');
    setSelectedCategory(catId);

    setCategories((prev) => {
      const selectedObj = prev.find((c) => c.id === catId);
      if (!selectedObj) return prev;
      const remaining = prev.filter((c) => c.id !== catId);
      return [selectedObj, ...remaining];
    });

    setShowCategoryModal(false);
  };

  const handleAddNewCategory = async () => {
    if (!newCategoryName.trim()) {
      showAppModal({
        title: 'Champs requis',
        message: 'Veuillez saisir un nom pour la nouvelle catégorie.',
        icon: 'alert-circle-outline',
      });
      return;
    }
    triggerHaptic('success');
    const name = newCategoryName.trim();
    const formattedId = name.toLowerCase().replace(/[^a-z0-9]/g, '_');
    const newCatItem = {
      id: formattedId,
      label: name,
    };

    try {
      await api.categories.create(name);
    } catch (e) {
      // fallback
    }

    setCategories((prev) => [newCatItem, ...prev]);
    setSelectedCategory(formattedId);

    setNewCategoryName('');
    setShowNewCatInput(false);
    setShowCategoryModal(false);
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' || selectedCategory !== 'all' || selectedStatus !== 'all';

  const resetFilters = () => {
    triggerHaptic('medium');
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedStatus('all');
    setSortBy('recent');
  };

  const handleRefresh = async () => {
    triggerHaptic('light');
    setRefreshing(true);
    try {
      await Promise.all([loadCategoriesFromBackend(), refreshData()]);
    } finally {
      setRefreshing(false);
    }
  };

  const filteredItems = items
    .filter((item) => {
      const matchesCategory =
        selectedCategory === 'all' || item.category === selectedCategory;
      const matchesStatus =
        selectedStatus === 'all' || item.type === selectedStatus;
      const matchesQuery =
        searchQuery.trim() === '' ||
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesStatus && matchesQuery;
    })
    .sort((a, b) => {
      if (sortBy === 'title') {
        return a.title.localeCompare(b.title);
      }
      const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return dateB - dateA;
    });

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      {/* FULLY FIXED TOP CONTAINER (Header + Filters + Map + Title) */}
      <View style={[styles.fixedHeaderContainer, { backgroundColor: colors.background, borderBottomColor: colors.outlineVariant + '30' }]}>
        {/* Title & View Toggle */}
        <View style={styles.header}>
          <View style={styles.headerTextGroup}>
            <Text style={[styles.headerTitle, { color: colors.text }]}>Explorer</Text>
            <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
              {filteredItems.length} annonce(s) disponible(s)
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              triggerHaptic('light');
              setViewMode(viewMode === 'grid' ? 'map' : 'grid');
            }}
            style={[styles.viewToggleBtn, { backgroundColor: colors.turquoiseSoft }]}
          >
            <Ionicons
              name={viewMode === 'grid' ? 'map-outline' : 'grid-outline'}
              size={16}
              color={colors.primary}
            />
            <Text style={[styles.viewToggleText, { color: colors.primary }]}>
              {viewMode === 'grid' ? 'Carte' : 'Grille'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Search Bar */}
        <SearchInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Rechercher clés, sac, quartier..."
        />

        {/* Status Filter Chips */}
        <View style={[styles.statusWrap, { backgroundColor: colors.backgroundElement }]}>
          {STATUS_FILTERS.map((s) => (
            <TouchableOpacity
              key={s.id}
              activeOpacity={0.8}
              onPress={() => {
                triggerHaptic('selection');
                setSelectedStatus(s.id);
              }}
              style={[
                styles.statusBtn,
                selectedStatus === s.id && [styles.statusBtnActive, { backgroundColor: colors.card }],
              ]}
            >
              <Text
                style={[
                  styles.statusText,
                  { color: colors.textSecondary },
                  selectedStatus === s.id && { color: colors.primary },
                ]}
              >
                {s.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Clean Text Category Chips (First 5 + [+] Button, matching Declare screen) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoriesRow}
        >
          {categories.slice(0, 5).map((cat) => {
            const isActive = selectedCategory === cat.id;
            return (
              <TouchableOpacity
                key={cat.id}
                activeOpacity={0.8}
                onPress={() => {
                  triggerHaptic('selection');
                  setSelectedCategory(cat.id);
                }}
                style={[
                  styles.catChip,
                  { backgroundColor: colors.card, borderColor: colors.outlineVariant + '60' },
                  isActive && { backgroundColor: colors.primary, borderColor: colors.primary },
                ]}
              >
                <Text
                  style={[
                    styles.catChipText,
                    { color: colors.textSecondary },
                    isActive && { color: colors.onPrimary },
                  ]}
                >
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}

          {/* Modal Trigger Chip ([+]) */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              triggerHaptic('light');
              setShowCategoryModal(true);
            }}
            style={[styles.catChipMore, { backgroundColor: colors.turquoiseSoft }]}
          >
            <Ionicons name="apps" size={14} color={colors.primary} />
          </TouchableOpacity>
        </ScrollView>

        {/* Sorting & Filter Summary Bar */}
        <View style={styles.sortBarRow}>
          <View style={styles.sortOptions}>
            <Text style={[styles.sortLabel, { color: colors.textSecondary }]}>Trier par :</Text>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                triggerHaptic('selection');
                setSortBy(sortBy === 'recent' ? 'title' : 'recent');
              }}
              style={[styles.sortChip, { backgroundColor: colors.turquoiseSoft }]}
            >
              <Ionicons name="swap-vertical" size={13} color={colors.primary} />
              <Text style={[styles.sortChipText, { color: colors.primary }]}>
                {sortBy === 'recent' ? 'Plus récents' : 'Titre A-Z'}
              </Text>
            </TouchableOpacity>
          </View>

          {hasActiveFilters && (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={resetFilters}
              style={styles.resetBtn}
            >
              <Ionicons name="close-circle" size={13} color={Colors.light.tertiary} />
              <Text style={styles.resetText}>Réinitialiser</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* FIXED MAP CANVAS & FIXED LIST TITLE (Only visible in Map view mode) */}
        {viewMode === 'map' && (
          <>
            <View style={[styles.fixedMapContainer, { backgroundColor: colors.card, borderColor: colors.outlineVariant + '60' }]}>
              <RealMapView
                initialRegion={DEFAULT_LOCATION}
                items={filteredItems}
                activeItem={activeItem}
                onSelectPin={(item: Item) => {
                  triggerHaptic('light');
                  setActiveItem(item);
                }}
                radiusMeters={5000}
              />
            </View>

            <Text style={[styles.simpleListTitleFixed, { color: colors.text }]}>
              Objets marqués ({filteredItems.length})
            </Text>
          </>
        )}
      </View>

      {/* SCROLLABLE ITEMS LIST WITH PULL-TO-REFRESH & ELASTIC BOUNCE */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces={true}
        alwaysBounceVertical={true}
        overScrollMode="always"
        decelerationRate="normal"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {isLoadingData && items.length === 0 ? (
          viewMode === 'map' ? (
            <ListRowSkeleton count={4} showThumb />
          ) : (
            <ItemCardSkeletonGrid count={4} />
          )
        ) : viewMode === 'map' ? (
          <View style={styles.simpleListContainer}>
            {filteredItems.map((item) => {
              const isSelected = activeItem?.id === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.85}
                  onPress={() => {
                    triggerHaptic('light');
                    setActiveItem(item);
                  }}
                  style={[
                    styles.simpleItemRow,
                    {
                      backgroundColor: colors.card,
                      borderColor: isSelected ? colors.primary : colors.outlineVariant + '55',
                    },
                  ]}
                >
                  {item.image ? (
                    <Image
                      source={{ uri: item.image }}
                      style={[styles.simpleItemThumb, { backgroundColor: colors.backgroundElement }]}
                      contentFit="cover"
                    />
                  ) : (
                    <View style={[styles.simpleItemThumb, { backgroundColor: colors.backgroundElement, justifyContent: 'center', alignItems: 'center' }]}>
                      <Ionicons name="camera-outline" size={20} color={colors.textSecondary} />
                    </View>
                  )}
                  <View style={styles.simpleItemInfo}>
                    <Text numberOfLines={1} style={[styles.simpleItemTitle, { color: colors.text }]}>
                      {item.title}
                    </Text>
                    <View style={styles.simpleItemLocRow}>
                      <Ionicons name="location-outline" size={13} color={colors.primary} />
                      <Text numberOfLines={1} style={[styles.simpleItemLoc, { color: colors.textSecondary }]}>
                        {item.location}
                      </Text>
                    </View>
                  </View>
                  <StatusBadge type={item.type} size="sm" />
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => {
                      triggerHaptic('light');
                      router.push({
                        pathname: '/item/[id]',
                        params: { id: item.id },
                      });
                    }}
                    style={[styles.simpleItemActionBtn, { backgroundColor: colors.backgroundElement }]}
                  >
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={colors.textSecondary}
                    />
                  </TouchableOpacity>
                </TouchableOpacity>
              );
            })}
          </View>
        ) : filteredItems.length > 0 ? (
          <View style={styles.grid}>
            {filteredItems.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </View>
        ) : (
          <View style={[styles.emptyContainer, { backgroundColor: colors.card, borderColor: colors.outlineVariant + '40' }]}>
            <View style={[styles.emptyIconCircle, { backgroundColor: colors.turquoiseSoft }]}>
              <Ionicons name="search-outline" size={32} color={colors.primary} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>Aucun objet trouvé</Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
              Aucune annonce ne correspond à vos critères de recherche actuels.
            </Text>
            <Button
              title="Réinitialiser les filtres"
              variant="outline"
              onPress={resetFilters}
              size="sm"
              fullWidth={false}
              style={{ marginTop: Spacing.sm }}
            />
          </View>
        )}
      </ScrollView>

      {/* REUSABLE CATEGORY SELECTION POP-UP MODAL */}
      <CustomModal
        visible={showCategoryModal}
        onClose={() => setShowCategoryModal(false)}
        title="Choisir une catégorie"
        icon="apps-outline"
        confirmText="Fermer"
      >
        <ScrollView contentContainerStyle={styles.categoryGridScroll}>
          <View style={styles.categoryGrid}>
            {categories.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  activeOpacity={0.85}
                  onPress={() => handleSelectCategoryFromModal(cat.id)}
                  style={[
                    styles.gridCatPill,
                    { backgroundColor: colors.backgroundElement, borderColor: colors.outlineVariant + '60' },
                    isSelected && { backgroundColor: colors.primary, borderColor: colors.primary },
                  ]}
                >
                  <Text
                    style={[
                      styles.gridCatText,
                      { color: colors.text },
                      isSelected && { color: colors.onPrimary },
                    ]}
                  >
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}

            {/* Drawn (+) Add Custom Category Button at bottom right */}
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                triggerHaptic('light');
                setShowNewCatInput(!showNewCatInput);
              }}
              style={[styles.gridCatPillAdd, { backgroundColor: colors.primary }]}
            >
              <Ionicons name={showNewCatInput ? "close" : "add"} size={22} color={colors.onPrimary} />
            </TouchableOpacity>
          </View>
        </ScrollView>

        {/* Add Custom Category Box inside Modal */}
        {showNewCatInput && (
          <View
            style={[
              styles.addCategoryBox,
              {
                backgroundColor: colors.backgroundElement,
                borderWidth: 1,
                borderColor: colors.outlineVariant + '60',
              },
            ]}
          >
            <Text style={[styles.addCategoryTitle, { color: colors.text }]}>Créer une catégorie :</Text>
            <View style={styles.addCategoryRow}>
              <TextInput
                value={newCategoryName}
                onChangeText={setNewCategoryName}
                placeholder="Ex. Vélo, Doudou, Drone..."
                placeholderTextColor={colors.textSecondary + '99'}
                style={[
                  styles.addCategoryInput,
                  {
                    backgroundColor: colors.card,
                    color: colors.text,
                    borderWidth: 1,
                    borderColor: colors.outlineVariant + '80',
                  },
                ]}
              />
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleAddNewCategory}
                style={[styles.addCategorySubmitBtn, { backgroundColor: colors.primary }]}
              >
                <Ionicons name="checkmark" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>
        )}
      </CustomModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  fixedHeaderContainer: {
    paddingHorizontal: Spacing.pageMargin,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm + 2,
    gap: Spacing.md,
    backgroundColor: Colors.light.background,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.outlineVariant + '30',
    zIndex: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTextGroup: {
    gap: 2,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.light.text,
  },
  headerSubtitle: {
    fontSize: 13,
    color: Colors.light.textSecondary,
  },
  viewToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.light.turquoiseSoft,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: BorderRadius.default,
  },
  viewToggleText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.light.primary,
  },
  searchSection: {
    width: '100%',
  },
  statusWrap: {
    flexDirection: 'row',
    gap: 5,
    backgroundColor: Colors.light.backgroundElement,
    padding: 4,
    borderRadius: BorderRadius.md,
  },
  statusBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: BorderRadius.default,
    alignItems: 'center',
  },
  statusBtnActive: {
    backgroundColor: Colors.light.card,
    shadowColor: Colors.light.text,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  statusText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.light.textSecondary,
  },
  statusTextActive: {
    color: Colors.light.primary,
  },
  categoriesRow: {
    gap: Spacing.sm,
    paddingRight: Spacing.pageMargin,
  },
  catChip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.outlineVariant + '60',
  },
  catChipMore: {
    width: 38,
    height: 38,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.light.turquoiseSoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  catChipActive: {
    backgroundColor: Colors.light.primary,
    borderColor: Colors.light.primary,
  },
  catChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.light.textSecondary,
  },
  catChipTextActive: {
    color: Colors.light.onPrimary,
  },
  sortBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  sortOptions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  sortLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.light.textSecondary,
  },
  sortChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.light.turquoiseSoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: BorderRadius.default,
  },
  sortChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.light.primary,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.light.amberSoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: BorderRadius.default,
  },
  resetText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.light.tertiary,
  },
  fixedMapContainer: {
    width: '100%',
    height: 235,
    borderRadius: BorderRadius.default,
    overflow: 'hidden',
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.outlineVariant + '60',
    marginTop: 2,
  },
  simpleListTitleFixed: {
    fontSize: 13.5,
    fontWeight: '700',
    color: Colors.light.text,
    paddingTop: 4,
    paddingBottom: 2,
  },
  scrollContent: {
    paddingHorizontal: Spacing.pageMargin,
    paddingTop: Spacing.sm,
    paddingBottom: 140,
    gap: Spacing.md,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: Spacing.md,
  },
  simpleListContainer: {
    gap: 10,
  },
  simpleItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.light.card,
    borderRadius: BorderRadius.default,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: Colors.light.outlineVariant + '55',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  simpleItemThumb: {
    width: 52,
    height: 52,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.light.backgroundElement,
  },
  simpleItemInfo: {
    flex: 1,
    gap: 4,
  },
  simpleItemTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.light.text,
  },
  simpleItemLocRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  simpleItemLoc: {
    fontSize: 12.5,
    color: Colors.light.textSecondary,
    flexShrink: 1,
  },
  simpleItemActionBtn: {
    width: 30,
    height: 30,
    borderRadius: BorderRadius.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.section,
    gap: Spacing.xs,
    backgroundColor: Colors.light.card,
    borderRadius: BorderRadius.default,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.light.outlineVariant + '40',
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.light.turquoiseSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.light.text,
  },
  emptySubtitle: {
    fontSize: 13,
    color: Colors.light.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  categoryGridScroll: {
    paddingVertical: Spacing.sm,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  gridCatPill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.light.backgroundElement,
    borderWidth: 1,
    borderColor: Colors.light.outlineVariant + '60',
  },
  gridCatPillSelected: {
    backgroundColor: Colors.light.primary,
    borderColor: Colors.light.primary,
  },
  gridCatPillAdd: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.light.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: Colors.light.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },
  gridCatText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.light.text,
  },
  gridCatTextSelected: {
    color: Colors.light.onPrimary,
  },
  addCategoryBox: {
    backgroundColor: Colors.light.turquoiseSoft,
    padding: Spacing.md,
    borderRadius: BorderRadius.default,
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  addCategoryTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.light.primary,
  },
  addCategoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  addCategoryInput: {
    flex: 1,
    backgroundColor: Colors.light.card,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm - 2,
    borderRadius: BorderRadius.sm,
    fontSize: 14,
    color: Colors.light.text,
  },
  addCategorySubmitBtn: {
    width: 38,
    height: 38,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.light.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
