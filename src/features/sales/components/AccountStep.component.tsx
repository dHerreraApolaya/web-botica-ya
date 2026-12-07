import { useState, type FC } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { CheckoutField } from '@/components/ui/molecules/CheckoutField.component';
import { playFeedback } from '@/utils/feedback.util';
import { userAccessFacade } from '../../user/application/userAccess.config';
import { identitySession } from '../../user/data/identitySession';
import type { AccessErrorCode } from '../../user/domain/User';
import { useUserSession } from '../../user/state/userSession.store';
import { salesStore, useSalesStore } from '../state/sales.store';
import { contactSchema, guestEmailSchema } from '../utils/checkout.util';

const ACCESS_ERRORS: Record<AccessErrorCode, string> = {
  'invalid-input': 'Revisa el correo y la contraseña (mínimo 8 caracteres).',
  'invalid-credentials':
    'El correo o la contraseña no coinciden. También puedes seguir sin cuenta.',
  'account-blocked': 'El correo o la contraseña no coinciden.',
  'email-exists': 'Este correo ya tiene una cuenta. Revisa tu contraseña para continuar.',
  'too-many-attempts': 'Hiciste demasiados intentos. Espera unos minutos y vuelve a intentar.',
  unavailable: 'No pudimos validar tus datos ahora. Inténtalo nuevamente.',
};

interface Fields {
  email: string;
  password: string;
  fullName: string;
  phone: string;
}

/**
 * Guest-first checkout: email, name and phone are enough to order. Customers with an
 * account can sign in inline instead. No account is created implicitly (the email is not
 * verified yet, so creating one would allow claiming someone else's address).
 */
