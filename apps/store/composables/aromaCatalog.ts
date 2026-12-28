// Helpers compartidos para las "fichas de aroma" (perfiles olfativos).
// Mantienen la MISMA forma de datos que ya usa /catalog para que la
// experiencia sea consistente en toda la tienda.

import { parseNotes } from './useFragrance'

export const GALLERY_FAMILIES = {
  floral: { label: 'Floral', emoji: '🌸' },
  oriental: { label: 'Oriental', emoji: '✨' },
  amaderada: { label: 'Amaderada', emoji: '🪵' },
  citrica: { label: 'Cítrica', emoji: '🍋' },
}

// Tipos de inspiración (campo fragrance_profiles.inspiracion_tipo).
// Vocabulario cerrado; coincide con la migración 059 y con la vista
// "Por inspiración" de /aromas.
export const INSPIRATION_TYPES = {
  hotel: { label: 'Hoteles & Resorts', emoji: '🏨', badge: 'Hotel' },
  spa: { label: 'Spas & Bienestar', emoji: '🧖', badge: 'Spa' },
  destino: { label: 'Destinos', emoji: '🏝️', badge: 'Destino' },
  concepto: { label: 'Conceptos', emoji: '💭', badge: 'Concepto' },
}

// Orden canónico de presentación (se preserva aunque la BD devuelva otro).
export const INSPIRATION_ORDER = ['hotel', 'spa', 'destino', 'concepto']

export function inspirationLabel(key) {
  return INSPIRATION_TYPES[key]?.label || ''
}

export function inspirationEmoji(key) {
  return INSPIRATION_TYPES[key]?.emoji || '✨'
}

export function inspirationBadge(key) {
  return INSPIRATION_TYPES[key]?.badge || ''
}

// Etiqueta y emoji legibles para una clave de familia olfativa.
export function familyLabel(key) {
  return GALLERY_FAMILIES[key]?.label || 'Otras'
}

export function familyEmoji(key) {
  return GALLERY_FAMILIES[key]?.emoji || '🌸'
}

// Mapear un perfil aromático crudo (fragrance_profiles) a la forma de ficha.
export function mapAroma(p) {
  return {
    id: p.id,
    name: p.name,
    slug: p.slug || '',
    emoji: p.emoji || '🌸',
    family: p.olfactive_family || '',
    description: p.experience || p.subtitle || p.description || '',
    image: p.image_url,
    subtitle: p.subtitle || '',
    experience: p.experience || '',
    notes: p.notes || '',
    hotel_reference: p.inspiracion || '',
    inspirationType: p.inspiracion_tipo || '',
    category: p.slug || '',
    categoryLabel: p.name || 'Perfil',
    vibe: p.experience || p.subtitle || '',
    bestFor: p.notes || p.description || p.inspiracion || '',
    notesList: parseNotes(p.notes),
  }
}
