// What a customer reads when a mobile money payment through pawaPay does not go through.
// Every deposit failure code pawaPay documents has a message: https://docs.pawapay.io/v2/docs/failure_codes
// Written in Kinyarwanda, English, French and Swahili; other languages read the English.

type Text = { en: string; rw: string; fr: string; sw: string };

/** Problems on our side, or pawaPay's: the customer can only retry later or pay another way. */
const OUR_SIDE: Text = {
  en: "We could not start the payment because of a problem on our side. No money was taken. Please try again later, or choose bank transfer.",
  rw: "Ntitwashoboye gutangiza kwishyura kubera ikibazo cyo ku ruhande rwacu. Nta mafaranga yakuweho. Ongera ugerageze nyuma, cyangwa uhitemo kwishyura kuri banki.",
  fr: "Nous n'avons pas pu lancer le paiement à cause d'un problème de notre côté. Aucun montant n'a été prélevé. Réessayez plus tard, ou choisissez le virement bancaire.",
  sw: "Hatukuweza kuanzisha malipo kwa sababu ya tatizo upande wetu. Hakuna pesa iliyokatwa. Tafadhali jaribu tena baadaye, au chagua uhamisho wa benki.",
};

const UNKNOWN: Text = {
  en: "We could not confirm this payment. Do not pay again yet: check your mobile money messages, and contact us with your order number if money was taken.",
  rw: "Ntitwashoboye kwemeza ubu bwishyu. Ntiwongere kwishyura ubu: reba ubutumwa bwa Mobile Money, kandi utwandikire ufite nimero y'ibyo watumije niba amafaranga yakuweho.",
  fr: "Nous n'avons pas pu confirmer ce paiement. Ne payez pas une deuxième fois pour l'instant : vérifiez vos messages mobile money et contactez-nous avec votre numéro de commande si un montant a été prélevé.",
  sw: "Hatukuweza kuthibitisha malipo haya. Usilipe tena kwa sasa: angalia ujumbe wa pesa za simu, na uwasiliane nasi ukiwa na namba ya agizo kama pesa zilikatwa.",
};

