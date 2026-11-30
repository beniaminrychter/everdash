/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Inspector_Placeholder_Baby_NameInputs */



/**
* | output |
* | --- |
* | "Baby’s name (e.g. Mia)" |
*
* @param {Admin_Inspector_Placeholder_Baby_NameInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_placeholder_baby_name = /** @type {((inputs?: Admin_Inspector_Placeholder_Baby_NameInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_Placeholder_Baby_NameInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Imię dziecka (np. Mia)")
	return /** @type {LocalizedString} */ ("Baby’s name (e.g. Mia)")
});