/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Card_Kind_Spacer_DescInputs */



/**
* | output |
* | --- |
* | "Empty space to position cards freely" |
*
* @param {Admin_Card_Kind_Spacer_DescInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_card_kind_spacer_desc = /** @type {((inputs?: Admin_Card_Kind_Spacer_DescInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Card_Kind_Spacer_DescInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Puste miejsce do swobodnego układania kart")
	return /** @type {LocalizedString} */ ("Empty space to position cards freely")
});