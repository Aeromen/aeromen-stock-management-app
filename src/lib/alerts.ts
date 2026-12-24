import { useEffect, useMemo, useState } from 'react';

import { isOpenSlip } from '@/data/docs';
import { useAccess, useAuth } from '@/lib/auth';
import { isOverdue } from '@/lib/slip-plan';
import { LATE_MS } from '@/lib/slip-rules';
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
  const { slips, directOuts } = useStore();
  const { user } = useAuth();
  const { can, canAny } = useAccess();
  const now = useNow();
  return useMemo(() => {
    const me = user?.name.split(' ')[0] ?? '';
    const boss = can('slips.approve');
    const waiting = slips.filter((s) => s.status === 'approval');
    const approve = boss ? waiting.filter((s) => !isOverdue(s.party, s.company)) : [];
    // Managers see these too, but only the admin can approve them.
    const overdue = boss ? waiting.filter((s) => isOverdue(s.party, s.company)) : [];
    const slipLate = slips.filter((s) => isOpenSlip(s) && now - s.confirmedAt > LATE_MS && (boss || s.assignedBy === me || s.assignedTo === me));
    const canBill = canAny('slips.approve', 'bills.send');
    const billLate = canBill ? slips.filter((s) => s.status === 'packed' && now - (s.packedAt ?? now) > LATE_MS) : [];
    const outLate = canBill ? directOuts.filter((d) => !d.billNo && now - d.at > LATE_MS) : [];
    const rejected = slips.filter((s) => s.status === 'rejected' && s.assignedBy === me && now - (s.decidedAt ?? 0) < 2 * LATE_MS);
    const toPick = slips.filter((s) => s.status === 'assigned' && s.assignedTo === me);
    const count = approve.length + (can('slips.approve120') ? overdue.length : 0) + slipLate.length + billLate.length + outLate.length + rejected.length + toPick.length;
    return { approve, overdue, slipLate, billLate, outLate, rejected, toPick, count };
  }, [slips, directOuts, user, can, canAny, now]);
}
