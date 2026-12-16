import { Ionicons } from '@expo/vector-icons';

export const getCategoryIcon = (categoryNameOrSlug: string): keyof typeof Ionicons.glyphMap => {
  const normalized = (categoryNameOrSlug || '').toLowerCase().trim();

  if (normalized.includes('cle') || normalized.includes('clé')) return 'key-outline';
  if (normalized.includes('electr') || normalized.includes('électr') || normalized.includes('ordinateur') || normalized.includes('pc')) return 'hardware-chip-outline';
  if (normalized.includes('sac') || normalized.includes('bagage') || normalized.includes('valise')) return 'bag-handle-outline';
  if (normalized.includes('portefeuille') || normalized.includes('papier') || normalized.includes('carte')) return 'wallet-outline';
  if (normalized.includes('accessoire') || normalized.includes('montre') || normalized.includes('lunette')) return 'watch-outline';
  if (normalized.includes('vetement') || normalized.includes('vêtement') || normalized.includes('manteau') || normalized.includes('veste')) return 'shirt-outline';
  if (normalized.includes('anim') || normalized.includes('chien') || normalized.includes('chat')) return 'paw-outline';
  if (normalized.includes('bijou') || normalized.includes('bague') || normalized.includes('collier')) return 'diamond-outline';
  if (normalized.includes('docu') || normalized.includes('passeport') || normalized.includes('cni')) return 'document-text-outline';
  if (normalized.includes('tel') || normalized.includes('tél') || normalized.includes('phone') || normalized.includes('mobile')) return 'phone-portrait-outline';
  if (normalized.includes('velo') || normalized.includes('vélo') || normalized.includes('trottinette')) return 'bicycle-outline';
  if (normalized.includes('livre') || normalized.includes('cahier') || normalized.includes('roman')) return 'book-outline';
  if (normalized.includes('casque') || normalized.includes('ecouteur') || normalized.includes('écouteur')) return 'headset-outline';
  if (normalized.includes('doudou') || normalized.includes('peluche')) return 'heart-outline';
  if (normalized.includes('musique') || normalized.includes('guitare')) return 'musical-notes-outline';

  return 'cube-outline';
};
