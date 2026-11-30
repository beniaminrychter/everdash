/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Inspector_Pstryk_Usage_HintInputs */



/**
* | output |
* | --- |
* | "Optional live power sensor (W or kW) shown on the card and modal." |
*
* @param {Admin_Inspector_Pstryk_Usage_HintInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_pstryk_usage_hint = /** @type {((inputs?: Admin_Inspector_Pstryk_Usage_HintInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_Pstryk_Usage_HintInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Opcjonalny sensor poboru mocy (W lub kW) pokazywany na karcie i w oknie szczegółów.")
	return /** @type {LocalizedString} */ ("Optional live power sensor (W or kW) shown on the card and modal.")
});