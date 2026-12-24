import type { SlipStatus } from '@/data/docs';
import type { OrderStatus } from '@/data/mock';
import type { Palette } from '@/theme';

export function statusColor(c: Palette): Record<OrderStatus, string> {
  return { new: c.indigo, picking: c.amber, packed: c.teal, billed: c.green };
}

export function slipColor(c: Palette): Record<SlipStatus, string> {
  return { approval: c.primary, rejected: c.red, assigned: c.indigo, picking: c.amber, packed: c.teal, billed: c.green };
}
