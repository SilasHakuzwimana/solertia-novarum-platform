/** Rules the forms and the server share, so that they never disagree. */

// The site translates these messages, so they are fixed sentences (see src/site/locales).
export const MESSAGES = {
  required: "This field is required.",
  long: "This is too long.",
  links: "Links are not allowed here.",
  email: "Enter a valid email address.",
  phone: "Check the phone number and the country.",
  scope: "Tell us a little about the project.",
  program: "Choose a program.",
  message: "Write a short message.",
  choice: "Choose an answer from the list.",
  link: "Enter a full link that starts with https://",
  method: "Choose how you will pay.",
  renewOne: "Renew one licence key at a time.",
  renewKey: "Check the licence key. It must be a yearly key for this product that has not been cancelled.",
  momoPhone: "Enter the Rwandan mobile money number that will pay, such as 078 123 4567.",
  notForSale: "This product cannot be ordered online yet. Please contact us.",
} as const;

/**
 * Removes what nobody types on purpose: control characters, and invisible ones that can disguise text
 * or reverse its direction. Joiners stay, because Arabic-script languages and emoji need them.
 */
export const sanitize = (v: string) =>
  v
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F­​‪-‮⁠-⁩﻿]/g, "")
    .normalize("NFC")
    .trim();
export const oneLine = (v: string) => sanitize(v).replace(/\s+/g, " ");

const EMAIL =
  /^(?!\.)(?!.*\.\.)[A-Za-z0-9_'+\-.]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/;
export const isEmail = (v: string) => v.length <= 255 && EMAIL.test(v);

export const isLink = (v: string) => /^https?:\/\//i.test(v) && URL.canParse(v);
