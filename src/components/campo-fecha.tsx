import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Modal, Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CampoSeleccion } from '@/components/campo-seleccion';
import { formatearFecha } from '@/lib/texto';
import { crearEstilos, useColores, useTemaOscuro } from '@/theme';

type Props = {
  etiqueta: string;
  /** Fecha en formato AAAA-MM-DD, o vacío. */
  valor: string;
  onCambiar: (fecha: string) => void;
};

function aTexto(fecha: Date): string {
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

function aFecha(texto: string): Date {
  return texto ? new Date(`${texto}T12:00:00`) : new Date();
}

/** Campo de fecha: diálogo del sistema en Android, hoja con calendario en iOS. No admite fechas futuras. */
export function CampoFecha({ etiqueta, valor, onCambiar }: Props) {
  const styles = useEstilos();
  const colores = useColores();
  const oscuro = useTemaOscuro();
  const { bottom } = useSafeAreaInsets();
  const [abierto, setAbierto] = useState(false);
  const [borrador, setBorrador] = useState(() => aFecha(valor));

  const abrir = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: aFecha(valor),
        mode: 'date',
        maximumDate: new Date(),
        onValueChange: (_evento, fecha) => onCambiar(aTexto(fecha)),
      });
      return;
    }
    setBorrador(aFecha(valor));
    setAbierto(true);
  };

  return (
    <>
      <CampoSeleccion
        etiqueta={etiqueta}
        valor={valor ? formatearFecha(valor) : null}
        placeholder="Elegir fecha"
        icono="calendar-outline"
        onPress={abrir}
        onLimpiar={() => onCambiar('')}
      />

      {Platform.OS === 'ios' && (
        <Modal visible={abierto} transparent animationType="fade" onRequestClose={() => setAbierto(false)}>
          <Pressable style={styles.fondo} onPress={() => setAbierto(false)} accessibilityLabel="Cerrar" />
          <View style={[styles.hoja, { paddingBottom: bottom + 12 }]}>
            <View style={styles.barra}>
              <Pressable onPress={() => setAbierto(false)} hitSlop={10} accessibilityRole="button">
                <Text style={styles.cancelar}>Cancelar</Text>
              </Pressable>
              <Text style={styles.titulo}>{etiqueta}</Text>
              <Pressable
                onPress={() => {
                  onCambiar(aTexto(borrador));
                  setAbierto(false);
                }}
                hitSlop={10}
                accessibilityRole="button"
              >
                <Text style={styles.listo}>Listo</Text>
              </Pressable>
            </View>
            <DateTimePicker
              value={borrador}
              mode="date"
              display="inline"
              locale="es"
              maximumDate={new Date()}
              accentColor={colores.azul}
              themeVariant={oscuro ? 'dark' : 'light'}
              onValueChange={(_evento, fecha) => setBorrador(fecha)}
            />
          </View>
        </Modal>
      )}
    </>
  );
}

const useEstilos = crearEstilos((colores) => ({
  fondo: {
    flex: 1,
    backgroundColor: colores.velo,
  },
  hoja: {
    backgroundColor: colores.fondo,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 12,
  },
  barra: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 14,
  },
  titulo: {
    fontSize: 16,
    fontWeight: '600',
    color: colores.texto,
  },
  cancelar: {
    fontSize: 16,
    color: colores.textoSuave,
  },
  listo: {
    fontSize: 16,
    fontWeight: '600',
    color: colores.azul,
  },
}));