export const AccountStep: FC = () => {
  const user = useUserSession((session) => session.user);
  const contact = useSalesStore((state) => state.contact);
  const navigate = useNavigate();
  const [mode, setMode] = useState<'guest' | 'login'>('guest');
  const [pending, setPending] = useState(false);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    clearErrors,
    formState: { errors },
  } = useForm<Fields>({
    defaultValues: {
      email: contact?.email ?? '',
      password: '',
      fullName: contact?.fullName ?? user?.fullName ?? '',
      phone: contact?.phone ?? user?.phone ?? '',
    },
  });

  const continueWithContact = (values: Pick<Fields, 'fullName' | 'phone'>): boolean => {
    const parsed = contactSchema.safeParse(values);
    if (!parsed.success) {
      parsed.error.issues.forEach((issue) =>
        setError(issue.path[0] as keyof Fields, { message: issue.message }, { shouldFocus: true })
      );
      void playFeedback('error');
      return false;
    }
    salesStore.getState().setContact(parsed.data);
    navigate('/checkout/fulfillment');
    return true;
  };

  if (user)
    return (
      <form
        noValidate
        aria-label="Tus datos"
        className="space-y-5"
        onSubmit={handleSubmit((values) => {
          clearErrors();
          continueWithContact(values);
        })}
      >
        <div className="rounded-md bg-primary-surface p-4 text-sm text-primary-surface-text">
          <p className="font-semibold">Compras con tu cuenta</p>
          <p className="mt-1 break-words">{user.email}</p>
          <p className="mt-2">Usaremos este correo para identificar tu pedido.</p>
          <button
            type="button"
            onClick={() => {
              void identitySession.logout().then(() => {
                useUserSession.getState().signOut();
                salesStore.getState().setContact({ fullName: '', phone: '' });
              });
            }}
            className="mt-2 inline-flex min-h-11 items-center font-semibold underline"
          >
            No soy yo, usar otro correo
          </button>
        </div>
        <CheckoutField
          id="contact-name"
          label="Nombre de quien recoge"
          autoComplete="name"
          required
          maxLength={120}
          error={errors.fullName?.message}
          {...register('fullName')}
        />
        <CheckoutField
          id="contact-phone"
          label="Celular"
          type="tel"
          autoComplete="tel-national"
          required
          maxLength={9}
          inputMode="numeric"
          placeholder="Ej. 987654321"
          error={errors.phone?.message}
          {...register('phone')}
        />
        <button
          type="submit"
          className="min-h-12 w-full rounded-md bg-primary px-5 py-3 font-semibold text-primary-contrast hover:bg-primary-hover sm:w-auto"
        >
          Continuar al recojo
        </button>
      </form>
    );

  const guestFields = (
    <>
      <CheckoutField
        id="guest-name"
        label="Nombre de quien recoge"
        autoComplete="name"
        required
        maxLength={120}
        error={errors.fullName?.message}
        {...register('fullName')}
      />
      <CheckoutField
        id="guest-phone"
        label="Celular"
        type="tel"
        autoComplete="tel-national"
        required
        maxLength={9}
        inputMode="numeric"
        placeholder="Ej. 987654321"
        error={errors.phone?.message}
        {...register('phone')}
      />
    </>
  );

  return (
    <form
      noValidate
      aria-label="Tus datos"
      className="space-y-5"
      onSubmit={handleSubmit(async (values) => {
        clearErrors();
        setAccessError(null);
        if (mode === 'guest') {
          const email = guestEmailSchema.safeParse(values.email);
          const contactCheck = contactSchema.safeParse(values);
          if (!email.success)
            setError('email', { message: email.error.issues[0]?.message }, { shouldFocus: true });
          if (!contactCheck.success)
            contactCheck.error.issues.forEach((issue) =>
              setError(issue.path[0] as keyof Fields, { message: issue.message })
            );
          if (!email.success || !contactCheck.success) {
            void playFeedback('error');
            return;
          }
          salesStore.getState().setContact({ ...contactCheck.data, email: email.data });
          navigate('/checkout/fulfillment');
          return;
        }
        setPending(true);
        const result = await userAccessFacade.login({
          email: values.email,
          password: values.password,
        });
        setPending(false);
        if (!result.ok) {
          void playFeedback('error');
          setAccessError(ACCESS_ERRORS[result.code]);
          return;
        }
        useUserSession.getState().setUser(result.user);
        const known = { fullName: result.user.fullName, phone: result.user.phone ?? '' };
        // Prefill the account's data so only what is missing has to be typed.
        setValue('fullName', known.fullName);
        setValue('phone', known.phone);
        if (contactSchema.safeParse(known).success) continueWithContact(known);
      })}
    >
      <p className="text-sm text-text-muted">
        {mode === 'guest'
          ? 'Compra sin crear cuenta: con tu correo, nombre y celular identificamos tu pedido.'
          : 'Ingresa con tu cuenta para usar tus datos guardados.'}
      </p>
      <CheckoutField
        id="checkout-email"
        label="Correo electrónico"
        type="email"
        autoComplete="email"
        required
        maxLength={254}
        error={errors.email?.message}
        {...register('email', { required: 'Ingresa tu correo.' })}
      />
      {mode === 'guest' ? (
        guestFields
      ) : (
        <div>
          <CheckoutField
            id="checkout-password"
            label="Contraseña"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            required
            minLength={8}
            maxLength={128}
            error={errors.password?.message}
            {...register('password', {
              required: 'Ingresa tu contraseña.',
              minLength: { value: 8, message: 'Usa al menos 8 caracteres.' },
            })}
          />
          <label className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showPassword}
              onChange={(event) => setShowPassword(event.target.checked)}
            />
            Mostrar contraseña
          </label>
        </div>
      )}
      <div role="alert" aria-live="assertive">
        {accessError ? (
          <p className="rounded-md border border-error p-3 text-sm text-error">{accessError}</p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={pending}
          className="min-h-12 rounded-md bg-primary px-5 py-3 font-semibold text-primary-contrast hover:bg-primary-hover disabled:opacity-50"
        >
          {pending
            ? 'Validando…'
            : mode === 'guest'
              ? 'Continuar al recojo'
              : 'Ingresar y continuar'}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            setMode(mode === 'guest' ? 'login' : 'guest');
            setAccessError(null);
            clearErrors();
          }}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-primary-surface-text underline"
        >
          {mode === 'guest' ? '¿Ya tienes cuenta? Ingresa' : 'Seguir sin cuenta'}
        </button>
      </div>
    </form>
  );
};
