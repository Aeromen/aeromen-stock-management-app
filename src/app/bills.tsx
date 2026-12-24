import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { CompanySwitch, CompanyTag } from '@/components/nav';
import { Card, Empty, Field, Row, Screen, TopBar } from '@/components/ui';
import { useCompany } from '@/lib/company';
import { useStore } from '@/lib/store';
import { font, inr, useColors } from '@/theme';

// Sale bills are made in Logic. The app reads them and shows whether they reached the party.
export default function Bills() {
  const c = useColors();
  const { inView } = useCompany();
  const { bills } = useStore();
  const [q, setQ] = useState('');
  const t = q.trim().toLowerCase();
  const list = bills.filter((b) => inView(b.company) && (!t || b.party.toLowerCase().includes(t) || b.number.toLowerCase().includes(t)));

  return (
    <Screen header={<TopBar title="Sale bill" subtitle="Made in Logic" right={<CompanySwitch />} />}>
      <Field icon="search" placeholder="Party name or bill no." value={q} onChangeText={setQ} />
      {list.length === 0 && <Empty icon="receipt-outline" title="No bills found" />}
      {list.map((b) => (
        <Card key={b.id} style={{ marginTop: 12 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Row style={{ gap: 8 }}>
              <Text style={[font.mono, { color: c.muted }]}>{b.number}</Text>
              <CompanyTag company={b.company} />
            </Row>
            <Text style={[font.small, { color: c.muted }]}>{b.date}</Text>
          </Row>
          <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.text, fontSize: 18, fontWeight: '700' }}>{b.party}</Text>
              <Text style={[font.small, { color: c.muted }]}>{b.city} · {b.pcs} pcs{b.slipNo ? ` · slip ${b.slipNo}` : ''}</Text>
            </View>
            <Text style={{ color: c.text, fontSize: 18, fontWeight: '700' }}>{inr(b.amount)}</Text>
          </Row>
          <Row style={{ gap: 16, marginTop: 12 }}>
            <Sent icon="logo-whatsapp" label="WhatsApp" ok={b.sent.whatsapp} />
            <Sent icon="mail" label="Email" ok={b.sent.email} />
          </Row>
        </Card>
      ))}
    </Screen>
  );
}

function Sent({ icon, label, ok }: { icon: 'logo-whatsapp' | 'mail'; label: string; ok: boolean }) {
  const c = useColors();
  return (
    <Row style={{ gap: 6 }}>
      <Ionicons name={icon} size={16} color={ok ? (icon === 'mail' ? c.amber : c.whatsapp) : c.faint} />
      <Text style={[font.small, { color: ok ? c.textSoft : c.faint }]}>{label} {ok ? 'sent' : 'not sent'}</Text>
    </Row>
  );
}
