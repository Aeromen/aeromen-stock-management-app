import { Ionicons } from '@expo/vector-icons';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { Badge, Button, Card, Field, Row, Screen, SectionTitle, TopBar, buzz, buzzError, tap } from '@/components/ui';
import { MODULES, type Permission } from '@/lib/access';
import { useAccess, useAuth } from '@/lib/auth';
import { font, useColors } from '@/theme';

export default function EditRole() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { roles, users, saveRole, deleteRole } = useAuth();
  const { can } = useAccess();
  const existing = roles.find((r) => r.id === id);
  const isNew = !existing;
  const locked = !!existing?.system;

  const [name, setName] = useState(existing?.name ?? '');
  const [perms, setPerms] = useState<Permission[]>(existing?.permissions ?? ['stock.view']);
  const [error, setError] = useState('');

  if (!can('admin.users')) return <Redirect href="/home" />;

  const usedBy = existing ? users.filter((u) => u.roleId === existing.id).length : 0;
  const toggle = (p: Permission) => {
    if (locked) return;
    tap();
    setPerms((list) => (list.includes(p) ? list.filter((x) => x !== p) : [...list, p]));
  };

  function save() {
    const n = name.trim();
    const problem = !n ? 'Give the role a name' : roles.some((r) => r.name.toLowerCase() === n.toLowerCase() && r.id !== existing?.id) ? 'A role with this name already exists' : !perms.length ? 'Turn on at least one permission' : '';
    if (problem) {
      setError(problem);
      buzzError();
      return;
    }
    saveRole({ id: existing?.id ?? `r-${Date.now()}`, name: n, permissions: perms });
    buzz();
    router.back();
  }

  function remove() {
    if (usedBy) {
      Alert.alert('Role still in use', `${usedBy} ${usedBy === 1 ? 'person has' : 'people have'} this role. Give them another role first.`);
      return;
    }
    Alert.alert('Delete this role?', existing!.name, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteRole(existing!.id);
          buzz();
          router.back();
        },
      },
    ]);
  }

  return (
    <Screen header={<TopBar title={isNew ? 'New role' : existing.name} subtitle={locked ? 'Built-in role, always has every permission' : `Used by ${usedBy} ${usedBy === 1 ? 'person' : 'people'}`} />}>
      <Text style={[font.small, { color: c.muted, marginBottom: 8 }]}>Role name</Text>
      <Field icon="key-outline" value={name} onChangeText={setName} placeholder="e.g. Dispatch supervisor" editable={!locked} />

      {MODULES.map((m) => (
        <View key={m.id}>
          <SectionTitle title={m.live ? m.name : `${m.name} · coming soon`} />
          {m.permissions.length ? (
            <Card style={{ paddingVertical: 4 }}>
              {!m.live && (
                <Text style={[font.small, { color: c.muted, fontSize: 12, paddingTop: 10, paddingBottom: 4 }]}>
                  This module is not built yet. Access you give now starts working when it is added.
                </Text>
              )}
              {m.permissions.map((p, i) => {
                const on = perms.includes(p.id);
                return (
                  <Pressable key={p.id} onPress={() => toggle(p.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderTopWidth: i || !m.live ? 1 : 0, borderTopColor: c.border }}>
                    <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? c.primary : c.faint} />
                    <View style={{ flex: 1 }}>
                      <Text style={[font.body, { color: c.text }]}>{p.label}</Text>
                      <Text style={[font.small, { color: c.muted, fontSize: 12 }]}>{p.hint}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </Card>
          ) : (
            <Card style={{ paddingVertical: 14 }}>
              <Row style={{ gap: 12 }}>
                <Ionicons name={m.icon} size={20} color={c.faint} />
                <Text style={[font.small, { color: c.muted, flex: 1 }]}>Permissions appear here when this module is added.</Text>
                <Badge label="Coming soon" color={c.muted} />
              </Row>
            </Card>
          )}
        </View>
      ))}

      {error ? <Text style={[font.small, { color: c.red, marginTop: 16, textAlign: 'center' }]}>{error}</Text> : null}
      {!locked && <Button title={isNew ? 'Create role' : 'Save role'} icon="checkmark" style={{ marginTop: 20 }} onPress={save} />}
      {!isNew && !locked && <Button title="Delete role" icon="trash-outline" variant="danger" style={{ marginTop: 10 }} onPress={remove} />}
    </Screen>
  );
}
