/**
 * Payload-First Security TDD Spec — Matrix Tech & Merch
 * Run against Firebase Local Emulator Suite (`@firebase/rules-unit-testing`) when available.
 */
export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Shadow field injection on /orders create', path: '/orders/MTM-AB12CD34', expect: 'DENY' },
  { id: 2, name: 'Pre-confirmed status bypass on /orders create', path: '/orders/MTM-AB12CD34', expect: 'DENY' },
  { id: 3, name: 'Unverified admin email spoof on /products create', path: '/products/test1', expect: 'DENY' },
  { id: 4, name: 'Non-admin write to /products', path: '/products/test1', expect: 'DENY' },
  { id: 5, name: 'Non-admin list scrape on /orders', path: '/orders', expect: 'DENY' },
  { id: 6, name: 'Non-admin get PII on /orders/MTM-AB12CD34', path: '/orders/MTM-AB12CD34', expect: 'DENY' },
  { id: 7, name: 'Non-admin list enumeration on /order_tracking', path: '/order_tracking', expect: 'DENY' },
  { id: 8, name: 'Orphaned payment proof without matching order', path: '/order_proofs/MTM-FAKE1234', expect: 'DENY' },
  { id: 9, name: 'Path ID poisoning on /products', path: '/products/' + 'a'.repeat(180), expect: 'DENY' },
  { id: 10, name: 'Client timestamp forgery on /orders create', path: '/orders/MTM-AB12CD34', expect: 'DENY' },
  { id: 11, name: 'Value poisoning on product price (negative/string)', path: '/products/p1', expect: 'DENY' },
  { id: 12, name: 'Self-assigned admin escalation on /admins', path: '/admins/attackerUid', expect: 'DENY' },
] as const;
