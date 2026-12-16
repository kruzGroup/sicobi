import { router, useLocalSearchParams } from 'expo-router';

import { FormularioBien } from '@/components/formulario-bien';

export default function NuevoBien() {
  // Al llegar desde el escáner, trae el código leído de la etiqueta.
  const { codigo } = useLocalSearchParams<{ codigo?: string }>();

  return (
    <FormularioBien
      codigoInicial={codigo}
      onGuardado={(id) => {
        router.back();
        router.push({ pathname: '/bienes/[id]', params: { id: String(id) } });
      }}
    />
  );
}
