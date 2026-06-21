import {
  EulaSection as Section,
  extLinkClassName,
} from "@/components/eula-document-section";
import type { FC } from "react";

export const EulaDocumentEs: FC = () => (
  <div className="space-y-4 text-sm">
    <p className="text-base font-semibold">Términos de servicio de Enlaye</p>
    <p className="text-sm">Última actualización: 10 de mayo de 2026</p>

    <Section title="1. Aceptación de los Términos de servicio">
      <p>
        Las presentes Términos de servicio (los «Términos de servicio») regulan
        su acceso y uso de la plataforma Enlaye Risk Lifecycle Management™ (la
        «Plataforma»), prestada por Enlaye, Inc. («Enlaye», «nosotros», «nos» o
        «nuestro»). Accede a la Plataforma porque una organización (el
        «Cliente») le ha autorizado a hacerlo en virtud de un Customer Agreement
        independiente con Enlaye, según se define en el §2 siguiente.
      </p>
      <p>
        Al hacer clic en «Acepto», o al acceder a la Plataforma o utilizarla,
        reconoce haber leído y comprendido los presentes Términos de servicio y
        acepta quedar vinculado por ellas. La Política de privacidad describe
        cómo Enlaye trata los Datos personales en relación con la Plataforma y
        se facilita con fines de transparencia; se incorpora por referencia
        únicamente en la medida necesaria para describir las prácticas de
        privacidad de Enlaye y los derechos del usuario en materia de
        privacidad. Si no está de acuerdo con estos Términos de servicio, no
        pulse «Acepto» ni acceda ni utilice la Plataforma. No está obligado en
        lo personal a aceptar estos Términos de servicio para cobrar de su
        empleador; si su empleador le ha autorizado a usar la Plataforma y no
        desea aceptar estos Términos de servicio, diríjalo a su empleador.
      </p>
      <p>
        Los Términos de servicio le aplican en su capacidad individual como
        Usuario autorizado. El Customer Agreement es el instrumento que
        prevalece en los aspectos comerciales y de datos relativos al uso de la
        Plataforma por el Cliente. En caso de conflicto entre estos Términos de
        servicio y el Customer Agreement, prevalecerá el Customer Agreement.
      </p>
      <p>
        A efectos probatorios, Enlaye registra el hecho de su aceptación,
        incluida la marca temporal, la versión de los Términos de servicio
        aceptados, el idioma en que las aceptó y la dirección IP desde la que se
        produjo la aceptación. Esto se describe en la Política de privacidad y
        en el §17 siguiente.
      </p>
      <p>
        Cuando la ley aplicable así lo exija, incluidos los residentes de
        Quebec, la versión en francés de estos Términos de servicio estará
        disponible antes de que elija continuar en inglés.
      </p>
      <p>
        Estos Términos de servicio se publican en inglés y francés. Las dos
        versiones lingüísticas pretenden ser sustancialmente equivalentes y
        conferir los mismos derechos y obligaciones. La versión que acepte en el
        flujo de aceptación es la que le vincula.
      </p>
    </Section>

    <Section title="2. Definiciones">
      <p>
        <strong>Salidas de IA</strong> — análisis, recomendaciones, resúmenes,
        predicciones, clasificaciones, puntuaciones u otro contenido generado
        por los componentes de inteligencia artificial de la Plataforma en
        respuesta a entradas proporcionadas por Usuarios autorizados o por el
        Cliente.
      </p>
      <p>
        <strong>Usuario autorizado</strong> — persona física a la que el Cliente
        ha designado para acceder a la Plataforma en virtud del contrato del
        Cliente con Enlaye. Usted.
      </p>
      <p>
        <strong>Cliente</strong> — la organización que ha autorizado su acceso a
        la Plataforma en virtud de un Customer Agreement con Enlaye. Por lo
        general, su empleador o la entidad que le contrata.
      </p>
      <p>
        <strong>Customer Agreement</strong> — el acuerdo firmado del Cliente con
        Enlaye (Customer Agreement, Master Service Agreement, Order Form y
        cualquier Acuerdo de tratamiento de datos o condiciones incorporadas).
        El Customer Agreement es el instrumento que rige los datos de la
        Plataforma, las tasas, la vigencia, los avisos sobre salidas de IA, la
        propiedad intelectual y la indemnización.
      </p>
      <p>
        <strong>Datos del Cliente</strong> — cualquier dato, contenido o
        material que usted u otros Usuarios autorizados en nombre del Cliente
        carguen en la Plataforma, generen en ella o procesen a través de ella.
        El Cliente es titular de los Datos del Cliente, sin perjuicio de las
        licencias otorgadas a Enlaye en virtud del Customer Agreement.
      </p>
      <p>
        <strong>Documentación</strong> — guías de usuario, especificaciones
        técnicas y materiales de ayuda de Enlaye, tal como se publican en el
        sitio web de Enlaye o se ponen a disposición dentro de la Plataforma.
      </p>
      <p>
        <strong>Datos personales</strong> — con el significado atribuido en el
        RGPD de la UE, el UK GDPR y la California Consumer Privacy Act en su
        versión modificada (CCPA/CPRA), según corresponda.
      </p>
      <p>
        <strong>Plataforma</strong> — el software Enlaye Risk Lifecycle
        Management™ y cualquier función, herramienta, integración, complemento
        o servicio puesto a disposición a través de la misma.
      </p>
      <p>
        <strong>Política de privacidad</strong> — la Política de privacidad de
        Enlaye vigente en cada momento, disponible en{" "}
        <a
          href="https://www.enlaye.com/legal/privacy-policy"
          target="_blank"
          rel="noopener noreferrer"
          className={extLinkClassName}
        >
          https://www.enlaye.com/legal/privacy-policy
        </a>
        .
      </p>
      <p>
        <strong>Plataforma de terceros</strong> — plataforma o servicio operado
        por un tercero distinto de Enlaye que el Cliente haya elegido integrar
        con la Plataforma (por ejemplo, Autodesk, Procore, Fieldwire, InEight o
        Microsoft).
      </p>
    </Section>

    <Section title="3. Elegibilidad y declaraciones del usuario">
      <p>
        Al aceptar estos Términos de servicio y acceder a la Plataforma o
        utilizarla, declara y garantiza que:
      </p>
      <ol className="list-[lower-alpha] space-y-2 pl-6">
        <li>
          tiene al menos 18 años de edad, tratándose la Plataforma de un
          servicio B2B profesional vinculado a proyectos de construcción
          comercial;
        </li>
        <li>
          tiene capacidad jurídica, según la ley que le sea aplicable, para
          aceptar estos Términos de servicio; si las acepta en el marco de su
          relación laboral, lo hace en su calidad de Usuario autorizado del
          Cliente y no asume obligaciones patrimoniales personales que vayan más
          allá de lo que la ley de su jurisdicción imponga por lo general a un
          empleado por conductas indebidas;
        </li>
        <li>
          cuenta con la autorización del Cliente para acceder a la Plataforma;
        </li>
        <li>
          la información que facilite a Enlaye y a la Plataforma en relación con
          su acceso es, a su leal saber y entender, veraz, exacta, actual y
          completa, y mantendrá su exactitud cuando sea necesario;
        </li>
        <li>
          utilizará la Plataforma cumpliendo todas las leyes y normativas
          aplicables, incluidas las relativas a control de exportaciones y
          sanciones del §6;
        </li>
        <li>
          no suplantará a ninguna persona, falseará su identidad ni la autoridad
          con la que accede a la Plataforma en nombre del Cliente;
        </li>
        <li>
          no accederá ni utilizará la Plataforma mediante medios automatizados o
          no humanos (incluidos bots, scripts, rastreadores o herramientas
          similares), salvo a través de las API documentadas de la Plataforma y
          dentro de los límites de velocidad que el Cliente haya configurado.
        </li>
      </ol>
      <p>
        Si facilita información falsa, inexacta, no actualizada o incompleta, o
        incumple cualquiera de las declaraciones anteriores, Enlaye podrá
        suspender o dar por terminado su acceso de conformidad con el §12.
      </p>
    </Section>

    <Section title="4. Acceso a la cuenta y Usuarios autorizados">
      <p>
        Sin perjuicio de su cumplimiento continuado de estos Términos de
        servicio, del Customer Agreement y de la Política de privacidad, de la
        autorización del Cliente y de la ley aplicable, Enlaye le otorga un
        derecho personal, no exclusivo, intransferible, sin derecho de
        sublicencia y revocable para acceder y usar la Plataforma para las
        necesidades comerciales internas del Cliente durante la vigencia de su
        autorización.
      </p>
      <p>
        El derecho descrito en esta sección es su derecho a usar la Plataforma;
        no es una licencia para copiar, modificar o explotar de otro modo la
        Plataforma o su tecnología subyacente. Los derechos de propiedad
        intelectual sobre la Plataforma y sobre los modelos, algoritmos y
        salidas de Enlaye se rigen por el Customer Agreement y por el §9
        siguiente.
      </p>
      <p>
        Su autorización puede revocarse en cualquier momento por el Cliente o
        por Enlaye, de conformidad con el Customer Agreement. En caso de
        revocación, deberá cesar el uso de la Plataforma.
      </p>
      <p>
        Es responsable de la actividad realizada bajo su cuenta. Se compromete a
        proteger sus credenciales de acceso y cualquier factor de autenticación
        multifactor; a no compartirlas, cederlas ni transferirlas a terceros; y
        a notificar de inmediato a Enlaye y al Cliente si sospecha que sus
        credenciales han quedado expuestas, que otra persona usa su cuenta o que
        se ha producido cualquier otro incidente de seguridad. El contacto de
        seguridad de Enlaye es{" "}
        <a href="mailto:security@enlaye.com" className={extLinkClassName}>
          security@enlaye.com
        </a>
        .
      </p>
    </Section>

    <Section title="5. Uso aceptable">
      <p>
        Acepta las siguientes normas de uso aceptable. El incumplimiento de
        cualquiera de ellas puede dar lugar a que el Cliente o Enlaye pongan fin
        de inmediato a su acceso y puede acarrear otras consecuencias en su
        relación laboral con el Cliente o en virtud de la ley aplicable.
      </p>
      <p>Usted se compromete a:</p>
      <ol className="list-[lower-alpha] space-y-2 pl-6">
        <li>
          usar la Plataforma únicamente para las necesidades comerciales
          internas del Cliente y solo para las tareas para las que el Cliente le
          haya autorizado;
        </li>
        <li>
          asegurarse de que los datos que cargue en la Plataforma son datos que
          el Cliente está autorizado a cargar y de que el Cliente dispone de los
          consentimientos u otra base jurídica exigida para compartirlos con un
          proveedor de servicios;
        </li>
        <li>
          revisar con criterio las Salidas de IA de la Plataforma antes de
          confiar en ellas. Las Salidas de IA son herramientas informativas
          únicamente y no constituyen asesoramiento de ingeniería, jurídico,
          financiero, de seguros, en materia de seguridad ni otro asesoramiento
          profesional. La Plataforma no sustituye inspecciones de obra,
          revisiones de ingeniería, obligaciones de colegiación, procedimientos
          de seguridad laboral, revisión jurídica ni diligencia contractual. Las
          Salidas de IA pueden contener inexactitudes, omisiones, información
          desactualizada, asociaciones erróneas o contenido generado que parezca
          plausible pero sea incorrecto. Las Salidas de IA son recomendaciones,
          no decisiones, y el Customer Agreement exige que las decisiones
          finales sigan siendo del Cliente. Usted y el Cliente siguen siendo los
          únicos responsables de evaluar de forma independiente todos los
          resultados y de las decisiones, actos u omisiones basadas en la
          Plataforma;
        </li>
        <li>
          cumplir todas las leyes aplicables al usar la Plataforma, incluida la
          normativa de protección de datos, control de exportaciones y sanciones
          (véase §6), y las leyes contra la discriminación, el acoso, el fraude
          y la competencia desleal.
        </li>
      </ol>
      <p>Usted se compromete a no:</p>
      <ol className="list-[lower-alpha] space-y-2 pl-6">
        <li>
          usar la Plataforma para acceder a datos, cuentas o sistemas a los que
          no esté autorizado —ya pertenezcan al Cliente, a otro cliente, a
          Enlaye o a un tercero—;
        </li>
        <li>
          copiar, modificar, adaptar, traducir, realizar ingeniería inversa,
          descompilar, desensamblar o intentar derivar el código fuente,
          modelos, algoritmos o estructura subyacente de la Plataforma, salvo en
          la medida en que dicha restricción resulte inaplicable según la ley
          aplicable;
        </li>
        <li>
          arrendar, ceder en leasing, sublicenciar, distribuir, transferir o
          facilitar de otro modo el acceso a la Plataforma a quien no sea
          Usuario autorizado del mismo Cliente;
        </li>
        <li>
          eliminar u ocultar avisos de propiedad en la Plataforma o en sus
          resultados;
        </li>
        <li>
          usar la Plataforma o sus Salidas de IA para crear, entrenar o mejorar
          un producto o servicio que compita con la Plataforma, ni para extraer
          información sobre modelos, algoritmos o datos de entrenamiento de
          Enlaye;
        </li>
        <li>
          usar herramientas automatizadas para extraer, capturar o recolectar
          datos de la Plataforma salvo a través de las API documentadas de la
          Plataforma y dentro de los límites de velocidad configurados para el
          Cliente;
        </li>
        <li>
          cargar o transmitir malware, herramientas de ataque o contenido que se
          sepa ilícito;
        </li>
        <li>
          interferir en la seguridad, integridad, disponibilidad o rendimiento
          de la Plataforma o en el uso que otros usuarios hagan de la misma;
        </li>
        <li>
          eludir o intentar eludir cualquier control de acceso, límite de
          velocidad, restricción geográfica o marcador de función en la
          Plataforma;
        </li>
        <li>
          usar la Plataforma de forma que genere exposición jurídica para Enlaye
          o para el Cliente;
        </li>
        <li>
          usar la Plataforma o cualquier Salida de IA como único fundamento para
          respuesta de emergencia, decisiones de seguridad vital, certificación
          estructural, gestión de operaciones peligrosas, evacuación, operación
          de grúas, determinaciones en espacios confinados, autorización de
          cumplimiento OSHA (u otra normativa comparable en seguridad y salud
          laboral) u otra determinación crítica para la seguridad en la que un
          fallo o una inexactitud puedan causar muerte, lesiones corporales,
          daño ambiental o daños materiales significativos. La Plataforma no
          está diseñada ni garantizada para tales usos.
        </li>
      </ol>
      <p>
        <strong>Responsabilidad compartida.</strong> El Cliente sigue siendo
        responsable de: aprovisionar y dar de baja Usuarios autorizados; asignar
        roles y permisos adecuados; mantener la seguridad de los dispositivos y
        proveedores de identidad bajo control del Cliente; garantizar que los
        Datos del Cliente cargados en la Plataforma sean lícitos y estén
        adecuadamente autorizados para el tratamiento por un proveedor de
        servicios; y mantener de forma independiente las copias de seguridad o
        exportaciones exigidas por las obligaciones de conservación propias del
        Cliente, en particular dada la larga cola temporal de reclamaciones en
        construcción, salvo acuerdo expreso por escrito en contrario. La
        Plataforma no es un sistema maestro para obligaciones de archivo o de
        expediente de reclamaciones del Cliente, salvo que el Customer Agreement
        lo disponga expresamente.
      </p>
    </Section>

    <Section title="6. Control de exportaciones y sanciones">
      <p>
        No puede acceder ni usar la Plataforma infringiendo las leyes aplicables
        en materia de control de exportaciones, sanciones o comercio, incluidas
        las administradas por Estados Unidos, la Unión Europea, el Reino Unido o
        Canadá. Declara que no se encuentra, no está constituido al amparo de
        las leyes de, ni reside habitualmente en, un país o territorio sujeto a
        sanciones comprehensivas, y que no figura en ninguna lista gubernamental
        aplicable de partes restringidas.
      </p>
    </Section>

    <Section title="7. Datos del Cliente y Customer Agreement">
      <p>Reconoce que:</p>
      <ol className="list-[lower-alpha] space-y-2 pl-6">
        <li>
          el Cliente es titular de los Datos del Cliente, incluidos los datos
          que cargue a través de la Plataforma en el ejercicio de su trabajo
          autorizado;
        </li>
        <li>
          los derechos y obligaciones de Enlaye respecto de los Datos del
          Cliente —incluido cualquier derecho a alojar, copiar, transmitir,
          mostrar, analizar, mejorar o procesar de otro modo los Datos del
          Cliente para prestar, proteger, dar soporte y mejorar la Plataforma—
          figuran en el Customer Agreement y quedan acotados por él;
        </li>
        <li>
          no otorga a Enlaye ninguna licencia nueva sobre los Datos del Cliente
          mediante estos Términos de servicio más allá de lo que ya disponga el
          Customer Agreement. No está en condiciones de otorgar derechos sobre
          datos de los que es titular el Cliente; lo es el Cliente.
        </li>
      </ol>
      <p>
        Si tiene preferencias personales sobre el uso de los datos que envíe a
        través de la Plataforma, la vía adecuada es plantearlo a su empleador
        (el Cliente), quien, como responsable del tratamiento, decide cómo se
        tratan los datos.
      </p>
    </Section>

    <Section title="8. Datos personales y privacidad">
      <p>
        Cuando usa la Plataforma, Enlaye trata una cantidad limitada de datos
        personales relativos a usted —por ejemplo, nombre, correo electrónico
        laboral, identificador de cuenta, eventos de autenticación, dirección IP
        y telemetría de uso del producto— para poder autenticarle, prestar el
        servicio y mantener la seguridad.
      </p>
      <p>
        Por lo general, su empleador (el Cliente) es el responsable del
        tratamiento de los datos personales que envíe a través de la Plataforma
        en el marco de su trabajo, y Enlaye actúa como encargado del tratamiento
        por cuenta del Cliente. Para ejercer derechos en relación con datos bajo
        control del Cliente, diríjase a su empleador; le ayudaremos al Cliente a
        responder a su solicitud, de conformidad con nuestras obligaciones en
        virtud del artículo 28.3.e) del RGPD.
      </p>
      <p>
        Respecto de un conjunto reducido de datos —por ejemplo, el identificador
        de cuenta y la telemetría de autenticación que Enlaye mantiene por la
        seguridad y el funcionamiento de la Plataforma— Enlaye es responsable
        del tratamiento. Respecto de esos datos tiene los derechos recogidos en
        la Política de privacidad, incluidos, según su jurisdicción, acceso,
        rectificación, supresión, limitación, portabilidad, oposición, retirada
        del consentimiento y derecho a presentar reclamación ante una autoridad
        de control. Para ejercerlos, escriba a{" "}
        <a href="mailto:privacy@enlaye.com" className={extLinkClassName}>
          privacy@enlaye.com
        </a>
        .
      </p>
      <p>
        Reconoce que el Cliente (su empleador) puede recibir registros e
        información de auditoría sobre su uso de la Plataforma —por ejemplo,
        quién accedió a qué documento, cuándo inició sesión y qué acciones
        realizó—. Ello corresponde a la visibilidad administrativa habitual del
        responsable del tratamiento y se describe en la Política de privacidad.
      </p>
      <p>
        <strong>Supervisión humana de las Salidas de IA.</strong> La Plataforma
        está pensada para apoyar, no sustituir, la revisión humana y el juicio
        profesional. Enlaye no autoriza el uso de la Plataforma como único
        fundamento de decisiones que puedan afectar de modo sustancial derechos
        jurídicos o contractuales, resultados de seguridad, decisiones laborales
        o financieras u obligaciones de cumplimiento normativo. Enlaye no
        realiza decisiones automatizadas únicamente con efectos jurídicos o que
        le afecten de modo significativo de forma similar (artículo 22 del
        RGPD). La Plataforma produce Salidas de IA que son recomendaciones para
        informar la toma de decisiones de su organización.
      </p>
      <p>
        Enlaye no es un profesional colegiado. Enlaye es un proveedor de
        software como servicio. Enlaye no actúa como ingeniero, arquitecto,
        director de obra, responsable de seguridad, profesional de seguros,
        abogado u otro profesional colegiado o regulado, y no asume ningún deber
        legal, regulatorio, contractual o profesional de diligencia que el
        Cliente o su personal pudieran tener en virtud de la ley aplicable,
        contratos, estándares de colegiación o códigos sectoriales. La
        Plataforma no presta servicios profesionales de ingeniería,
        arquitectura, dirección de obra, seguridad, jurídicos, de seguros ni de
        cumplimiento normativo. Las decisiones en el ámbito de esas profesiones
        siguen siendo responsabilidad de los profesionales colegiados del
        Cliente.
      </p>
      <p>
        La Política de privacidad describe cómo Enlaye trata los Datos
        personales y se facilita con fines de transparencia. Se incorpora por
        referencia únicamente en la medida necesaria para describir las
        prácticas de privacidad de Enlaye y los derechos del usuario en materia
        de privacidad.
      </p>
    </Section>

    <Section title="9. Propiedad intelectual">
      <p>
        Enlaye conserva todos los derechos, titularidad e intereses sobre la
        Plataforma, la Documentación, el software, los flujos de trabajo, los
        modelos, los algoritmos, el know-how, las plantillas y la tecnología
        subyacente. La titularidad y el uso permitido de las Salidas de IA y de
        los Datos del Cliente se rigen por el Customer Agreement.
      </p>
      <p>
        El Cliente conserva todos los derechos, titularidad e intereses sobre
        los Datos del Cliente, sin perjuicio de las licencias otorgadas a Enlaye
        en virtud del Customer Agreement.
      </p>
      <p>
        <strong>Comentarios.</strong> Si decide enviar a Enlaye comentarios o
        sugerencias sobre la Plataforma, Enlaye podrá utilizarlos para mejorar
        la Plataforma sin restricción ni contraprestación. No está obligado a
        proporcionar comentarios. Esta disposición no se extiende a los Datos
        del Cliente ni a cualquier elemento que incluya información confidencial
        del Cliente.
      </p>
      <p>
        <strong>Derechos morales.</strong> Cuando la ley aplicable considere los
        derechos morales inalienables, el presente documento no renuncia a
        ellos. Cuando la ley aplicable permita una renuncia y sea necesaria para
        que Enlaye opere la Plataforma, renuncia a los derechos morales solo en
        la medida mínima necesaria y solo respecto de comentarios ordinarios que
        decida enviar a Enlaye, no respecto de los Datos del Cliente.
      </p>
    </Section>

    <Section title="10. Seguridad">
      <p>
        Enlaye mantiene un programa de seguridad de la información concebido
        para satisfacer las expectativas de seguridad empresarial, incluidos
        controles alineados con los principios de seguridad SOC 2. Los
        compromisos de seguridad de Enlaye y sus compromisos de notificación de
        incidentes se describen en la Política de privacidad de Enlaye y, cuando
        corresponda, en el Customer Agreement que autoriza su acceso.
      </p>
      <p>
        Es responsable de mantener la seguridad de sus credenciales de
        autenticación y de la actividad realizada bajo su cuenta. Si sospecha un
        incidente de seguridad, véase el §4 anterior.
      </p>
    </Section>

    <Section title="11. Plataformas de terceros e integraciones">
      <p>
        Cuando el Cliente integra la Plataforma con una Plataforma de terceros,
        Enlaye intercambia datos con esa Plataforma de terceros según las
        instrucciones del Cliente. Cada Plataforma de terceros es un servicio
        independiente regido por sus propios términos y política de privacidad;
        es responsable de cumplir los términos de cualquier Plataforma de
        terceros que utilice.
      </p>
      <p>
        Estos Términos de servicio no imponen obligaciones a ninguna Plataforma
        de terceros. Enlaye se apoya en sus propios contratos con proveedores y
        en los contratos del Cliente con sus socios de integración para la
        protección de la tecnología de Enlaye en esos contextos.
      </p>
    </Section>

    <Section title="12. Vigencia, terminación y suspensión">
      <p>
        Estos Términos de servicio aplican mientras mantenga autorización para
        usar la Plataforma. Su autorización puede extinguirse en cualquier
        momento:
      </p>
      <ol className="list-[lower-alpha] space-y-2 pl-6">
        <li>
          a solicitud del Cliente, de conformidad con el Customer Agreement;
        </li>
        <li>
          a discreción de Enlaye, cuando Enlaye determine que ha infringido de
          modo sustancial el §5 (Uso aceptable) o la ley aplicable en su uso de
          la Plataforma —Enlaye, cuando sea razonable, notificará al Cliente—; o
        </li>
        <li>con la terminación del Customer Agreement.</li>
      </ol>
      <p>
        <strong>Suspensión provisional.</strong> Sin perjuicio de sus derechos
        de terminación anteriores, Enlaye puede en cualquier momento, con o sin
        previo aviso, suspender o restringir su acceso —incluido aislar su
        cuenta, desactivar integraciones concretas de la Plataforma, aplicar
        límites de velocidad o poner en cuarentena contenidos concretos— cuando
        considere de buena fe que la suspensión es necesaria para (i) responder
        a un incidente o amenaza de seguridad sospechado o confirmado; (ii)
        investigar una presunta infracción del §5 (Uso aceptable), del §6
        (Control de exportaciones y sanciones) o de la ley aplicable; (iii)
        cumplir una obligación legal o regulatoria, incluida citación, orden
        judicial o solicitud de las autoridades; o (iv) proteger la Plataforma,
        a otros usuarios, al Cliente o a Enlaye de un perjuicio relevante.
        Enlaye, cuando sea razonable y no esté prohibido por la ley, notificará
        al Cliente la suspensión y su alcance. La suspensión no es terminación,
        y sus derechos bajo estos Términos de servicio se reanudan al levantar
        la suspensión.
      </p>
      <p>
        Al terminarse su autorización, finaliza el derecho de uso de la
        Plataforma concedido en el §4. Las disposiciones que por su naturaleza
        sobreviven a la terminación —incluidos el §5 (normas de conducta), el §6
        (control de exportaciones), el §7 (reconocimiento de titularidad del
        Cliente y primacía del Customer Agreement), el §9 (propiedad intelectual
        en comentarios) y los §§14 y 15 (exenciones y limitaciones en los
        términos indicados más abajo)— permanecen vigentes.
      </p>
    </Section>

    <Section title="13. Modificaciones e interrupciones">
      <p>
        Enlaye puede modificar, actualizar, suspender o interrumpir la totalidad
        o parte de la Plataforma en cualquier momento, con o sin aviso, incluso
        añadiendo o eliminando funciones, modificando el rendimiento o cambiando
        la pila tecnológica subyacente. Enlaye no está obligada a mantener la
        Plataforma, a proporcionar actualizaciones o nuevas versiones ni a
        conservar ninguna función concreta.
      </p>
      <p>
        Enlaye no garantiza que la Plataforma esté disponible en todo momento.
        Puede haber fallos de hardware, software u otros, o mantenimiento
        programado o de urgencia, con interrupciones, retrasos o errores. Acepta
        que Enlaye no tendrá responsabilidad frente a usted en su capacidad
        individual por cualquier modificación, suspensión o interrupción de la
        Plataforma, ni por la imposibilidad de acceder o usar la Plataforma
        durante periodos de inactividad. Los compromisos de disponibilidad y
        nivel de servicio entre Enlaye y el Cliente, si los hubiera, se rigen
        por el Customer Agreement.
      </p>
    </Section>

    <Section title="14. Exenciones y garantías">
      <p>
        La Plataforma se presta «tal cual» y «según disponibilidad». En la
        máxima medida permitida por la ley aplicable, Enlaye rechaza todas las
        garantías implícitas, incluidas las de comerciabilidad, idoneidad para
        un fin determinado y no infracción. Enlaye no garantiza que la
        Plataforma sea ininterrumpida o libre de errores.
      </p>
      <p>
        <strong>Sin garantía de cumplimiento normativo o profesional.</strong>{" "}
        Enlaye no garantiza que el uso de la Plataforma o de cualquier Salida de
        IA asegure el cumplimiento de leyes, códigos, normativas, permisos,
        requisitos contractuales, estándares de seguridad, códigos de
        edificación, requisitos medioambientales, normas de autoridades de
        transporte o tránsito, normativa federal de adquisiciones, obligaciones
        de colegiación o estándares sectoriales aplicables al Cliente o a su
        personal. El cumplimiento sigue siendo responsabilidad del Cliente y de
        sus profesionales colegiados.
      </p>
      <p>
        Nada en esta sección exonera de una garantía que no pueda exonerarse en
        virtud de la ley de consumo o de protección de datos aplicable. El
        Customer Agreement contiene las condiciones de garantía entre Enlaye y
        el Cliente.
      </p>
    </Section>

    <Section title="15. Limitación de responsabilidad">
      <p>
        En la máxima medida permitida por la ley aplicable, en ningún caso
        Enlaye será responsable frente a usted, en su capacidad individual, por
        daños indirectos, incidentales, especiales, consecuentes, ejemplares o
        punitivos derivados de o relacionados con su uso de la Plataforma.
      </p>
      <p>
        Nada en esta sección limita responsabilidades que no puedan limitarse
        según la ley aplicable, incluidas las derivadas de fraude, dolo,
        conducta intencionada, negligencia grave, muerte o lesiones corporales
        causadas por negligencia, o las que no puedan limitarse en virtud de la
        normativa de protección de datos (incluido el derecho a indemnización
        del artículo 82 del RGPD). El Customer Agreement contiene el tope
        contractual de responsabilidad entre Enlaye y el Cliente; el presente
        documento no impone un tope distinto frente a usted en su capacidad
        individual.
      </p>
    </Section>

    <Section title="16. Indemnización">
      <p>
        Si un tercero formula una reclamación contra Enlaye que derive
        directamente de su uso de la Plataforma en violación intencionada del §5
        (Uso aceptable), del §6 (Control de exportaciones y sanciones) o de la
        ley aplicable, entonces, en la medida en que la ley de su jurisdicción
        permita someter a un empleado individual a indemnización por tal
        conducta, cooperará de forma razonable en la defensa de Enlaye.
      </p>
      <p>
        El presente documento no impone obligaciones de indemnización por actos
        negligentes realizados en el marco de su relación laboral con el
        Cliente. Enlaye acude al Cliente, no al Usuario autorizado individual,
        para la indemnización de conductas negligentes en el curso ordinario de
        las actividades; el Customer Agreement contiene las cláusulas de
        indemnización entre Enlaye y el Cliente.
      </p>
    </Section>

    <Section title="17. Comunicaciones electrónicas, registros y firmas">
      <p>
        Su uso de la Plataforma, su aceptación de estos Términos de servicio y
        sus comunicaciones con Enlaye constituyen comunicaciones electrónicas.
        Consiente recibir comunicaciones electrónicas de Enlaye y acepta que
        todos los acuerdos, avisos, divulgaciones y demás comunicaciones que
        Enlaye le proporcione electrónicamente —por correo electrónico, en la
        Plataforma o en el sitio web de Enlaye— satisfagan cualquier requisito
        legal de que la comunicación conste por escrito.
      </p>
      <p>
        Consiente el uso de firmas, contratos, pedidos y demás registros
        electrónicos, así como la entrega electrónica de avisos, políticas y
        registros de operaciones iniciadas o completadas a través de la
        Plataforma. Renuncia a cualquier derecho o exigencia en virtud de
        estatutos, normativas, reglas, ordenanzas u otras leyes de cualquier
        jurisdicción que exijan firma original (no electrónica), entrega o
        conservación de registros no electrónicos, salvo en la medida en que
        dicha renuncia no esté permitida por la ley aplicable.
      </p>
      <p>
        Enlaye conserva registros que acreditan su aceptación de estos Términos
        de servicio, incluidos el identificador de cuenta, dirección IP, idioma
        elegido, marca temporal y versión de los Términos de servicio aceptados,
        con fines de cumplimiento, auditoría, prueba y aplicación jurídica,
        según se describe en el §1 y en la Política de privacidad.
      </p>
    </Section>

    <Section title="18. Correcciones">
      <p>
        La Plataforma, la Documentación y los materiales publicados por Enlaye
        pueden contener erratas, inexactitudes u omisiones, incluso en
        descripciones, precios, disponibilidad, Salidas de IA u otra
        información. Enlaye se reserva el derecho a corregir errores,
        inexactitudes u omisiones y a cambiar o actualizar la Plataforma, la
        Documentación o los materiales publicados por Enlaye en cualquier
        momento sin previo aviso. Las Salidas de IA, en particular, están
        sujetas a las limitaciones y exenciones del apartado c) del §5 y del
        §14.
      </p>
    </Section>

    <Section title="19. Ley aplicable y resolución de controversias">
      <p>
        Cualquier controversia relacionada principalmente con la suscripción del
        Cliente, los Datos del Cliente, las tasas, la disponibilidad del
        servicio o el uso empresarial de la Plataforma se resuelve conforme al
        Customer Agreement. Las controversias entre usted y Enlaye en su
        capacidad individual como Usuario autorizado se rigen por lo dispuesto a
        continuación, salvo cuando la ley aplicable lo prohíba.
      </p>
      <p>
        Estos Términos de servicio se rigen por la ley designada en el Customer
        Agreement que autoriza su acceso (habitualmente la de Delaware), sin
        tener en cuenta normas sobre conflicto de leyes, salvo cuando la
        legislación imperativa en materia de consumo o laboral de su
        jurisdicción disponga otra cosa y no pueda excluirse por contrato.
      </p>
      <p>
        Puede interponer acción ante el tribunal competente de su domicilio
        habitual cuando la ley aplicable (incluido, para interesados de la UE y
        el Reino Unido, el artículo 79 del RGPD) le reconozca ese derecho y
        dicho derecho no pueda verse excluido por una cláusula arbitral.
      </p>
      <p>
        Para el resto de controversias, las partes intentarán resolverlas
        mediante negociación de buena fe. Si no logran resolver una controversia
        en treinta (30) días, la controversia se someterá a arbitraje vinculante
        administrado por la American Arbitration Association conforme a sus
        Reglas de arbitraje comercial, de forma remota o en Boston
        (Massachusetts), a su elección. Cada parte conserva el derecho a
        solicitar medidas cautelares u otras medidas equitativas ante los
        tribunales por uso indebido de información confidencial, infracción de
        derechos de propiedad intelectual o amenazas a la seguridad o integridad
        de la Plataforma.
      </p>
      <p>
        Esta sección no renuncia a su derecho a participar en una acción
        representativa, colectiva o de clase cuando la ley de su jurisdicción no
        permita tal renuncia.
      </p>
    </Section>

    <Section title="20. Cambios en estos Términos de servicio">
      <p>
        Enlaye puede actualizar estos Términos de servicio ocasionalmente. Los
        cambios sustanciales se le presentarán para nueva aceptación la próxima
        vez que acceda a la Plataforma después de su entrada en vigor, con un
        preaviso de al menos treinta (30) días salvo que la ley exija un plazo
        menor.
      </p>
      <p>
        Los cambios no se aplican con efectos retroactivos. La aceptación de una
        versión actualizada regirá de forma prospectiva su uso futuro de la
        Plataforma. La versión de estos Términos de servicio vigente en el
        momento en que realizó una acción rige esa acción.
      </p>
      <p>
        Si no acepta un cambio sustancial, su recurso es dejar de usar la
        Plataforma; el Cliente podrá entonces reasignar su licencia a otro
        Usuario autorizado de conformidad con el Customer Agreement.
      </p>
    </Section>

    <Section title="21. Disposiciones generales">
      <p>
        <strong>Integridad del acuerdo.</strong> Estos Términos de servicio, el
        Customer Agreement (en lo que le aplica en su calidad de Usuario
        autorizado), la Política de privacidad y cualquier política incorporada
        expresamente por referencia constituyen el acuerdo íntegro entre usted y
        Enlaye en su capacidad individual respecto del uso de la Plataforma. En
        caso de conflicto entre estos Términos de servicio y el Customer
        Agreement, prevalece el Customer Agreement. Los derechos que la ley
        aplicable le otorgue de modo imperativo (incluidos RGPD, UK GDPR y
        CCPA/CPRA) no pueden reducirse ni renunciarse mediante el presente
        documento.
      </p>
      <p>
        <strong>Divisibilidad.</strong> Si alguna disposición de estas Términos
        de servicio se declarara inválida, ilícita o inaplicable, las restantes
        conservarán su plena vigencia y efecto.
      </p>
      <p>
        <strong>Cesión.</strong> No puede ceder estos Términos de servicio.
        Enlaye puede cederlas a una filial o a un sucesor en el marco de una
        operación societaria, de conformidad con el Customer Agreement; en
        cualquier otro caso, Enlaye no cederá estos Términos de servicio sin su
        consentimiento o el del Cliente.
      </p>
      <p>
        <strong>Terceros beneficiarios.</strong> Salvo el Cliente (tercero
        beneficiario previsto en los §§5, 7 y 12), estos Términos de servicio no
        crean derechos a favor de terceros.
      </p>
      <p>
        <strong>Renuncias.</strong> La falta de ejercicio o aplicación por
        Enlaye de cualquier derecho o disposición de estos Términos de servicio
        no supone renuncia a dicho derecho o disposición.
      </p>
      <p>
        <strong>Ausencia de relación societaria.</strong> No se crea entre usted
        y Enlaye ninguna sociedad conjunta, sociedad, relación laboral ni
        mandato como consecuencia de estos Términos de servicio o del uso de la
        Plataforma.
      </p>
      <p>
        <strong>Fuerza mayor.</strong> Enlaye no será responsable de pérdidas,
        daños, retrasos o incumplimientos causados por causas fuera de su
        control razonable.
      </p>
      <p>
        <strong>Notificaciones.</strong> Las notificaciones dirigidas a usted
        pueden efectuarse en la Plataforma, por correo electrónico a la
        dirección asociada a su cuenta o a través del Cliente. Las
        notificaciones a Enlaye deben enviarse a{" "}
        <a href="mailto:legal@enlaye.com" className={extLinkClassName}>
          legal@enlaye.com
        </a>{" "}
        con copia a Enlaye, Inc., 4 Brimmer Street, Boston, MA 02108, EE. UU.,
        dirección para el emplazamiento de notificaciones jurídicas y documentos
        procesales.
      </p>
    </Section>

    <Section title="22. Contacto">
      <p>
        Enlaye, Inc. 125 Western Avenue, Boston, MA 02163, EE. UU. (dirección
        postal para correspondencia general)
      </p>
      <p>
        Privacidad / derechos de los interesados:{" "}
        <a href="mailto:privacy@enlaye.com" className={extLinkClassName}>
          privacy@enlaye.com
        </a>
      </p>
      <p>
        Incidentes de seguridad:{" "}
        <a href="mailto:security@enlaye.com" className={extLinkClassName}>
          security@enlaye.com
        </a>
      </p>
      <p>
        Consultas generales:{" "}
        <a href="mailto:contact@enlaye.com" className={extLinkClassName}>
          contact@enlaye.com
        </a>
      </p>
      <p>
        Notificaciones jurídicas:{" "}
        <a href="mailto:legal@enlaye.com" className={extLinkClassName}>
          legal@enlaye.com
        </a>{" "}
        (con envío postal a 4 Brimmer Street conforme al §21)
      </p>
      <p>
        A efectos aclaratorios: el Customer Agreement rige los Datos del
        Cliente, la responsabilidad contractual entre Enlaye y el Cliente, la
        indemnización entre Enlaye y el Cliente, las tasas, la vigencia y la
        renovación. El presente documento le vincula, como usuario individual, a
        las normas de uso aceptable y reconoce el marco que ya rige el servicio
        subyacente.
      </p>
    </Section>

    <Section title="Parte B — Disposiciones adicionales para determinadas regiones">
      <p>
        Las disposiciones de la Parte B se suman a las de los §§1 a 22 y, cuando
        corresponda, acotan su alcance. Solo aplican si reside en la región
        pertinente. Si le son aplicables varias secciones de la Parte B (por
        ejemplo, reside en Francia y posteriormente se establece en Quebec),
        prevalece la disposición más protectora.
      </p>
    </Section>

    <Section title="23. Disposiciones adicionales para residentes del EEE y del Reino Unido">
      <p>
        Esta sección aplica si reside en el Espacio Económico Europeo, Suiza o
        el Reino Unido.
      </p>
      <p>
        <strong>23.1 Los derechos imperativos no quedan excluidos</strong>
        <br />
        Nada en estos Términos de servicio tiene por objeto excluir un derecho
        que la ley imperativa de su jurisdicción no permita renunciar. Las
        salvedades de los §§14, 15, 16 y 19 son ilustrativas y no exhaustivas de
        este principio. En particular:
      </p>
      <ol className="list-[lower-alpha] space-y-2 pl-6">
        <li>
          la exclusión de garantías implícitas del §14 no aplica en la medida en
          que el derecho de consumo de la UE o sus transposiciones nacionales
          prevean garantías irrenunciables (habiendo en cuenta que, para un
          Usuario autorizado que acepta estos Términos de servicio en un marco
          laboral B2B, el derecho de consumo puede no aplicarse directamente);
        </li>
        <li>
          la limitación de responsabilidad del §15 no limita la responsabilidad
          de Enlaye por el tratamiento de datos personales en virtud del
          artículo 82 del RGPD de la UE o del UK GDPR, ni por fraude o
          declaración fraudulenta, ni por dolo intencionado, ni por negligencia
          grave, ni por muerte o lesiones corporales causadas por negligencia;
        </li>
        <li>
          la indemnización del §16 no va más allá de lo que la ley de su
          jurisdicción permita imponer personalmente a un empleado por conductas
          en el curso ordinario del empleo;
        </li>
        <li>
          el mecanismo de resolución de controversias del §19 no renuncia a su
          derecho, en virtud del artículo 79 del RGPD (y del artículo 79 del UK
          GDPR), a interponer acción ante el tribunal del Estado miembro de la
          UE o del Reino Unido de su domicilio habitual.
        </li>
      </ol>
      <p>
        <strong>23.2 Cláusulas abusivas en contratos de adhesión</strong>
        <br />
        Si reside en Francia, el artículo 1171 del Código civil francés dispone
        que, en un contrato de adhesión, toda cláusula que cree un desequilibrio
        significativo entre derechos y obligaciones de las partes se considera
        no escrita. Doctrinas equivalentes existen en otros Estados miembros de
        la UE. Enlaye no pretende ni considera que ninguna cláusula de estas
        Términos de servicio cree tal desequilibrio; si una cláusula fuera
        declarada como tal, el resto del documento sigue vigente, de conformidad
        con el §21 (Divisibilidad) y el artículo 1171 del Código civil francés.
      </p>
      <p>
        <strong>
          23.3 Información en virtud de la Directiva de comercio electrónico
        </strong>
        <br />A los efectos de los artículos 5 y 10 de la Directiva 2000/31/CE
        (la «Directiva de comercio electrónico») tal como transpuesta en su
        jurisdicción, la información útil figura en los §§21 (Notificaciones) y
        22 (Contacto) anteriores. Enlaye está constituida en el Estado de
        Delaware (EE. UU.); su dirección para el emplazamiento de notificaciones
        jurídicas en Estados Unidos es 4 Brimmer Street, Boston, MA 02108, EE.
        UU. Enlaye no mantiene actualmente establecimiento en la UE. La Política
        de privacidad describe el papel del representante de Enlaye en virtud
        del artículo 27 del RGPD: Enlaye SAS en Francia.
      </p>
      <p>
        <strong>23.4 Derechos de los interesados</strong>
        <br />
        Sus derechos como interesado en virtud del RGPD de la UE y del UK GDPR
        se describen en detalle en la Política de privacidad. Para ejercerlos,
        escriba a{" "}
        <a href="mailto:privacy@enlaye.com" className={extLinkClassName}>
          privacy@enlaye.com
        </a>
        . También tiene derecho a presentar reclamación ante la autoridad de
        control de su domicilio habitual —por ejemplo, la CNIL en Francia, la
        Information Commissioner&apos;s Office (ICO) en el Reino Unido o la
        autoridad equivalente en otro Estado miembro.
      </p>
    </Section>

    <Section title="24. Disposiciones adicionales para residentes en Canadá (incluido Quebec)">
      <p>
        Esta sección aplica si reside en Canadá. Complementa los §§1 a 22 e
        identifica protecciones concretas del derecho federal canadiense y del
        derecho provincial de Quebec. Existen protecciones provinciales
        equivalentes en Alberta y Columbia Británica cuando las leyes
        provinciales de privado aplicables rijan la relación.
      </p>
      <p>
        <strong>24.1 Idioma francés — residentes de Quebec</strong>
        <br />
        Si reside en Quebec, la Carta de la lengua francesa modificada por la
        Ley 96 (2022) establece que los contratos de adhesión presuntivamente se
        redactan en francés, salvo que las partes soliciten expresamente otro
        idioma después de haber podido revisar la versión francesa.
      </p>
      <p>
        Para residentes de Quebec, la versión en francés de estos Términos de
        servicio es la predeterminada y está disponible antes de cualquier
        elección de continuar en inglés. La interfaz de aceptación muestra
        primero la versión en francés a los usuarios de Quebec, con una opción
        explícita para cambiar al inglés; su elección de idioma queda registrada
        junto con la marca temporal, la dirección IP y la versión del documento
        aceptado. Al seleccionar activamente el inglés en el flujo de aceptación
        (y solo después de que la versión en francés le haya sido puesta a su
        disposición), confirma que se le ha ofrecido la posibilidad de revisar
        la versión francesa y elige aceptar estos Términos de servicio en
        inglés. Puede obtener la versión francesa en cualquier momento
        escribiendo a{" "}
        <a href="mailto:legal@enlaye.com" className={extLinkClassName}>
          legal@enlaye.com
        </a>{" "}
        o usando el selector de idioma al iniciar sesión.
      </p>
      <p>
        <strong>
          24.2 Cláusulas externas (artículo 1435 del Código civil de Quebec)
        </strong>
        <br />
        Estos Términos de servicio remiten a otros documentos —el Customer
        Agreement (en poder de su empleador) y la Política de privacidad
        (enlazada en el flujo de acceso)— que describen con más detalle la
        Plataforma y sus derechos. El artículo 1435 del Código civil de Quebec
        prevé que una cláusula externa a la que remita un contrato de adhesión
        es nula si, al tiempo de la formación del contrato, no se puso
        expresamente en conocimiento del adherente, salvo que la otra parte
        pruebe que el adherente conocía la cláusula por otros medios.
      </p>
      <p>Al hacer clic en «Acepto», reconoce que:</p>
      <ol className="list-[lower-alpha] space-y-2 pl-6">
        <li>
          la Política de privacidad es accesible desde un enlace en la pantalla
          de aceptación y ha podido revisarla;
        </li>
        <li>
          el Customer Agreement es el acuerdo entre Enlaye y su empleador (el
          Cliente); está en poder de su empleador; puede solicitar una
          descripción de sus términos a su empleador o, de forma resumida, a
          Enlaye en{" "}
          <a href="mailto:legal@enlaye.com" className={extLinkClassName}>
            legal@enlaye.com
          </a>
          ;
        </li>
        <li>
          los compromisos de seguridad y protección de datos mencionados en el
          §10 se describen con más detalle en la Política de privacidad.
        </li>
      </ol>
      <p>
        <strong>
          24.3 Cláusulas abusivas (artículo 1437 del Código civil de Quebec)
        </strong>
        <br />
        El artículo 1437 del Código civil de Quebec dispone que una cláusula
        abusiva de un contrato de adhesión es nula o puede reducirse la
        obligación que de ella derive. Una cláusula abusiva es la que perjudica
        de modo excesivo e irrazonable al adherente de forma contraria a las
        exigencias de la buena fe. Enlaye no pretende ni considera que ninguna
        cláusula de estos Términos de servicio sea abusiva; si una cláusula
        fuera declarada abusiva respecto de un residente de Quebec, el resto del
        documento sigue vigente, de conformidad con el §21 (Divisibilidad).
      </p>
      <p>
        <strong>
          24.4 Derechos sobre información personal (PIPEDA, Ley 25 de Quebec,
          Alberta PIPA, BC PIPA)
        </strong>
        <br />
        Sus derechos respecto de la información personal en virtud de PIPEDA, la
        Ley 25 de Quebec, Alberta PIPA y BC PIPA —incluidos acceso,
        rectificación, retirada del consentimiento, portabilidad de datos cuando
        corresponda y derecho a presentar reclamación ante el Comisionado de
        Privacidad de Canadá o el comisionado provincial pertinente— se
        describen en la Política de privacidad. Para ejercerlos, escriba a{" "}
        <a href="mailto:privacy@enlaye.com" className={extLinkClassName}>
          privacy@enlaye.com
        </a>
        . La persona designada por Enlaye como responsable de la protección de
        la información personal en virtud del Principio 1 de PIPEDA y del
        artículo 3.1 de la Ley 25 de Quebec es el Privacy &amp; Security Manager
        (
        <a href="mailto:security@enlaye.com" className={extLinkClassName}>
          security@enlaye.com
        </a>{" "}
        /{" "}
        <a href="mailto:privacy@enlaye.com" className={extLinkClassName}>
          privacy@enlaye.com
        </a>
        ).
      </p>
      <p>
        <strong>24.5 Resolución de controversias — residentes de Quebec</strong>
        <br />
        Para residentes de Quebec, el compromiso arbitral del §19 no aplica a
        reclamaciones que, según el derecho de Quebec, no puedan someterse a
        arbitraje predispuesto o no puedan ser objeto de renuncia a acciones
        colectivas. Conserva el derecho a plantear tal reclamación ante el
        tribunal competente de Quebec.
      </p>
      <p>
        <strong>24.6 Legislación de protección al consumidor</strong>
        <br />
        Para residentes de Quebec, la Ley de protección al consumidor solo
        aplica a contratos de consumo. Estos Términos de servicio se le
        presentan en el despliegue B2B de la Plataforma autorizado por un
        empleador, y las acepta como Usuario autorizado del Cliente, no como
        consumidor. En la medida en que la Ley de protección al consumidor, o su
        equivalente en otra provincia canadiense, resultara aplicable a su
        aceptación, las protecciones que establece no quedan renunciadas.
      </p>
    </Section>

    <p className="pt-2 font-medium">
      Fin de los Términos de servicio de Enlaye.
    </p>
  </div>
);
