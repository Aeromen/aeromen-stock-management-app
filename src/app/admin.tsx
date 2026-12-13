import { Ionicons } from '@expo/vector-icons';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Badge, Button, Card, Chip, Row, Screen, TopBar, tap } from '@/components/ui';
import { MODULES, initials } from '@/lib/access';
import { godownLabel, useAccess, useAuth } from '@/lib/auth';
import { font, useColors } from '@/theme';

export default function Admin() {
  const c = useColors();
  const { users, roles, user: me } = useAuth();
  const { can } = useAccess();
  const [tab, setTab] = useState<'users' | 'roles'>('users');
  if (!can('admin.users')) return <Redirect href="/home" />;

  const roleName = (id: string) => roles.find((r) => r.id === id)?.name ?? 'No role';

  return (
    <Screen header={<TopBar title="Users and roles" subtitle={`${users.filter((u) => u.active).length} active people · ${roles.length} roles`} />}>
      <Row style={{ gap: 8 }}>
        <Chip label="People" icon="people-outline" active={tab === 'users'} onPress={() => setTab('users')} />
        <Chip label="Roles" icon="key-outline" active={tab === 'roles'} onPress={() => setTab('roles')} />
      </Row>

      {tab === 'users' ? (
        <>
          <Button title="Add a person" icon="person-add-outline" style={{ marginTop: 18 }} onPress={() => router.push({ pathname: '/admin/user/[id]', params: { id: 'new' } })} />
          <Card style={{ marginTop: 14, paddingVertical: 4 }}>
            {users.map((u, i) => (
              <Pressable
                key={u.id}
                onPress={() => {
                  tap();
                  router.push({ pathname: '/admin/user/[id]', params: { id: u.id } });
                }}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.border, opacity: pressed ? 0.6 : u.active ? 1 : 0.55 })}>
                <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={[font.h3, { color: c.textSoft, fontSize: 14 }]}>{initials(u.name)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[font.body, { color: c.text }]} numberOfLines={1}>
                    {u.name}
                    {u.id === me?.id ? <Text style={{ color: c.muted }}> (you)</Text> : null}
                  </Text>
                  <Text style={[font.small, { color: c.muted, fontSize: 12, marginTop: 2 }]} numberOfLines={1}>
                    {roleName(u.roleId)} · {godownLabel(u)}
                  </Text>
                </View>
                {!u.active && <Badge label="Off" color={c.muted} />}
                <Ionicons name="chevron-forward" size={18} color={c.muted} />
              </Pressable>
            ))}
          </Card>
          <Text style={[font.small, { color: c.muted, marginTop: 12, lineHeight: 19 }]}>
            Each person gets one role, which says what they can do, and the godowns they can work in.
          </Text>
        </>
      ) : (
        <>
          <Button title="New role" icon="add" style={{ marginTop: 18 }} onPress={() => router.push({ pathname: '/admin/role/[id]', params: { id: 'new' } })} />
          <Card style={{ marginTop: 14, paddingVertical: 4 }}>
            {roles.map((r, i) => {
              const count = users.filter((u) => u.roleId === r.id).length;
              const mods = MODULES.filter((m) => m.permissions.some((p) => r.permissions.includes(p.id))).map((m) => m.name);
              return (
                <Pressable
                  key={r.id}
                  onPress={() => {
                    tap();
                    router.push({ pathname: '/admin/role/[id]', params: { id: r.id } });
                  }}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.border, opacity: pressed ? 0.6 : 1 })}>
                  <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: r.system ? c.primarySoft : c.indigoSoft, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={r.system ? 'shield-checkmark-outline' : 'key-outline'} size={18} color={r.system ? c.primary : c.indigo} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[font.body, { color: c.text }]}>{r.name}</Text>
                    <Text style={[font.small, { color: c.muted, fontSize: 12, marginTop: 2 }]} numberOfLines={1}>
                      {r.permissions.length} permissions · {mods.join(', ') || 'Nothing yet'}
                    </Text>
                  </View>
                  <Badge label={`${count} ${count === 1 ? 'person' : 'people'}`} color={c.teal} />
                  <Ionicons name="chevron-forward" size={18} color={c.muted} />
                </Pressable>
              );
            })}
          </Card>
        </>
      )}
    </Screen>
  );
}
