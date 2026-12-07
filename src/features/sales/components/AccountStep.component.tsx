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
import { contactSchema } from '../utils/checkout.util';

const ACCESS_ERRORS: Record<AccessErrorCode, string> = {
  'invalid-input': 'Revisa el correo y la contraseña (mínimo 8 caracteres).',
  'invalid-credentials':
    'El correo o la contraseña no coinciden. Si es tu primera compra, elige "Es mi primera compra".',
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
 * D7: the account comes from the email typed in checkout. Returning customers enter their
 * password; new customers add name and phone in the same card and continue, no redirect.
 */
export const AccountStep: FC = () => {
  const user = useUserSession((session) => session.user);
  const contact = useSalesStore((state) => state.contact);
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [pending, setPending] = useState(false);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<Fields>({
    defaultValues: {
      email: '',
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

  return (
    <form
      noValidate
      aria-label="Tus datos"
      className="space-y-5"
      onSubmit={handleSubmit(async (values) => {
        clearErrors();
        setAccessError(null);
        if (mode === 'register') {
          const contactCheck = contactSchema.safeParse(values);
          if (!contactCheck.success) {
            contactCheck.error.issues.forEach((issue) =>
              setError(issue.path[0] as keyof Fields, { message: issue.message })
            );
            void playFeedback('error');
            return;
          }
        }
        setPending(true);
        const result =
          mode === 'login'
            ? await userAccessFacade.login({ email: values.email, password: values.password })
            : await userAccessFacade.register({
                email: values.email,
                password: values.password,
                passwordConfirmation: values.password,
                fullName: values.fullName,
                phone: values.phone,
              });
        setPending(false);
        if (!result.ok) {
          void playFeedback('error');
          setAccessError(ACCESS_ERRORS[result.code]);
          return;
        }
        useUserSession.getState().setUser(result.user);
        const known = { fullName: result.user.fullName, phone: result.user.phone ?? '' };
        if (mode === 'register') continueWithContact(values);
        else if (contactSchema.safeParse(known).success) continueWithContact(known);
      })}
    >
      <p className="text-sm text-text-muted">
        Ingresa tu correo para continuar. Con él guardamos tu carrito y tu pedido.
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
      <div>
        <CheckoutField
          id="checkout-password"
          label={mode === 'login' ? 'Contraseña' : 'Crea una contraseña'}
          type={showPassword ? 'text' : 'password'}
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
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
      {mode === 'register' ? (
        <div className="space-y-5 rounded-lg border border-border p-4">
          <p className="text-sm font-semibold">Es tu primera compra: completa estos datos</p>
          <CheckoutField
            id="register-name"
            label="Nombre completo"
            autoComplete="name"
            required
            maxLength={120}
            error={errors.fullName?.message}
            {...register('fullName')}
          />
          <CheckoutField
            id="register-phone"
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
        </div>
      ) : null}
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
          {pending ? 'Validando…' : mode === 'login' ? 'Continuar' : 'Crear cuenta y continuar'}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            setMode(mode === 'login' ? 'register' : 'login');
            setAccessError(null);
            clearErrors();
          }}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-primary-surface-text underline"
        >
          {mode === 'login' ? 'Es mi primera compra' : 'Ya tengo cuenta'}
        </button>
      </div>
    </form>
  );
};
