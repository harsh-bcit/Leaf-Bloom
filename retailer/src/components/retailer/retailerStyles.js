import { StyleSheet } from 'react-native';
import { colors, font, fontDisplay, shadow, MAX_W } from '../../theme';

export const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.page },

  // header
  header: { backgroundColor: colors.forest800, width: '100%', zIndex: 10, boxShadow: '0 2px 12px rgba(7,47,0,0.25)' },
  headerInner: {
    width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 10,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1, minWidth: 0 },
  logoBadge: {
    width: 44, height: 44, borderRadius: 12, backgroundColor: colors.cream,
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  logo: { width: 40, height: 40 },
  brandName: { color: '#fff', fontSize: 21, fontWeight: '800', letterSpacing: -0.3, fontFamily: font.family },
  brandSub: { color: colors.mintOnDark, fontSize: 10, fontWeight: '700', letterSpacing: 1.6, fontFamily: font.family },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },

  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 24, borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)',
  },
  logoutText: { color: '#fff', fontSize: 12, fontWeight: '700', fontFamily: font.family },
  white: { color: '#FFFFFF', fontWeight: '700', fontFamily: font.family },

  // hero
  hero: { position: 'relative', width: '100%' },
  heroInner: {
    width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 16,
    paddingTop: 40, paddingBottom: 34, alignItems: 'center',
  },
  eyebrow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', paddingHorizontal: 14, paddingVertical: 6,
  },
  eyebrowDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.lime },
  trustRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginBottom: 16 },
  trustChip: { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' },
  trustText: { color: colors.mintOnDark, fontSize: 11.5, fontWeight: '700', fontFamily: font.family },
  eyebrowText: { color: colors.mintOnDark, fontSize: 11, fontWeight: '800', letterSpacing: 1.4, fontFamily: font.family },
  heroTitle: {
    color: '#fff', fontSize: 46, fontWeight: '600', letterSpacing: -1.1, marginTop: 16,
    textAlign: 'center', fontFamily: fontDisplay.family,
  },
  
  searchBox: {
    width: '100%', maxWidth: 640, flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#fff', borderRadius: 40, paddingHorizontal: 20, paddingVertical: 4,
    boxShadow: shadow.search,
  },
  searchInput: {
    flex: 1, paddingVertical: 14, color: colors.ink, fontSize: 15, fontFamily: font.family,
    outlineStyle: 'none',
  },

  container: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', padding: 16, gap: 18 },

  // filters
  filterHeading: {
    color: colors.faint, fontSize: 10.5, fontWeight: '800', letterSpacing: 1.5, marginBottom: 8, fontFamily: font.family,
  },
  chipScroll: { gap: 8, paddingRight: 16 },
  filter: {
    paddingHorizontal: 16, paddingVertical: 9, borderRadius: 22, backgroundColor: colors.card,
    borderWidth: 1, borderColor: colors.line,
  },
  filterAlt: { backgroundColor: colors.cream },
  filterActive: { backgroundColor: colors.forest800, borderColor: colors.forest800 },
  filterActiveAlt: { backgroundColor: colors.orangeDeep, borderColor: colors.orangeDeep },
  filterText: { color: colors.forest800, fontWeight: '700', fontSize: 12.5, fontFamily: font.family },

  toggle: {
    flexDirection: 'row', backgroundColor: colors.card, borderRadius: 20, padding: 3,
    borderWidth: 1, borderColor: colors.line,
  },
  toggleBtn: { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 17 },
  toggleOn: { backgroundColor: colors.forest800 },
  toggleText: { color: colors.forest800, fontWeight: '700', fontSize: 12, fontFamily: font.family },

  sectionTitle: { color: colors.ink, fontSize: 22, fontWeight: '800', letterSpacing: -0.4, fontFamily: font.family },
  pageTitle: { color: colors.forest800, fontSize: 34, fontWeight: '600', letterSpacing: -0.6, fontFamily: fontDisplay.family },

  // products
  productGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'stretch' },
  product: {
    justifyContent: 'space-between',
    backgroundColor: colors.card, borderRadius: 22, borderWidth: 1, borderColor: colors.line,
    padding: 10, gap: 8, boxShadow: shadow.card,
  },
  productInCart: { borderColor: colors.green500, boxShadow: shadow.lift },
  listProduct: { flexDirection: 'row', alignItems: 'stretch', justifyContent: 'flex-start' },
  productImage: { borderRadius: 16, height: 150, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  listImage: { width: 120, height: 130 },
  productEmoji: { fontSize: 62 },
  trendSlot: { position: 'absolute', top: 8, right: 8 },
  trend: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 10 },
  trendText: { fontSize: 10, fontWeight: '800', fontFamily: font.family },
  todayBadge: {
    position: 'absolute', top: 8, left: 8, flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(255,255,255,0.85)', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 10,
  },
  todayDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.green400 },
  todayText: { color: colors.forest800, fontSize: 9, fontWeight: '800', letterSpacing: 0.8, fontFamily: font.family },
  productInfo: { flex: 1, minWidth: 0, gap: 4, paddingHorizontal: 4, paddingBottom: 4 },
  productBottom: { marginTop: 'auto', paddingTop: 6, gap: 2 },
  categoryLabel: {
    color: colors.green600, backgroundColor: colors.mintSoft, alignSelf: 'flex-start', paddingHorizontal: 8,
    paddingVertical: 3, borderRadius: 10, fontWeight: '800', fontSize: 9.5, letterSpacing: 0.8, fontFamily: font.family,
  },
  productName: { color: colors.ink, fontSize: 17, fontWeight: '800', letterSpacing: -0.2, fontFamily: font.family },
  marketTag: { color: colors.orangeDeep, fontWeight: '700', fontSize: 11.5, fontFamily: font.family },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 4, marginBottom: 4 },
  productPrice: { color: colors.forest800, fontSize: 24, fontWeight: '800', letterSpacing: -0.5, fontFamily: font.family },
  perKg: { color: colors.muted, fontSize: 12, fontWeight: '600', fontFamily: font.family },

  muted: { color: colors.muted, fontSize: 12, lineHeight: 18, fontFamily: font.family },
  strong: { color: colors.ink, fontWeight: '800', fontFamily: font.family },

  // buttons
  action: {
    backgroundColor: colors.forest800, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, alignItems: 'center',
  },
  actionLarge: { paddingVertical: 16, borderRadius: 14 },
  actionHover: { backgroundColor: colors.forest700 },
  actionSecondary: { backgroundColor: colors.mintSoft, borderWidth: 1, borderColor: colors.green500 },
  actionSecondaryHover: { backgroundColor: colors.mint },
  actionText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13, letterSpacing: 0.4, fontFamily: font.family },
  disabled: { opacity: 0.45 },

  quantity: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: colors.forest800, borderRadius: 12, minHeight: 42,
  },
  qtyButton: { minWidth: 40, paddingHorizontal: 10, paddingVertical: 9, alignItems: 'center' },
  qtyText: { color: '#FFFFFF', fontSize: 20, fontWeight: '800' },
  qtyValue: { color: '#FFFFFF', fontSize: 13, fontWeight: '800', fontFamily: font.family },

  // panels / cart
  panel: {
    backgroundColor: colors.card, borderRadius: 20, borderWidth: 1, borderColor: colors.line,
    padding: 18, gap: 12, boxShadow: shadow.card,
  },
  reviewPanel: { borderColor: colors.green500, backgroundColor: colors.mintSoft },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 },
  divider: { height: 1, backgroundColor: colors.line },
  totalLabel: { color: colors.ink, fontWeight: '800', fontSize: 16, fontFamily: font.family },
  back: { color: colors.forest800, fontWeight: '700', fontFamily: font.family },
  cartRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  cartEmojiBox: {
    width: 64, height: 64, borderRadius: 16, backgroundColor: colors.mintSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  cartEmoji: { fontSize: 34 },
  cartName: { color: colors.ink, fontSize: 16, fontWeight: '800', fontFamily: font.family },
  lineTotal: { color: colors.forest800, fontSize: 17, fontWeight: '800', fontFamily: font.family },
  lineFooter: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10,
    borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12,
  },
  remove: { color: colors.pinkDeep, fontWeight: '700', fontFamily: font.family },

  // steps
  steps: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepDot: {
    width: 26, height: 26, borderRadius: 13, backgroundColor: colors.card, borderWidth: 1.5,
    borderColor: colors.line, alignItems: 'center', justifyContent: 'center',
  },
  stepDotOn: { backgroundColor: colors.forest800, borderColor: colors.forest800 },
  stepNum: { color: colors.faint, fontSize: 12, fontWeight: '800', fontFamily: font.family },
  stepLabel: { color: colors.faint, fontSize: 12.5, fontWeight: '700', fontFamily: font.family },
  stepLine: { flex: 1, height: 2, borderRadius: 1, backgroundColor: colors.line, minWidth: 14 },

  // form
  formRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  formCol: { flex: 1, flexBasis: 220, minWidth: 0 },
  optional: { color: colors.faint, fontWeight: '600' },
  pinHint: { backgroundColor: colors.mintSoft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  pinHintText: { color: colors.forest700, fontSize: 12, lineHeight: 17, fontWeight: '600', fontFamily: font.family },
  pinStatus: { color: colors.green600, fontSize: 11.5, fontWeight: '600', marginTop: 6, fontFamily: font.family },
  dropdownAnchor: { position: 'relative', alignSelf: 'flex-start' },
  dropdownLayer: { zIndex: 2 },
  suggestBox: {
    position: 'absolute', top: '100%', left: 0, right: 0, maxHeight: 240,
    marginTop: 6, backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.line,
    boxShadow: shadow.card,
  },
  suggestItem: { paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  suggestText: { color: colors.ink, fontSize: 13, fontWeight: '600', fontFamily: font.family },
  fieldLabel: { color: colors.ink, fontWeight: '700', fontSize: 13, marginBottom: 6, fontFamily: font.family },
  input: {
    backgroundColor: colors.cream, borderWidth: 1, borderColor: colors.line, borderRadius: 12,
    padding: 13, color: colors.ink, fontSize: 14, fontFamily: font.family, outlineStyle: 'none',
  },
  payment: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.mintSoft, borderRadius: 14,
    borderWidth: 1.5, borderColor: colors.green500, padding: 14,
  },
  radioOn: {
    width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.forest800,
    alignItems: 'center', justifyContent: 'center',
  },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.forest800 },
  nudge: { backgroundColor: colors.orangeSoft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  nudgeText: { color: colors.orangeDeep, fontSize: 12, fontWeight: '700', fontFamily: font.family },
  error: { color: colors.pinkDeep, fontWeight: '600', fontFamily: font.family },

  // floating cart bar
  bottom: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 12, alignItems: 'center' },
  bottomInner: {
    width: '100%', maxWidth: 720, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderRadius: 22, paddingHorizontal: 20, paddingVertical: 12, boxShadow: '0 10px 30px rgba(7,47,0,0.35)',
  },
  bottomSmall: { color: colors.mintOnDark, fontSize: 12, fontWeight: '600', fontFamily: font.family },
  bottomPrice: { color: '#FFFFFF', fontSize: 22, fontWeight: '800', letterSpacing: -0.4, fontFamily: font.family },
  cartAction: { backgroundColor: colors.cream, borderRadius: 14, paddingHorizontal: 20, paddingVertical: 12 },
  cartActionText: { color: colors.forest800, fontWeight: '800', fontSize: 14, fontFamily: font.family },
});
