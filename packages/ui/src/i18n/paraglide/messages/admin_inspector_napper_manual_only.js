/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Inspector_Napper_Manual_OnlyInputs */



/**
* | output |
* | --- |
* | "No babies detected — select manually below" |
*
* @param {Admin_Inspector_Napper_Manual_OnlyInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_napper_manual_only = /** @type {((inputs?: Admin_Inspector_Napper_Manual_OnlyInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_Napper_Manual_OnlyInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Nie wykryto dzieci — wybierz ręcznie poniżej")
	return /** @type {LocalizedString} */ ("No babies detected — select manually below")
});