/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Inspector_Pstryk_Monthly_BalanceInputs */



/**
* | output |
* | --- |
* | "Monthly balance sensor" |
*
* @param {Admin_Inspector_Pstryk_Monthly_BalanceInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_pstryk_monthly_balance = /** @type {((inputs?: Admin_Inspector_Pstryk_Monthly_BalanceInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_Pstryk_Monthly_BalanceInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Sensor miesięcznego bilansu")
	return /** @type {LocalizedString} */ ("Monthly balance sensor")
});