export const PAYMENT_FAILURES: Record<string, Text> = {
  // The customer, their wallet or their provider
  PAYMENT_NOT_APPROVED: {
    en: "The payment was not approved on your phone. No money was taken. Try again, and enter your PIN when the prompt appears.",
    rw: "Ubwishyu ntibwemejwe kuri telefoni yawe. Nta mafaranga yakuweho. Ongera ugerageze, maze wandike umubare w'ibanga (PIN) igihe ubusabe bugaragaye.",
    fr: "Le paiement n'a pas été approuvé sur votre téléphone. Aucun montant n'a été prélevé. Réessayez et saisissez votre code PIN quand la demande s'affiche.",
    sw: "Malipo hayakuidhinishwa kwenye simu yako. Hakuna pesa iliyokatwa. Jaribu tena, na uweke PIN yako ombi linapotokea.",
  },
  INSUFFICIENT_BALANCE: {
    en: "There is not enough money in this mobile money account. Top up, then try again.",
    rw: "Nta mafaranga ahagije ari kuri iyi konti ya Mobile Money. Ongeraho amafaranga, hanyuma wongere ugerageze.",
    fr: "Le solde de ce compte mobile money est insuffisant. Rechargez-le, puis réessayez.",
    sw: "Hakuna pesa za kutosha kwenye akaunti hii ya pesa za simu. Ongeza salio, kisha ujaribu tena.",
  },
  PAYMENT_IN_PROGRESS: {
    en: "Another payment on this number is not finished yet. Wait a few minutes, then try again.",
    rw: "Hari ubundi bwishyu kuri iyi nimero butararangira. Tegereza iminota mike, hanyuma wongere ugerageze.",
    fr: "Un autre paiement sur ce numéro n'est pas encore terminé. Attendez quelques minutes, puis réessayez.",
    sw: "Kuna malipo mengine kwenye namba hii ambayo bado hayajakamilika. Subiri dakika chache, kisha ujaribu tena.",
  },
  PAYER_NOT_FOUND: {
    en: "This number has no account with the mobile money service you chose. Check the number, or choose the other service.",
    rw: "Iyi nimero ntifite konti kuri serivisi ya Mobile Money wahisemo. Genzura nimero, cyangwa uhitemo indi serivisi.",
    fr: "Ce numéro n'a pas de compte auprès du service mobile money choisi. Vérifiez le numéro, ou choisissez l'autre service.",
    sw: "Namba hii haina akaunti kwenye huduma ya pesa za simu uliyochagua. Kagua namba, au chagua huduma nyingine.",
  },
  PAYER_LIMIT_REACHED: {
    en: "This payment is over a limit on your mobile money account. Try a smaller order, or pay by bank transfer.",
    rw: "Ubu bwishyu burenze urugero rwemewe kuri konti yawe ya Mobile Money. Gerageza gutumiza bike, cyangwa wishyure kuri banki.",
    fr: "Ce paiement dépasse une limite de votre compte mobile money. Essayez une commande plus petite, ou payez par virement bancaire.",
    sw: "Malipo haya yamezidi kikomo cha akaunti yako ya pesa za simu. Jaribu agizo dogo zaidi, au lipa kwa uhamisho wa benki.",
  },
  WALLET_LIMIT_REACHED: {
    en: "Your mobile money account has reached its limit. Try again later, or pay by bank transfer.",
    rw: "Konti yawe ya Mobile Money yageze ku rugero ntarengwa. Ongera ugerageze nyuma, cyangwa wishyure kuri banki.",
    fr: "Votre compte mobile money a atteint sa limite. Réessayez plus tard, ou payez par virement bancaire.",
    sw: "Akaunti yako ya pesa za simu imefikia kikomo chake. Jaribu tena baadaye, au lipa kwa uhamisho wa benki.",
  },
  CUSTOMER_NOT_ELIGIBLE: {
    en: "Your mobile money account cannot make this payment. Please contact your mobile money provider, or pay by bank transfer.",
    rw: "Konti yawe ya Mobile Money ntishobora kwishyura ubu bwishyu. Vugana n'ikigo cya Mobile Money ukoresha, cyangwa wishyure kuri banki.",
    fr: "Votre compte mobile money ne peut pas effectuer ce paiement. Contactez votre opérateur mobile money, ou payez par virement bancaire.",
    sw: "Akaunti yako ya pesa za simu haiwezi kufanya malipo haya. Wasiliana na mtoa huduma wako, au lipa kwa uhamisho wa benki.",
  },
  UNSPECIFIED_FAILURE: {
    en: "Your mobile money provider declined the payment without giving a reason. No money was taken. Try again, or pay another way.",
    rw: "Ikigo cya Mobile Money cyanze ubwishyu kitatanze impamvu. Nta mafaranga yakuweho. Ongera ugerageze, cyangwa wishyure mu bundi buryo.",
    fr: "Votre opérateur mobile money a refusé le paiement sans donner de raison. Aucun montant n'a été prélevé. Réessayez, ou payez autrement.",
    sw: "Mtoa huduma wako wa pesa za simu amekataa malipo bila kutoa sababu. Hakuna pesa iliyokatwa. Jaribu tena, au lipa kwa njia nyingine.",
  },
  UNKNOWN_ERROR: UNKNOWN,

  // What the customer typed
  INVALID_PHONE_NUMBER: {
    en: "This phone number cannot receive a payment request. Enter a Rwandan mobile money number, such as 078… or 073….",
    rw: "Iyi nimero ya telefoni ntishobora kwakira ubusabe bwo kwishyura. Andika nimero ya Mobile Money yo mu Rwanda, nka 078… cyangwa 073….",
    fr: "Ce numéro ne peut pas recevoir de demande de paiement. Saisissez un numéro mobile money rwandais, comme 078… ou 073….",
    sw: "Namba hii ya simu haiwezi kupokea ombi la malipo. Weka namba ya pesa za simu ya Rwanda, kama 078… au 073….",
  },
  // Not in pawaPay's list of codes, but what the sandbox answers for a malformed number
  INVALID_PAYER_FORMAT: {
    en: "This phone number cannot receive a payment request. Enter a Rwandan mobile money number, such as 078… or 073….",
    rw: "Iyi nimero ya telefoni ntishobora kwakira ubusabe bwo kwishyura. Andika nimero ya Mobile Money yo mu Rwanda, nka 078… cyangwa 073….",
    fr: "Ce numéro ne peut pas recevoir de demande de paiement. Saisissez un numéro mobile money rwandais, comme 078… ou 073….",
    sw: "Namba hii ya simu haiwezi kupokea ombi la malipo. Weka namba ya pesa za simu ya Rwanda, kama 078… au 073….",
  },
  INVALID_PROVIDER: {
    en: "This number belongs to another mobile money service. Choose the service your number uses.",
    rw: "Iyi nimero ni iy'indi serivisi ya Mobile Money. Hitamo serivisi nimero yawe ikoresha.",
    fr: "Ce numéro appartient à un autre service mobile money. Choisissez le service de votre numéro.",
    sw: "Namba hii ni ya huduma nyingine ya pesa za simu. Chagua huduma ambayo namba yako inatumia.",
  },
  AMOUNT_OUT_OF_BOUNDS: {
    en: "This amount is above or below what mobile money allows in one payment. Change the number of keys, or pay by bank transfer.",
    rw: "Aya mafaranga arenze cyangwa ari munsi y'ayemewe kwishyurwa rimwe kuri Mobile Money. Hindura umubare w'imfunguzo, cyangwa wishyure kuri banki.",
    fr: "Ce montant dépasse ce que le mobile money autorise en un paiement, ou n'atteint pas le minimum. Changez le nombre de clés, ou payez par virement bancaire.",
    sw: "Kiasi hiki ni zaidi au chini ya kinachoruhusiwa kwa malipo moja ya pesa za simu. Badilisha idadi ya funguo, au lipa kwa uhamisho wa benki.",
  },

  // The provider, or our own set-up
  PROVIDER_TEMPORARILY_UNAVAILABLE: {
    en: "This mobile money service is down for a moment. No money was taken. Try again in a few minutes, or choose the other service.",
    rw: "Iyi serivisi ya Mobile Money ntiri gukora muri aka kanya. Nta mafaranga yakuweho. Ongera ugerageze mu minota mike, cyangwa uhitemo indi serivisi.",
    fr: "Ce service mobile money est momentanément indisponible. Aucun montant n'a été prélevé. Réessayez dans quelques minutes, ou choisissez l'autre service.",
    sw: "Huduma hii ya pesa za simu haipatikani kwa muda. Hakuna pesa iliyokatwa. Jaribu tena baada ya dakika chache, au chagua huduma nyingine.",
  },
  DEPOSITS_NOT_ALLOWED: OUR_SIDE,
  INVALID_AMOUNT: OUR_SIDE,
  INVALID_CURRENCY: OUR_SIDE,
  NO_AUTHENTICATION: OUR_SIDE,
  AUTHENTICATION_ERROR: OUR_SIDE,
  AUTHORISATION_ERROR: OUR_SIDE,
  HTTP_SIGNATURE_ERROR: OUR_SIDE,
  INVALID_INPUT: OUR_SIDE,
  MISSING_PARAMETER: OUR_SIDE,
  UNSUPPORTED_PARAMETER: OUR_SIDE,
  INVALID_PARAMETER: OUR_SIDE,
  DUPLICATE_METADATA_FIELD: OUR_SIDE,
};

/** The message for a failure code in the visitor's language, falling back to English and to a general message. */
export function paymentFailure(code: string | null | undefined, lang: string): string {
  const text = PAYMENT_FAILURES[code ?? ""] ?? UNKNOWN;
  return text[lang as keyof Text] ?? text.en;
}
