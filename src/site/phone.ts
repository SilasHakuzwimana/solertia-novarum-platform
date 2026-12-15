import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/max";
import { oneLine } from "./checks";
import { COUNTRIES, HOME_COUNTRY } from "./countries";

/**
 * Checks a number against the rules of its country and returns it as +250 783 749 019,
 * or nothing when it cannot be right. Large: the forms load it only when someone types a number.
 */
export function formatPhone(typed: string, countryCode: string): string | undefined {
  const text = oneLine(typed);
  if (!/^[+\d(][\d ().-]*$/.test(text)) return undefined;
  const country = COUNTRIES.some((c) => c.code === countryCode) ? countryCode : HOME_COUNTRY;
  const number = parsePhoneNumberFromString(text, country as CountryCode);
  return number?.isValid() ? number.formatInternational() : undefined;
}
