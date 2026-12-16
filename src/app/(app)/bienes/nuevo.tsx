import { router } from 'expo-router';

import { FormularioBien } from '@/components/formulario-bien';

export default function NuevoBien() {
  return (
    <FormularioBien
      onGuardado={(id) => {
        router.back();
        router.push({ pathname: '/bienes/[id]', params: { id: String(id) } });
      }}
    />
  );
}
