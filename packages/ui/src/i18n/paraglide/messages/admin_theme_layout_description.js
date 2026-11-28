/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Theme_Layout_DescriptionInputs */



/**
* | output |
* | --- |
* | "Adjust how dashboard cards look across your devices." |
*
* @param {Admin_Theme_Layout_DescriptionInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_theme_layout_description = /** @type {((inputs?: Admin_Theme_Layout_DescriptionInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Theme_Layout_DescriptionInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Dostosuj wygląd kart pulpitu na wszystkich urządzeniach.")
	return /** @type {LocalizedString} */ ("Adjust how dashboard cards look across your devices.")
});