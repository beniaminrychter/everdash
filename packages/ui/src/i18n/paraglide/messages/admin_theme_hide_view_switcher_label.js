/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Theme_Hide_View_Switcher_LabelInputs */



/**
* | output |
* | --- |
* | "Hide view switcher from main screen" |
*
* @param {Admin_Theme_Hide_View_Switcher_LabelInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_theme_hide_view_switcher_label = /** @type {((inputs?: Admin_Theme_Hide_View_Switcher_LabelInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Theme_Hide_View_Switcher_LabelInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Ukryj przełącznik widoków z głównego ekranu")
	return /** @type {LocalizedString} */ ("Hide view switcher from main screen")
});