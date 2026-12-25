/**
 * Türkçe etiketler. Başka bir dil eklemek için aynı yapıda yeni bir dosya
 * oluşturup ilgili yerlerde onu kullanmak yeterlidir.
 */
import type { PieceType } from '@/domain/chess/board';
import type { MotifKind } from '@/domain/motifs/motifs';
import type { ConceptKind } from '@/domain/concepts/concepts';
import type { CardKind, MoveClass, TimeClass, UserOutcome } from '@/domain/types';

export const PIECE_NAME: Record<PieceType, string> = {
  p: 'piyon',
  n: 'at',
  b: 'fil',
  r: 'kale',
  q: 'vezir',
  k: 'şah',
};

export const CLASS_LABEL: Record<MoveClass, string> = {
  brilliant: 'Parlak',
  great: 'Harika',
  book: 'Kitap hamlesi',
  best: 'En iyi hamle',
  excellent: 'Mükemmel',
  good: 'İyi',
  inaccuracy: 'Kusurlu',
  mistake: 'Hata',
  miss: 'Kaçırılan fırsat',
  blunder: 'Büyük hata',
};

export const MOTIF_LABEL: Record<MotifKind, string> = {
  checkmate: 'Mat',
  check: 'Şah',
  capture: 'Taş alma',
  fork: 'Çatal',
  pin: 'Açmaz',
  'discovered-attack': 'Açarak saldırı',
  promotion: 'Terfi',
  'hangs-piece': 'Taş asılı kalıyor',
  'attacks-hanging': 'Korumasız taşa saldırı',
  'weakens-king': 'Şah güvenliği zayıflıyor',
};

export const OUTCOME_LABEL: Record<UserOutcome, string> = {
  win: 'Galibiyet',
  loss: 'Yenilgi',
  draw: 'Beraberlik',
  unknown: 'Sonuç yok',
};

export const TIME_CLASS_LABEL: Record<TimeClass, string> = {
  bullet: 'Bullet',
  blitz: 'Blitz',
  rapid: 'Rapid',
  daily: 'Günlük',
  classical: 'Klasik',
  unknown: 'Diğer',
};

export const CARD_KIND_LABEL: Record<CardKind, string> = {
  opening: 'Açılış',
  mistake: 'Oyun hatası',
  'missed-tactic': 'Kaçan fırsat',
};

export const CONCEPT_LABEL: Record<ConceptKind, string> = {
  develops: 'Gelişim',
  castles: 'Rok',
  'loses-castling': 'Rok hakkı kaybı',
  'center-pawn': 'Merkez',
  'early-queen': 'Erken vezir',
  'moves-developed-piece': 'Aynı taşı tekrar oynamak',
  'doubled-pawns': 'Çift piyon',
  'isolated-pawn': 'İzole piyon',
  'passed-pawn': 'Geçer piyon',
  'rook-open-file': 'Açık hatta kale',
  'knight-rim': 'Kenardaki at',
  'trade-when-ahead': 'Öndeyken değişim',
  'trade-when-behind': 'Gerideyken değişim',
  'king-activity': 'Aktif şah',
  'activity-up': 'Taş aktivitesi artıyor',
  'activity-down': 'Pasifleşme',
};
