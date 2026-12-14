/* ==========================================================
   PRIVACY POLICY — public page (also used as the App Store
   privacy URL: https://bozuishopworld.web.app/privacy).
========================================================== */
import { Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { ScreenHeader } from "@/src/components/ui";
import { colors, radius, spacing, type } from "@/src/theme";

const CONTACT_EMAIL = "support@bozuishop.com";
const UPDATED = "2026-11-29";

type Section = { title: string; body: string[] };

const FR: { intro: string; sections: Section[] } = {
  intro:
    "Bozuishop vend des vêtements et accessoires livrés à domicile. Cette politique explique quelles données nous collectons, pourquoi, et comment vous pouvez les contrôler.",
  sections: [
    {
      title: "Données que nous collectons",
      body: [
        "Compte : nom, adresse e-mail et mot de passe (le mot de passe est géré par Firebase Authentication, nous ne le voyons jamais).",
        "Livraison : adresse, ville, pays et numéro de téléphone que vous saisissez pour une commande.",
        "Commandes : articles, montants, mode de paiement et statut de livraison.",
        "Préférences : favoris, panier, langue choisie et, si vous les acceptez, un identifiant de notification pour vous prévenir de l'avancement de vos commandes.",
        "Avis que vous publiez sur les produits.",
      ],
    },
    {
      title: "Pourquoi nous les utilisons",
      body: [
        "Créer et gérer votre compte.",
        "Préparer, livrer et suivre vos commandes, et vous contacter à leur sujet (appel ou WhatsApp).",
        "Vous envoyer des notifications sur vos commandes et nos offres, si vous les avez autorisées.",
        "Protéger la boutique contre la fraude et respecter nos obligations comptables.",
      ],
    },
    {
      title: "Paiement",
      body: [
        "Le paiement se fait en espèces à la livraison. Si le paiement par carte est activé plus tard, il est traité par Stripe ; nous ne stockons jamais vos numéros de carte.",
      ],
    },
    {
      title: "Partage",
      body: [
        "Nous ne vendons pas vos données. Elles sont hébergées par Google Firebase (Google Cloud) qui agit pour notre compte. Les livreurs reçoivent uniquement ce qui est nécessaire à la livraison (nom, adresse, téléphone).",
      ],
    },
    {
      title: "Conservation",
      body: [
        "Vos données de compte sont conservées tant que votre compte existe. Les commandes sont conservées pour notre comptabilité ; après suppression du compte, elles ne contiennent plus votre adresse.",
      ],
    },
    {
      title: "Vos droits et la suppression du compte",
      body: [
        "Vous pouvez modifier votre nom et votre adresse dans Profil.",
        "Vous pouvez supprimer votre compte à tout moment dans Profil → Paramètres du compte → Supprimer mon compte. La suppression est immédiate et définitive.",
        "Pour toute question ou demande d'accès à vos données, écrivez-nous.",
      ],
    },
    {
      title: "Enfants",
      body: ["L'application n'est pas destinée aux enfants de moins de 13 ans et nous ne collectons pas sciemment leurs données."],
    },
    {
      title: "Modifications",
      body: ["Nous pouvons mettre à jour cette politique. La date de mise à jour figure en haut de cette page."],
    },
  ],
};

const EN: { intro: string; sections: Section[] } = {
  intro:
    "Bozuishop sells clothing and accessories delivered to your door. This policy explains what data we collect, why, and how you can control it.",
  sections: [
    {
      title: "Data we collect",
      body: [
        "Account: name, email address and password (the password is handled by Firebase Authentication; we never see it).",
        "Delivery: the address, city, country and phone number you enter for an order.",
        "Orders: items, amounts, payment method and delivery status.",
        "Preferences: wishlist, cart, chosen language and, if you allow it, a notification token so we can update you about your orders.",
        "Reviews you post on products.",
      ],
    },
    {
      title: "Why we use it",
      body: [
        "To create and manage your account.",
        "To prepare, deliver and track your orders, and to contact you about them (call or WhatsApp).",
        "To send notifications about your orders and our offers, if you allowed them.",
        "To protect the shop against fraud and meet our accounting obligations.",
      ],
    },
    {
      title: "Payment",
      body: [
        "Payment is cash on delivery. If card payment is enabled later, it is processed by Stripe; we never store your card numbers.",
      ],
    },
    {
      title: "Sharing",
      body: [
        "We do not sell your data. It is hosted by Google Firebase (Google Cloud), which acts on our behalf. Delivery staff only receive what they need to deliver (name, address, phone).",
      ],
    },
    {
      title: "Retention",
      body: [
        "Account data is kept while your account exists. Orders are kept for our accounting records; after you delete your account they no longer contain your address.",
      ],
    },
    {
      title: "Your rights and deleting your account",
      body: [
        "You can change your name and address in Profile.",
        "You can delete your account at any time in Profile → Account settings → Delete my account. Deletion is immediate and permanent.",
        "For any question or to request a copy of your data, contact us.",
      ],
    },
    {
      title: "Children",
      body: ["The app is not intended for children under 13 and we do not knowingly collect their data."],
    },
    {
      title: "Changes",
      body: ["We may update this policy. The date of the last update is shown at the top of this page."],
    },
  ],
};

export default function PrivacyPolicy() {
  const { t, i18n } = useTranslation();
  const fr = (i18n.language || "en").startsWith("fr");
  const doc = fr ? FR : EN;

  return (
    <View style={styles.page}>
      <ScreenHeader title={t("legal.privacy")} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={type.caption}>
          {fr ? "Dernière mise à jour" : "Last updated"} : {UPDATED}
        </Text>
        <Text style={[type.body, { marginTop: spacing.md }]}>{doc.intro}</Text>

        {doc.sections.map((s) => (
          <View key={s.title} style={styles.section}>
            <Text style={type.heading}>{s.title}</Text>
            {s.body.map((line, i) => (
              <View key={i} style={styles.bulletRow}>
                {s.body.length > 1 ? <Text style={styles.bullet}>•</Text> : null}
                <Text style={[type.body, { flex: 1, color: colors.inkSoft }]}>{line}</Text>
              </View>
            ))}
          </View>
        ))}

        <View style={styles.contact}>
          <Text style={type.heading}>{fr ? "Nous contacter" : "Contact us"}</Text>
          <Text style={[type.body, styles.link]} onPress={() => Linking.openURL(`mailto:${CONTACT_EMAIL}`)}>
            {CONTACT_EMAIL}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { width: "100%", maxWidth: 760, alignSelf: "center", padding: spacing.lg, paddingBottom: spacing.xxl * 2 },
  section: { marginTop: spacing.xl, gap: spacing.sm },
  bulletRow: { flexDirection: "row", gap: spacing.sm },
  bullet: { ...type.body, color: colors.primary, fontWeight: "800" },
  contact: {
    marginTop: spacing.xl,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  link: { color: colors.primaryDark, fontWeight: "700" },
});
