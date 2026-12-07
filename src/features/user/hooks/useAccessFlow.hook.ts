import { playFeedback } from '@/utils/feedback.util';
import { useEffect, useReducer, useRef } from 'react';
import type { AccessErrorCode, AccessResult, User } from '../domain/User';
import { accessFlowReducer, type AccessFlowState } from '../state/accessFlow.state';

const ERROR_MESSAGES: Record<AccessErrorCode, string> = {
  'invalid-input': 'Revisa los datos del formulario.',
  'invalid-credentials': 'El correo o la contraseña no coinciden.',
  'account-blocked': 'El correo o la contraseña no coinciden.',
  'email-exists': 'Este correo ya tiene una cuenta. Intenta iniciar sesión.',
  'too-many-attempts': 'Hiciste demasiados intentos. Espera unos minutos y vuelve a intentar.',
  unavailable: 'No pudimos completar la solicitud. Inténtalo nuevamente.',
};

interface AccessFlow {
  state: AccessFlowState;
  submit: (
    operation: () => Promise<AccessResult>,
    onSuccess: (user: User) => void
  ) => Promise<void>;
}

export const useAccessFlow = (): AccessFlow => {
  const [state, dispatch] = useReducer(accessFlowReducer, { status: 'idle' });
  const pending = useRef<boolean>(false);
  const active = useRef<boolean>(true);

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  const submit = async (
    operation: () => Promise<AccessResult>,
    onSuccess: (user: User) => void
  ): Promise<void> => {
    if (pending.current) return;
    pending.current = true;
    dispatch({ type: 'submit' });
    try {
      const result = await operation();
      if (!active.current) return;
      if (result.ok) {
        onSuccess(result.user);
        dispatch({ type: 'succeed' });
        void playFeedback('success');
      } else {
        dispatch({ type: 'fail', message: ERROR_MESSAGES[result.code] });
        void playFeedback('error');
      }
    } catch {
      if (!active.current) return;
      dispatch({ type: 'fail', message: ERROR_MESSAGES.unavailable });
      void playFeedback('error');
    } finally {
      pending.current = false;
    }
  };

  return { state, submit };
};
