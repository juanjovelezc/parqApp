import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import * as Clipboard from 'expo-clipboard';
import { Card } from '@/components/Card';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { useMembership } from '@/contexts/MembershipContext';
import { colors, fontSize, radius, spacing } from '@/theme/colors';

interface Member {
  user_id: string;
  role: 'admin' | 'operator';
  email: string;
  full_name: string;
}

export default function TeamScreen({ navigation }: any) {
  const { user } = useAuth();
  const { membership } = useMembership();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState(genPassword());
  const [submitting, setSubmitting] = useState(false);
  const [createdInfo, setCreatedInfo] = useState<{ email: string; password: string } | null>(null);

  const lot = membership?.parkingLot;

  const load = useCallback(async () => {
    if (!lot) return;
    setLoading(true);
    const { data } = await supabase
      .from('parking_lot_members')
      .select('user_id, role, profiles ( email, full_name )')
      .eq('parking_lot_id', lot.id)
      .order('created_at');
    setMembers(
      ((data as any[]) ?? []).map((m) => ({
        user_id: m.user_id,
        role: m.role,
        email: m.profiles?.email ?? '',
        full_name: m.profiles?.full_name ?? '',
      })),
    );
    setLoading(false);
  }, [lot]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const submit = async () => {
    if (!lot) return;
    if (password.length < 8) return Alert.alert('Contraseña muy corta', 'Mínimo 8 caracteres');
    setSubmitting(true);
    const { data, error } = await supabase.functions.invoke('create-operator', {
      body: { parkingLotId: lot.id, email: email.trim().toLowerCase(), password, fullName: fullName.trim() },
    });
    setSubmitting(false);
    if (error || !data?.ok) {
      return Alert.alert('Error', error?.message ?? data?.error ?? 'No se pudo crear');
    }
    setCreatedInfo({ email: email.trim().toLowerCase(), password });
    setModalOpen(false);
    setFullName(''); setEmail(''); setPassword(genPassword());
    load();
  };

  const remove = async (m: Member) => {
    if (!lot) return;
    if (m.user_id === user?.id) return;
    Alert.alert('Eliminar operador', `¿Eliminar a ${m.full_name || m.email}? Perderá el acceso.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          const { data, error } = await supabase.functions.invoke('delete-operator', {
            body: { parkingLotId: lot.id, userId: m.user_id },
          });
          if (error || !data?.ok) {
            return Alert.alert('Error', error?.message ?? data?.error ?? 'No se pudo eliminar');
          }
          load();
        },
      },
    ]);
  };

  if (!lot) return null;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.back}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Equipo</Text>
        <View style={{ width: 24 }} />
      </View>

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: spacing.md, gap: spacing.sm, paddingBottom: 140 }}>
          {createdInfo ? (
            <Card style={{ borderColor: colors.success, gap: 6 }}>
              <Text style={{ color: colors.success, fontWeight: '700' }}>
                ✅ Operador creado
              </Text>
              <Text style={{ color: colors.textPrimary }}>
                Correo: <Text style={{ fontWeight: '700' }}>{createdInfo.email}</Text>
              </Text>
              <Text style={{ color: colors.textPrimary }}>
                Contraseña: <Text style={{ fontWeight: '700' }}>{createdInfo.password}</Text>
              </Text>
              <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
                <TouchableOpacity
                  onPress={async () => {
                    await Clipboard.setStringAsync(`Correo: ${createdInfo.email}\nContraseña: ${createdInfo.password}`);
                    Alert.alert('Copiado', 'Credenciales copiadas');
                  }}
                  style={styles.linkBtn}
                >
                  <Text style={styles.linkBtnText}>Copiar</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setCreatedInfo(null)} style={styles.linkBtn}>
                  <Text style={styles.linkBtnText}>Cerrar</Text>
                </TouchableOpacity>
              </View>
            </Card>
          ) : null}

          <Text style={styles.sectionLabel}>
            {members.length} {members.length === 1 ? 'persona' : 'personas'}
          </Text>

          {members.map((m) => (
            <Card key={m.user_id}>
              <View style={styles.memberRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.memberName} numberOfLines={1}>
                    {m.full_name || m.email}
                  </Text>
                  <Text style={styles.memberEmail} numberOfLines={1}>{m.email}</Text>
                </View>
                <View
                  style={[
                    styles.roleBadge,
                    m.role === 'admin'
                      ? { backgroundColor: colors.primary + '33' }
                      : { backgroundColor: colors.bgInput },
                  ]}
                >
                  <Text
                    style={{
                      color: m.role === 'admin' ? colors.primaryLight : colors.textSecondary,
                      fontSize: 10,
                      fontWeight: '800',
                      letterSpacing: 1,
                    }}
                  >
                    {m.role === 'admin' ? 'ADMIN' : 'OPERADOR'}
                  </Text>
                </View>
                {m.role === 'operator' && m.user_id !== user?.id ? (
                  <TouchableOpacity onPress={() => remove(m)} style={styles.delBtn}>
                    <Text style={{ color: colors.danger, fontWeight: '700' }}>✕</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </Card>
          ))}
        </ScrollView>
      )}

      <View style={styles.fabWrap}>
        <Button title="+ Crear operador" onPress={() => setModalOpen(true)} />
      </View>

      <Modal visible={modalOpen} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBg}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Crear operador</Text>
            <Text style={styles.modalSub}>
              Tendrá acceso solo para registrar entradas y salidas.
            </Text>
            <View style={{ gap: spacing.md, marginTop: spacing.md }}>
              <Input label="Nombre completo" value={fullName} onChangeText={setFullName} />
              <Input
                label="Correo"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
              />
              <Input
                label="Contraseña temporal"
                value={password}
                onChangeText={setPassword}
                hint="Comparte esta contraseña con el operador."
                rightIcon={
                  <TouchableOpacity onPress={() => setPassword(genPassword())}>
                    <Text style={{ color: colors.primary, fontWeight: '700' }}>⟳</Text>
                  </TouchableOpacity>
                }
              />
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <Button
                  title="Cancelar"
                  variant="ghost"
                  onPress={() => setModalOpen(false)}
                  style={{ flex: 1 }}
                />
                <Button title="Crear" onPress={submit} loading={submitting} style={{ flex: 1 }} />
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

function genPassword() {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let s = '';
  for (let i = 0; i < 12; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.lg,
  },
  back: { color: colors.textPrimary, fontSize: 28 },
  title: { color: colors.textPrimary, fontSize: fontSize.xl, fontWeight: '700' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  sectionLabel: { color: colors.textMuted, fontSize: fontSize.xs, marginTop: spacing.sm },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  memberName: { color: colors.textPrimary, fontWeight: '600' },
  memberEmail: { color: colors.textSecondary, fontSize: fontSize.xs },
  roleBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.full },
  delBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.full,
    backgroundColor: colors.danger + '22',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabWrap: {
    position: 'absolute',
    bottom: spacing.xl,
    left: spacing.lg,
    right: spacing.lg,
  },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  modalContent: {
    backgroundColor: colors.bgElevated,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  modalTitle: { color: colors.textPrimary, fontSize: fontSize.xl, fontWeight: '700' },
  modalSub: { color: colors.textSecondary, marginTop: 4, fontSize: fontSize.sm },
  linkBtn: { paddingVertical: 6, paddingHorizontal: 12, backgroundColor: colors.bgInput, borderRadius: radius.md },
  linkBtnText: { color: colors.textPrimary, fontWeight: '600' },
});
