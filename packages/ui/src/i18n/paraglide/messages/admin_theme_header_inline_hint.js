/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Theme_Header_Inline_HintInputs */



/**
* | output |
* | --- |
* | "Single top bar with the view dropdown and sensor badges side by side." |
*
* @param {Admin_Theme_Header_Inline_HintInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_theme_header_inline_hint = /** @type {((inputs?: Admin_Theme_Header_Inline_HintInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Theme_Header_Inline_HintInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Jeden pasek górny z listą widoków i plakietkami czujników obok siebie.")
	return /** @type {LocalizedString} */ ("Single top bar with the view dropdown and sensor badges side by side.")
});