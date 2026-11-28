/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Theme_Header_DescriptionInputs */



/**
* | output |
* | --- |
* | "Choose how the view switcher, sensor badges, and clock are arranged at the top of the dashboard." |
*
* @param {Admin_Theme_Header_DescriptionInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_theme_header_description = /** @type {((inputs?: Admin_Theme_Header_DescriptionInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Theme_Header_DescriptionInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Wybierz układ przełącznika widoków, plakietek czujników i zegara u góry pulpitu.")
	return /** @type {LocalizedString} */ ("Choose how the view switcher, sensor badges, and clock are arranged at the top of the dashboard.")
});