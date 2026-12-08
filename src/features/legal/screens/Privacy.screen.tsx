import type { FC, ReactNode } from 'react';

const Section: FC<{ title: string; children: ReactNode }> = ({ title, children }) => (
  <section className="space-y-2">
    <h2 className="text-lg font-bold text-text-main">{title}</h2>
    {children}
  </section>
);

const PrivacyScreen: FC = () => (
  <article className="mx-auto max-w-3xl space-y-6 px-6 py-10 text-sm leading-relaxed text-text-main max-md:px-4">
    <header className="space-y-2">
      <h1 className="text-2xl font-bold">Política de privacidad</h1>
      <p className="text-text-muted">Última actualización: 7 de diciembre de 2026.</p>
      <p>
        En Botica Ya tratamos tus datos personales conforme a la Ley 29733, Ley de Protección de
        Datos Personales, y su reglamento. Aquí te explicamos qué datos usamos, para qué y cómo
        ejercer tus derechos.
      </p>
    </header>

    <Section title="Responsable">
      <p>
        Botica Ya, con local en Cuadra 3 de Av. Matellini, Chorrillos, Lima. Es responsable de los
        datos que ingresas en esta tienda.
      </p>
    </Section>

    <Section title="Datos que usamos y para qué">
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <b>Nombre, correo y celular:</b> registrar tu pedido, enviarte la confirmación por correo
          y contactarte si hay algún problema con la entrega.
        </li>
        <li>
          <b>Dirección y distrito</b> (solo delivery): llevar tu pedido.
        </li>
        <li>
          <b>Foto de la receta</b> (solo productos con receta): es un dato de salud. Solo la usamos
          para que un químico farmacéutico valide y atienda tu pedido, y solo si das tu
          consentimiento expreso. Nunca la enviamos por correo.
        </li>
        <li>
          <b>Cuenta</b> (si te registras): correo, nombre y contraseña cifrada, para que inicies
          sesión y veas tus pedidos.
        </li>
      </ul>
      <p>No usamos tus datos para publicidad ni los vendemos.</p>
    </Section>

    <Section title="Registros técnicos">
      <p>
        Para mantener la tienda funcionando registramos datos técnicos de cada solicitud: la ruta
        visitada, el resultado y el tiempo de respuesta. Estos registros no incluyen tu nombre,
        correo, búsquedas ni el contenido de tus pedidos.
      </p>
    </Section>

    <Section title="Proveedores y transferencia fuera del Perú">
      <p>Para operar usamos proveedores que guardan o procesan datos fuera del Perú:</p>
      <ul className="list-disc space-y-1 pl-5">
        <li>Supabase: base de datos y almacenamiento de recetas.</li>
        <li>Vercel: alojamiento de la tienda.</li>
        <li>Google (Gmail): envío del correo de confirmación.</li>
        <li>Better Stack: registros técnicos, sin datos del cliente.</li>
      </ul>
    </Section>

    <Section title="Cuánto tiempo guardamos tus datos">
      <p>
        Guardamos los datos del pedido mientras sean necesarios para atenderlo y para cumplir
        obligaciones legales. La foto de la receta se guarda solo mientras se valida y atiende el
        pedido. Los registros técnicos se borran a los 3 días.
      </p>
    </Section>

    <Section title="Tus derechos">
      <p>
        Puedes pedir acceso, rectificación, cancelación u oposición al uso de tus datos (derechos
        ARCO), y retirar tu consentimiento sobre la receta. Para hacerlo, responde al correo de
        confirmación de tu pedido o acércate al local. Si no recibes respuesta, puedes acudir a la
        Autoridad Nacional de Protección de Datos Personales.
      </p>
    </Section>
  </article>
);

export default PrivacyScreen;
