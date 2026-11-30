/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Inspector_Napper_No_BabiesInputs */



/**
* | output |
* | --- |
* | "No Napper baby sensors were detected automatically. Select entities manually below." |
*
* @param {Admin_Inspector_Napper_No_BabiesInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_napper_no_babies = /** @type {((inputs?: Admin_Inspector_Napper_No_BabiesInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_Napper_No_BabiesInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Nie wykryto automatycznie czujników Napper. Wybierz encje ręcznie poniżej.")
	return /** @type {LocalizedString} */ ("No Napper baby sensors were detected automatically. Select entities manually below.")
});