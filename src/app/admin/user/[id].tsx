import { Ionicons } from '@expo/vector-icons';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Switch, Text, View } from 'react-native';

import { Button, Card, Field, Row, Screen, SectionTitle, TopBar, buzz, buzzError, tap } from '@/components/ui';
import { warehouses } from '@/data/mock';
import { MODULES, type AppUser } from '@/lib/access';
import { useAccess, useAuth } from '@/lib/auth';
import { font, useColors } from '@/theme';

export default function EditUser() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { users, roles, user: me, saveUser, deleteUser } = useAuth();
  const { can } = useAccess();
  const existing = users.find((u) => u.id === id);
  const isNew = !existing;
  const isMe = existing?.id === me?.id;

  const [name, setName] = useState(existing?.name ?? '');
  const [email, setEmail] = useState(existing?.email ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [password, setPassword] = useState('');
  const [roleId, setRoleId] = useState(existing?.roleId ?? roles.find((r) => !r.system)?.id ?? roles[0]!.id);
  const [godowns, setGodowns] = useState<'all' | string[]>(existing?.godowns ?? []);
  const [active, setActive] = useState(existing?.active ?? true);
  const [error, setError] = useState('');

  if (!can('admin.users')) return <Redirect href="/home" />;

  const role = roles.find((r) => r.id === roleId);
  const toggleGodown = (gid: string) => {
    tap();
    const list = godowns === 'all' ? [] : godowns;
    setGodowns(list.includes(gid) ? list.filter((g) => g !== gid) : [...list, gid]);
  };

  function save() {
    const mail = email.trim().toLowerCase();
    const problem = !name.trim()
      ? 'Enter a name'
      : !/^\S+@\S+\.\S+$/.test(mail)
        ? 'Enter a valid email'
        : users.some((u) => u.email.toLowerCase() === mail && u.id !== existing?.id)
          ? 'Someone already uses this email'
          : isNew && password.length < 6
            ? 'Set a password of at least 6 characters'
            : !isNew && password && password.length < 6
              ? 'The new password needs at least 6 characters'
              : godowns !== 'all' && godowns.length === 0
                ? 'Pick at least one godown'
                : '';
    if (problem) {
      setError(problem);
      buzzError();
      return;
    }
    const u: AppUser = {
      id: existing?.id ?? `u-${Date.now()}`,
      name: name.trim(),
      email: mail,
      phone: phone.trim() || undefined,
      password: password || existing!.password,
      roleId,
      godowns,
      active: isMe ? true : active,
    };
    saveUser(u);
    buzz();
    router.back();
  }

  function remove() {
    Alert.alert('Remove this person?', `${existing!.name} will no longer be able to sign in. Their past work stays in the history.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          deleteUser(existing!.id);
          buzz();
          router.back();
        },
      },
    ]);
  }

  return (
    <Screen header={<TopBar title={isNew ? 'Add a person' : existing.name} subtitle={isNew ? 'They sign in with this email and password' : existing.email} />}>
      <Text style={[font.small, { color: c.muted, marginBottom: 8 }]}>Name</Text>
      <Field icon="person-outline" value={name} onChangeText={setName} placeholder="Full name" autoCapitalize="words" />
      <Text style={[font.small, { color: c.muted, marginBottom: 8, marginTop: 14 }]}>Email (used to sign in)</Text>
      <Field icon="mail-outline" value={email} onChangeText={setEmail} placeholder="name@aeromen.in" autoCapitalize="none" keyboardType="email-address" />
      <Text style={[font.small, { color: c.muted, marginBottom: 8, marginTop: 14 }]}>Phone (optional)</Text>
      <Field icon="call-outline" value={phone} onChangeText={setPhone} placeholder="98xxx xxxxx" keyboardType="phone-pad" />
      <Text style={[font.small, { color: c.muted, marginBottom: 8, marginTop: 14 }]}>{isNew ? 'Password' : 'New password (leave empty to keep)'}</Text>
      <Field icon="lock-closed-outline" value={password} onChangeText={setPassword} placeholder={isNew ? 'At least 6 characters' : '••••••'} secureTextEntry autoCapitalize="none" />

      <SectionTitle title="Role" action="Edit roles" onAction={() => router.push({ pathname: '/admin/role/[id]', params: { id: roleId } })} />
      <Card style={{ paddingVertical: 4 }}>
        {roles.map((r, i) => {
          const on = r.id === roleId;
          const locked = isMe && r.id !== roleId; // you cannot change your own role
          return (
            <Pressable
              key={r.id}
              disabled={locked}
              onPress={() => {
                tap();
                setRoleId(r.id);
              }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.border, opacity: locked ? 0.4 : 1 }}>
              <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? c.primary : c.faint} />
              <View style={{ flex: 1 }}>
                <Text style={[font.body, { color: c.text }]}>{r.name}</Text>
                <Text style={[font.small, { color: c.muted, fontSize: 12 }]} numberOfLines={1}>
                  {r.permissions.length} permissions
                </Text>
              </View>
            </Pressable>
          );
        })}
      </Card>
      {role && (
        <View style={{ marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {MODULES.flatMap((m) => m.permissions)
            .filter((p) => role.permissions.includes(p.id))
            .map((p) => (
              <View key={p.id} style={{ backgroundColor: c.surface2, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 }}>
                <Text style={[font.tiny, { color: c.textSoft }]}>{p.label}</Text>
              </View>
            ))}
        </View>
      )}

      <SectionTitle title="Godowns" />
      <Card style={{ paddingVertical: 4 }}>
        <Row style={{ paddingVertical: 10, gap: 12 }}>
          <Ionicons name="business-outline" size={20} color={c.teal} />
          <Text style={[font.body, { color: c.text, flex: 1 }]}>All godowns, including new ones</Text>
          <Switch
            value={godowns === 'all'}
            disabled={isMe}
            onValueChange={(v) => setGodowns(v ? 'all' : [])}
            trackColor={{ true: c.primary, false: c.surface3 }}
            thumbColor="#fff"
          />
        </Row>
        {godowns !== 'all' &&
          warehouses.map((w) => {
            const on = godowns.includes(w.id);
            return (
              <Pressable key={w.id} onPress={() => toggleGodown(w.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: c.border }}>
                <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? c.primary : c.faint} />
                <Text style={[font.body, { color: c.text, flex: 1 }]}>{w.name}</Text>
                <Text style={[font.small, { color: c.muted }]}>{w.racks.length * w.cols} racks</Text>
              </Pressable>
            );
          })}
      </Card>

      {!isNew && !isMe && (
        <>
          <SectionTitle title="Account" />
          <Card style={{ paddingVertical: 4 }}>
            <Row style={{ paddingVertical: 10, gap: 12 }}>
              <Ionicons name="power-outline" size={20} color={active ? c.green : c.muted} />
              <View style={{ flex: 1 }}>
                <Text style={[font.body, { color: c.text }]}>Can sign in</Text>
                <Text style={[font.small, { color: c.muted, fontSize: 12 }]}>Switch off when someone leaves or is on long leave</Text>
              </View>
              <Switch value={active} onValueChange={setActive} trackColor={{ true: c.primary, false: c.surface3 }} thumbColor="#fff" />
            </Row>
          </Card>
        </>
      )}

      {error ? <Text style={[font.small, { color: c.red, marginTop: 16, textAlign: 'center' }]}>{error}</Text> : null}
      <Button title={isNew ? 'Add person' : 'Save changes'} icon="checkmark" style={{ marginTop: 20 }} onPress={save} />
      {!isNew && !isMe && <Button title="Remove person" icon="trash-outline" variant="danger" style={{ marginTop: 10 }} onPress={remove} />}
    </Screen>
  );
}
