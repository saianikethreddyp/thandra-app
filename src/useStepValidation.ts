import { useCallback, useRef, useState } from 'react';
import { LayoutChangeEvent, ScrollViewInstance } from 'react-native';
import { BookingForm, Errors } from './booking';

// Shows a field's error once the user has left the field, or after they tap Continue.
// On a failed Continue it scrolls to the first field with an error.
export function useStepValidation(form: BookingForm, validate: (f: BookingForm) => Errors, order: (keyof BookingForm)[]) {
  const [touched, setTouched] = useState<Partial<Record<keyof BookingForm, boolean>>>({});
  const [attempted, setAttempted] = useState(false);
  const positions = useRef<Partial<Record<keyof BookingForm, number>>>({});
  const scrollRef = useRef<ScrollViewInstance>(null);

  const all = validate(form);
  const errors: Errors = {};
  for (const k of Object.keys(all) as (keyof BookingForm)[]) {
    if (attempted || touched[k]) errors[k] = all[k];
  }

  const touch = useCallback((k: keyof BookingForm) => setTouched((t) => (t[k] ? t : { ...t, [k]: true })), []);
  const onLayoutFor = useCallback(
    (k: keyof BookingForm) => (e: LayoutChangeEvent) => { positions.current[k] = e.nativeEvent.layout.y; },
    [],
  );

  // Returns true when the step is valid.
  const attempt = useCallback(() => {
    setAttempted(true);
    const first = order.find((k) => all[k]);
    if (!first) return true;
    const y = positions.current[first];
    if (y !== undefined) scrollRef.current?.scrollTo({ y: Math.max(0, y - 24), animated: true });
    return false;
  }, [all, order]);

  return { errors, touch, attempt, onLayoutFor, scrollRef };
}
