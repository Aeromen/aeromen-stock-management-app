import { useEffect, useMemo, useState } from 'react';

import { isOpenSlip } from '@/data/docs';
import { useAccess, useAuth } from '@/lib/auth';
import { isOverdue } from '@/lib/slip-plan';
import { LATE_MS, NO_SLIP_DAYS } from '@/lib/slip-rules';
import { useStore } from '@/lib/store';

/** Current time, refreshed every minute. */
export function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60e3);
    return () => clearInterval(t);
  }, []);
  return now;
}

/**
 * Everything waiting for the signed-in person, in both companies whatever the company switch shows,
 * so nothing is missed. Worked out from the slips, so an alert goes away by itself
 * once the work is done. Later the server sends the same alerts as phone notifications.
 */
export function useAlerts() {
  const { slips, orders, directOuts } = useStore();
  const { user } = useAuth();
  const { can } = useAccess();
  const now = useNow();
  return useMemo(() => {
    const me = user?.name.split(' ')[0] ?? '';
    const admin = can('slips.approve');
    const boss = admin || can('parties.manage');
    const waiting = slips.filter((s) => s.status === 'approval');
    const approve = admin ? waiting.filter((s) => !isOverdue(s.party, s.company)) : [];
    const overdue = admin ? waiting.filter((s) => isOverdue(s.party, s.company)) : [];
    // Orders the maker has not made any packing slip for.
    const noSlip = admin
      ? orders
          .filter((o) => now - o.at >= NO_SLIP_DAYS * 24 * 3600e3 && !slips.some((s) => s.status !== 'rejected' && s.from.some((f) => f.orderId === o.id)))
          .sort((a, b) => a.at - b.at)
      : [];
    const slipLate = slips.filter((s) => isOpenSlip(s) && now - s.confirmedAt > LATE_MS && (boss || s.assignedBy === me || s.assignedTo === me));
    const canBill = can('bills.send');
    const billLate = canBill ? slips.filter((s) => s.status === 'packed' && now - (s.packedAt ?? now) > LATE_MS) : [];
    const outLate = canBill ? directOuts.filter((d) => !d.billNo && now - d.at > LATE_MS) : [];
    const rejected = slips.filter((s) => s.status === 'rejected' && s.assignedBy === me && now - (s.decidedAt ?? 0) < 2 * LATE_MS);
    const toPick = slips.filter((s) => s.status === 'assigned' && s.assignedTo === me);
    const count = approve.length + overdue.length + noSlip.length + slipLate.length + billLate.length + outLate.length + rejected.length + toPick.length;
    return { approve, overdue, noSlip, slipLate, billLate, outLate, rejected, toPick, count };
  }, [slips, orders, directOuts, user, can, now]);
}
