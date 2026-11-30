/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Inspector_Pstryk_Monthly_AvgInputs */



/**
* | output |
* | --- |
* | "Monthly average sensor" |
*
* @param {Admin_Inspector_Pstryk_Monthly_AvgInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_pstryk_monthly_avg = /** @type {((inputs?: Admin_Inspector_Pstryk_Monthly_AvgInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_Pstryk_Monthly_AvgInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Sensor średniej miesięcznej")
	return /** @type {LocalizedString} */ ("Monthly average sensor")
});