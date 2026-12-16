import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * Indica si el usuario activó "Reducir movimiento" en su celular.
 */
export function useReducirMovimiento(): boolean {
  const [reducir, setReducir] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReducir);
    const suscripcion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducir);

    return () => suscripcion.remove();
  }, []);

  return reducir;
}
