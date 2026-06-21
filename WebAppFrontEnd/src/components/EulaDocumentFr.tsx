import {
  EulaSection as Section,
  extLinkClassName,
} from "@/components/eula-document-section";
import type { FC } from "react";

export const EulaDocumentFr: FC = () => (
  <div className="space-y-4 text-sm">
    <p className="text-base font-semibold">
      Conditions Générales d&apos;Utilisation Enlaye
    </p>
    <p className="text-sm">Dernière mise à jour : 10 mai 2026</p>

    <Section title="1. Acceptation des Conditions">
      <p>
        Les présentes Conditions Générales d&apos;Utilisation (les « Conditions
        ») régissent votre accès à la plateforme Enlaye Risk Lifecycle
        Management™ (la « Plateforme ») fournie par Enlaye, Inc. (« Enlaye », «
        nous », « notre » ou « nos »), ainsi que votre utilisation de celle-ci.
        Vous accédez à la Plateforme parce qu&apos;une organisation (le « Client
        ») vous y a autorisé dans le cadre d&apos;un Customer Agreement distinct
        conclu avec Enlaye, tel que défini au §2 ci-dessous.
      </p>
      <p>
        En cliquant sur « J&apos;accepte », ou en accédant à la Plateforme ou en
        l&apos;utilisant, vous reconnaissez avoir pris connaissance des
        présentes Conditions, les avoir comprises et vous engager à les
        respecter. La Politique de Confidentialité décrit la manière dont Enlaye
        traite les Données à caractère personnel dans le cadre de la Plateforme
        et est mise à disposition à des fins de transparence ; elle n&apos;est
        incorporée par référence que dans la mesure nécessaire à la description
        des pratiques de confidentialité d&apos;Enlaye et de vos droits en
        matière de confidentialité. Si vous n&apos;acceptez pas ces Conditions,
        ne cliquez pas sur « J&apos;accepte » et n&apos;accédez pas à la
        Plateforme. Vous n&apos;êtes pas tenu, à titre personnel,
        d&apos;accepter les présentes Conditions pour être rémunéré par votre
        employeur ; si votre employeur vous a autorisé à utiliser la Plateforme
        et que vous ne souhaitez pas accepter les présentes Conditions, veuillez
        en faire part à votre employeur.
      </p>
      <p>
        Les présentes Conditions vous sont applicables en votre qualité
        individuelle d&apos;Utilisateur Autorisé. Le Customer Agreement est
        l&apos;instrument contrôlant les modalités commerciales et les modalités
        relatives aux données pour l&apos;utilisation de la Plateforme par le
        Client. En cas de contradiction entre les présentes Conditions et le
        Customer Agreement, le Customer Agreement prévaut.
      </p>
      <p>
        À des fins probatoires, Enlaye conserve la trace de votre acceptation, y
        compris l&apos;horodatage, la version des Conditions acceptées, la
        langue dans laquelle vous les avez acceptées et l&apos;adresse IP depuis
        laquelle l&apos;acceptation a été effectuée. Cette opération est décrite
        dans la Politique de Confidentialité et au §17 ci-dessous.
      </p>
      <p>
        Lorsque la loi applicable l&apos;exige, notamment pour les résidents
        québécois, la version française des présentes Conditions est mise à
        votre disposition avant que vous ne choisissiez de procéder en anglais.
      </p>
      <p>
        Les présentes Conditions sont publiées en anglais et en français. Les
        deux versions linguistiques sont destinées à être substantiellement
        identiques et à conférer les mêmes droits et obligations. La version que
        vous acceptez au clic d&apos;acceptation est la version qui vous lie.
      </p>
    </Section>

    <Section title="2. Définitions">
      <p>
        <strong>Sorties IA</strong> — analyses, recommandations, synthèses,
        prévisions, classifications, scores ou autres contenus générés par les
        composants d&apos;intelligence artificielle de la Plateforme en réponse
        aux entrées fournies par les Utilisateurs Autorisés ou par le Client.
      </p>
      <p>
        <strong>Utilisateur Autorisé</strong> — toute personne qu&apos;un Client
        a désignée pour accéder à la Plateforme dans le cadre du contrat conclu
        entre ce Client et Enlaye. Vous.
      </p>
      <p>
        <strong>Client</strong> — l&apos;organisation qui a autorisé votre accès
        à la Plateforme dans le cadre d&apos;un Customer Agreement conclu avec
        Enlaye. Il s&apos;agit en général de votre employeur ou de l&apos;entité
        qui vous engage.
      </p>
      <p>
        <strong>Customer Agreement</strong> — l&apos;accord signé du Client avec
        Enlaye (Customer Agreement, Master Service Agreement, Order Form, et
        tout Accord de traitement des données ou conditions générales
        incorporés). Le Customer Agreement est l&apos;instrument qui régit les
        données de la Plateforme, les frais, la durée, les avertissements
        relatifs aux Sorties IA, la propriété intellectuelle et
        l&apos;indemnisation.
      </p>
      <p>
        <strong>Données Client</strong> — l&apos;ensemble des données, contenus
        ou éléments que vous-même ou d&apos;autres Utilisateurs Autorisés
        agissant pour le compte du Client déposez sur la Plateforme, générez en
        son sein, ou faites traiter par celle-ci. Le Client est propriétaire des
        Données Client, sous réserve des licences accordées à Enlaye en vertu du
        Customer Agreement.
      </p>
      <p>
        <strong>Documentation</strong> — les guides utilisateur, spécifications
        techniques et supports d&apos;aide d&apos;Enlaye, tels que publiés sur
        le site internet d&apos;Enlaye ou mis à disposition au sein de la
        Plateforme.
      </p>
      <p>
        <strong>Données à caractère personnel</strong> — au sens du RGPD UE, du
        UK GDPR, et du California Consumer Privacy Act tel que modifié
        (CCPA/CPRA), selon ce qui est applicable.
      </p>
      <p>
        <strong>Plateforme</strong> — la plateforme logicielle Enlaye Risk
        Lifecycle Management™, ainsi que toutes les fonctionnalités, outils,
        intégrations, modules complémentaires ou services mis à disposition par
        son intermédiaire.
      </p>
      <p>
        <strong>Politique de Confidentialité</strong> — la Politique de
        Confidentialité d&apos;Enlaye en vigueur, disponible à l&apos;adresse{" "}
        <a
          href="https://www.enlaye.com/fr/legal/privacy-policy"
          target="_blank"
          rel="noopener noreferrer"
          className={extLinkClassName}
        >
          https://www.enlaye.com/fr/legal/privacy-policy
        </a>
        .
      </p>
      <p>
        <strong>Plateforme Tierce</strong> — toute plateforme ou tout service
        exploité par une partie autre qu&apos;Enlaye et que le Client a choisi
        d&apos;intégrer à la Plateforme (par exemple, Autodesk, Procore,
        Fieldwire, InEight ou Microsoft).
      </p>
    </Section>

    <Section title="3. Éligibilité et déclarations de l'utilisateur">
      <p>
        En acceptant les présentes Conditions et en accédant à la Plateforme ou
        en l&apos;utilisant, vous déclarez et garantissez :
      </p>
      <ol className="list-[lower-alpha] space-y-2 pl-6">
        <li>
          être âgé d&apos;au moins 18 ans, la Plateforme étant un service B2B
          professionnel utilisé dans le cadre de projets de construction
          commerciale ;
        </li>
        <li>
          disposer de la capacité juridique, en vertu du droit qui vous est
          applicable, pour accepter les présentes Conditions ; si vous acceptez
          les présentes Conditions dans le cadre de votre emploi, vous le faites
          en votre qualité d&apos;Utilisateur Autorisé du Client, et vous
          n&apos;assumez pas d&apos;obligations financières personnelles allant
          au-delà de ce que la loi de votre juridiction impose à un salarié pour
          des manquements ;
        </li>
        <li>
          disposer de l&apos;autorisation du Client pour accéder à la Plateforme
          ;
        </li>
        <li>
          que les informations que vous fournissez à Enlaye et à la Plateforme
          dans le cadre de votre accès sont vraies, exactes, à jour et complètes
          à votre connaissance, et que vous en maintiendrez l&apos;exactitude au
          besoin ;
        </li>
        <li>
          que vous utiliserez la Plateforme dans le respect de l&apos;ensemble
          des lois et réglementations applicables, notamment les dispositions
          relatives au contrôle des exportations et aux sanctions énoncées au §6
          ;
        </li>
        <li>
          que vous n&apos;usurperez pas l&apos;identité d&apos;une autre
          personne et ne dénaturerez ni votre identité ni votre autorisation
          d&apos;accéder à la Plateforme pour le compte du Client ;
        </li>
        <li>
          que vous n&apos;accéderez pas à la Plateforme ni n&apos;utiliserez
          celle-ci par des moyens automatisés ou non humains (notamment bots,
          scripts, scrapers ou outils similaires), autrement que via les API
          documentées de la Plateforme et dans les limites de débit prévues pour
          le Client.
        </li>
      </ol>
      <p>
        Si vous fournissez des informations fausses, inexactes, non à jour ou
        incomplètes, ou si vous manquez à l&apos;une des déclarations ci-dessus,
        Enlaye dispose du droit de suspendre ou de mettre fin à votre accès
        conformément au §12.
      </p>
    </Section>

    <Section title="4. Accès au compte et Utilisateurs Autorisés">
      <p>
        Sous réserve du respect continu des présentes Conditions, du Customer
        Agreement et de la Politique de Confidentialité, de l&apos;autorisation
        du Client et de la loi applicable, Enlaye vous concède un droit
        personnel, non exclusif, non transférable, non sous-licenciable et
        révocable d&apos;accéder à la Plateforme et de l&apos;utiliser pour les
        besoins commerciaux internes du Client, pendant la durée de votre
        autorisation.
      </p>
      <p>
        Le droit décrit dans la présente section est votre droit d&apos;utiliser
        la Plateforme ; il ne s&apos;agit pas d&apos;une licence vous permettant
        de copier, de modifier ou d&apos;exploiter de toute autre manière la
        Plateforme ou la technologie sous-jacente. Les droits de propriété
        intellectuelle relatifs à la Plateforme et aux modèles, algorithmes et
        sorties d&apos;Enlaye sont régis par le Customer Agreement et par la §9
        ci-dessous.
      </p>
      <p>
        Votre autorisation peut être révoquée à tout moment par le Client ou par
        Enlaye, conformément au Customer Agreement. À compter de la révocation,
        vous devez cesser d&apos;utiliser la Plateforme.
      </p>
      <p>
        Vous êtes responsable de l&apos;activité réalisée sous votre compte.
        Vous vous engagez à protéger vos identifiants de connexion ainsi que
        tout facteur d&apos;authentification multifacteur, à ne pas les
        partager, prêter ou transférer à un tiers, et à notifier immédiatement
        Enlaye et le Client si vous suspectez que vos identifiants ont été
        exposés, qu&apos;un tiers utilise votre compte, ou qu&apos;un autre
        événement de sécurité s&apos;est produit. Le contact sécurité
        d&apos;Enlaye est{" "}
        <a href="mailto:security@enlaye.com" className={extLinkClassName}>
          security@enlaye.com
        </a>
        .
      </p>
    </Section>

    <Section title="5. Utilisation acceptable">
      <p>
        Vous vous engagez à respecter les règles d&apos;utilisation acceptable
        suivantes. La violation de l&apos;une quelconque de ces règles autorise
        le Client ou Enlaye à mettre fin immédiatement à votre accès et peut
        entraîner d&apos;autres conséquences au titre de votre relation
        d&apos;emploi avec le Client ou de la loi applicable.
      </p>
      <p>Vous vous engagez à :</p>
      <ol className="list-[lower-alpha] space-y-2 pl-6">
        <li>
          n&apos;utiliser la Plateforme que pour les besoins commerciaux
          internes du Client et uniquement pour les tâches pour lesquelles le
          Client vous a autorisé ;
        </li>
        <li>
          vous assurer que les données que vous déposez sur la Plateforme sont
          des données que le Client est autorisé à déposer, et que le Client
          dispose des consentements ou de toute autre base légale requise pour
          les communiquer à un prestataire de services ;
        </li>
        <li>
          examiner avec un esprit critique les Sorties IA de la Plateforme avant
          de vous y fier. Les Sorties IA sont des outils d&apos;information
          uniquement et ne constituent pas un avis d&apos;ingénierie, un avis
          juridique, un avis financier, un avis en matière d&apos;assurance, un
          avis en matière de sécurité, ni tout autre avis professionnel. La
          Plateforme n&apos;est pas destinée à se substituer aux inspections de
          chantier, à la revue d&apos;ingénierie, aux obligations de licence
          professionnelle, aux procédures de sécurité au travail, à la revue
          juridique ou à la diligence contractuelle. Les Sorties IA peuvent
          contenir des inexactitudes, des omissions, des informations obsolètes,
          des associations incorrectes ou des contenus générés qui semblent
          plausibles mais qui sont incorrects. Les Sorties IA sont des
          recommandations, et non des décisions, et le Customer Agreement exige
          que les décisions finales restent du ressort du Client. Vous et le
          Client demeurez seuls responsables de l&apos;évaluation indépendante
          de toutes les sorties et de toutes les décisions, actions et omissions
          prises en s&apos;appuyant sur la Plateforme ;
        </li>
        <li>
          respecter l&apos;ensemble des lois applicables lors de
          l&apos;utilisation de la Plateforme, notamment le droit de la
          protection des données, le droit du contrôle des exportations et des
          sanctions (voir §6), et les lois interdisant la discrimination, le
          harcèlement, la fraude et la concurrence déloyale.
        </li>
      </ol>
      <p>Vous vous engagez à ne pas :</p>
      <ol className="list-[lower-alpha] space-y-2 pl-6">
        <li>
          utiliser la Plateforme pour accéder à des données, comptes ou systèmes
          auxquels vous n&apos;êtes pas autorisé à accéder — qu&apos;ils
          relèvent du Client, d&apos;un autre client, d&apos;Enlaye ou d&apos;un
          tiers ;
        </li>
        <li>
          copier, modifier, adapter, traduire, faire de la rétro-ingénierie,
          décompiler, désassembler ou tenter de découvrir le code source, les
          modèles, les algorithmes ou la structure sous-jacente de la
          Plateforme, sauf dans la mesure où cette restriction est inopposable
          en vertu de la loi applicable ;
        </li>
        <li>
          louer, donner en crédit-bail, sous-licencier, distribuer, transférer
          ou fournir d&apos;une autre manière l&apos;accès à la Plateforme à
          toute personne qui n&apos;est pas un Utilisateur Autorisé du même
          Client ;
        </li>
        <li>
          supprimer ou masquer les mentions de propriété figurant sur la
          Plateforme ou ses sorties ;
        </li>
        <li>
          utiliser la Plateforme ou ses Sorties IA pour concevoir, entraîner ou
          améliorer un produit ou un service concurrent de la Plateforme, ni
          pour extraire des informations sur les modèles, algorithmes ou données
          d&apos;entraînement d&apos;Enlaye ;
        </li>
        <li>
          utiliser des outils automatisés pour extraire, moissonner ou récupérer
          des données depuis la Plateforme, autrement que via les API
          documentées de la Plateforme et dans les limites de débit prévues pour
          le Client ;
        </li>
        <li>
          télécharger ou transmettre des logiciels malveillants, des outils
          d&apos;attaque, ou tout contenu connu pour être illicite ;
        </li>
        <li>
          entraver la sécurité, l&apos;intégrité, la disponibilité ou la
          performance de la Plateforme, ni l&apos;usage qu&apos;en font les
          autres utilisateurs ;
        </li>
        <li>
          contourner ou tenter de contourner tout contrôle d&apos;accès, toute
          limite de débit, toute restriction géographique ou tout drapeau de
          fonctionnalité au sein de la Plateforme ;
        </li>
        <li>
          utiliser la Plateforme d&apos;une manière qui crée une exposition
          juridique pour Enlaye ou pour le Client ;
        </li>
        <li>
          utiliser la Plateforme, ou toute Sortie IA, comme seul fondement
          d&apos;une intervention d&apos;urgence, d&apos;une décision de
          protection de la vie humaine, d&apos;une certification structurelle,
          de la gestion d&apos;opérations dangereuses, d&apos;une évacuation, du
          fonctionnement de grues, de déterminations relatives aux espaces
          confinés, de l&apos;autorisation de conformité OSHA ou d&apos;une
          réglementation comparable en matière de sécurité au travail, ou de
          toute autre détermination critique pour la sécurité dont la
          défaillance ou l&apos;inexactitude pourrait entraîner la mort, des
          blessures corporelles, un préjudice environnemental ou des dommages
          matériels significatifs. La Plateforme n&apos;est pas conçue pour de
          tels usages et n&apos;est pas garantie pour ceux-ci.
        </li>
      </ol>
      <p>
        <strong>Responsabilité partagée.</strong> Le Client demeure responsable
        de : l&apos;attribution et la révocation des Utilisateurs Autorisés ;
        l&apos;attribution des rôles utilisateurs et des permissions appropriés
        ; la sécurité des terminaux et des fournisseurs d&apos;identité
        contrôlés par le Client ; la garantie que les Données Client déposées
        sur la Plateforme sont licites et appropriées au dépôt auprès d&apos;un
        prestataire de services ; et la conservation indépendante des
        sauvegardes ou exports requis par les obligations de conservation
        propres au Client, particulièrement compte tenu du caractère long des
        délais de prescription en matière de réclamations de construction, sauf
        accord écrit exprès contraire. La Plateforme n&apos;est pas un système
        de référence pour les obligations d&apos;archivage ou de conservation
        des dossiers de réclamations du Client, sauf disposition expresse
        contraire du Customer Agreement.
      </p>
    </Section>

    <Section title="6. Contrôles à l'exportation et sanctions">
      <p>
        Vous ne pouvez pas accéder à la Plateforme ni l&apos;utiliser en
        violation des lois applicables en matière de contrôle des exportations,
        de sanctions ou de commerce, y compris celles administrées par les
        États-Unis, l&apos;Union européenne, le Royaume-Uni ou le Canada. Vous
        déclarez que vous ne résidez pas, n&apos;êtes pas établi en vertu des
        lois de, ou ne séjournez pas habituellement dans un pays ou territoire
        faisant l&apos;objet de sanctions globales, et que vous ne figurez sur
        aucune liste gouvernementale applicable de parties soumises à
        restriction.
      </p>
    </Section>

    <Section title="7. Données Client et Customer Agreement">
      <p>Vous reconnaissez que :</p>
      <ol className="list-[lower-alpha] space-y-2 pl-6">
        <li>
          le Client est propriétaire des Données Client, y compris des données
          que vous déposez sur la Plateforme dans le cadre de votre travail
          autorisé ;
        </li>
        <li>
          les droits et obligations d&apos;Enlaye à l&apos;égard des Données
          Client — notamment tout droit d&apos;héberger, de copier, de
          transmettre, d&apos;afficher, d&apos;analyser, d&apos;améliorer ou de
          traiter de toute autre manière les Données Client afin de fournir,
          sécuriser, prendre en charge et améliorer la Plateforme — sont définis
          dans le Customer Agreement et sont encadrés par celui-ci ;
        </li>
        <li>
          vous ne concédez à Enlaye aucune nouvelle licence sur les Données
          Client par les présentes Conditions, au-delà de ce que prévoit déjà le
          Customer Agreement. Vous n&apos;êtes pas en mesure de concéder des
          droits sur des données dont le Client est propriétaire ; c&apos;est le
          Client qui dispose de ce pouvoir.
        </li>
      </ol>
      <p>
        Si vous avez des préférences personnelles relatives à l&apos;utilisation
        des données que vous transmettez via la Plateforme, le canal approprié
        est d&apos;en discuter avec votre employeur (le Client), qui, en tant
        que responsable du traitement, décide de la manière dont les données
        sont traitées.
      </p>
    </Section>

    <Section title="8. Données à caractère personnel et vie privée">
      <p>
        Lorsque vous utilisez la Plateforme, Enlaye traite un volume limité de
        données à caractère personnel vous concernant — par exemple, votre nom,
        votre adresse électronique professionnelle, votre identifiant de compte,
        vos événements d&apos;authentification, votre adresse IP et la
        télémétrie d&apos;utilisation produit — afin que la Plateforme puisse
        vous authentifier, fournir le service et rester sécurisée.
      </p>
      <p>
        Votre employeur (le Client) est en règle générale responsable du
        traitement des données à caractère personnel que vous transmettez via la
        Plateforme dans le cadre de votre travail, et Enlaye agit en qualité de
        sous-traitant pour le compte du Client. Pour exercer vos droits de
        personne concernée à l&apos;égard de données dont le Client est
        responsable du traitement, veuillez contacter votre employeur ; nous
        l&apos;aiderons à répondre à votre demande, conformément à nos
        obligations au titre de l&apos;article 28, §3, e), du RGPD.
      </p>
      <p>
        Pour un ensemble réduit de données — par exemple, votre identifiant de
        compte et la télémétrie d&apos;authentification conservés par Enlaye à
        des fins de sécurité et d&apos;exploitation de la Plateforme — Enlaye
        est responsable du traitement. À l&apos;égard de ces données, vous
        disposez des droits exposés dans la Politique de Confidentialité,
        notamment, selon votre juridiction, des droits d&apos;accès, de
        rectification, d&apos;effacement, de limitation, de portabilité,
        d&apos;opposition, de retrait du consentement, et du droit
        d&apos;introduire une réclamation auprès d&apos;une autorité de
        contrôle. Pour exercer ces droits, écrivez à{" "}
        <a href="mailto:privacy@enlaye.com" className={extLinkClassName}>
          privacy@enlaye.com
        </a>
        .
      </p>
      <p>
        Vous reconnaissez que le Client (votre employeur) peut recevoir des
        journaux et des informations d&apos;audit relatifs à votre utilisation
        de la Plateforme — par exemple, qui a consulté quel document, vos heures
        de connexion, et les actions effectuées. Il s&apos;agit d&apos;une
        visibilité administrative normale pour le responsable du traitement,
        décrite dans la Politique de Confidentialité.
      </p>
      <p>
        <strong>Supervision humaine des Sorties IA.</strong> La Plateforme est
        conçue pour soutenir, et non remplacer, la revue humaine et le jugement
        professionnel. Enlaye n&apos;autorise pas l&apos;utilisation de la
        Plateforme comme seul fondement de décisions susceptibles
        d&apos;affecter de manière significative des droits juridiques, des
        droits contractuels, des résultats de sécurité, des décisions
        d&apos;emploi, des décisions financières ou des obligations de
        conformité réglementaire. Enlaye ne procède à aucune décision
        exclusivement automatisée produisant des effets juridiques à votre égard
        ou vous affectant de manière significative de façon similaire (article
        22 du RGPD). La Plateforme produit des Sorties IA qui constituent des
        recommandations destinées à éclairer les décisions de votre
        organisation.
      </p>
      <p>
        Enlaye n&apos;est pas un professionnel agréé. Enlaye est un fournisseur
        de logiciel en tant que service. Enlaye n&apos;agit pas en qualité
        d&apos;ingénieur, d&apos;architecte, de directeur de la construction, de
        responsable sécurité, de professionnel de l&apos;assurance,
        d&apos;avocat ou d&apos;autre professionnel agréé ou réglementé, et
        n&apos;assume aucune obligation légale, réglementaire, contractuelle ou
        professionnelle de diligence dont seraient redevables le Client ou son
        personnel en vertu du droit applicable, des contrats, des standards de
        licence professionnelle ou des codes sectoriels. La Plateforme ne
        fournit pas de services d&apos;ingénierie, d&apos;architecture, de
        direction de la construction, de sécurité, juridiques, d&apos;assurance
        ou de conformité réglementaire. Les décisions relevant de ces
        professions demeurent de la responsabilité des professionnels agréés du
        Client.
      </p>
      <p>
        La Politique de Confidentialité décrit la manière dont Enlaye traite les
        Données à caractère personnel et est mise à disposition à des fins de
        transparence. Elle n&apos;est incorporée par référence que dans la
        mesure nécessaire à la description des pratiques de confidentialité
        d&apos;Enlaye et de vos droits en matière de confidentialité.
      </p>
    </Section>

    <Section title="9. Propriété intellectuelle">
      <p>
        Enlaye conserve l&apos;intégralité des droits, titres et intérêts
        relatifs à la Plateforme, à la Documentation, aux logiciels, aux flux de
        travail, aux modèles, aux algorithmes, au savoir-faire, aux modèles
        types et à la technologie sous-jacente. La propriété et les usages
        autorisés des Sorties IA et des Données Client sont régis par le
        Customer Agreement.
      </p>
      <p>
        Le Client conserve l&apos;intégralité des droits, titres et intérêts sur
        les Données Client, sous réserve des licences accordées à Enlaye en
        vertu du Customer Agreement.
      </p>
      <p>
        <strong>Retours et suggestions.</strong> Si vous choisissez
        d&apos;envoyer à Enlaye des retours ou des suggestions concernant la
        Plateforme, Enlaye pourra utiliser ces retours pour améliorer la
        Plateforme sans restriction et sans contrepartie. Vous n&apos;êtes pas
        tenu de fournir des retours. La présente disposition ne s&apos;étend pas
        aux Données Client ni à tout élément contenant des informations
        confidentielles du Client.
      </p>
      <p>
        <strong>Droits moraux.</strong> Lorsque la loi applicable considère les
        droits moraux comme inaliénables, le présent document n&apos;y renonce
        pas. Lorsque la loi applicable autorise une renonciation et qu&apos;une
        renonciation est nécessaire pour qu&apos;Enlaye puisse exploiter la
        Plateforme, vous renoncez à vos droits moraux uniquement dans la mesure
        strictement nécessaire et uniquement à l&apos;égard des retours
        ordinaires que vous choisissez d&apos;envoyer à Enlaye, et non à
        l&apos;égard des Données Client.
      </p>
    </Section>

    <Section title="10. Sécurité">
      <p>
        Enlaye maintient un programme de sécurité de l&apos;information conçu
        pour répondre aux attentes des entreprises en matière de sécurité, y
        compris des contrôles alignés sur les principes de sécurité SOC 2. Les
        engagements de sécurité d&apos;Enlaye et ses engagements de notification
        d&apos;incidents sont décrits dans la Politique de Confidentialité
        d&apos;Enlaye et, le cas échéant, dans le Customer Agreement qui
        autorise votre accès.
      </p>
      <p>
        Vous êtes responsable de la sécurité de vos identifiants
        d&apos;authentification et de l&apos;activité réalisée sous votre
        compte. En cas de soupçon d&apos;incident de sécurité, voir §4
        ci-dessus.
      </p>
    </Section>

    <Section title="11. Plateformes Tierces et intégrations">
      <p>
        Lorsque le Client choisit d&apos;intégrer la Plateforme avec une
        Plateforme Tierce, Enlaye échange des données avec cette Plateforme
        Tierce conformément aux instructions du Client. Chaque Plateforme Tierce
        est un service indépendant exploité selon ses propres conditions et sa
        propre politique de confidentialité ; il vous appartient de respecter
        les conditions de toute Plateforme Tierce que vous utilisez.
      </p>
      <p>
        Les présentes Conditions n&apos;imposent aucune obligation à une
        Plateforme Tierce. Enlaye s&apos;appuie sur ses propres contrats avec
        ses fournisseurs et sur les contrats que le Client a conclus avec ses
        propres partenaires d&apos;intégration pour la protection de la
        technologie d&apos;Enlaye dans ces contextes.
      </p>
    </Section>

    <Section title="12. Durée, résiliation et suspension">
      <p>
        Les présentes Conditions s&apos;appliquent tant que vous disposez
        d&apos;une autorisation d&apos;utiliser la Plateforme. Votre
        autorisation peut prendre fin à tout moment :
      </p>
      <ol className="list-[lower-alpha] space-y-2 pl-6">
        <li>à la demande du Client, conformément au Customer Agreement ;</li>
        <li>
          à la discrétion d&apos;Enlaye, lorsque Enlaye constate que vous avez
          manqué de manière substantielle au §5 (Utilisation acceptable) ou à la
          loi applicable dans votre utilisation de la Plateforme — Enlaye en
          informera, lorsque cela est raisonnable, le Client ; ou
        </li>
        <li>à la résiliation du Customer Agreement.</li>
      </ol>
      <p>
        <strong>Suspension provisoire.</strong> Sans préjudice de ses droits de
        résiliation ci-dessus, Enlaye peut à tout moment, avec ou sans préavis,
        suspendre ou restreindre votre accès — y compris en isolant votre
        compte, en désactivant des intégrations spécifiques de la Plateforme, en
        appliquant des limites de débit ou en mettant en quarantaine des
        contenus spécifiques — lorsque Enlaye estime raisonnablement que la
        suspension est nécessaire pour (i) répondre à un incident ou à une
        menace de sécurité suspecté ou confirmé ; (ii) enquêter sur une
        violation suspectée du §5 (Utilisation acceptable), du §6 (Contrôles à
        l&apos;exportation et sanctions) ou de la loi applicable ; (iii) se
        conformer à une obligation légale ou réglementaire, y compris une
        assignation, une décision de justice ou une demande des autorités ; ou
        (iv) protéger la Plateforme, ses autres utilisateurs, le Client ou
        Enlaye d&apos;un préjudice substantiel. Enlaye notifiera, lorsque cela
        est raisonnable et non interdit par la loi, le Client de la suspension
        et de sa portée. La suspension n&apos;est pas une résiliation, et vos
        droits au titre des présentes Conditions reprennent à la levée de la
        suspension.
      </p>
      <p>
        À la fin de votre autorisation, le droit d&apos;utiliser la Plateforme
        qui vous est concédé au §4 prend fin. Les dispositions qui, par leur
        nature, survivent à la résiliation — notamment le §5 (règles de
        conduite), le §6 (contrôles à l&apos;exportation), le §7 (reconnaissance
        de la propriété du Client et de la primauté du Customer Agreement), le
        §9 (propriété intellectuelle relative aux retours et suggestions), ainsi
        que les §14 et §15 (avertissements et limitations dans les bornes posées
        ci-dessous) — survivent.
      </p>
    </Section>

    <Section title="13. Modifications et interruptions">
      <p>
        Enlaye peut modifier, mettre à jour, suspendre ou interrompre tout ou
        partie de la Plateforme à tout moment, avec ou sans préavis, y compris
        en ajoutant ou en supprimant des fonctionnalités, en modifiant les
        caractéristiques de performance ou en modifiant la pile technologique
        sous-jacente. Enlaye n&apos;est pas tenue de maintenir la Plateforme, de
        fournir des mises à jour ou de nouvelles versions, ni de conserver une
        fonctionnalité particulière.
      </p>
      <p>
        Enlaye ne garantit pas que la Plateforme sera disponible à tout moment.
        La Plateforme peut connaître des problèmes matériels, logiciels ou
        autres, ou faire l&apos;objet d&apos;une maintenance planifiée ou
        d&apos;urgence, entraînant des interruptions, des retards ou des
        erreurs. Vous acceptez qu&apos;Enlaye n&apos;engage aucune
        responsabilité à votre égard à titre individuel pour toute modification,
        suspension ou interruption de la Plateforme, ni pour toute incapacité
        d&apos;accéder à la Plateforme ou de l&apos;utiliser durant les périodes
        d&apos;indisponibilité. Les engagements de disponibilité et de niveau de
        service entre Enlaye et le Client, le cas échéant, sont régis par le
        Customer Agreement.
      </p>
    </Section>

    <Section title="14. Avertissements et garanties">
      <p>
        La Plateforme est fournie « en l&apos;état » et « selon disponibilité ».
        Dans toute la mesure permise par la loi applicable, Enlaye exclut toutes
        les garanties implicites, y compris les garanties implicites de qualité
        marchande, d&apos;adéquation à un usage particulier et d&apos;absence de
        contrefaçon. Enlaye ne garantit pas que la Plateforme sera ininterrompue
        ou exempte d&apos;erreurs.
      </p>
      <p>
        <strong>
          Absence de garantie de conformité réglementaire ou professionnelle.
        </strong>{" "}
        Enlaye ne garantit pas que l&apos;utilisation de la Plateforme, ou de
        toute Sortie IA, assurera la conformité avec une loi, un code, une
        réglementation, un permis, une exigence contractuelle, un standard de
        sécurité, un code de la construction, une exigence environnementale, un
        standard d&apos;autorité de transport ou de transit, une réglementation
        fédérale d&apos;achats (FAR), une obligation de licence professionnelle
        ou un standard sectoriel applicable au Client ou à son personnel. La
        conformité avec ces exigences demeure de la responsabilité du Client et
        de ses professionnels agréés.
      </p>
      <p>
        Aucune disposition de la présente section ne peut écarter une garantie
        qui ne peut être écartée en vertu du droit applicable de la consommation
        ou du droit applicable de la protection des données. Le Customer
        Agreement contient les conditions de garantie qui s&apos;appliquent
        entre Enlaye et le Client.
      </p>
    </Section>

    <Section title="15. Limitation de responsabilité">
      <p>
        Dans toute la mesure permise par la loi applicable, Enlaye ne sera en
        aucun cas responsable, à votre égard et à titre individuel, des dommages
        indirects, accessoires, spéciaux, consécutifs, exemplaires ou punitifs,
        découlant de votre utilisation de la Plateforme ou en lien avec
        celle-ci.
      </p>
      <p>
        Aucune disposition de la présente section ne limite une responsabilité
        qui ne peut être limitée en vertu de la loi applicable, y compris la
        responsabilité pour fraude, dol, faute lourde, dol intentionnel, décès
        ou dommage corporel causé par négligence, ni la responsabilité qui ne
        peut être limitée en vertu du droit de la protection des données
        (notamment le droit à indemnisation prévu à l&apos;article 82 du RGPD).
        Le Customer Agreement contient le plafond de responsabilité
        contractuelle qui s&apos;applique entre Enlaye et le Client ; le présent
        document n&apos;impose pas de plafond distinct à votre charge à titre
        individuel.
      </p>
    </Section>

    <Section title="16. Indemnisation">
      <p>
        Si un tiers introduit une action contre Enlaye qui découle directement
        de votre utilisation de la Plateforme en violation intentionnelle du §5
        (Utilisation acceptable), du §6 (Contrôles à l&apos;exportation et
        sanctions) ou de la loi applicable, alors, dans la mesure où la loi de
        votre juridiction permet qu&apos;un salarié soit personnellement tenu à
        indemnisation pour de tels actes, vous coopérerez raisonnablement à la
        défense d&apos;Enlaye.
      </p>
      <p>
        Le présent document n&apos;impose pas d&apos;obligation
        d&apos;indemnisation à votre charge pour des actes commis par négligence
        dans le cadre de votre relation d&apos;emploi avec le Client. Enlaye se
        tourne vers le Client, et non vers l&apos;Utilisateur Autorisé à titre
        individuel, pour l&apos;indemnisation des actes de négligence intervenus
        dans le cours normal des activités ; le Customer Agreement contient les
        clauses d&apos;indemnisation qui s&apos;appliquent entre Enlaye et le
        Client.
      </p>
    </Section>

    <Section title="17. Communications électroniques, enregistrements et signatures">
      <p>
        Votre utilisation de la Plateforme, votre acceptation des présentes
        Conditions et vos communications avec Enlaye constituent des
        communications électroniques. Vous consentez à recevoir des
        communications électroniques de la part d&apos;Enlaye, et vous acceptez
        que l&apos;ensemble des accords, notifications, divulgations et autres
        communications qu&apos;Enlaye vous transmet par voie électronique — par
        courrier électronique, dans la Plateforme ou sur le site internet
        d&apos;Enlaye — satisfasse toute exigence légale selon laquelle ces
        communications devraient être effectuées par écrit.
      </p>
      <p>
        Vous consentez à l&apos;utilisation de signatures, de contrats, de
        commandes et d&apos;autres enregistrements électroniques, ainsi
        qu&apos;à la transmission électronique des notifications, politiques et
        enregistrements des opérations initiées ou effectuées via la Plateforme.
        Vous renoncez à tout droit ou exigence en vertu de toute loi,
        réglementation, règle, ordonnance ou autre disposition légale d&apos;une
        juridiction quelconque qui imposerait une signature originale (non
        électronique), une remise ou une conservation non électronique des
        enregistrements, sauf dans la mesure où une telle renonciation
        n&apos;est pas autorisée par la loi applicable.
      </p>
      <p>
        Enlaye conserve des enregistrements attestant l&apos;acceptation des
        présentes Conditions, y compris votre identifiant de compte, votre
        adresse IP, votre sélection de langue, l&apos;horodatage et la version
        des Conditions acceptée, à des fins de conformité, d&apos;audit, de
        preuve et d&apos;application juridique, comme décrit au §1 et dans la
        Politique de Confidentialité.
      </p>
    </Section>

    <Section title="18. Corrections">
      <p>
        La Plateforme, la Documentation et les éléments publiés par Enlaye
        peuvent contenir des erreurs typographiques, des inexactitudes ou des
        omissions, y compris en lien avec les descriptions, les prix, la
        disponibilité, les Sorties IA ou d&apos;autres informations. Enlaye se
        réserve le droit de corriger toute erreur, inexactitude ou omission et
        de modifier ou de mettre à jour la Plateforme, la Documentation ou les
        éléments publiés par Enlaye à tout moment, sans préavis. Les Sorties IA
        en particulier sont soumises aux limitations et aux avertissements
        figurant aux §5, c), et §14.
      </p>
    </Section>

    <Section title="19. Loi applicable et règlement des différends">
      <p>
        Tout différend portant principalement sur l&apos;abonnement du Client,
        les Données Client, les frais, la disponibilité du service ou
        l&apos;utilisation par l&apos;entreprise de la Plateforme est résolu
        conformément au Customer Agreement. Les différends entre vous et Enlaye
        en votre qualité individuelle d&apos;Utilisateur Autorisé sont régis par
        les dispositions ci-dessous, sauf lorsque la loi applicable
        l&apos;interdit.
      </p>
      <p>
        Les présentes Conditions sont régies par la loi désignée dans le
        Customer Agreement qui autorise votre accès (typiquement le Delaware), à
        l&apos;exclusion de ses règles de conflits de lois, sauf lorsque la loi
        impérative en matière de consommation ou en matière d&apos;emploi de
        votre juridiction prévoit une autre solution et que cette solution ne
        peut être écartée par contrat.
      </p>
      <p>
        Vous pouvez introduire une action devant la juridiction compétente de
        votre lieu de résidence habituelle lorsque la loi applicable (notamment,
        pour les personnes concernées de l&apos;UE et du Royaume-Uni,
        l&apos;article 79 du RGPD) vous reconnaît ce droit et que celui-ci ne
        peut être écarté par une clause d&apos;arbitrage.
      </p>
      <p>
        Pour tous les autres différends, les parties s&apos;efforceront de les
        résoudre par la négociation de bonne foi. Si les parties ne parviennent
        pas à résoudre un différend dans un délai de trente (30) jours, le
        différend sera soumis à un arbitrage exécutoire administré par
        l&apos;American Arbitration Association selon ses règles
        d&apos;arbitrage commercial, conduit à distance ou à Boston
        (Massachusetts) à votre choix. Chacune des parties conserve le droit de
        saisir une juridiction étatique pour obtenir une mesure d&apos;urgence
        ou toute autre mesure équitable en cas de mauvaise utilisation
        d&apos;informations confidentielles, d&apos;atteinte à des droits de
        propriété intellectuelle, ou de menace pour la sécurité ou
        l&apos;intégrité de la Plateforme.
      </p>
      <p>
        La présente section ne renonce pas à votre droit de participer à une
        action collective, à une action de groupe ou à une action représentative
        lorsque la loi de votre juridiction n&apos;autorise pas une telle
        renonciation.
      </p>
    </Section>

    <Section title="20. Modifications des présentes Conditions">
      <p>
        Enlaye peut, de temps à autre, mettre à jour les présentes Conditions.
        Les modifications substantielles vous seront présentées pour acceptation
        lors de votre prochain accès à la Plateforme après leur entrée en
        vigueur, avec un préavis d&apos;au moins trente (30) jours, sauf si la
        loi impose un délai plus court.
      </p>
      <p>
        Les modifications ne s&apos;appliquent pas rétroactivement.
        L&apos;acceptation d&apos;une version mise à jour s&apos;applique pour
        l&apos;avenir à votre utilisation de la Plateforme. La version des
        présentes Conditions en vigueur au moment où vous avez réalisé une
        action gouverne cette action.
      </p>
      <p>
        Si vous n&apos;acceptez pas une modification substantielle, votre
        recours consiste à cesser d&apos;utiliser la Plateforme ; le Client peut
        alors réattribuer votre licence à un autre Utilisateur Autorisé
        conformément au Customer Agreement.
      </p>
    </Section>

    <Section title="21. Dispositions générales">
      <p>
        <strong>Intégralité de l&apos;accord.</strong> Les présentes Conditions,
        le Customer Agreement (tel qu&apos;il s&apos;applique à vous en votre
        qualité d&apos;Utilisateur Autorisé), la Politique de Confidentialité,
        et toute politique expressément incorporée par référence constituent
        l&apos;intégralité de l&apos;accord conclu entre vous et Enlaye à titre
        individuel à l&apos;égard de votre utilisation de la Plateforme. En cas
        de contradiction entre les présentes Conditions et le Customer
        Agreement, le Customer Agreement prévaut. Les droits que la loi
        applicable confère à l&apos;utilisateur de manière impérative (notamment
        au titre du RGPD, du UK GDPR et du CCPA/CPRA) ne peuvent être ni réduits
        ni écartés par le présent document.
      </p>
      <p>
        <strong>Divisibilité.</strong> Si une disposition des présentes
        Conditions est jugée invalide, illicite ou inopposable, les dispositions
        restantes conservent leur plein effet.
      </p>
      <p>
        <strong>Cession.</strong> Vous ne pouvez pas céder les présentes
        Conditions. Enlaye peut céder les présentes Conditions à une société
        affiliée ou à un successeur dans le cadre d&apos;une opération de
        société, conformément au Customer Agreement ; en dehors de ces cas,
        Enlaye ne cèdera pas les présentes Conditions sans votre accord ou celui
        du Client.
      </p>
      <p>
        <strong>Absence de bénéficiaires tiers.</strong> À l&apos;exception du
        Client (qui est un bénéficiaire tiers attendu des §5, §7 et §12), les
        présentes Conditions ne créent aucun droit au profit de tiers.
      </p>
      <p>
        <strong>Absence de renonciation.</strong> L&apos;absence par Enlaye
        d&apos;exercer ou de faire valoir un droit ou une disposition des
        présentes Conditions n&apos;emporte pas renonciation à ce droit ou à
        cette disposition.
      </p>
      <p>
        <strong>Absence de mandat.</strong> Aucune coentreprise, aucun
        partenariat, aucune relation d&apos;emploi ou de mandat n&apos;est créé
        entre vous et Enlaye du fait des présentes Conditions ou de votre
        utilisation de la Plateforme.
      </p>
      <p>
        <strong>Force majeure.</strong> Enlaye n&apos;est pas responsable des
        pertes, dommages, retards ou défauts d&apos;exécution causés par une
        cause échappant à son contrôle raisonnable.
      </p>
      <p>
        <strong>Notifications.</strong> Les notifications qui vous sont
        adressées peuvent être effectuées dans la Plateforme, par courrier
        électronique à l&apos;adresse associée à votre compte, ou par
        l&apos;intermédiaire du Client. Les notifications adressées à Enlaye
        doivent être envoyées à{" "}
        <a href="mailto:legal@enlaye.com" className={extLinkClassName}>
          legal@enlaye.com
        </a>{" "}
        avec copie à Enlaye, Inc., 4 Brimmer Street, Boston, MA 02108,
        États-Unis, qui est l&apos;adresse de signification des notifications
        légales et des actes de procédure.
      </p>
    </Section>

    <Section title="22. Contact">
      <p>
        Enlaye, Inc. 125 Western Avenue, Boston, MA 02163, États-Unis (adresse
        postale pour la correspondance générale)
      </p>
      <p>
        Confidentialité / droits des personnes concernées :{" "}
        <a href="mailto:privacy@enlaye.com" className={extLinkClassName}>
          privacy@enlaye.com
        </a>
      </p>
      <p>
        Incidents de sécurité :{" "}
        <a href="mailto:security@enlaye.com" className={extLinkClassName}>
          security@enlaye.com
        </a>
      </p>
      <p>
        Demandes générales :{" "}
        <a href="mailto:contact@enlaye.com" className={extLinkClassName}>
          contact@enlaye.com
        </a>
      </p>
      <p>
        Notifications juridiques :{" "}
        <a href="mailto:legal@enlaye.com" className={extLinkClassName}>
          legal@enlaye.com
        </a>{" "}
        (avec courrier au 4 Brimmer Street, conformément au §21)
      </p>
      <p>
        À toutes fins utiles : le Customer Agreement régit les Données Client,
        la responsabilité contractuelle entre Enlaye et le Client,
        l&apos;indemnisation entre Enlaye et le Client, les frais, la durée et
        le renouvellement. Le présent document vous lie, en votre qualité
        d&apos;utilisateur individuel, aux règles d&apos;utilisation acceptable
        et reconnaît le cadre qui régit déjà le service sous-jacent.
      </p>
    </Section>

    <Section title="Partie B — Dispositions complémentaires applicables à certaines régions">
      <p>
        Les dispositions de la Partie B s&apos;ajoutent aux §1 à §22 et, le cas
        échéant, en limitent la portée. Elles ne s&apos;appliquent que si vous
        êtes résident de la région concernée. Lorsque plusieurs sections de la
        Partie B s&apos;appliquent (par exemple, vous êtes un résident français
        qui s&apos;est ensuite installé au Québec), la disposition la plus
        protectrice prévaut.
      </p>
    </Section>

    <Section title="23. Dispositions complémentaires applicables aux résidents de l'EEE et du Royaume-Uni">
      <p>
        La présente section s&apos;applique aux résidents de l&apos;Espace
        économique européen, de la Suisse et du Royaume-Uni.
      </p>
      <p>
        <strong>23.1 Les droits impératifs ne sont pas écartés</strong>
        <br />
        Aucune disposition des présentes Conditions n&apos;a pour objet ou pour
        effet d&apos;écarter un droit auquel la loi impérative de votre
        juridiction ne vous permet pas de renoncer. Les réserves figurant aux
        §14, §15, §16 et §19 sont illustratives et non exhaustives de ce
        principe. En particulier :
      </p>
      <ol className="list-[lower-alpha] space-y-2 pl-6">
        <li>
          l&apos;exclusion des garanties implicites au §14 ne s&apos;applique
          pas dans la mesure où le droit de la consommation de l&apos;UE ou ses
          transpositions nationales prévoient des garanties non susceptibles de
          renonciation (étant rappelé que, pour un Utilisateur Autorisé
          acceptant les présentes Conditions dans le cadre d&apos;une relation
          d&apos;emploi B2B, le droit de la consommation peut ne pas être
          directement applicable) ;
        </li>
        <li>
          la limitation de responsabilité au §15 ne limite pas la responsabilité
          d&apos;Enlaye au titre du traitement de données à caractère personnel
          sur le fondement de l&apos;article 82 du RGPD UE ou du UK GDPR, ni au
          titre de la fraude ou du dol, ni du dol intentionnel, ni de la faute
          lourde, ni du décès ou d&apos;un dommage corporel causé par négligence
          ;
        </li>
        <li>
          l&apos;indemnisation prévue au §16 ne va pas au-delà de ce que la loi
          de votre juridiction permet d&apos;imposer à un salarié à titre
          individuel pour des actes accomplis dans le cours normal de
          l&apos;emploi ;
        </li>
        <li>
          le mécanisme de règlement des différends au §19 n&apos;écarte pas
          votre droit, au titre de l&apos;article 79 du RGPD (et de
          l&apos;article 79 du UK GDPR), d&apos;introduire une action devant la
          juridiction de l&apos;État membre de l&apos;UE ou de la juridiction
          britannique de votre lieu de résidence habituelle.
        </li>
      </ol>
      <p>
        <strong>23.2 Clauses abusives dans les contrats d&apos;adhésion</strong>
        <br />
        Si vous êtes résident français, l&apos;article 1171 du Code civil
        français prévoit que, dans un contrat d&apos;adhésion, toute clause qui
        crée un déséquilibre significatif entre les droits et obligations des
        parties est réputée non écrite. Des doctrines équivalentes existent dans
        d&apos;autres États membres de l&apos;UE. Enlaye n&apos;a ni
        l&apos;intention, ni la conviction qu&apos;une clause des présentes
        Conditions crée un tel déséquilibre ; si une clause est jugée comme tel,
        le reste du document demeure en vigueur, conformément au §21
        (Divisibilité) et à l&apos;article 1171 du Code civil français.
      </p>
      <p>
        <strong>
          23.3 Mentions au titre de la directive « commerce électronique »
        </strong>
        <br />
        Aux fins des articles 5 et 10 de la directive 2000/31/CE (la « directive
        commerce électronique ») telle que transposée dans votre juridiction,
        les informations utiles figurent aux §21 (Notifications) et §22
        (Contact) ci-dessus. Enlaye est immatriculée dans l&apos;État du
        Delaware (États-Unis) ; son adresse de signification des notifications
        légales aux États-Unis est située au 4 Brimmer Street, Boston, MA 02108,
        États-Unis. Enlaye ne dispose pas, à l&apos;heure actuelle,
        d&apos;établissement dans l&apos;UE. La Politique de Confidentialité
        décrit le rôle du représentant d&apos;Enlaye au titre de l&apos;article
        27 du RGPD, à savoir Enlaye SAS en France.
      </p>
      <p>
        <strong>23.4 Droits des personnes concernées</strong>
        <br />
        Vos droits de personne concernée au titre du RGPD UE et du UK GDPR sont
        décrits en détail dans la Politique de Confidentialité. Pour les
        exercer, écrivez à{" "}
        <a href="mailto:privacy@enlaye.com" className={extLinkClassName}>
          privacy@enlaye.com
        </a>
        . Vous disposez également du droit d&apos;introduire une réclamation
        auprès de l&apos;autorité de contrôle de votre lieu de résidence
        habituelle — par exemple, la Commission Nationale de l&apos;Informatique
        et des Libertés (CNIL) en France, l&apos;Information Commissioner&apos;s
        Office (ICO) au Royaume-Uni, ou l&apos;autorité équivalente d&apos;un
        autre État membre.
      </p>
    </Section>

    <Section title="24. Dispositions complémentaires applicables aux résidents canadiens (y compris du Québec)">
      <p>
        La présente section s&apos;applique aux résidents canadiens. Elle
        complète les §1 à §22 et identifie certaines protections spécifiques
        relevant du droit fédéral canadien et du droit provincial québécois. Des
        protections provinciales équivalentes s&apos;appliquent en Alberta et en
        Colombie-Britannique lorsque les lois provinciales correspondantes
        régissent la relation.
      </p>
      <p>
        <strong>24.1 Langue française — résidents québécois</strong>
        <br />
        Si vous êtes résident québécois, la Charte de la langue française telle
        que modifiée par la Loi 96 (2022) prévoit que les contrats
        d&apos;adhésion sont, en principe, rédigés en français, à moins que les
        parties n&apos;en aient expressément demandé une autre langue après
        avoir eu la possibilité d&apos;examiner la version française.
      </p>
      <p>
        Pour les résidents québécois, la version française des présentes
        Conditions est la version par défaut et est mise à disposition avant
        tout choix de procéder en anglais. L&apos;interface d&apos;acceptation
        présente d&apos;abord la version française aux utilisateurs québécois,
        avec une option explicite de basculer en anglais ; votre choix de langue
        est enregistré, ainsi que l&apos;horodatage, l&apos;adresse IP et la
        version du document accepté. En sélectionnant activement l&apos;anglais
        lors du clic d&apos;acceptation (et seulement après que la version
        française vous a été mise à disposition), vous confirmez avoir eu la
        possibilité d&apos;examiner la version française et choisir
        d&apos;accepter les présentes Conditions en anglais. Vous pouvez à tout
        moment obtenir la version française en écrivant à{" "}
        <a href="mailto:legal@enlaye.com" className={extLinkClassName}>
          legal@enlaye.com
        </a>{" "}
        ou en utilisant le sélecteur de langue lors de la connexion.
      </p>
      <p>
        <strong>
          24.2 Clauses externes (article 1435 du Code civil du Québec)
        </strong>
        <br />
        Les présentes Conditions renvoient à d&apos;autres documents — le
        Customer Agreement (détenu par votre employeur) et la Politique de
        Confidentialité (accessible via un lien lors du clic d&apos;acceptation)
        — qui décrivent plus en détail la Plateforme et vos droits.
        L&apos;article 1435 du Code civil du Québec prévoit qu&apos;une clause
        externe à laquelle un contrat d&apos;adhésion fait référence est nulle
        si, au moment de la formation du contrat, elle n&apos;a pas été
        expressément portée à la connaissance de l&apos;adhérent, à moins que
        l&apos;autre partie ne prouve que l&apos;adhérent en avait par ailleurs
        connaissance.
      </p>
      <p>En cliquant sur « J&apos;accepte », vous reconnaissez que :</p>
      <ol className="list-[lower-alpha] space-y-2 pl-6">
        <li>
          la Politique de Confidentialité est accessible depuis un lien figurant
          à l&apos;écran d&apos;acceptation et que vous avez eu la possibilité
          d&apos;en prendre connaissance ;
        </li>
        <li>
          le Customer Agreement est l&apos;accord conclu entre Enlaye et votre
          employeur (le Client) ; il est détenu par votre employeur ; vous
          pouvez en demander une description à votre employeur ou, sous forme
          synthétique, à Enlaye à l&apos;adresse{" "}
          <a href="mailto:legal@enlaye.com" className={extLinkClassName}>
            legal@enlaye.com
          </a>
          ;
        </li>
        <li>
          les engagements de sécurité et de protection des données mentionnés au
          §10 sont décrits plus en détail dans la Politique de Confidentialité.
        </li>
      </ol>
      <p>
        <strong>
          24.3 Clauses abusives (article 1437 du Code civil du Québec)
        </strong>
        <br />
        L&apos;article 1437 du Code civil du Québec prévoit qu&apos;une clause
        abusive d&apos;un contrat d&apos;adhésion est nulle ou que
        l&apos;obligation qui en découle peut être réduite. Une clause abusive
        est une clause qui désavantage l&apos;adhérent d&apos;une manière
        excessive et déraisonnable, allant ainsi à l&apos;encontre des exigences
        de la bonne foi. Enlaye n&apos;a ni l&apos;intention, ni la conviction
        qu&apos;une clause des présentes Conditions soit abusive ; si une clause
        est jugée abusive à l&apos;égard d&apos;un résident québécois, le reste
        du document demeure en vigueur, conformément au §21 (Divisibilité).
      </p>
      <p>
        <strong>
          24.4 Droits relatifs aux renseignements personnels (LPRPDE, Loi 25,
          Alberta PIPA, BC PIPA)
        </strong>
        <br />
        Vos droits à l&apos;égard de vos renseignements personnels au titre de
        la LPRPDE, de la Loi 25 du Québec, de l&apos;Alberta PIPA et de la BC
        PIPA — notamment les droits d&apos;accès, de rectification, de retrait
        du consentement, de portabilité (lorsque applicable) et le droit de
        déposer une plainte auprès du Commissariat à la protection de la vie
        privée du Canada ou du commissaire provincial compétent — sont décrits
        dans la Politique de Confidentialité. Pour les exercer, écrivez à{" "}
        <a href="mailto:privacy@enlaye.com" className={extLinkClassName}>
          privacy@enlaye.com
        </a>
        . La personne désignée par Enlaye comme responsable de la protection des
        renseignements personnels au titre du Principe 1 de la LPRPDE et de
        l&apos;article 3.1 de la Loi 25 du Québec est le Privacy &amp; Security
        Manager (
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
        <strong>24.5 Règlement des différends — résidents québécois</strong>
        <br />
        Pour les résidents québécois, l&apos;engagement d&apos;arbitrage au §19
        ne s&apos;applique pas aux demandes qui, en vertu du droit québécois, ne
        peuvent faire l&apos;objet d&apos;un arbitrage prédisputaire ou ne
        peuvent faire l&apos;objet d&apos;une renonciation aux actions
        collectives. Vous conservez le droit de porter une telle demande devant
        la juridiction compétente au Québec.
      </p>
      <p>
        <strong>
          24.6 Législation en matière de protection des consommateurs
        </strong>
        <br />
        Pour les résidents québécois, la Loi sur la protection du consommateur
        ne s&apos;applique qu&apos;aux contrats de consommation. Les présentes
        Conditions vous sont présentées dans le cadre d&apos;un déploiement B2B
        de la Plateforme autorisé par un employeur, et vous les acceptez en
        qualité d&apos;Utilisateur Autorisé du Client et non en qualité de
        consommateur. Dans la mesure où la Loi sur la protection du
        consommateur, ou son équivalent dans une autre province canadienne,
        s&apos;appliquerait à votre acceptation, les protections qu&apos;elle
        prévoit ne sont pas écartées.
      </p>
    </Section>

    <p className="pt-2 font-medium">
      Fin des Conditions Générales d&apos;Utilisation Enlaye.
    </p>
  </div>
);
