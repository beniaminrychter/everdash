/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Inspector_Pstryk_Manual_OnlyInputs */



/**
* | output |
* | --- |
* | "No Pstryk integration found — configure manually below" |
*
* @param {Admin_Inspector_Pstryk_Manual_OnlyInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_pstryk_manual_only = /** @type {((inputs?: Admin_Inspector_Pstryk_Manual_OnlyInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_Pstryk_Manual_OnlyInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Nie znaleziono integracji Pstryk — skonfiguruj ręcznie poniżej")
	return /** @type {LocalizedString} */ ("No Pstryk integration found — configure manually below")
});