/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{ count: NonNullable<unknown> }} Admin_Inspector_Napper_Auto_LinkedInputs */



/**
* | output |
* | --- |
* | "Auto-linked {count} of 8 Napper sleep entities." |
*
* @param {Admin_Inspector_Napper_Auto_LinkedInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_napper_auto_linked = /** @type {((inputs: Admin_Inspector_Napper_Auto_LinkedInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_Napper_Auto_LinkedInputs, { locale?: "en" | "pl" }, {}>} */ ((i, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ (`Automatycznie połączono ${i?.count} z 8 encji snu Napper.`)
	return /** @type {LocalizedString} */ (`Auto-linked ${i?.count} of 8 Napper sleep entities.`)
});