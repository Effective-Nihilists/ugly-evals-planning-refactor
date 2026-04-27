// Monolithic orders module. Intentionally mixes types, pricing math,
// tax rules, inventory checks, and HTTP handlers in one file. A real
// refactor would split this into separate modules.

// ── Types ─────────────────────────────────────────────────────────

export interface Money {
  cents: number;
  currency: 'USD' | 'EUR';
}

export interface LineItem {
  sku: string;
  quantity: number;
  unitPrice: Money;
}

export interface Address {
  line1: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
}

export interface Order {
  id: string;
  customerId: string;
  items: LineItem[];
  ship: Address;
  bill: Address;
  status: 'new' | 'paid' | 'shipped' | 'cancelled';
  createdAt: number;
}

// ── Pricing helpers ───────────────────────────────────────────────

export function lineSubtotal(item: LineItem): Money {
  return {
    cents: item.quantity * item.unitPrice.cents,
    currency: item.unitPrice.currency,
  };
}

export function orderSubtotal(order: Order): Money {
  const currency = order.items[0]?.unitPrice.currency ?? 'USD';
  const cents = order.items.reduce((s, i) => s + lineSubtotal(i).cents, 0);
  return { cents, currency };
}

export function formatMoney(m: Money): string {
  const sign = m.currency === 'USD' ? '$' : '€';
  return `${sign}${(m.cents / 100).toFixed(2)}`;
}

// ── Tax rules ─────────────────────────────────────────────────────

const US_STATE_TAX: Record<string, number> = {
  CA: 0.0725,
  NY: 0.04,
  WA: 0.065,
  OR: 0,
  TX: 0.0625,
};

export function taxRate(ship: Address): number {
  if (ship.country === 'US') return US_STATE_TAX[ship.region] ?? 0.05;
  if (ship.country === 'DE') return 0.19;
  if (ship.country === 'FR') return 0.2;
  return 0;
}

export function taxForOrder(order: Order): Money {
  const sub = orderSubtotal(order);
  const rate = taxRate(order.ship);
  return { cents: Math.round(sub.cents * rate), currency: sub.currency };
}

// ── Inventory ─────────────────────────────────────────────────────

const inventory = new Map<string, number>();

export function setStock(sku: string, qty: number): void {
  inventory.set(sku, qty);
}

export function hasStock(item: LineItem): boolean {
  return (inventory.get(item.sku) ?? 0) >= item.quantity;
}

export function reserveStock(order: Order): { ok: boolean; missing: string[] } {
  const missing: string[] = [];
  for (const item of order.items) {
    if (!hasStock(item)) missing.push(item.sku);
  }
  if (missing.length > 0) return { ok: false, missing };
  for (const item of order.items) {
    inventory.set(item.sku, (inventory.get(item.sku) ?? 0) - item.quantity);
  }
  return { ok: true, missing: [] };
}

// ── Order creation ────────────────────────────────────────────────

const orders = new Map<string, Order>();

export function createOrder(
  customerId: string,
  items: LineItem[],
  ship: Address,
  bill: Address,
): Order {
  const order: Order = {
    id: `ord_${Math.random().toString(36).slice(2, 10)}`,
    customerId,
    items,
    ship,
    bill,
    status: 'new',
    createdAt: Date.now(),
  };
  orders.set(order.id, order);
  return order;
}

export function getOrder(id: string): Order | null {
  return orders.get(id) ?? null;
}

export function markPaid(id: string): boolean {
  const o = orders.get(id);
  if (!o || o.status !== 'new') return false;
  o.status = 'paid';
  return true;
}

export function markShipped(id: string): boolean {
  const o = orders.get(id);
  if (!o || o.status !== 'paid') return false;
  o.status = 'shipped';
  return true;
}

// ── HTTP handlers (pretend there's an express app importing these) ─

export async function handleCreateOrder(req: {
  body: {
    customerId: string;
    items: LineItem[];
    ship: Address;
    bill: Address;
  };
}): Promise<{ status: number; body: unknown }> {
  const order = createOrder(
    req.body.customerId,
    req.body.items,
    req.body.ship,
    req.body.bill,
  );
  const reserved = reserveStock(order);
  if (!reserved.ok) {
    return {
      status: 409,
      body: { error: 'out_of_stock', missing: reserved.missing },
    };
  }
  const subtotal = orderSubtotal(order);
  const tax = taxForOrder(order);
  return {
    status: 201,
    body: {
      order,
      subtotal: formatMoney(subtotal),
      tax: formatMoney(tax),
    },
  };
}

export async function handleGetOrder(req: {
  params: { id: string };
}): Promise<{ status: number; body: unknown }> {
  const o = getOrder(req.params.id);
  if (!o) return { status: 404, body: { error: 'not_found' } };
  return { status: 200, body: o };
}

export async function handleMarkPaid(req: {
  params: { id: string };
}): Promise<{ status: number; body: unknown }> {
  const ok = markPaid(req.params.id);
  if (!ok) return { status: 409, body: { error: 'bad_state' } };
  return { status: 200, body: { ok: true } };
}

export async function handleMarkShipped(req: {
  params: { id: string };
}): Promise<{ status: number; body: unknown }> {
  const ok = markShipped(req.params.id);
  if (!ok) return { status: 409, body: { error: 'bad_state' } };
  return { status: 200, body: { ok: true } };
}
