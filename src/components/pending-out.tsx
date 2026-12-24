import { useState } from 'react';
import { Text, View } from 'react-native';

import { CompanyTag } from '@/components/nav';
import { Badge, buzz, Button, Card, Field, Row } from '@/components/ui';
import { outReasons } from '@/data/docs';
import { useAccess } from '@/lib/auth';
import { timeAgo, useStore } from '@/lib/store';
import { font, useColors } from '@/theme';

/** A stock-out waiting for its bill. The office can type the Logic bill number to close it. */
export function PendingOut({ id, showCompany }: { id: string; showCompany?: boolean }) {
  const c = useColors();
  const { can } = useAccess();
  const { directOuts, setDirectOutBill } = useStore();
  const d = directOuts.find((x) => x.id === id)!;
  const [bill, setBill] = useState('');
  const pcs = d.items.reduce((a, b) => a + b.qty, 0);
  const [now] = useState(() => Date.now());
  const late = now - d.at > 24 * 3600e3;
  return (
    <Card style={{ marginBottom: 10, borderColor: late ? c.red + '55' : c.border }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row style={{ gap: 8 }}>
          <Text style={[font.mono, { color: c.muted }]}>{d.number}</Text>
          <CompanyTag company={d.company} always={showCompany} />
        </Row>
        <Badge label={late ? 'Bill late' : 'Bill pending'} color={late ? c.red : c.amber} />
      </Row>
      <Text style={{ color: c.text, fontSize: 17, fontWeight: '700', marginTop: 6 }}>{d.party}</Text>
      <Text style={[font.small, { color: c.muted }]}>
        {pcs} pcs · {outReasons.find((r) => r.id === d.reason)?.label} · {d.by} · {timeAgo(d.at)}
      </Text>
      {can('bills.send') && (
        <Row style={{ gap: 8, marginTop: 10 }}>
          <View style={{ flex: 1 }}>
            <Field placeholder="Logic bill no." value={bill} onChangeText={setBill} autoCapitalize="characters" />
          </View>
          <Button
            title="Save"
            disabled={!bill.trim()}
            style={{ paddingHorizontal: 18 }}
            onPress={() => {
              setDirectOutBill(d.id, bill.trim());
              buzz();
            }}
          />
        </Row>
      )}
    </Card>
  );
}
