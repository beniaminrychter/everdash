/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Card_Kind_Napper_DescInputs */



/**
* | output |
* | --- |
* | "Baby sleep and nap tracker" |
*
* @param {Admin_Card_Kind_Napper_DescInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_card_kind_napper_desc = /** @type {((inputs?: Admin_Card_Kind_Napper_DescInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Card_Kind_Napper_DescInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Monitor snu i drzemek dziecka")
	return /** @type {LocalizedString} */ ("Baby sleep and nap tracker")
});