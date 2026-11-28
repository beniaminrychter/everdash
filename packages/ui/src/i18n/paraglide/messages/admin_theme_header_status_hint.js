/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Theme_Header_Status_HintInputs */



/**
* | output |
* | --- |
* | "Single top bar with inline sensor badges and a live clock." |
*
* @param {Admin_Theme_Header_Status_HintInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_theme_header_status_hint = /** @type {((inputs?: Admin_Theme_Header_Status_HintInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Theme_Header_Status_HintInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Jeden pasek górny z plakietkami czujników oraz zegarem i datą.")
	return /** @type {LocalizedString} */ ("Single top bar with inline sensor badges and a live clock.")
});